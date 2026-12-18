import { describe, expect, it } from 'vitest'
import { CARDS, NASH_P2, nashP1, type Card } from '../src/core/kuhn/network'
import { observedHand, simulateHistory } from '../src/core/learn/history'
import { countPatterns, type EstHand, type PatternCounts } from '../src/core/learn/patterns'
import type { ParamName } from '../src/core/match/prepared'
import { Rational } from '../src/core/num/rational'
import { drawRng, mulberry32, streamRng, type Rng } from '../src/core/rng'
import { DENSITY_POINTS, EXACT_BUDGET } from '../src/core/posterior/constants'
import { PosteriorError } from '../src/core/posterior/error'
import { buildExact, exactStateCount, typeTable } from '../src/core/posterior/mixture'
import { posteriorAt, priorDensity, densityGrid } from '../src/core/posterior/posterior'
import { PARAM_IDS, PRIORS, PRIOR_IDS, type PriorId } from '../src/core/posterior/priors'
import { betaCdf, lBeta, mixCdf, mixMean, mixPdf, mixQuantile, pruned, type BetaMixture } from '../src/core/posterior/special'
import { addCounts, sufficientStats } from '../src/core/posterior/stats'

// Heavy tests carry an explicit per-test timeout (third argument, in ms): vitest runs files in parallel and
// another worktree may be busy (phase-3 lesson). Vitest 4 takes the timeout as a number there.

// --- Brute-force oracle written in the test, independent of the engine -------------------------------------
// Enumerates every assignment of a candidate card to each hidden hand (2^H of them), weights it by the product
// of the six Beta functions, and merges the assignments that give the same six Beta pairs.

type Path = 0 | 1 | 2 | 3 | 4

function handOf(path: Path, c2: Card, c1: Card | null): EstHand {
  switch (path) {
    case 0:
      return { c1, c2, a1: 'mise', a2: 'suit', a3: null }
    case 1:
      return { c1: null, c2, a1: 'mise', a2: 'couche', a3: null }
    case 2:
      return { c1, c2, a1: 'check', a2: 'check', a3: null }
    case 3:
      return { c1, c2, a1: 'check', a2: 'mise', a3: 'suit' }
    default:
      return { c1: null, c2, a1: 'check', a2: 'mise', a3: 'couche' }
  }
}

function randomHands(rng: Rng, hidden: number, revealed: number, hiddenPaths: Path[] = [1, 4]): EstHand[] {
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng.next() * xs.length)]!
  const hands: EstHand[] = []
  for (let i = 0; i < hidden; i++) hands.push(handOf(pick(hiddenPaths), pick(CARDS), null))
  for (let i = 0; i < revealed; i++) {
    const c2 = pick(CARDS)
    hands.push(handOf(pick<Path>([0, 2, 3]), c2, pick(CARDS.filter((c) => c !== c2))))
  }
  return hands
}

type Brute = { components: number; mean: Record<ParamName, number> }

