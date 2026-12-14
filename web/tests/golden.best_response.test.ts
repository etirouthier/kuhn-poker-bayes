import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { floatToRational } from '../src/core/num/dyadic'
import { Rational } from '../src/core/num/rational'
import { CARDS, nashP1, type Card, type P1Cpd } from '../src/core/kuhn/network'
import { PRESETS, toP1Cpd } from '../src/core/kuhn/presets'
import {
  SITUATIONS,
  oracleStrategy,
  preparedStrategy,
  strategyValue,
  type EstimateInput,
  type ParamName,
  type Prepared,
} from '../src/core/match/prepared'

// Comparaison exacte de la strategie preparee web a best_response.json (EST-07, D-08) : chaines de fractions,
// jamais de tolerance. Une marge n'est pas dyadique en general (03-01-SUMMARY), elle se compare en chaine.

type Fractions = Record<Card, string>
type FixtureSituation = {
  c2: Card
  a1: 'mise' | 'check'
  actions: string[]
  tie: boolean
  margin: string | null
  impossible: boolean
  depends_on_start: boolean
}
type FixtureCase = {
  name: string
  exact: boolean
  theta: Record<Card, number | string | null>
  phi: Record<Card, number | string | null>
  no_data: { theta: Card[]; phi: Card[] }
  situations: FixtureSituation[]
  strategy: { call: Fractions; bet: Fractions }
  values: Record<string, string>
}

const fixture = JSON.parse(readFileSync(new URL('./fixtures/best_response.json', import.meta.url), 'utf-8')) as {
  schema: number
  true_profiles: { name: string; p1: { bet: Fractions; call: Fractions } }[]
  cases: FixtureCase[]
}

const parseCpd = (c: Fractions) => ({ V: Rational.parse(c.V), D: Rational.parse(c.D), R: Rational.parse(c.R) })
const trueP1 = (name: string): P1Cpd<Rational> => {
  const p = fixture.true_profiles.find((x) => x.name === name)
  if (p === undefined) throw new Error(`profil absent : ${name}`)
  return { bet: parseCpd(p.p1.bet), call: parseCpd(p.p1.call) }
}

/** Les cinq vraies CPD, construites cote web (PRESETS et Nash 1/6) : elles doivent egaler celles de la fixture. */
const WEB_PROFILES: Record<string, P1Cpd<Rational>> = {
  bluffeur: toP1Cpd(PRESETS.bluffeur),
  passif: toP1Cpd(PRESETS.passif),
  trop_prudent: toP1Cpd(PRESETS.trop_prudent),
  collant: toP1Cpd(PRESETS.collant),
  nash_alpha_1_6: nashP1(Rational.of(1, 6)),
}

function estimateOf(c: FixtureCase): EstimateInput {
  const num = (v: number | string | null): number | null => {
    if (v !== null && typeof v !== 'number') throw new Error(`${c.name} : estimation non flottante`)
    return v
  }
  return {
    theta: { V: num(c.theta.V), D: num(c.theta.D), R: num(c.theta.R) },
    phi: { V: num(c.phi.V), D: num(c.phi.D), R: num(c.phi.R) },
  }
}

function prepare(c: FixtureCase): Prepared {
  if (c.exact) {
    // Estimation egale a une vraie CPD : fractions exactes, jamais un double (1/12 n'est pas un double).
    const str = (v: number | string | null): string => {
      if (typeof v !== 'string') throw new Error(`${c.name} : fraction attendue`)
      return v
    }
    return oracleStrategy({
      bet: parseCpd({ V: str(c.theta.V), D: str(c.theta.D), R: str(c.theta.R) }),
      call: parseCpd({ V: str(c.phi.V), D: str(c.phi.D), R: str(c.phi.R) }),
    })
  }
  return preparedStrategy(estimateOf(c))
}

const noDataNames = (c: FixtureCase): ParamName[] => [
  ...c.no_data.theta.map((card) => `theta_${card}` as ParamName),
  ...c.no_data.phi.map((card) => `phi_${card}` as ParamName),
]

