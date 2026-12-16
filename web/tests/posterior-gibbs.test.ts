import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { NASH_P2, nashP1 } from '../src/core/kuhn/network'
import { simulateHistory } from '../src/core/learn/history'
import { countPatterns, type EstHand } from '../src/core/learn/patterns'
import { Rational } from '../src/core/num/rational'
import { streamRng } from '../src/core/rng'
import { EXACT_BUDGET } from '../src/core/posterior/constants'
import { gibbsPosterior } from '../src/core/posterior/gibbs'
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
