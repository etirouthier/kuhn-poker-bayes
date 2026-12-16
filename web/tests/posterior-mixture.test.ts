import { describe, expect, it } from 'vitest'
import { CARDS, type Card } from '../src/core/kuhn/network'
import { countPatterns, type EstHand } from '../src/core/learn/patterns'
import type { ParamName } from '../src/core/match/prepared'
import { mulberry32, type Rng } from '../src/core/rng'
import { DENSITY_POINTS } from '../src/core/posterior/constants'
import { PosteriorError } from '../src/core/posterior/error'
import { buildExact } from '../src/core/posterior/mixture'
import { posteriorAt, priorDensity, densityGrid } from '../src/core/posterior/posterior'
import { PARAM_IDS, PRIORS, PRIOR_IDS, type PriorId } from '../src/core/posterior/priors'
import { betaCdf, lBeta, mixQuantile } from '../src/core/posterior/special'
import { sufficientStats } from '../src/core/posterior/stats'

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
