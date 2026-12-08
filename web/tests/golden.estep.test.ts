import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CARDS, type Card, type P2Cpd } from '../src/core/kuhn/network'
import { UNIFORM_P2, assertLegalHand, posteriorC1, type ObservedHand } from '../src/core/kuhn/estep'

type Cpd = Record<Card, number>
type FixtureHand = { c2: Card; a1: string; a2: string; a3: string | null; posterior: Partial<Record<Card, number>> | null }
type FixtureCase = { name: string; theta: Cpd; phi: Cpd; hands: FixtureHand[] }

const fixture = JSON.parse(readFileSync(new URL('./fixtures/estep.json', import.meta.url), 'utf-8')) as {
  schema: number
  cases: FixtureCase[]
}

// Un J2 sans zero structurel, different de UNIFORM_P2 : le posterior de C1 n'en depend pas.
const OTHER_P2: P2Cpd<number> = {
  call: { V: 0.2, D: 0.7, R: 0.9 },
  bet: { V: 0.4, D: 0.1, R: 0.6 },
}

describe('golden E-step : posterior de C1 flottant, TS contre Python', () => {
  it('lit 4 cas de 6 mains (une fixture tronquee ne passe pas)', () => {
    expect(fixture.schema).toBe(1)
    expect(fixture.cases.map((c) => c.name)).toEqual(['nash_1_6', 'collant', 'quelconque', 'bord'])
    for (const c of fixture.cases) expect(c.hands).toHaveLength(6)
  })

  it('UNIFORM_P2 vaut 1/2 partout', () => {
    for (const card of CARDS) {
      expect(UNIFORM_P2.call[card]).toBe(0.5)
      expect(UNIFORM_P2.bet[card]).toBe(0.5)
    }
  })

  let compared = 0
  let nulls = 0
  for (const cas of fixture.cases) {
    describe(cas.name, () => {
      const p1 = { bet: cas.theta, call: cas.phi }
      for (const hand of cas.hands) {
        it(`${hand.c2} / ${hand.a1} ${hand.a2} ${hand.a3 ?? '-'}`, () => {
          const got = posteriorC1(p1, hand)
          compared += 1
          if (hand.posterior === null) {
            // D-05 : observation impossible, null des deux cotes, aucune loi de repli
            nulls += 1
            expect(got).toBeNull()
            return
          }
          expect(got).not.toBeNull()
          if (got === null) return
          expect(Object.keys(got).sort()).toEqual(Object.keys(hand.posterior).sort())
          for (const card of Object.keys(hand.posterior) as Card[]) {
            expect(Math.abs((got[card] as number) - (hand.posterior[card] as number))).toBeLessThanOrEqual(1e-12)
          }
        })

        it(`${hand.c2} / ${hand.a1} ${hand.a2} ${hand.a3 ?? '-'} : independant de J2`, () => {
          const base = posteriorC1(p1, hand)
          const other = posteriorC1(p1, hand, OTHER_P2)
          expect(other === null).toBe(base === null)
          if (base === null || other === null) return
          expect(Object.keys(other).sort()).toEqual(Object.keys(base).sort())
          for (const card of Object.keys(base) as Card[]) {
            expect(Math.abs((other[card] as number) - (base[card] as number))).toBeLessThanOrEqual(1e-15)
          }
        })
      }
    })
  }

  it('leve une erreur pour une main illegale au lieu de renvoyer null (null = impossible sous theta/phi)', () => {
    const p1 = { bet: fixture.cases[0]!.theta, call: fixture.cases[0]!.phi }
    const illegal: ObservedHand[] = [
      { c2: 'V', a1: 'mise', a2: 'check', a3: null }, // J2 ne peut pas checker apres une mise
      { c2: 'V', a1: 'check', a2: 'suit', a3: null }, // J2 ne peut pas suivre apres un check
      { c2: 'V', a1: 'check', a2: 'check', a3: 'suit' }, // pas de troisieme action apres check-check
      { c2: 'V', a1: 'mise', a2: 'couche', a3: 'suit' }, // pas de troisieme action apres un abandon
      { c2: 'V', a1: 'check', a2: 'mise', a3: null }, // J1 doit repondre a la mise de J2
      { c2: 'V', a1: 'check', a2: 'mise', a3: 'check' }, // J1 repond suit ou couche
      { c2: 'V', a1: 'relance', a2: 'suit', a3: null }, // action inconnue
      { c2: 'X' as Card, a1: 'mise', a2: 'couche', a3: null }, // carte inconnue
    ]
    for (const hand of illegal) {
      expect(() => posteriorC1(p1, hand), JSON.stringify(hand)).toThrow(/illegale/)
      expect(() => assertLegalHand(hand), JSON.stringify(hand)).toThrow(/illegale/)
    }
  })

  it('accepte les cinq chemins legaux', () => {
    const legal: ObservedHand[] = [
      { c2: 'V', a1: 'mise', a2: 'suit', a3: null },
      { c2: 'V', a1: 'mise', a2: 'couche', a3: null },
      { c2: 'V', a1: 'check', a2: 'check', a3: null },
      { c2: 'V', a1: 'check', a2: 'mise', a3: 'suit' },
      { c2: 'V', a1: 'check', a2: 'mise', a3: 'couche' },
    ]
    for (const hand of legal) expect(() => assertLegalHand(hand)).not.toThrow()
  })

  it('a compare au moins 24 mains, dont au moins une impossible', () => {
    expect(compared).toBeGreaterThanOrEqual(24)
    expect(nulls).toBeGreaterThanOrEqual(1)
  })
})
