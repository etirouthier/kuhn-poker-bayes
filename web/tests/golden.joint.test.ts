import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { CARDS, NASH_P2, kuhnNetwork, type Card } from '../src/core/kuhn/network'
import { bayesTable, type A1 } from '../src/core/kuhn/calculator'
import { JOINT_LEVELS, jointLevels } from '../src/core/kuhn/jointTable'
import { NATURAL_BASE, naturalFrequencies, type Count } from '../src/core/kuhn/frequencies'

type Cpd = Record<Card, string>
type FixtureLevel = {
  cells: Record<Card, Record<Card, string | null>>
  kinds: Record<Card, Record<Card, 'same' | 'out' | 'live' | 'impossible'>>
  impossible: boolean
}
type FixtureCount = { exact: string; rounded: number; approx: boolean }
type Situation = {
  profile: string
  c2: Card
  a1: A1
  levels: Record<'none' | 'a1' | 'all', FixtureLevel>
  frequencies: {
    c2: FixtureCount
    c1: Partial<Record<Card, FixtureCount>>
    a1: Partial<Record<Card, FixtureCount>>
    posterior: Record<Card, string> | null
  }
}

const fixture = JSON.parse(readFileSync(new URL('./fixtures/joint.json', import.meta.url), 'utf-8')) as {
  schema: number
  natural_base: number
  j2_independent: boolean
  profiles: { name: string; p1: { bet: Cpd; call: Cpd } }[]
  situations: Situation[]
}

const parseCpd = (c: Cpd) => ({ V: Rational.parse(c.V), D: Rational.parse(c.D), R: Rational.parse(c.R) })
const asCount = (c: Count) => ({ exact: c.exact.toString(), rounded: Number(c.rounded), approx: c.approx })

describe('golden joint : loi jointe et effectifs du moteur contre la reference Python', () => {
  it('lit 11 profils et 66 situations (une fixture tronquee ne passe pas)', () => {
    expect(fixture.schema).toBe(1)
    expect(fixture.natural_base).toBe(NATURAL_BASE)
    expect(fixture.j2_independent).toBe(true)
    expect(fixture.profiles).toHaveLength(11)
    expect(fixture.situations).toHaveLength(66)
    expect(fixture.situations.filter((s) => s.levels.all.impossible).length).toBeGreaterThanOrEqual(5)
  })

  let compared = 0
  for (const profile of fixture.profiles) {
    describe(profile.name, () => {
      const net = kuhnNetwork(RationalField, { bet: parseCpd(profile.p1.bet), call: parseCpd(profile.p1.call) }, NASH_P2)
      for (const cas of fixture.situations.filter((s) => s.profile === profile.name)) {
        it(`${cas.c2} / ${cas.a1}`, () => {
          compared += 1
          const levels = jointLevels(net, cas.c2, cas.a1)
          const table = bayesTable(net, cas.c2, cas.a1)

          for (const name of JOINT_LEVELS) {
            const got = levels[name]
            const want = cas.levels[name]
            const where = `${name}`
            expect(got.impossible, where).toBe(want.impossible)
            for (const c1 of CARDS) {
              for (const k of CARDS) {
                const cell = want.cells[c1][k]
                if (want.impossible) {
                  // la reference ne donne aucune case : le moteur ne renormalise pas, sa masse est nulle
                  expect(cell, `${where} ${c1}/${k}`).toBeNull()
                  expect(got.cells[c1][k].isZero(), `${where} ${c1}/${k}`).toBe(true)
                  // 'impossible' hors diagonale cote reference = niveau impossible cote moteur, genre 'out'
                  expect(got.kinds[c1][k], `${where} ${c1}/${k}`).toBe(c1 === k ? 'same' : 'out')
                  expect(want.kinds[c1][k], `${where} ${c1}/${k}`).toBe(c1 === k ? 'same' : 'impossible')
                } else {
                  expect(got.cells[c1][k].toString(), `${where} ${c1}/${k}`).toBe(cell)
                  expect(got.kinds[c1][k], `${where} ${c1}/${k}`).toBe(want.kinds[c1][k])
                }
              }
            }
            if (!want.impossible) expect(got.total.toString(), where).toBe('1')
          }

          // le total de chaque ligne du dernier niveau est le posterior de la table de Bayes
          expect(levels.all.impossible).toBe(!table.ok)
          if (table.ok) {
            for (const row of table.rows) expect(levels.all.rowTotals[row.card].toString()).toBe(row.posterior.toString())
          }

          const freq = naturalFrequencies(net, cas.c2, cas.a1)
          expect(freq.n).toBe(fixture.natural_base)
          expect(asCount(freq.c2)).toEqual(cas.frequencies.c2)
          expect(Object.keys(freq.c1).sort()).toEqual(Object.keys(cas.frequencies.c1).sort())
          expect(Object.keys(freq.a1).sort()).toEqual(Object.keys(cas.frequencies.a1).sort())
          for (const [card, want] of Object.entries(cas.frequencies.c1)) {
            expect(asCount(freq.c1[card as Card] as Count), `c1 ${card}`).toEqual(want)
          }
          for (const [card, want] of Object.entries(cas.frequencies.a1)) {
            expect(asCount(freq.a1[card as Card] as Count), `a1 ${card}`).toEqual(want)
          }
          if (cas.frequencies.posterior === null) {
            expect(freq.posterior).toBeNull()
          } else {
            expect(Object.fromEntries(CARDS.map((c) => [c, freq.posterior?.[c].toString()]))).toEqual(cas.frequencies.posterior)
          }
        })
      }
    })
  }

  it('a compare 66 situations', () => {
    expect(compared).toBe(66)
  })
})
