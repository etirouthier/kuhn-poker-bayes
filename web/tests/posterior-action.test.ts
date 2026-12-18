import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { actionValues } from '../src/core/kuhn/calculator'
import { CARDS, NASH_P2, kuhnNetwork, legalA2, type Card, type P1Cpd } from '../src/core/kuhn/network'
import type { A1 } from '../src/core/kuhn/calculator'
import type { A2 } from '../src/core/kuhn/payoff'
import { countPatterns, type EstHand } from '../src/core/learn/patterns'
import { toNumberCpd } from '../src/core/match/script'
import { FloatField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { mulberry32, drawRng } from '../src/core/rng'
import {
  actionValuesAt,
  constantValue,
  entriesFromDraws,
  isConstantAction,
  valueOf,
  type ActionValueEntry,
} from '../src/core/posterior/actionValue'
import { EV_DRAWS, EV_GIBBS_BURN, EV_GIBBS_ITERS } from '../src/core/posterior/constants'
import { gibbsPosterior } from '../src/core/posterior/gibbs'
import { buildExact } from '../src/core/posterior/mixture'
import { drawJ1, observe, stageOneScripts } from '../src/core/posterior/session'
import { sufficientStats, toEstHand } from '../src/core/posterior/stats'

// Valeur d'une action de J2 sous le posterior (D-18, LIVE-06) : forme close contre le calculateur du module 1,
// sept constantes exactes sans tirage, ordre de `legalA2`, determinisme et methode.
const A1S: A1[] = ['mise', 'check']
const SITUATIONS: { c2: Card; a1: A1 }[] = CARDS.flatMap((c2) => A1S.map((a1) => ({ c2, a1 })))

function randomCpd(rng: { next(): number }): P1Cpd<number> {
  const bet = { V: rng.next(), D: rng.next(), R: rng.next() }
  const call = { V: rng.next(), D: rng.next(), R: rng.next() }
  return { bet, call }
}

/** Counts of the first n hands of stage 1 (J1 drawn from the generation law, J2 Nash), as the learner sees them. */
function stageOneCounts(seed: number, n: number): ReturnType<typeof countPatterns> {
  const p1 = drawJ1(seed)
  const p2 = toNumberCpd(NASH_P2)
  const hands: EstHand[] = stageOneScripts(seed, n).map((s) => toEstHand(observe(p1, p2, s).observed))
  return countPatterns(hands)
}

const NO_HAND = countPatterns([])

describe('valueOf : forme close contre le calculateur du module 1', () => {
  it('egale actionValues a 1e-12 sur 40 CPD x 6 situations x 2 actions', { timeout: 60_000 }, () => {
    const rng = mulberry32(20260616)
    let compared = 0
    for (let k = 0; k < 40; k++) {
      const cpd = randomCpd(rng)
      const net = kuhnNetwork(FloatField, cpd, toNumberCpd(NASH_P2))
      for (const { c2, a1 } of SITUATIONS) {
        const ref = actionValues(FloatField, net, c2, a1)
        if (!ref.ok) throw new Error('CPD aleatoire impossible')
        expect(ref.values.map((v) => v.action)).toEqual([...legalA2(a1)])
        for (const v of ref.values) {
          const got = valueOf(c2, a1, v.action, cpd.bet, cpd.call)
          expect(Math.abs(got - v.ev), `${c2} ${a1} ${v.action}`).toBeLessThanOrEqual(1e-12)
          compared += 1
        }
      }
    }
    expect(compared).toBe(40 * 6 * 2)
  })

  it('rend les 7 constantes de Pitfall 3 pour toute CPD, en entiers exacts', () => {
    const expected: [Card, A1, A2, number][] = [
      ['V', 'mise', 'suit', -2],
      ['V', 'mise', 'couche', -1],
      ['D', 'mise', 'couche', -1],
      ['R', 'mise', 'suit', 2],
      ['R', 'mise', 'couche', -1],
      ['V', 'check', 'check', -1],
      ['R', 'check', 'check', 1],
    ]
    const found: string[] = []
    for (const { c2, a1 } of SITUATIONS) {
      for (const a2 of legalA2(a1) as readonly A2[]) if (isConstantAction(c2, a1, a2)) found.push(`${c2}${a1}${a2}`)
    }
    expect(found.sort()).toEqual(expected.map(([c2, a1, a2]) => `${c2}${a1}${a2}`).sort())
    const rng = mulberry32(7)
    for (const [c2, a1, a2, value] of expected) {
      expect(constantValue(c2, a1, a2).eq(Rational.of(value))).toBe(true)
      for (let k = 0; k < 5; k++) {
        const cpd = randomCpd(rng)
        expect(valueOf(c2, a1, a2, cpd.bet, cpd.call)).toBe(value)
      }
    }
  })

  it('refuse une valeur non constante comme constante, et une somme de poids nulle', () => {
    expect(() => constantValue('D', 'mise', 'suit')).toThrow(RangeError)
    const zero = { V: 0, D: 0, R: 0 }
    expect(() => valueOf('D', 'mise', 'suit', zero, zero)).toThrow(/somme/)
    const one = { V: 1, D: 1, R: 1 }
    expect(() => valueOf('D', 'check', 'check', one, one)).toThrow(/somme/)
  })
})

describe('actionValuesAt : constantes exactes et tirages sous le posterior', () => {
  it('a zero main, (D, mise) : couche constante -1 et suit tiree, lo <= mean <= hi', { timeout: 60_000 }, () => {
    const [suit, couche] = actionValuesAt(NO_HAND, 'spec', 1, 'D', 'mise') as [ActionValueEntry, ActionValueEntry]
    expect(suit.action).toBe('suit')
    expect(couche).toMatchObject({ action: 'couche', kind: 'constant' })
    if (couche.kind !== 'constant') throw new Error('couche attendue constante')
    expect(couche.value.eq(Rational.of(-1))).toBe(true)
    if (suit.kind !== 'posterior') throw new Error('suit attendue tiree')
    expect(suit.method).toBe('sampled')
    expect(suit.lo).toBeLessThanOrEqual(suit.mean)
    expect(suit.mean).toBeLessThanOrEqual(suit.hi)
    expect(suit.lo).toBeGreaterThanOrEqual(-2)
    expect(suit.hi).toBeLessThanOrEqual(2)
  })

  it('(V, mise) : deux constantes, aucun tirage (des effectifs invalides ne sont meme pas lus)', () => {
    const entries = actionValuesAt([1, 2, 3], 'spec', 1, 'V', 'mise')
    expect(entries.map((e) => e.kind)).toEqual(['constant', 'constant'])
    expect(entries.map((e) => e.action)).toEqual(['suit', 'couche'])
    // Ce qui tire lit les effectifs : la meme entree invalide est refusee pour (D, mise).
    expect(() => actionValuesAt([1, 2, 3], 'spec', 1, 'D', 'mise')).toThrow(RangeError)
  })

  it('suit l ordre de legalA2 dans les six situations, sans tri par valeur', { timeout: 60_000 }, () => {
    const counts = stageOneCounts(5, 40)
    const orders: string[] = []
    for (const { c2, a1 } of SITUATIONS) {
      const entries = actionValuesAt(counts, 'spec', 5, c2, a1)
      expect(entries.map((e) => e.action)).toEqual([...legalA2(a1)])
      const value = (e: ActionValueEntry): number => (e.kind === 'constant' ? e.value.toNumber() : e.mean)
      orders.push(value(entries[0]!) <= value(entries[1]!) ? 'croissant' : 'decroissant')
    }
    // (R, mise) : suit +2 avant couche -1, un ordre decroissant que le moteur garde tel quel.
    const rMise = actionValuesAt(counts, 'spec', 5, 'R', 'mise')
    expect(rMise.map((e) => (e.kind === 'constant' ? e.value.toNumber() : NaN))).toEqual([2, -1])
    expect(new Set(orders)).toEqual(new Set(['croissant', 'decroissant']))
  })

  it('deux valeurs egales restent deux entrees distinctes, sans marque', () => {
    // (V, mise) : deux constantes distinctes ; deux entrees et aucune autre cle que celles du contrat.
    const entries = actionValuesAt(NO_HAND, 'spec', 3, 'V', 'mise')
    expect(entries).toHaveLength(2)
    for (const e of entries) expect(Object.keys(e).sort()).toEqual(['action', 'kind', 'value'])
  })

  it('est deterministe pour (graine, comptes, prior, situation)', { timeout: 60_000 }, () => {
    const counts = stageOneCounts(11, 60)
    for (const { c2, a1 } of SITUATIONS) {
      const a = actionValuesAt(counts, 'spec', 11, c2, a1)
      const b = actionValuesAt(counts, 'spec', 11, c2, a1)
      expect(b).toEqual(a)
    }
    const other = actionValuesAt(counts, 'spec', 12, 'D', 'check')
    expect(other).not.toEqual(actionValuesAt(counts, 'spec', 11, 'D', 'check'))
  })

  it('calcule les deux actions d une decision sur les memes tirages', { timeout: 60_000 }, () => {
    const counts = stageOneCounts(21, 80)
    const stats = sufficientStats(counts)
    const draws = buildExact(stats, 'spec').sample(EV_DRAWS, drawRng(21, 8, 0))
    const entries = actionValuesAt(counts, 'spec', 21, 'D', 'check')
    const theta = { V: 0, D: 0, R: 0 }
    const phi = { V: 0, D: 0, R: 0 }
    for (const e of entries) {
      if (e.kind !== 'posterior') throw new Error('deux actions tirees attendues')
      let sum = 0
      let below = 0
      for (let i = 0; i < EV_DRAWS; i++) {
        for (const c of CARDS) {
          theta[c] = draws[`theta_${c}`][i]!
          phi[c] = draws[`phi_${c}`][i]!
        }
        const v = valueOf('D', 'check', e.action, theta, phi)
        sum += v
        if (v < e.lo) below += 1
      }
      expect(Math.abs(sum / EV_DRAWS - e.mean)).toBeLessThanOrEqual(1e-12)
      // 2,5 % des tirages sont sous la borne basse (a un tirage pres).
      expect(Math.abs(below / EV_DRAWS - 0.025)).toBeLessThanOrEqual(2 / EV_DRAWS)
    }
  })
})

describe('actionValuesAt : methode', () => {
  it('au-dela du budget (600 mains sous Nash), la methode est gibbs', { timeout: 60_000 }, () => {
    const counts = stageOneCounts(3, 600)
    const entries = actionValuesAt(counts, 'spec', 3, 'D', 'check')
    expect(entries.map((e) => (e.kind === 'posterior' ? e.method : 'constante'))).toEqual(['gibbs', 'gibbs'])
    for (const e of entries) {
      if (e.kind !== 'posterior') throw new Error('tire attendu')
      expect(e.lo).toBeLessThanOrEqual(e.mean)
      expect(e.mean).toBeLessThanOrEqual(e.hi)
    }
  })

  it('Gibbs force et tirages exacts different de moins de 0,03 sur un jeu de la fixture', { timeout: 60_000 }, () => {
    const fixture = JSON.parse(readFileSync(new URL('./fixtures/posterior.json', import.meta.url), 'utf-8')) as {
      datasets: { name: string; hands: EstHand[] }[]
    }
    const dataset = fixture.datasets.find((d) => d.name === 'nash_s3_n40')
    if (dataset === undefined) throw new Error('jeu nash_s3_n40 absent de la fixture')
    const counts = countPatterns(dataset.hands)
    const stats = sufficientStats(counts)
    for (const { c2, a1 } of [
      { c2: 'D' as Card, a1: 'check' as A1 },
      { c2: 'D' as Card, a1: 'mise' as A1 },
      { c2: 'V' as Card, a1: 'check' as A1 },
    ]) {
      const sampled = actionValuesAt(counts, 'spec', 4, c2, a1)
      const g = gibbsPosterior(stats, 'spec', 4, { lane0: 4, iters: EV_GIBBS_ITERS, burn: EV_GIBBS_BURN })
      const gibbs = entriesFromDraws(g.draws, c2, a1, 'gibbs')
      expect(gibbs.map((e) => e.action)).toEqual(sampled.map((e) => e.action))
      sampled.forEach((s, i) => {
        const t = gibbs[i]!
        if (s.kind === 'constant') {
          expect(t.kind).toBe('constant')
          return
        }
        if (t.kind !== 'posterior') throw new Error('tire attendu')
        expect(s.method).toBe('sampled')
        expect(t.method).toBe('gibbs')
        for (const key of ['mean', 'lo', 'hi'] as const) {
          expect(Math.abs(s[key] - t[key]), `${c2} ${a1} ${s.action} ${key}`).toBeLessThan(0.03)
        }
      })
    }
  })
})