function bruteForce(hands: readonly EstHand[], prior: PriorId): Brute {
  const a = {} as Record<ParamName, number>
  const b = {} as Record<ParamName, number>
  for (const p of PARAM_IDS) {
    a[p] = PRIORS[prior][p].a
    b[p] = PRIORS[prior][p].b
  }
  const hidden: { c2: Card; path: Path }[] = []
  for (const h of hands) {
    if (h.c1 === null) {
      hidden.push({ c2: h.c2, path: h.a1 === 'mise' ? 1 : 4 })
      continue
    }
    if (h.a1 === 'mise') a[`theta_${h.c1}`] += 1
    else b[`theta_${h.c1}`] += 1
    if (h.a3 === 'suit') a[`phi_${h.c1}`] += 1
    else if (h.a3 === 'couche') b[`phi_${h.c1}`] += 1
  }
  const merged = new Map<string, { lw: number; pairs: [number, number][] }>()
  for (let mask = 0; mask < 2 ** hidden.length; mask++) {
    const aa = { ...a }
    const bb = { ...b }
    hidden.forEach((h, i) => {
      const others = CARDS.filter((c) => c !== h.c2)
      const cand = others[(mask >> i) & 1]!
      if (h.path === 1) aa[`theta_${cand}`] += 1
      else {
        bb[`theta_${cand}`] += 1
        bb[`phi_${cand}`] += 1
      }
    })
    const pairs = PARAM_IDS.map((p) => [aa[p], bb[p]] as [number, number])
    const key = pairs.map(([x, y]) => `${x},${y}`).join('|')
    const lw = pairs.reduce((s, [x, y]) => s + lBeta(x, y), 0)
    const prev = merged.get(key)
    // Equal keys give equal weights: the weight of a component is (number of assignments) x exp(lw).
    if (prev === undefined) merged.set(key, { lw, pairs })
    else merged.set(key, { lw: Math.log(Math.exp(prev.lw - lw) + 1) + lw, pairs })
  }
  const top = Math.max(...[...merged.values()].map((c) => c.lw))
  let z = 0
  const mean = {} as Record<ParamName, number>
  for (const p of PARAM_IDS) mean[p] = 0
  for (const c of merged.values()) {
    const w = Math.exp(c.lw - top)
    z += w
    PARAM_IDS.forEach((p, i) => {
      mean[p] += (w * c.pairs[i]![0]) / (c.pairs[i]![0] + c.pairs[i]![1])
    })
  }
  for (const p of PARAM_IDS) mean[p] /= z
  return { components: merged.size, mean }
}

describe('posterior exact : zero main et cas simples (LIVE-04 empty, LIVE-10)', () => {
  it('sans aucune main : une composante, la moyenne et l intervalle du prior', () => {
    for (const prior of PRIOR_IDS) {
      const r = posteriorAt(countPatterns([]), prior, 0)
      expect(r.hands).toBe(0)
      expect(r.components).toBe(1)
      for (const p of PARAM_IDS) {
        const { a, b } = PRIORS[prior][p]
        const post = r.params[p]
        expect(Math.abs(post.mean - a / (a + b)), `${prior} ${p} moyenne`).toBeLessThanOrEqual(1e-15)
        const single = { w: Float64Array.of(1), a: Float64Array.of(a), b: Float64Array.of(b) }
        expect(post.lo, `${prior} ${p} lo`).toBe(mixQuantile(single, 0.025))
        expect(post.hi, `${prior} ${p} hi`).toBe(mixQuantile(single, 0.975))
        expect(Math.abs(betaCdf(post.lo, a, b) - 0.025), `${prior} ${p} F(lo)`).toBeLessThanOrEqual(1e-12)
        expect(Math.abs(betaCdf(post.hi, a, b) - 0.975), `${prior} ${p} F(hi)`).toBeLessThanOrEqual(1e-12)
        expect(post.width).toBeCloseTo(post.hi - post.lo, 15)
      }
    }
  })

  it('une seule main cachee (J2 = V, chemin 1) : exactement deux composantes, moyennes de la force brute a 1e-14', () => {
    const hands = [handOf(1, 'V', null)]
    for (const prior of PRIOR_IDS) {
      const r = posteriorAt(countPatterns(hands), prior, 0)
      const brute = bruteForce(hands, prior)
      expect(r.components).toBe(2)
      expect(brute.components).toBe(2)
      for (const p of PARAM_IDS) {
        expect(Math.abs(r.params[p].mean - brute.mean[p]), `${prior} ${p}`).toBeLessThanOrEqual(1e-14)
      }
    }
  })

  it('sans main cachee : une composante', () => {
    const hands = randomHands(mulberry32(7), 0, 25)
    for (const prior of PRIOR_IDS) expect(posteriorAt(countPatterns(hands), prior, 0).components).toBe(1)
  })

  it('J2 ne mise jamais apres un check : la moyenne de phi_c est a/(a+b) a 1e-15 (aucune donnee phi)', () => {
    // Revealed paths 0 and 2 and hidden path 1 only: no path 3, no path 4, so nothing informs phi.
    const hands = randomHands(mulberry32(11), 0, 0)
    const rng = mulberry32(12)
    for (let i = 0; i < 30; i++) {
      const c2 = CARDS[Math.floor(rng.next() * 3)]!
      const others = CARDS.filter((c) => c !== c2)
      const kind = Math.floor(rng.next() * 3)
      hands.push(kind === 0 ? handOf(0, c2, others[Math.floor(rng.next() * 2)]!) : kind === 1 ? handOf(2, c2, others[Math.floor(rng.next() * 2)]!) : handOf(1, c2, null))
    }
    for (const prior of PRIOR_IDS) {
      const r = posteriorAt(countPatterns(hands), prior, 0)
      for (const c of CARDS) {
        const { a, b } = PRIORS[prior][`phi_${c}`]
        expect(Math.abs(r.params[`phi_${c}`].mean - a / (a + b)), `${prior} phi_${c}`).toBeLessThanOrEqual(1e-15)
      }
    }
  })
})

