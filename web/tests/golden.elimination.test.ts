import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { CARDS, kuhnNetwork, type Card } from '../src/core/kuhn/network'
import { bayesTable, type A1 } from '../src/core/kuhn/calculator'
import { eliminationTrace } from '../src/core/kuhn/elimination'

type Cpd = Record<Card, string>
type Situation = {
  profile: string
  c2: Card
  a1: A1
  z: string
  masses: Record<Card, string>
  posterior: Record<Card, string> | null
}

const fixture = JSON.parse(readFileSync(new URL('./fixtures/elimination.json', import.meta.url), 'utf-8')) as {
  schema: number
  p2: { call: Cpd; bet: Cpd }
  profiles: { name: string; p1: { bet: Cpd; call: Cpd } }[]
  situations: Situation[]
}

const parseCpd = (c: Cpd) => ({ V: Rational.parse(c.V), D: Rational.parse(c.D), R: Rational.parse(c.R) })
const ORDERS = [
  ['A2', 'A3'],
  ['A3', 'A2'],
] as const

describe('golden elimination : trace TS contre la reference Python et le calculateur', () => {
  it('lit 11 profils et 66 situations (une fixture tronquee ne passe pas)', () => {
    expect(fixture.schema).toBe(1)
    expect(fixture.profiles).toHaveLength(11)
    expect(fixture.situations).toHaveLength(66)
    expect(fixture.situations.filter((s) => s.posterior === null).length).toBeGreaterThanOrEqual(5)
  })

  let compared = 0
  const p2 = { call: parseCpd(fixture.p2.call), bet: parseCpd(fixture.p2.bet) }

  for (const profile of fixture.profiles) {
    describe(profile.name, () => {
      const net = kuhnNetwork(RationalField, { bet: parseCpd(profile.p1.bet), call: parseCpd(profile.p1.call) }, p2)
      for (const cas of fixture.situations.filter((s) => s.profile === profile.name)) {
        for (const order of ORDERS) {
          it(`${cas.c2} / ${cas.a1} / ${order.join(' puis ')}`, () => {
            const trace = eliminationTrace(net, cas.c2, cas.a1, order)
            compared += 1
            expect(trace.z.toString()).toBe(cas.z)
            expect(Object.fromEntries(CARDS.map((c) => [c, trace.masses[c].toString()]))).toEqual(cas.masses)

            const table = bayesTable(net, cas.c2, cas.a1)
            if (cas.posterior === null) {
              // D-05 : observation impossible, aucune loi de repli
              expect(trace.posterior).toBeNull()
              expect(trace.steps[trace.steps.length - 1].kind).toBe('impossible')
              expect(table.ok).toBe(false)
              return
            }
            expect(trace.posterior).not.toBeNull()
            expect(trace.steps[trace.steps.length - 1].kind).toBe('normalise')
            expect(Object.fromEntries(CARDS.map((c) => [c, trace.posterior?.[c].toString()]))).toEqual(cas.posterior)
            expect(table.ok).toBe(true)
            if (!table.ok) return
            // meme posterior que la table de Bayes du calculateur, carte par carte
            for (const row of table.rows) expect(trace.posterior?.[row.card].toString()).toBe(row.posterior.toString())
            expect(trace.z.mul(Rational.of(CARDS.length)).toString()).toBe(table.total.toString())
          })
        }
      }
    })
  }

  it('a compare 132 traces', () => {
    expect(compared).toBe(132)
  })
})
