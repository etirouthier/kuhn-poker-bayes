import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { NASH_P2, nashP1, type P1Cpd } from '../src/core/kuhn/network'
import { simulateHistory } from '../src/core/learn/history'
import { countPatterns, type EstHand } from '../src/core/learn/patterns'
import { Rational } from '../src/core/num/rational'
import { mulberry32, streamRng } from '../src/core/rng'
import { EXACT_BUDGET, HIST_BINS } from '../src/core/posterior/constants'
import { PosteriorError } from '../src/core/posterior/error'
import { buildModel, gibbsPosterior, maxRhat, splitProb, splitRhat, sweep, type GibbsState } from '../src/core/posterior/gibbs'
import { buildExact, exactStateCount } from '../src/core/posterior/mixture'
import { posteriorAt } from '../src/core/posterior/posterior'
import { PARAM_IDS, PRIOR_IDS } from '../src/core/posterior/priors'
import { mixMean, mixQuantile } from '../src/core/posterior/special'
import { sufficientStats } from '../src/core/posterior/stats'

// Gibbs (Rao-Blackwell) contre le posterior exact. Les jeux sont ceux de posterior.json (oracle Python) ; les
// tests lourds portent un delai explicite en troisieme argument (Vitest 4 : un nombre, pas un objet).

type Dataset = { name: string; hands: EstHand[] }
const fixture = JSON.parse(readFileSync(new URL('./fixtures/posterior.json', import.meta.url), 'utf-8')) as {
  datasets: Dataset[]
}

const TOL_MEAN = 0.02
const TOL_BOUND = 0.03

describe('Gibbs force contre le posterior exact (posterior.json)', () => {
  for (const prior of PRIOR_IDS) {
    it(`prior ${prior} : moyennes a 0,02 et bornes a 0,03 de l'exact sur chaque jeu`, () => {
      for (const d of fixture.datasets) {
        const stats = sufficientStats(countPatterns(d.hands))
        const exact = buildExact(stats, prior)
        const g = gibbsPosterior(stats, prior, 2026)
        for (const p of PARAM_IDS) {
          const me = exact.marginal(p)
          const mg = g.marginal(p)
          const dm = Math.abs(mixMean(mg) - mixMean(me))
          expect(dm, `${d.name} ${prior} moyenne ${p}`).toBeLessThanOrEqual(TOL_MEAN)
          for (const q of [0.025, 0.975]) {
            const dq = Math.abs(mixQuantile(mg, q) - mixQuantile(me, q))
            expect(dq, `${d.name} ${prior} quantile ${q} ${p}`).toBeLessThanOrEqual(TOL_BOUND)
          }
        }
      }
    }, 60_000)
  }
})

function nashHistory(n: number, seed = 2026) {
  return simulateHistory(nashP1(Rational.of(1, 6)), NASH_P2, n, streamRng(seed, 'history'))
}

