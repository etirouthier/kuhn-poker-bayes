import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { CARDS, NASH_P2, kuhnNetwork, type Card } from '../src/core/kuhn/network'
import { actionValues, bayesTable, bestResponse, type A1 } from '../src/core/kuhn/calculator'
import { gameValue } from '../src/core/kuhn/payoff'

type Cpd = Record<Card, string>
type FixtureRow = { card: string; prior: string; likelihood: string; product: string; posterior: string }
type FixtureCase = {
  profile: string
  c2: Card
  a1: A1
  impossible: boolean
  table: { rows: FixtureRow[]; total: string } | null
  actions:
    | {
        action: string
        ev: string
        terms: {
          card: string
          posterior: string
          value: string
          branches: { path: string[]; prob: string; gain: number }[]
        }[]
      }[]
    | null
  best: { actions: string[]; tie: boolean; margin: string } | null
}

const fixture = JSON.parse(readFileSync(new URL('./fixtures/calculator.json', import.meta.url), 'utf-8')) as {
  schema: number
  profiles: { name: string; p1: { bet: Cpd; call: Cpd } }[]
  cases: FixtureCase[]
  values: { profile: string; nash_j2: string }[]
}

const parseCpd = (c: Cpd) => ({ V: Rational.parse(c.V), D: Rational.parse(c.D), R: Rational.parse(c.R) })

describe('golden calculator : table de Bayes TS contre la reference Python', () => {
  it('lit 11 profils et 66 situations (une fixture tronquee ne passe pas)', () => {
    expect(fixture.schema).toBe(1)
    expect(fixture.profiles).toHaveLength(11)
    expect(fixture.cases).toHaveLength(66)
    expect(fixture.cases.filter((c) => c.impossible).length).toBeGreaterThanOrEqual(5)
  })

  let compared = 0
  let comparedDecisions = 0

  /** Esperances, branches, ex aequo et ecart contre la fixture (INF-02, D-12, D-13). */
  function checkDecision(net: ReturnType<typeof kuhnNetwork<Rational>>, cas: FixtureCase): void {
    comparedDecisions += 1
    const av = actionValues(RationalField, net, cas.c2, cas.a1)
    expect(av.ok).toBe(!cas.impossible)
    if (cas.actions === null) {
      expect(av.ok).toBe(false)
      if (!av.ok) expect(av.impossible).toBe(true)
      expect(cas.best).toBeNull()
      return
    }
    expect(av.ok).toBe(true)
    if (!av.ok) return
    expect(
      av.values.map((v) => ({
        action: v.action,
        ev: v.ev.toString(),
        terms: v.terms.map((t) => ({
          card: t.card,
          posterior: t.posterior.toString(),
          value: t.value.toString(),
          branches: t.branches.map((b) => ({ path: b.path, prob: b.prob.toString(), gain: b.gain })),
        })),
      })),
    ).toEqual(cas.actions)
    const best = bestResponse(av.values)
    expect({ actions: best.actions, tie: best.tie, margin: best.margin.toString() }).toEqual(cas.best)
  }
  for (const profile of fixture.profiles) {
    describe(profile.name, () => {
      const net = kuhnNetwork(
        RationalField,
        { bet: parseCpd(profile.p1.bet), call: parseCpd(profile.p1.call) },
        NASH_P2,
      )
      for (const cas of fixture.cases.filter((c) => c.profile === profile.name)) {
        it(`${cas.c2} / ${cas.a1}`, () => {
          const r = bayesTable(net, cas.c2, cas.a1)
          compared += 1
          checkDecision(net, cas)
          expect(r.ok).toBe(!cas.impossible)
          if (cas.table === null) {
            // D-05 : observation impossible, aucune loi de repli
            expect(r.ok).toBe(false)
            if (!r.ok) {
              expect(r.impossible).toBe(true)
              expect(r.total.toString()).toBe('0')
              expect(r.rows.every((row) => row.product.isZero())).toBe(true)
              for (const row of r.rows) expect('posterior' in row).toBe(false)
            }
            return
          }
          expect(r.ok).toBe(true)
          if (!r.ok) return
          expect(r.total.toString()).toBe(cas.table.total)
          expect(
            r.rows.map((row) => ({
              card: row.card,
              prior: row.prior.toString(),
              likelihood: row.likelihood.toString(),
              product: row.product.toString(),
              posterior: row.posterior.toString(),
            })),
          ).toEqual(cas.table.rows)
        })
      }
    })
  }

  it('a compare les 66 situations', () => {
    expect(compared).toBe(66)
    expect(comparedDecisions).toBe(66)
    expect(CARDS).toHaveLength(3)
  })

  it('Nash alpha = 1/6 : meilleure action et ecart des situations de reference', () => {
    const net = kuhnNetwork(
      RationalField,
      { bet: parseCpd(fixture.profiles[2].p1.bet), call: parseCpd(fixture.profiles[2].p1.call) },
      NASH_P2,
    )
    const best = (c2: Card, a1: A1) => {
      const av = actionValues(RationalField, net, c2, a1)
      if (!av.ok) throw new Error('observation impossible')
      const b = bestResponse(av.values)
      return { actions: b.actions, tie: b.tie, margin: b.margin.toString() }
    }
    expect(best('V', 'mise')).toEqual({ actions: ['couche'], tie: false, margin: '1' })
    expect(best('D', 'mise')).toEqual({ actions: ['suit', 'couche'], tie: true, margin: '0' })
    expect(best('R', 'check')).toEqual({ actions: ['mise'], tie: false, margin: '3/11' })
    const third = fixture.profiles.find((p) => p.name === 'nash_alpha_1_3')
    if (third === undefined) throw new Error('profil nash_alpha_1_3 absent')
    const net3 = kuhnNetwork(
      RationalField,
      { bet: parseCpd(third.p1.bet), call: parseCpd(third.p1.call) },
      NASH_P2,
    )
    const av = actionValues(RationalField, net3, 'D', 'check')
    if (!av.ok) throw new Error('observation impossible')
    expect(bestResponse(av.values).tie).toBe(true)
  })

  it('la valeur de J2 Nash contre chaque profil egale nash_j2 de la fixture (11 profils)', () => {
    expect(fixture.values).toHaveLength(11)
    for (const profile of fixture.profiles) {
      const net = kuhnNetwork(
        RationalField,
        { bet: parseCpd(profile.p1.bet), call: parseCpd(profile.p1.call) },
        NASH_P2,
      )
      const expected = fixture.values.find((v) => v.profile === profile.name)
      expect(expected, profile.name).toBeDefined()
      expect(gameValue(RationalField, net).toString(), profile.name).toBe(expected?.nash_j2)
    }
    expect(fixture.values.find((v) => v.profile === 'collant')?.nash_j2).toBe('11/108')
  })
})
