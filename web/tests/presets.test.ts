import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { CARDS, NASH_P2, nashP1, type P1Cpd, type P2Cpd } from '../src/core/kuhn/network'
import { Rational } from '../src/core/num/rational'
import {
  ALPHA_MAX_K,
  CURSOR_DEN,
  NASH_P2_CURSORS,
  PRESETS,
  isNashP2,
  nashCursors,
  toP1Cpd,
  toP2Cpd,
} from '../src/core/kuhn/presets'

type FixtureProfile = { name: string; p1: { bet: Record<string, string>; call: Record<string, string> } }

const fixture = JSON.parse(
  readFileSync(fileURLToPath(new URL('./fixtures/calculator.json', import.meta.url)), 'utf-8'),
) as { profiles: FixtureProfile[] }

function fixtureProfile(name: string): FixtureProfile {
  const p = fixture.profiles.find((q) => q.name === name)
  if (!p) throw new Error(`profil absent de calculator.json : ${name}`)
  return p
}

/** Chaines exactes d'une CPD de J1, pour comparer sans flottant. */
function asStrings(p1: P1Cpd<Rational>) {
  const out = { bet: {} as Record<string, string>, call: {} as Record<string, string> }
  for (const c of CARDS) {
    out.bet[c] = p1.bet[c].toString()
    out.call[c] = p1.call[c].toString()
  }
  return out
}

describe('profils caricaturaux de D-08 = PROFILES de la reference Python', () => {
  for (const name of ['bluffeur', 'passif', 'trop_prudent', 'collant'] as const) {
    it(`${name} egale calculator.json en fractions exactes`, () => {
      expect(asStrings(toP1Cpd(PRESETS[name]))).toEqual(fixtureProfile(name).p1)
    })
  }
})

describe('Nash sur la grille alpha = k/12', () => {
  const fixtureNames = ['nash_alpha_0', 'nash_alpha_1_12', 'nash_alpha_1_6', 'nash_alpha_1_4', 'nash_alpha_1_3']
  it('la grille compte 12 crans et alpha max = 4/12', () => {
    expect(CURSOR_DEN).toBe(12)
    expect(ALPHA_MAX_K).toBe(4)
  })
  for (let k = 0; k <= ALPHA_MAX_K; k++) {
    it(`k = ${k} egale nashP1(${k}/12)`, () => {
      expect(asStrings(toP1Cpd(nashCursors(k)))).toEqual(asStrings(nashP1(Rational.of(k, 12))))
    })
  }
  it('egale les profils nash_alpha_* de la fixture (alpha = 0, 1/12, 1/6, 1/4, 1/3)', () => {
    fixtureNames.forEach((name, k) => {
      expect(asStrings(toP1Cpd(nashCursors(k)))).toEqual(fixtureProfile(name).p1)
    })
  })
})

describe('curseurs entiers de 0 a 12', () => {
  const all = [...Object.values(PRESETS), ...Array.from({ length: ALPHA_MAX_K + 1 }, (_, k) => nashCursors(k))]
  it('chaque valeur de PRESETS et de nashCursors est un entier de 0 a 12', () => {
    for (const cur of all) {
      for (const kind of ['bet', 'call'] as const) {
        for (const c of CARDS) {
          expect(Number.isInteger(cur[kind][c])).toBe(true)
          expect(cur[kind][c]).toBeGreaterThanOrEqual(0)
          expect(cur[kind][c]).toBeLessThanOrEqual(12)
        }
      }
    }
  })
  it('nashCursors refuse un k hors de 0 a 4 ou non entier (RangeError, jamais d arrondi)', () => {
    expect(() => nashCursors(5)).toThrow(RangeError)
    expect(() => nashCursors(-1)).toThrow(RangeError)
    expect(() => nashCursors(1.5)).toThrow(RangeError)
    expect(() => nashCursors(Number.NaN)).toThrow(RangeError)
  })
})

describe('curseurs de J2 au douzieme (INF-03)', () => {
  const asP2Strings = (p2: P2Cpd<Rational>) => ({
    call: { V: p2.call.V.toString(), D: p2.call.D.toString(), R: p2.call.R.toString() },
    bet: { V: p2.bet.V.toString(), D: p2.bet.D.toString(), R: p2.bet.R.toString() },
  })
  it('NASH_P2_CURSORS : call V 0, D 4, R 12 ; bet V 4, D 0, R 12', () => {
    expect(NASH_P2_CURSORS).toEqual({ call: { V: 0, D: 4, R: 12 }, bet: { V: 4, D: 0, R: 12 } })
  })
  it('toP2Cpd(NASH_P2_CURSORS) egale NASH_P2 case par case, en chaines exactes', () => {
    expect(asP2Strings(toP2Cpd(NASH_P2_CURSORS))).toEqual(asP2Strings(NASH_P2))
  })
  it('isNashP2 est vrai au prereglage et faux apres un pas sur un curseur', () => {
    expect(isNashP2(NASH_P2_CURSORS)).toBe(true)
    expect(isNashP2({ ...NASH_P2_CURSORS, call: { ...NASH_P2_CURSORS.call, D: 5 } })).toBe(false)
    expect(isNashP2({ ...NASH_P2_CURSORS, bet: { ...NASH_P2_CURSORS.bet, V: 3 } })).toBe(false)
  })
  it('toP2Cpd refuse une valeur hors de 0 a 12 ou non entiere (RangeError)', () => {
    expect(() => toP2Cpd({ ...NASH_P2_CURSORS, call: { ...NASH_P2_CURSORS.call, R: 13 } })).toThrow(RangeError)
    expect(() => toP2Cpd({ ...NASH_P2_CURSORS, bet: { ...NASH_P2_CURSORS.bet, D: 1.5 } })).toThrow(RangeError)
  })
  it('toP2Cpd construit chaque valeur en Rational.of(k, 12)', () => {
    const p2 = toP2Cpd({ call: { V: 1, D: 2, R: 3 }, bet: { V: 5, D: 6, R: 7 } })
    expect(asP2Strings(p2)).toEqual({ call: { V: '1/12', D: '1/6', R: '1/4' }, bet: { V: '5/12', D: '1/2', R: '7/12' } })
  })
})