describe('posterior exact : force brute independante (50 jeux de <= 12 mains cachees)', () => {
  it('moyennes a 1e-12 et nombre d etats egal au nombre de composantes distinctes', () => {
    const rng = mulberry32(2026)
    let worst = 0
    for (let k = 0; k < 50; k++) {
      const hidden = Math.floor(rng.next() * 13)
      const hands = randomHands(rng, hidden, Math.floor(rng.next() * 15))
      const prior = PRIOR_IDS[k % 3]!
      const r = posteriorAt(countPatterns(hands), prior, 0)
      const brute = bruteForce(hands, prior)
      expect(r.components, `jeu ${k}`).toBe(brute.components)
      for (const p of PARAM_IDS) worst = Math.max(worst, Math.abs(r.params[p].mean - brute.mean[p]))
    }
    expect(worst).toBeLessThanOrEqual(1e-12)
  })
})

describe('posterior exact : densite sur la grille du graphique (D-08, Pitfall 6)', () => {
  it('la grille a 103 abscisses : 0, i/102 pour i = 1..101, puis 1', () => {
    const xs = densityGrid()
    expect(xs.length).toBe(DENSITY_POINTS + 2)
    expect(xs[0]).toBe(0)
    expect(xs[xs.length - 1]).toBe(1)
    for (let i = 1; i <= DENSITY_POINTS; i++) expect(xs[i]).toBe(i / 102)
  })

  it('chaque parametre rend 103 valeurs finies, sans NaN, sur la meme grille ; steps est faux en exact', () => {
    const hands = randomHands(mulberry32(5), 6, 20)
    for (const prior of PRIOR_IDS) {
      const r = posteriorAt(countPatterns(hands), prior, 0)
      for (const p of PARAM_IDS) {
        const d = r.params[p].density
        expect(d.steps).toBe(false)
        expect(d.xs.length).toBe(103)
        expect(d.ys.length).toBe(103)
        expect(Array.from(d.xs)).toEqual(Array.from(densityGrid()))
        expect(Array.from(d.ys).every((y) => Number.isFinite(y) && y >= 0), `${prior} ${p}`).toBe(true)
      }
    }
  })

  it('le prior a sa propre densite sur la meme grille ; Beta(1, 3) vaut 3 en 0', () => {
    const d = priorDensity('spec', 'theta_V')
    expect(d.xs.length).toBe(103)
    expect(d.ys.length).toBe(103)
    expect(Math.abs(d.ys[0]! - 3)).toBeLessThanOrEqual(1e-12)
    expect(d.ys[102]).toBe(0)
    // Beta(3, 1) vaut 3 en 1.
    expect(Math.abs(priorDensity('spec', 'theta_R').ys[102]! - 3)).toBeLessThanOrEqual(1e-12)
    for (const prior of PRIOR_IDS) {
      for (const p of PARAM_IDS) expect(Array.from(priorDensity(prior, p).ys).every((y) => Number.isFinite(y))).toBe(true)
    }
  })

  it('sans main, la densite a posteriori est celle du prior', () => {
    const r = posteriorAt(countPatterns([]), 'spec', 0)
    for (const p of PARAM_IDS) {
      const prior = priorDensity('spec', p)
      const post = r.params[p].density
      let worst = 0
      for (let i = 0; i < prior.ys.length; i++) worst = Math.max(worst, Math.abs(post.ys[i]! - prior.ys[i]!))
      expect(worst, p).toBeLessThanOrEqual(1e-12)
    }
  })
})

