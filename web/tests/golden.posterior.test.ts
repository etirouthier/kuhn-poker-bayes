import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { countPatterns, type EstHand } from '../src/core/learn/patterns'
import { Rational } from '../src/core/num/rational'
import { buildExact } from '../src/core/posterior/mixture'
import { PARAM_IDS, PRIOR_IDS, type PriorId } from '../src/core/posterior/priors'
import { posteriorAt } from '../src/core/posterior/posterior'
import { mixCdf } from '../src/core/posterior/special'
import { sufficientStats } from '../src/core/posterior/stats'
import type { ParamName } from '../src/core/match/prepared'

// Concordance du moteur exact (TypeScript) avec l'oracle Python (kuhn_bayes/posterior.py), par la fixture
// posterior.json : meme nombre de composantes agregees, memes moyennes exactes. Les mains lues sont celles de
// la fixture ; `c1: null` marque une main cachee.
type Rec = {
  components: { aggregated: number; unaggregated: number }
  mean: Record<ParamName, string>
  cdf_half: Record<ParamName, string>
  q025: Record<ParamName, number>
  q975: Record<ParamName, number>
}
type Dataset = { name: string; hands: EstHand[]; records: Record<PriorId, Rec> }

const fixture = JSON.parse(readFileSync(new URL('./fixtures/posterior.json', import.meta.url), 'utf-8')) as {
  schema: number
  datasets: Dataset[]
}

const TOL = 1e-12

let compared = 0

describe('golden posterior : moteur exact contre posterior.json (REF-04, LIVE-04)', () => {
  it('lit les jeux de la fixture (une fixture tronquee ne passe pas)', () => {
    expect(fixture.schema).toBe(1)
    expect(fixture.datasets.length).toBeGreaterThanOrEqual(6)
    for (const d of fixture.datasets) {
      expect(Object.keys(d.records).sort()).toEqual([...PRIOR_IDS].sort())
    }
  })

  for (const prior of PRIOR_IDS) {
    it(`prior ${prior} : composantes et moyennes de chaque jeu`, () => {
      for (const d of fixture.datasets) {
        const result = posteriorAt(countPatterns(d.hands), prior, 0)
        const rec = d.records[prior]
        expect(result.method, d.name).toBe('exact')
        expect(result.hands, `${d.name} mains`).toBe(d.hands.length)
        expect(result.components, `${d.name} composantes`).toBe(rec.components.aggregated)
        for (const p of PARAM_IDS) {
          const expected = Rational.parse(rec.mean[p]).toNumber()
          const actual = result.params[p].mean
          expect(Math.abs(actual - expected), `${d.name} ${prior} moyenne ${p} : ${actual} contre ${expected}`).toBeLessThanOrEqual(TOL)
          compared += 1
        }
      }
    })
  }

  it('a compare toutes les moyennes (3 priors x 6 parametres x jeux)', () => {
    expect(compared).toBe(PRIOR_IDS.length * PARAM_IDS.length * fixture.datasets.length)
  })

  // CDF en 1/2 (exacte cote Python) et quantiles a queues egales 2,5 % et 97,5 % (bissection flottante).
  let tails = 0
  for (const prior of PRIOR_IDS) {
    it(`prior ${prior} : CDF en 1/2 et quantiles q025, q975 de chaque jeu`, () => {
      for (const d of fixture.datasets) {
        const counts = countPatterns(d.hands)
        const result = posteriorAt(counts, prior, 0)
        const exact = buildExact(sufficientStats(counts), prior)
        const rec = d.records[prior]
        for (const p of PARAM_IDS) {
          const cdf = mixCdf(exact.marginal(p), 0.5)
          const expectedCdf = Rational.parse(rec.cdf_half[p]).toNumber()
          expect(Math.abs(cdf - expectedCdf), `${d.name} ${prior} CDF(1/2) ${p} : ${cdf} contre ${expectedCdf}`).toBeLessThanOrEqual(TOL)
          const { lo, hi } = result.params[p]
          expect(Math.abs(lo - rec.q025[p]), `${d.name} ${prior} q025 ${p} : ${lo} contre ${rec.q025[p]}`).toBeLessThanOrEqual(TOL)
          expect(Math.abs(hi - rec.q975[p]), `${d.name} ${prior} q975 ${p} : ${hi} contre ${rec.q975[p]}`).toBeLessThanOrEqual(TOL)
          tails += 1
        }
      }
    })
  }

  it('a compare toutes les CDF et tous les quantiles', () => {
    expect(tails).toBe(PRIOR_IDS.length * PARAM_IDS.length * fixture.datasets.length)
  })
})
