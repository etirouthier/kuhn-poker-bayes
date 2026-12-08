import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { CARDS, NASH_P2, kuhnNetwork, type Card, type P2Cpd } from '../src/core/kuhn/network'
import { outsideView } from '../src/core/kuhn/outside'
import type { A1 } from '../src/core/kuhn/calculator'

type Cpd = Record<Card, string>
type FixtureRow = { c1: Card; c2: Card; a3: 'suit' | 'couche' | null; mass: string; winner: 1 | 2 }
type FixtureCase = {
  profile: string
  p2: 'nash' | 'uniforme' | 'toujours_suit'
  a1: A1
  a2: string
  a3: 'suit' | 'couche' | null
  rows: FixtureRow[]
  win_mass: string
  z: string
  p_win: string | null
}

const fixture = JSON.parse(readFileSync(new URL('./fixtures/outside.json', import.meta.url), 'utf-8')) as {
  schema: number
  profiles: { name: string; p1: { bet: Cpd; call: Cpd } }[]
  p2: Record<'nash' | 'uniforme' | 'toujours_suit', { call: Cpd; bet: Cpd }>
  prior_nash: string
  cases: FixtureCase[]
}

const parseCpd = (c: Cpd) => ({ V: Rational.parse(c.V), D: Rational.parse(c.D), R: Rational.parse(c.R) })
const parseP2 = (name: keyof typeof fixture.p2): P2Cpd<Rational> => ({
  call: parseCpd(fixture.p2[name].call),
  bet: parseCpd(fixture.p2[name].bet),
})
const rowKey = (c1: string, c2: string, a3: string | null) => `${c1}${c2}${a3 ?? '-'}`

describe('golden outside : point de vue exterieur du moteur contre la reference Python', () => {
  it('lit 11 profils, 3 strategies de J2 et 198 cas (une fixture tronquee ne passe pas)', () => {
    expect(fixture.schema).toBe(1)
    expect(fixture.profiles).toHaveLength(11)
    expect(Object.keys(fixture.p2).sort()).toEqual(['nash', 'toujours_suit', 'uniforme'])
    expect(fixture.cases).toHaveLength(198)
    expect(fixture.cases.filter((c) => c.p_win === null).length).toBeGreaterThanOrEqual(3)
    expect(fixture.prior_nash).toBe('55/108')
  })

  it('la CPD de J2 de la fixture "nash" est NASH_P2 du moteur', () => {
    expect(parseP2('nash')).toEqual(NASH_P2)
  })

  let compared = 0
  for (const profile of fixture.profiles) {
    describe(profile.name, () => {
      for (const j2 of ['nash', 'uniforme', 'toujours_suit'] as const) {
        const net = kuhnNetwork(RationalField, { bet: parseCpd(profile.p1.bet), call: parseCpd(profile.p1.call) }, parseP2(j2))
        for (const cas of fixture.cases.filter((c) => c.profile === profile.name && c.p2 === j2)) {
          it(`${j2} / ${cas.a1}-${cas.a2}${cas.a3 ? '-' + cas.a3 : ''}`, () => {
            compared += 1
            const view = outsideView(net, cas.a1, cas.a2, cas.a3)
            expect(view.pWin === null ? null : view.pWin.toString()).toBe(cas.p_win)
            expect(view.z.toString()).toBe(cas.z)
            expect(view.winMass.toString()).toBe(cas.win_mass)
            expect(view.rows).toHaveLength(cas.rows.length)
            const expected = new Map(cas.rows.map((r) => [rowKey(r.c1, r.c2, r.a3), r]))
            for (const row of view.rows) {
              const ref = expected.get(rowKey(row.c1, row.c2, row.a3))
              if (ref === undefined) throw new Error(`ligne absente de la fixture : ${row.c1} ${row.c2} ${row.a3}`)
              expect(row.mass.toString()).toBe(ref.mass)
              expect(row.winner).toBe(ref.winner === 2 ? 'j2' : 'j1')
            }
          })
        }
      }
    })
  }

  it('a compare les 198 cas', () => {
    expect(compared).toBe(198)
  })
})