describe('posteriorAt au-dela du budget', () => {
  it('600 mains sous Nash : methode gibbs, champs de Gibbs renseignes', () => {
    const counts = nashHistory(600).counts
    expect(exactStateCount(sufficientStats(counts))).toBeGreaterThanOrEqual(EXACT_BUDGET)
    const r = posteriorAt(counts, 'flat', 2026)
    expect(r.method).toBe('gibbs')
    expect(r.hands).toBe(600)
    expect(r.components).toBeNull()
    expect(r.chains).toBe(4)
    expect(r.iters).toBe(1200)
    expect(r.burn).toBe(200)
    for (const p of PARAM_IDS) {
      const { mean, lo, hi, width } = r.params[p]
      expect(Number.isFinite(mean) && Number.isFinite(lo) && Number.isFinite(hi)).toBe(true)
      expect(lo).toBeLessThanOrEqual(mean)
      expect(mean).toBeLessThanOrEqual(hi)
      expect(width).toBeCloseTo(hi - lo, 15)
    }
  }, 60_000)

  it('deux appels identiques rendent les memes nombres ; la graine change la chaine', () => {
    const counts = nashHistory(600).counts
    const a = posteriorAt(counts, 'spec', 7)
    const b = posteriorAt(counts, 'spec', 7)
    for (const p of PARAM_IDS) {
      expect(b.params[p].mean).toBe(a.params[p].mean)
      expect(b.params[p].lo).toBe(a.params[p].lo)
      expect(b.params[p].hi).toBe(a.params[p].hi)
    }
    const c = posteriorAt(counts, 'spec', 8)
    expect(PARAM_IDS.some((p) => c.params[p].mean !== a.params[p].mean)).toBe(true)
  }, 60_000)

  it('la methode ne depend que des comptes : exact sous le budget, gibbs au-dela, meme position, meme methode', () => {
    const counts = nashHistory(100).counts
    expect(posteriorAt(counts, 'flat', 1).method).toBe('exact')
    expect(posteriorAt(counts, 'flat', 999).method).toBe('exact')
  }, 60_000)
})

// --- Diagnostic, histogramme de dessin, garde NaN ----------------------------------------------------------

function profileHistory(p1: P1Cpd<Rational>, n: number, seed: number) {
  return simulateHistory(p1, NASH_P2, n, streamRng(seed, 'history'))
}

const r = (a: number, b: number) => Rational.of(a, b)
/** Un J1 "milieu" : moyennes de la loi `spec` (1/4, 1/2, 3/4). */
const MIDDLE: P1Cpd<Rational> = {
  bet: { V: r(1, 4), D: r(1, 2), R: r(3, 4) },
  call: { V: r(1, 4), D: r(1, 2), R: r(3, 4) },
}

describe('R-hat scinde', () => {
  it('quatre chaines i.i.d. de 1 000 uniformes : entre 0,99 et 1,02', () => {
    const rng = mulberry32(5)
    const chains = [0, 1, 2, 3].map(() => Float64Array.from({ length: 1000 }, () => rng.next()))
    const v = splitRhat(chains)
    expect(v).toBeGreaterThan(0.99)
    expect(v).toBeLessThan(1.02)
  })

  it('quatre chaines constantes a des niveaux differents : plus de 2', () => {
    const chains = [0.2, 0.4, 0.6, 0.8].map((x) => new Float64Array(1000).fill(x))
    expect(splitRhat(chains)).toBeGreaterThan(2)
  })

  it('quatre chaines qui derivent separement (marches decalees) : plus de 1,05', () => {
    const rng = mulberry32(9)
    const chains = [0, 1, 2, 3].map((k) => Float64Array.from({ length: 400 }, () => 0.2 * k + 0.05 * rng.next()))
    expect(splitRhat(chains)).toBeGreaterThan(1.05)
  })
})

describe('reglages retenus et reglage court (20 jeux simules, 300 mains, prior flat)', () => {
  it('4 x 1 200 dont 200 : R-hat maximal <= 1,05 dans chaque jeu ; 4 x 40 sans echauffement : > 1,05 dans la moitie des jeux', () => {
    let shortHigh = 0
    for (let i = 0; i < 20; i++) {
      const p1 = i % 2 === 0 ? MIDDLE : nashP1(Rational.of(1, 6))
      const stats = sufficientStats(profileHistory(p1, 300, 500 + i).counts)
      const kept = maxRhat(gibbsPosterior(stats, 'flat', 100 + i).rhat)
      expect(kept, `jeu ${i}`).toBeLessThanOrEqual(1.05)
      const short = maxRhat(gibbsPosterior(stats, 'flat', 100 + i, { iters: 40, burn: 0 }).rhat)
      if (short > 1.05) shortHigh += 1
    }
    expect(shortHigh).toBeGreaterThanOrEqual(10)
  }, 120_000)
})