describe('posterior exact : determinisme (LIVE-04 ordering)', () => {
  it('deux appels avec les memes comptes et le meme prior rendent des nombres egaux bit a bit', () => {
    const counts = countPatterns(randomHands(mulberry32(99), 14, 30))
    for (const prior of PRIOR_IDS) {
      const a = posteriorAt(counts, prior, 1)
      const b = posteriorAt(counts, prior, 2)
      expect(b).toEqual(a)
      for (const p of PARAM_IDS) {
        expect(Object.is(a.params[p].lo, b.params[p].lo)).toBe(true)
        expect(Object.is(a.params[p].mean, b.params[p].mean)).toBe(true)
      }
    }
  })
})

describe('posterior exact : jamais de valeur de remplacement (PosteriorError impossible)', () => {
  it('des effectifs sans etat atteignable levent PosteriorError impossible, pas un posterior uniforme', () => {
    const stats = sufficientStats(countPatterns([]))
    const broken = { ...stats, n1: [-1, 0, 0] as [number, number, number] }
    try {
      buildExact(broken, 'flat')
      expect.unreachable('buildExact aurait du lever')
    } catch (e) {
      expect(e).toBeInstanceOf(PosteriorError)
      expect((e as PosteriorError).kind).toBe('impossible')
    }
  })
})

// --- Budget, monotonicity, i.i.d. sampling and cost (task 3) ------------------------------------------------

describe('posterior exact : taille calculee avant toute construction (T-04-08)', () => {
  it('exactStateCount egale le nombre d etats de buildExact sur 50 jeux aleatoires', () => {
    const rng = mulberry32(31)
    for (let k = 0; k < 50; k++) {
      const hands = randomHands(rng, Math.floor(rng.next() * 40), Math.floor(rng.next() * 10))
      const stats = sufficientStats(countPatterns(hands))
      expect(exactStateCount(stats), `jeu ${k}`).toBe(buildExact(stats, PRIOR_IDS[k % 3]!).states)
    }
  })

  it('ajouter une main cachee ne diminue jamais le nombre d etats (1 000 ajouts aleatoires)', () => {
    const rng = mulberry32(77)
    let counts: PatternCounts = countPatterns([])
    let previous = exactStateCount(sufficientStats(counts))
    let strictly = 0
    for (let i = 0; i < 1000; i++) {
      const c2 = CARDS[Math.floor(rng.next() * 3)]!
      const path: Path = rng.next() < 0.5 ? 1 : 4
      counts = addCounts(counts, countPatterns([handOf(path, c2, null)]))
      const now = exactStateCount(sufficientStats(counts))
      expect(now, `ajout ${i}`).toBeGreaterThanOrEqual(previous)
      if (now > previous) strictly += 1
      previous = now
    }
    expect(strictly).toBeGreaterThan(100)
  }, 60_000)

  it('sous Nash, la bascule vers Gibbs tombe entre la main 250 et la main 550 ; exact a k - 1, Gibbs a k', () => {
    const history = simulateHistory(nashP1(Rational.of(1, 6)), NASH_P2, 500, streamRng(2026, 'history'))
    let counts: PatternCounts = countPatterns([])
    let switchAt = -1
    let before: PatternCounts = counts
    let all: PatternCounts = counts
    for (let k = 1; k <= history.hands.length; k++) {
      const next = addCounts(counts, countPatterns([observedHand(history.hands[k - 1]!)]))
      if (exactStateCount(sufficientStats(next)) >= EXACT_BUDGET) {
        switchAt = k
        before = counts
        all = next
        break
      }
      counts = next
    }
    expect(switchAt, 'aucune bascule en 500 mains').toBeGreaterThan(0)
    expect(switchAt).toBeGreaterThanOrEqual(250)
    expect(switchAt).toBeLessThanOrEqual(550)
    // Main k - 1 : exacte. Main k : au-dela du budget, le plan 04-05 prend le relais par Gibbs (D-07, D-10).
    expect(posteriorAt(before, 'spec', 0).method).toBe('exact')
    expect(posteriorAt(all, 'spec', 0).method).toBe('gibbs')
  }, 60_000)
})

