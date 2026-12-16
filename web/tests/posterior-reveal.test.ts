import { describe, expect, it } from 'vitest'
import type { P1Cpd } from '../src/core/kuhn/network'
import type { ParamName } from '../src/core/match/prepared'
import { posteriorAt } from '../src/core/posterior/posterior'
import { PARAM_IDS } from '../src/core/posterior/priors'
import { inside, insideSince, revealSummary, truthOf, type IntervalPoint } from '../src/core/posterior/reveal'
import { DEFAULT_SEED } from '../src/core/rng'

// Revelation de J1 (D-03) : le verdict « dans l'intervalle » est decide par le moteur, bornes incluses, et « depuis la main k »
// ne se dit que si la vraie valeur est restee dans l'intervalle a chaque main de k jusqu'a la derniere.

describe('inside : bornes incluses', () => {
  it('la vraie valeur posee sur une borne est dans l\'intervalle', () => {
    expect(inside(0.2, 0.5, 0.2)).toBe(true)
    expect(inside(0.2, 0.5, 0.5)).toBe(true)
    expect(inside(0.2, 0.5, 0.35)).toBe(true)
  })

  it('une valeur juste au-dela d\'une borne est dehors', () => {
    expect(inside(0.2, 0.5, 0.5000001)).toBe(false)
    expect(inside(0.2, 0.5, 0.1999999)).toBe(false)
  })

  it('un intervalle qui laisse de cote 0 ou 1 : 0 et 1 sont dehors', () => {
    expect(inside(0.01, 0.99, 0)).toBe(false)
    expect(inside(0.01, 0.99, 1)).toBe(false)
  })
})

/** Serie qui contient la verite 0,4 aux mains `from` a `to` seulement. */
function series(count: number, contains: (k: number) => boolean): IntervalPoint[] {
  return Array.from({ length: count }, (_, k) => (contains(k) ? { k, lo: 0.3, hi: 0.5 } : { k, lo: 0.6, hi: 0.9 }))
}

describe('insideSince : depuis quelle main la verite reste dans l\'intervalle', () => {
  it('dedans aux mains 3 a 9, dehors a la main 2 : rend 3', () => {
    expect(insideSince(series(10, (k) => k >= 3), 0.4)).toBe(3)
  })

  it('dehors a la derniere main : null, meme si elle y a ete avant', () => {
    expect(insideSince(series(10, (k) => k < 9), 0.4)).toBeNull()
  })

  it('dedans a toutes les mains : la main 0', () => {
    expect(insideSince(series(10, () => true), 0.4)).toBe(0)
  })

  it('une sortie au milieu coupe la serie : seule la derniere suite de mains dedans compte', () => {
    expect(insideSince(series(10, (k) => k < 4 || k >= 7), 0.4)).toBe(7)
  })

  it('une serie vide ne dit rien', () => {
    expect(insideSince([], 0.4)).toBeNull()
  })
})

const truth: P1Cpd<number> = {
  bet: { V: 0.1, D: 0.2, R: 0.9 },
  call: { V: 0.3, D: 0.5, R: 0.8 },
}

describe('truthOf : la vraie valeur d\'un parametre', () => {
  it('theta est bet, phi est call, par carte', () => {
    const expected: Record<ParamName, number> = {
      theta_V: 0.1, theta_D: 0.2, theta_R: 0.9, phi_V: 0.3, phi_D: 0.5, phi_R: 0.8,
    }
    for (const id of PARAM_IDS) expect(truthOf(truth, id)).toBe(expected[id])
  })
})

describe('revealSummary : six verdicts et leur compte', () => {
  const result = posteriorAt(new Array<number>(60).fill(0), 'spec', DEFAULT_SEED)

  it('compte les parametres dans l\'intervalle du posterior donne (0 a 6)', () => {
    const inAll: P1Cpd<number> = {
      bet: { V: result.params.theta_V.mean, D: result.params.theta_D.mean, R: result.params.theta_R.mean },
      call: { V: result.params.phi_V.mean, D: result.params.phi_D.mean, R: result.params.phi_R.mean },
    }
    const all = revealSummary(result, inAll)
    expect(all.count).toBe(6)
    for (const id of PARAM_IDS) expect(all.params[id].inside).toBe(true)

    const outAll: P1Cpd<number> = {
      bet: { V: -1, D: -1, R: -1 },
      call: { V: 2, D: 2, R: 2 },
    }
    const none = revealSummary(result, outAll)
    expect(none.count).toBe(0)
    for (const id of PARAM_IDS) expect(none.params[id].inside).toBe(false)
  })

  it('les bornes et la vraie valeur sont celles du moteur et de J1', () => {
    const summary = revealSummary(result, truth)
    for (const id of PARAM_IDS) {
      expect(summary.params[id].truth).toBe(truthOf(truth, id))
      expect(summary.params[id].lo).toBe(result.params[id].lo)
      expect(summary.params[id].hi).toBe(result.params[id].hi)
      expect(summary.params[id].inside).toBe(inside(result.params[id].lo, result.params[id].hi, truthOf(truth, id)))
    }
    expect(summary.count).toBe(PARAM_IDS.filter((id) => summary.params[id].inside).length)
  })

  it('un parametre pose exactement sur une borne compte comme dedans', () => {
    const edge: P1Cpd<number> = {
      bet: { V: result.params.theta_V.lo, D: result.params.theta_D.hi, R: -1 },
      call: { V: -1, D: -1, R: -1 },
    }
    const summary = revealSummary(result, edge)
    expect(summary.params.theta_V.inside).toBe(true)
    expect(summary.params.theta_D.inside).toBe(true)
    expect(summary.count).toBe(2)
  })

  it('since vient de la serie ; sans serie, jamais « depuis la main 0 » par defaut', () => {
    const withSeries = revealSummary(result, truth, () => series(5, () => true).map((p) => ({ ...p, lo: 0, hi: 1 })))
    for (const id of PARAM_IDS) expect(withSeries.params[id].since).toBe(0)
    const without = revealSummary(result, truth)
    for (const id of PARAM_IDS) expect(without.params[id].since).toBeNull()
  })
})
