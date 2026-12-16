import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { A1 } from '../src/core/kuhn/calculator'
import type { Card } from '../src/core/kuhn/network'
import type { A2 } from '../src/core/kuhn/payoff'
import { countPatterns, type EstHand } from '../src/core/learn/patterns'
import { Rational } from '../src/core/num/rational'
import { drawRng } from '../src/core/rng'
import { actionValuesAt, valueOf } from '../src/core/posterior/actionValue'
import { EV_DRAWS } from '../src/core/posterior/constants'
import { buildExact } from '../src/core/posterior/mixture'
import type { PriorId } from '../src/core/posterior/priors'
import { sufficientStats } from '../src/core/posterior/stats'

// Concordance de la valeur d'une action (D-18, LIVE-06) avec la reference Python (kuhn_bayes/decision.py) par la
// fixture posterior.json, section action_values. A CPD fixe : exactement (1e-14). Sous le posterior : les deux
// cotes sont Monte-Carlo avec des generateurs differents, donc jamais une comparaison bit a bit : l'ecart de
// moyenne est borne par 4 erreurs types, la CDF empirique TS aux quantiles Python par 4 erreurs types de
// proportion.
type FixedRecord = {
  name: string
  cpd: { bet: Record<Card, string>; call: Record<Card, string> }
  values: { a1: A1; a2: A2; c2: Card; value: string }[]
}
type PosteriorRecord = {
  dataset: string
  prior: PriorId
  c2: Card
  a1: A1
  a2: A2
  n: number
  seed: number
  mean: number
  q025: number
  q975: number
  stderr: number
}
type Dataset = { name: string; hands: EstHand[] }

const fixture = JSON.parse(readFileSync(new URL('./fixtures/posterior.json', import.meta.url), 'utf-8')) as {
  action_values: { fixed: FixedRecord[]; posterior: PosteriorRecord[] }
  datasets: Dataset[]
}

const TOL_FIXED = 1e-14
const SIGMAS = 4

function cpdNumbers(t: Record<Card, string>): Record<Card, number> {
  return { V: Rational.parse(t.V).toNumber(), D: Rational.parse(t.D).toNumber(), R: Rational.parse(t.R).toNumber() }
}

describe('golden action_values : CPD fixes, exact a 1e-14', () => {
  it('lit les CPD de la fixture (une fixture tronquee ne passe pas)', () => {
    expect(fixture.action_values.fixed.length).toBeGreaterThanOrEqual(2)
    for (const rec of fixture.action_values.fixed) expect(rec.values).toHaveLength(12)
  })

  it('valueOf egale chaque fraction de la fixture a 1e-14', () => {
    let compared = 0
    for (const rec of fixture.action_values.fixed) {
      const theta = cpdNumbers(rec.cpd.bet)
      const phi = cpdNumbers(rec.cpd.call)
      for (const v of rec.values) {
        const expected = Rational.parse(v.value).toNumber()
        const got = valueOf(v.c2, v.a1, v.a2, theta, phi)
        expect(Math.abs(got - expected), `${rec.name} ${v.c2} ${v.a1} ${v.a2} : ${got} contre ${expected}`).toBeLessThanOrEqual(TOL_FIXED)
        compared += 1
      }
    }
    expect(compared).toBe(fixture.action_values.fixed.length * 12)
  })
})

describe('golden action_values : sous le posterior, concordance statistique avec Python', () => {
  const records = fixture.action_values.posterior

  it('lit au moins 2 enregistrements Monte-Carlo', () => {
    expect(records.length).toBeGreaterThanOrEqual(2)
  })

  it('moyenne a 4 erreurs types et CDF empirique aux quantiles Python a 4 erreurs types de proportion', { timeout: 60_000 }, () => {
    let read = 0
    for (const rec of records) {
      const dataset = fixture.datasets.find((d) => d.name === rec.dataset)
      if (dataset === undefined) throw new Error(`jeu ${rec.dataset} absent de la fixture`)
      const counts = countPatterns(dataset.hands)
      const label = `${rec.dataset} ${rec.prior} ${rec.c2} ${rec.a1} ${rec.a2}`
      const seed = rec.seed

      const entry = actionValuesAt(counts, rec.prior, seed, rec.c2, rec.a1).find((e) => e.action === rec.a2)
      if (entry === undefined || entry.kind !== 'posterior') throw new Error(`${label} : valeur tiree attendue`)
      expect(entry.method, label).toBe('sampled')

      // Les memes tirages que `actionValuesAt` : sigma de TS et CDF empirique sont recalcules ici.
      const draws = buildExact(sufficientStats(counts), rec.prior).sample(EV_DRAWS, drawRng(seed, 8, 0))
      const theta = { V: 0, D: 0, R: 0 }
      const phi = { V: 0, D: 0, R: 0 }
      const values = new Float64Array(EV_DRAWS)
      let sum = 0
      for (let i = 0; i < EV_DRAWS; i++) {
        for (const c of ['V', 'D', 'R'] as const) {
          theta[c] = draws[`theta_${c}`][i]!
          phi[c] = draws[`phi_${c}`][i]!
        }
        values[i] = valueOf(rec.c2, rec.a1, rec.a2, theta, phi)
        sum += values[i]!
      }
      const meanTs = sum / EV_DRAWS
      let ss = 0
      for (const v of values) ss += (v - meanTs) ** 2
      const varTs = ss / (EV_DRAWS - 1)
      expect(Math.abs(meanTs - entry.mean), `${label} : moyenne de actionValuesAt`).toBeLessThanOrEqual(1e-12)

      const bound = SIGMAS * Math.sqrt(rec.stderr ** 2 + varTs / EV_DRAWS)
      expect(Math.abs(entry.mean - rec.mean), `${label} : moyenne TS ${entry.mean} contre Python ${rec.mean} (borne ${bound})`).toBeLessThanOrEqual(bound)

      for (const [q, cut] of [
        [0.025, rec.q025],
        [0.975, rec.q975],
      ] as const) {
        let below = 0
        for (const v of values) if (v < cut) below += 1
        const empirical = below / EV_DRAWS
        const tol = SIGMAS * Math.sqrt(q * (1 - q) * (1 / EV_DRAWS + 1 / rec.n))
        expect(Math.abs(empirical - q), `${label} : CDF TS au quantile Python ${cut} = ${empirical} (attendu ${q} +- ${tol})`).toBeLessThanOrEqual(tol)
      }
      read += 1
    }
    expect(read).toBe(records.length)
  })
})