function mixVariance(m: BetaMixture, mean: number): number {
  let second = 0
  for (let i = 0; i < m.w.length; i++) {
    const s = m.a[i]! + m.b[i]!
    const mu = m.a[i]! / s
    second += m.w[i]! * ((m.a[i]! * m.b[i]!) / (s * s * (s + 1)) + mu * mu)
  }
  return second - mean * mean
}

describe('posterior exact : echantillonnage i.i.d. de la mixture exacte (Pattern 3)', () => {
  const N = 20_000
  const hands = randomHands(mulberry32(2024), 10, 14)
  const exact = buildExact(sufficientStats(countPatterns(hands)), 'spec')
  // Drawn on first use, so that a failure of `sample` fails the sampling tests only.
  let cache: Record<ParamName, Float64Array> | null = null
  const drawsOf = (): Record<ParamName, Float64Array> => (cache ??= exact.sample(N, drawRng(2026, 8, 0)))

  it('rend n tirages par parametre, tous dans ]0 ; 1[', () => {
    const draws = drawsOf()
    for (const p of PARAM_IDS) {
      expect(draws[p].length).toBe(N)
      expect(Array.from(draws[p]).every((x) => x > 0 && x < 1), p).toBe(true)
    }
  }, 30_000)

  it('moyenne empirique a 4 erreurs types de la moyenne exacte', () => {
    const draws = drawsOf()
    for (const p of PARAM_IDS) {
      const m = exact.marginal(p)
      const mean = mixMean(m)
      const se = Math.sqrt(mixVariance(m, mean) / N)
      const empirical = draws[p].reduce((s, x) => s + x, 0) / N
      expect(Math.abs(empirical - mean), `${p} : ${empirical} contre ${mean} (se ${se})`).toBeLessThanOrEqual(4 * se)
    }
  }, 30_000)

  it('statistique de Kolmogorov-Smirnov contre la marginale exacte sous 1,95 / sqrt(n)', () => {
    // KS is evaluated at every 50th order statistic (the sup over a subset never exceeds the full sup, and the
    // threshold stays the 0.1 % one of the full test), to keep six mixture CDFs cheap.
    const draws = drawsOf()
    for (const p of PARAM_IDS) {
      const m = exact.marginal(p)
      const sorted = Float64Array.from(draws[p]).sort((x, y) => x - y)
      let d = 0
      for (let i = 49; i < N; i += 50) {
        const f = mixCdf(m, sorted[i]!)
        d = Math.max(d, Math.abs(f - (i + 1) / N), Math.abs(f - i / N))
      }
      expect(d, `${p} : D = ${d}`).toBeLessThan(1.95 / Math.sqrt(N))
    }
  }, 60_000)

  it('les tirages sont melanges : la premiere et la seconde moitie ont la meme moyenne', () => {
    const draws = drawsOf()
    const half = N / 2
    for (const p of PARAM_IDS) {
      const m = exact.marginal(p)
      const sd = Math.sqrt(mixVariance(m, mixMean(m)))
      const first = draws[p].subarray(0, half).reduce((s, x) => s + x, 0) / half
      const last = draws[p].subarray(half).reduce((s, x) => s + x, 0) / half
      expect(Math.abs(first - last), p).toBeLessThanOrEqual(5 * sd * Math.sqrt(2 / half))
    }
  }, 30_000)

  it('meme generateur, memes tirages ; une autre graine change les tirages', () => {
    const again = exact.sample(200, drawRng(2026, 8, 0))
    const other = exact.sample(200, drawRng(2027, 8, 0))
    for (const p of PARAM_IDS) {
      expect(Array.from(again[p]), p).toEqual(Array.from(exact.sample(200, drawRng(2026, 8, 0))[p]))
      expect(Array.from(other[p]), p).not.toEqual(Array.from(again[p]))
    }
  }, 30_000)
})

