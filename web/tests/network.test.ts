import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import {
  CARDS,
  NASH_P2,
  PARENTS,
  folder,
  hiddenProbability,
  joint,
  kuhnNetwork,
  type Card,
  type P2Cpd,
} from '../src/core/kuhn/network'
import { bayesTable, type A1 } from '../src/core/kuhn/calculator'

type Cpd = Record<Card, string>
const parseCpd = (c: Cpd) => ({ V: Rational.parse(c.V), D: Rational.parse(c.D), R: Rational.parse(c.R) })

const outcomes = JSON.parse(readFileSync(new URL('./fixtures/outcomes.json', import.meta.url), 'utf-8')) as {
  cases: { name: string; p1: { bet: Cpd; call: Cpd }; p2: { call: Cpd; bet: Cpd }; hidden: string }[]
}
const calculator = JSON.parse(readFileSync(new URL('./fixtures/calculator.json', import.meta.url), 'utf-8')) as {
  profiles: { name: string; p1: { bet: Cpd; call: Cpd } }[]
}

describe('reseau de Kuhn : coherence interne', () => {
  it('lit les 10 cas de outcomes.json', () => {
    expect(outcomes.cases).toHaveLength(10)
  })

  for (const cas of outcomes.cases) {
    const net = kuhnNetwork(
      RationalField,
      { bet: parseCpd(cas.p1.bet), call: parseCpd(cas.p1.call) },
      { call: parseCpd(cas.p2.call), bet: parseCpd(cas.p2.bet) },
    )

    it(`${cas.name} : la jointe somme a 1`, () => {
      expect(joint(net).total().toString()).toBe('1')
    })

    it(`${cas.name} : seconde route (sumOut sur la jointe) redonne la carte cachee`, () => {
      const onActions = joint(net).sumOut('C1').sumOut('C2')
      expect(onActions.vars.map((v) => v.name).sort()).toEqual(['A1', 'A2', 'A3'])
      let hidden = RationalField.zero
      for (const [a, p] of onActions.entries()) {
        if (folder(a.A1, a.A2, a.A3) !== 0) hidden = hidden.add(p)
      }
      expect(hidden.toString()).toBe(hiddenProbability(net).toString())
      expect(hidden.toString()).toBe(cas.hidden)
    })
  }

  it('chaque CPD porte exactement PARENTS[v] plus v', () => {
    const p = calculator.profiles[0].p1
    const net = kuhnNetwork(RationalField, { bet: parseCpd(p.bet), call: parseCpd(p.call) }, NASH_P2)
    for (const v of ['C1', 'C2', 'A1', 'A2', 'A3'] as const) {
      expect(net.cpds[v].vars.map((x) => x.name).sort()).toEqual([...PARENTS[v], v].sort())
    }
  })
})

describe('table de Bayes : independance vis-a-vis de la CPD de J2 (D-10, Pitfall 10)', () => {
  const half = Rational.of(1, 2)
  const uniform: P2Cpd<Rational> = {
    call: { V: half, D: half, R: half },
    bet: { V: half, D: half, R: half },
  }
  const show = (r: ReturnType<typeof bayesTable>) =>
    JSON.stringify(r, (_k, v: unknown) => (v instanceof Rational ? v.toString() : v))

  it('66 situations : memes tables avec NASH_P2 et avec un J2 a 1/2 partout', () => {
    let n = 0
    for (const profile of calculator.profiles) {
      const p1 = { bet: parseCpd(profile.p1.bet), call: parseCpd(profile.p1.call) }
      const nash = kuhnNetwork(RationalField, p1, NASH_P2)
      const flat = kuhnNetwork(RationalField, p1, uniform)
      for (const c2 of CARDS) {
        for (const a1 of ['mise', 'check'] as A1[]) {
          expect(show(bayesTable(flat, c2, a1)), `${profile.name} ${c2} ${a1}`).toBe(show(bayesTable(nash, c2, a1)))
          n += 1
        }
      }
    }
    expect(n).toBe(66)
  })
})
