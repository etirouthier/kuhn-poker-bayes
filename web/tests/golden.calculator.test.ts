import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { CARDS, NASH_P2, kuhnNetwork, type Card } from '../src/core/kuhn/network'
import { bayesTable, type A1 } from '../src/core/kuhn/calculator'

type Cpd = Record<Card, string>
type FixtureRow = { card: string; prior: string; likelihood: string; product: string; posterior: string }
type FixtureCase = {
  profile: string
  c2: Card
  a1: A1
  impossible: boolean
  table: { rows: FixtureRow[]; total: string } | null
}

const fixture = JSON.parse(readFileSync(new URL('./fixtures/calculator.json', import.meta.url), 'utf-8')) as {
  schema: number
  profiles: { name: string; p1: { bet: Cpd; call: Cpd } }[]
  cases: FixtureCase[]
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
    expect(CARDS).toHaveLength(3)
  })
})