describe('floatToRational : conversion exacte d un double (EST-07 precision)', () => {
  it('vaut Fraction(x) de Python', () => {
    expect(floatToRational(0.1).toString()).toBe('3602879701896397/36028797018963968')
    expect(floatToRational(0.5).toString()).toBe('1/2')
    expect(floatToRational(0).toString()).toBe('0')
    expect(floatToRational(1).toString()).toBe('1')
    expect(floatToRational(-0.25).toString()).toBe('-1/4')
  })

  it('redonne le double d origine, sous-normaux compris', () => {
    for (const x of [0.1, 0.2, 1 / 3, 5.15e-18, 0.9999999999999999, Number.MIN_VALUE, 2.2250738585072014e-308]) {
      expect(floatToRational(x).toNumber()).toBe(x)
    }
  })
})

describe('golden best_response : strategie preparee web contre la reference Python', () => {
  it('lit 16 cas et cinq vraies CPD identiques a celles du web', () => {
    expect(fixture.schema).toBe(1)
    expect(fixture.cases).toHaveLength(16)
    expect(fixture.true_profiles.map((p) => p.name)).toEqual(Object.keys(WEB_PROFILES))
    for (const [name, p1] of Object.entries(WEB_PROFILES)) {
      for (const c of CARDS) {
        expect(p1.bet[c].toString(), `${name} bet ${c}`).toBe(trueP1(name).bet[c].toString())
        expect(p1.call[c].toString(), `${name} call ${c}`).toBe(trueP1(name).call[c].toString())
      }
    }
  })

  let compared = 0
  for (const c of fixture.cases) {
    describe(c.name, () => {
      let memo: Prepared | undefined
      const get = (): Prepared => (memo ??= prepare(c))

      it('strategie preparee : six probabilites egales', () => {
        const prepared = get()
        for (const card of CARDS) {
          expect(prepared.cpd.call[card].toString(), `call ${card}`).toBe(c.strategy.call[card])
          expect(prepared.cpd.bet[card].toString(), `bet ${card}`).toBe(c.strategy.bet[card])
          compared += 2
        }
      })

      it('situations : actions, egalite, marge exacte, impossible, dependance a la valeur de depart', () => {
        const prepared = get()
        expect(prepared.situations).toHaveLength(6)
        expect(c.situations).toHaveLength(6)
        c.situations.forEach((expected, i) => {
          const got = prepared.situations[i]
          expect({ c2: got.c2, a1: got.a1 }, `situation ${i}`).toEqual({ c2: SITUATIONS[i].c2, a1: SITUATIONS[i].a1 })
          expect({ c2: got.c2, a1: got.a1 }).toEqual({ c2: expected.c2, a1: expected.a1 })
          expect(got.actions, `${c.name} ${expected.c2}/${expected.a1} actions`).toEqual(expected.actions)
          expect(got.tie, 'tie').toBe(expected.tie)
          expect(got.margin === null ? null : got.margin.toString(), 'margin').toBe(expected.margin)
          expect(got.impossible, 'impossible').toBe(expected.impossible)
          expect(got.dependsOnStart, 'dependsOnStart').toBe(expected.depends_on_start)
          compared += 1
        })
      })

      it('parametres sans donnee : ceux de la fixture, et eux seuls', () => {
        const prepared = get()
        expect([...prepared.usedStart].sort()).toEqual(noDataNames(c).sort())
      })

      it('valeur exacte contre les cinq vraies CPD', () => {
        const prepared = get()
        for (const [name, p1] of Object.entries(WEB_PROFILES)) {
          expect(strategyValue(p1, prepared.cpd).toString(), `${c.name} contre ${name}`).toBe(c.values[name])
          compared += 1
        }
      })
    })
  }

  it('a compare toutes les valeurs de la fixture', () => {
    // 16 cas x (6 probabilites + 6 situations + 5 valeurs)
    expect(compared).toBe(16 * 17)
  })
})