describe('posterior exact : cout de la construction a environ 1e6 etats', () => {
  it('le meilleur de trois constructions dure moins de 1 500 ms', () => {
    const stats = {
      ...sufficientStats(countPatterns([])),
      n1: [20, 20, 20] as [number, number, number],
      n4: [15, 15, 15] as [number, number, number],
    }
    const states = exactStateCount(stats)
    expect(states).toBeGreaterThan(500_000)
    expect(states).toBeLessThan(EXACT_BUDGET)
    let best = Infinity
    for (let i = 0; i < 3; i++) {
      const t0 = performance.now()
      const built = buildExact(stats, 'spec')
      for (const p of PARAM_IDS) mixMean(built.marginal(p))
      best = Math.min(best, performance.now() - t0)
    }
    expect(best, `meilleur temps ${best} ms`).toBeLessThan(1500)
  }, 30_000)
})

describe('WR-A02 : typeTable ne parcourt que les cellules atteignables', () => {
  /** Reference : enumeration de toutes les repartitions (k0, k1, k2), regroupees par etat (m0, m1). */
  function referenceTable(n: readonly [number, number, number]): { m0: number; m1: number; lm: number }[] {
    const choose = (a: number, k: number): number => {
      let c = 1
      for (let i = 1; i <= k; i++) c = (c * (a - k + i)) / i
      return c
    }
    const bins = new Map<string, { m0: number; m1: number; w: number }>()
    for (let k0 = 0; k0 <= n[0]; k0++) {
      for (let k1 = 0; k1 <= n[1]; k1++) {
        for (let k2 = 0; k2 <= n[2]; k2++) {
          const m0 = k1 + k2
          const m1 = k0 + (n[2] - k2)
          const key = `${m0},${m1}`
          const w = choose(n[0], k0) * choose(n[1], k1) * choose(n[2], k2)
          const bin = bins.get(key)
          if (bin === undefined) bins.set(key, { m0, m1, w })
          else bin.w += w
        }
      }
    }
    return [...bins.values()].sort((a, b) => a.m0 - b.m0 || a.m1 - b.m1).map((b) => ({ m0: b.m0, m1: b.m1, lm: Math.log(b.w) }))
  }

  const CASES: [number, number, number][] = [
    [0, 0, 0],
    [5, 0, 0],
    [0, 7, 0],
    [0, 0, 6],
    [3, 4, 5],
    [6, 1, 2],
    [1, 6, 3],
    [2, 2, 8],
  ]

  it.each(CASES)('n = [%i, %i, %i] : memes etats, meme ordre, memes multiplicites que l\'enumeration', (...n) => {
    const table = typeTable(n)
    const reference = referenceTable(n)
    expect(table.size).toBe(reference.length)
    for (let i = 0; i < table.size; i++) {
      expect([table.m0[i], table.m1[i]]).toEqual([reference[i]!.m0, reference[i]!.m1])
      expect(table.lm[i]).toBeCloseTo(reference[i]!.lm, 10)
    }
  })

  it('un type unique de 20 000 mains : le meilleur de trois constructions dure moins de 500 ms (cout lineaire, pas quadratique)', () => {
    for (const n of [[20_000, 0, 0], [0, 0, 20_000]] as [number, number, number][]) {
      let best = Infinity
      let size = 0
      for (let i = 0; i < 3; i++) {
        const t0 = performance.now()
        size = typeTable(n).size
        best = Math.min(best, performance.now() - t0)
      }
      expect(size).toBe(20_001)
      expect(best, `meilleur temps ${best} ms pour ${JSON.stringify(n)}`).toBeLessThan(500)
    }
  }, 60_000)

  it('elaguer avant la densite ne change aucune ordonnee de plus de 1e-12 en relatif (la masse retiree est < 1e-13)', () => {
    const stats = {
      ...sufficientStats(countPatterns([])),
      n1: [300, 0, 0] as [number, number, number],
      n4: [0, 120, 0] as [number, number, number],
    }
    const built = buildExact(stats, 'spec')
    const xs = densityGrid()
    for (const p of PARAM_IDS) {
      const full = built.marginal(p)
      const light = pruned(full)
      expect(light.w.length).toBeLessThanOrEqual(full.w.length)
      for (const x of xs) {
        const exact = mixPdf(full, x)
        expect(Math.abs(mixPdf(light, x) - exact)).toBeLessThanOrEqual(1e-12 * Math.max(1, exact))
      }
    }
  }, 30_000)
})