describe('histogramme de dessin', () => {
  const stats = sufficientStats(profileHistory(MIDDLE, 300, 77).counts)
  const g = gibbsPosterior(stats, 'flat', 3)

  it('40 cases de largeur 1/40, densite normalisee, abscisses = bords', () => {
    for (const p of PARAM_IDS) {
      const h = g.histogram(p)
      expect(h.ys.length).toBe(HIST_BINS)
      expect(h.xs.length).toBe(HIST_BINS + 1)
      expect(h.xs[0]).toBe(0)
      expect(h.xs[HIST_BINS]).toBe(1)
      for (let i = 0; i < HIST_BINS; i++) expect(h.xs[i + 1]! - h.xs[i]!).toBeCloseTo(1 / HIST_BINS, 12)
      let area = 0
      for (const y of h.ys) area += y / HIST_BINS
      expect(Math.abs(area - 1), p).toBeLessThanOrEqual(1e-12)
    }
  })

  it('lo, hi et moyenne de posteriorAt viennent du melange Rao-Blackwell, pas des tirages ni de l histogramme', () => {
    const counts = nashHistory(600).counts
    const res = posteriorAt(counts, 'flat', 11)
    const direct = gibbsPosterior(sufficientStats(counts), 'flat', 11)
    let differs = false
    for (const p of PARAM_IDS) {
      const m = direct.marginal(p)
      expect(res.params[p].lo).toBe(mixQuantile(m, 0.025))
      expect(res.params[p].hi).toBe(mixQuantile(m, 0.975))
      expect(res.params[p].mean).toBe(mixMean(m))
      const raw = Float64Array.from(direct.draws[p]).sort((a, b) => a - b)
      if (raw[Math.floor(0.025 * raw.length)] !== res.params[p].lo) differs = true
    }
    expect(differs).toBe(true)
  }, 60_000)

  it('densite de posteriorAt en Gibbs : histogramme en marches, diag fini par parametre ; null en exact', () => {
    const res = posteriorAt(nashHistory(600).counts, 'flat', 11)
    expect(res.method).toBe('gibbs')
    for (const p of PARAM_IDS) {
      const d = res.params[p].density
      expect(d.steps).toBe(true)
      expect(d.ys.length).toBe(HIST_BINS)
      expect(d.xs.length).toBe(HIST_BINS + 1)
    }
    expect(res.diag).not.toBeNull()
    for (const p of PARAM_IDS) expect(Number.isFinite(res.diag![p]), p).toBe(true)
    const exact = posteriorAt(nashHistory(50).counts, 'flat', 11)
    expect(exact.method).toBe('exact')
    expect(exact.diag).toBeNull()
  }, 60_000)
})

describe('garde NaN (Pitfall 9)', () => {
  for (const [lu, lv] of [
    [0, 0],
    [Number.NaN, 1],
    [Number.POSITIVE_INFINITY, 1],
    [-1, 2],
  ] as const) {
    it(`splitProb(${lu}, ${lv}) leve PosteriorError bug`, () => {
      expect(() => splitProb(lu, lv)).toThrow(PosteriorError)
      try {
        splitProb(lu, lv)
      } catch (e) {
        expect((e as PosteriorError).kind).toBe('bug')
      }
    })
  }

  it('un balayage dont un parametre est NaN leve bug au lieu de propager un 0', () => {
    const model = buildModel(sufficientStats(nashHistory(40).counts), 'flat')
    const st: GibbsState = { th: [Number.NaN, 0.5, 0.5], ph: [0.5, 0.5, 0.5], m: [0, 0, 0], x: [0, 0, 0] }
    const rng = mulberry32(1)
    expect(() => sweep(model, st, rng)).toThrow(PosteriorError)
  })

  it('splitProb valide rend lu / (lu + lv)', () => {
    expect(splitProb(1, 3)).toBe(0.25)
    expect(splitProb(0, 2)).toBe(0)
  })
})