describe('outsideView : structure des lignes et cas limites', () => {
  const nashProfile = fixture.profiles.find((p) => p.name === 'nash_alpha_1_6')!
  const p1 = { bet: parseCpd(nashProfile.p1.bet), call: parseCpd(nashProfile.p1.call) }
  const netFor = (j2: keyof typeof fixture.p2) => kuhnNetwork(RationalField, p1, parseP2(j2))

  it('valeurs a Nash : 4/7, 0, 5/14, 6/7, 3/5, 1', () => {
    const net = netFor('nash')
    const p = (a1: A1, a2: string, a3: 'suit' | 'couche' | null) => outsideView(net, a1, a2, a3).pWin?.toString()
    expect(p('mise', 'suit', null)).toBe('4/7')
    expect(p('mise', 'couche', null)).toBe('0')
    expect(p('check', 'check', null)).toBe('5/14')
    expect(p('check', 'mise', null)).toBe('6/7')
    expect(p('check', 'mise', 'suit')).toBe('3/5')
    expect(p('check', 'mise', 'couche')).toBe('1')
  })

  it('J2 "toujours suit" : mise-couche a z = 0 et pWin null, sans division', () => {
    const view = outsideView(netFor('toujours_suit'), 'mise', 'couche', null)
    expect(view.z.isZero()).toBe(true)
    expect(view.pWin).toBeNull()
  })

  it('check-mise non observe : deux sous-lignes par couple de cartes, a3Legal vrai', () => {
    const view = outsideView(netFor('nash'), 'check', 'mise', null)
    expect(view.a3Legal).toBe(true)
    expect(view.rows).toHaveLength(12)
    expect(new Set(view.rows.map((r) => r.a3))).toEqual(new Set(['suit', 'couche']))
    for (const row of view.rows) expect(row.pA3).not.toBeNull()
  })

  it('a3Legal est faux ailleurs, et pA3 est null', () => {
    for (const [a1, a2] of [['mise', 'suit'], ['mise', 'couche'], ['check', 'check']] as const) {
      const view = outsideView(netFor('nash'), a1, a2, null)
      expect(view.a3Legal).toBe(false)
      expect(view.rows).toHaveLength(6)
      for (const row of view.rows) expect(row.pA3).toBeNull()
    }
  })

  it('une ligne de masse nulle reste dans la vue', () => {
    const view = outsideView(netFor('nash'), 'mise', 'couche', null)
    expect(view.rows).toHaveLength(6)
    expect(view.rows.some((r) => r.mass.isZero())).toBe(true)
  })

  it('chaque masse est le produit des quatre facteurs lus dans les CPD', () => {
    for (const row of outsideView(netFor('nash'), 'check', 'mise', null).rows) {
      expect(row.mass.eq(row.pCards.mul(row.pA1).mul(row.pA2).mul(row.pA3 ?? Rational.ONE))).toBe(true)
    }
  })

  it('la raison de fin : abattage, J2 se couche, J1 se couche', () => {
    const reasons = (a1: A1, a2: string, a3: 'suit' | 'couche' | null) => new Set(outsideView(netFor('nash'), a1, a2, a3).rows.map((r) => r.reason))
    expect(reasons('mise', 'suit', null)).toEqual(new Set(['showdown']))
    expect(reasons('mise', 'couche', null)).toEqual(new Set(['fold.j2']))
    expect(reasons('check', 'mise', 'couche')).toEqual(new Set(['fold.j1']))
    expect(reasons('check', 'mise', 'suit')).toEqual(new Set(['showdown']))
  })

  it('la CPD de J2 entre dans le calcul : J2 uniforme change au moins un pWin', () => {
    const paths: [A1, string, 'suit' | 'couche' | null][] = [['mise', 'suit', null], ['check', 'check', null], ['check', 'mise', 'suit']]
    const differs = paths.some(([a1, a2, a3]) => outsideView(netFor('nash'), a1, a2, a3).pWin?.toString() !== outsideView(netFor('uniforme'), a1, a2, a3).pWin?.toString())
    expect(differs).toBe(true)
  })

  it('refuse un chemin illegal avec RangeError', () => {
    expect(() => outsideView(netFor('nash'), 'mise', 'check', null)).toThrow(RangeError)
    expect(() => outsideView(netFor('nash'), 'check', 'check', 'suit')).toThrow(RangeError)
    expect(() => outsideView(netFor('nash'), 'mise', 'suit', 'suit')).toThrow(RangeError)
  })

  it('ne recoit pas la carte de J2 : quatre parametres, somme sur tous les couples differents', () => {
    expect(outsideView.length).toBe(4)
    const pairs = new Set(outsideView(netFor('nash'), 'check', 'check', null).rows.map((r) => `${r.c1}${r.c2}`))
    expect(pairs.size).toBe(CARDS.length * (CARDS.length - 1))
  })
})
