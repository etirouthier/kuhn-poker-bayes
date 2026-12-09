import { afterEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { CARDS, nashP1, type P1Cpd } from '../src/core/kuhn/network'
import { NASH_P2_CURSORS, PRESETS, nashCursors } from '../src/core/kuhn/presets'
import { Rational } from '../src/core/num/rational'
import { ctSituationKey, inferenceNetwork, outside, veSituationKey } from '../src/state/inference.svelte'
import { locale, setLocale } from '../src/state/locale.svelte'
import {
  currentP1,
  currentP2,
  resetP2Nash,
  scenario,
  selectProfile,
  setA1,
  setA2,
  setA3,
  setAlpha,
  setCursor,
  setP2Cursor,
} from '../src/state/scenario.svelte'
import Calculator from '../src/ui/Calculator.svelte'

/** Remet le scenario a son etat d'ouverture, sans passer par les fonctions testees. */
function resetScenario() {
  scenario.alphaK = 2
  scenario.display = 'fraction'
  scenario.c2 = 'D'
  scenario.a1 = 'mise'
  scenario.profile = 'nash'
  scenario.cursors = nashCursors(2)
  scenario.p2 = { call: { ...NASH_P2_CURSORS.call }, bet: { ...NASH_P2_CURSORS.bet } }
  scenario.a2 = 'suit'
  scenario.a3 = null
}

afterEach(() => {
  setLocale('fr')
  resetScenario()
})

function asStrings(p1: P1Cpd<Rational>) {
  const out = { bet: {} as Record<string, string>, call: {} as Record<string, string> }
  for (const c of CARDS) {
    out.bet[c] = p1.bet[c].toString()
    out.call[c] = p1.call[c].toString()
  }
  return out
}

describe('scenario', () => {
  it('s ouvre sur Nash alpha = 1/6, Dame, mise, fractions', () => {
    expect({ ...scenario }).toEqual({
      alphaK: 2,
      display: 'fraction',
      c2: 'D',
      a1: 'mise',
      profile: 'nash',
      cursors: nashCursors(2),
      p2: NASH_P2_CURSORS,
      a2: 'suit',
      a3: null,
    })
    expect(asStrings(currentP1())).toEqual(asStrings(nashP1(Rational.of(2, 12))))
  })

  it('ne change pas quand la langue change (D-06, Pitfall 4)', () => {
    scenario.alphaK = 4
    scenario.display = 'decimal'
    scenario.c2 = 'R'
    scenario.a1 = 'check'
    const before = { ...scenario }
    setLocale('en')
    expect(locale.lang).toBe('en')
    expect({ ...scenario }).toEqual(before)
    setLocale('fr')
    expect(locale.lang).toBe('fr')
    expect({ ...scenario }).toEqual(before)
  })

  it('le scenario etendu (profil, curseurs) resiste a la bascule de langue (WEB-02)', () => {
    selectProfile('collant')
    setCursor('call', 'D', 3)
    setAlpha(3)
    const before = JSON.parse(JSON.stringify(scenario))
    setLocale('en')
    expect(JSON.parse(JSON.stringify(scenario))).toEqual(before)
    setLocale('fr')
    expect(JSON.parse(JSON.stringify(scenario))).toEqual(before)
  })
})

describe('profil et curseurs (D-09)', () => {
  it('selectProfile(bluffeur) positionne les six curseurs sur PRESETS.bluffeur', () => {
    selectProfile('bluffeur')
    expect(scenario.profile).toBe('bluffeur')
    expect(scenario.cursors).toEqual(PRESETS.bluffeur)
  })

  it('ne partage pas l objet de PRESETS : toucher un curseur ne modifie jamais le profil de reference', () => {
    selectProfile('passif')
    setCursor('bet', 'V', 9)
    expect(PRESETS.passif.bet.V).toBe(1)
  })

  it('setCursor(call, D, 3) bascule en libre et ne bouge que ce curseur', () => {
    const before = { bet: { ...scenario.cursors.bet }, call: { ...scenario.cursors.call } }
    setCursor('call', 'D', 3)
    expect(scenario.profile).toBe('libre')
    expect(scenario.cursors.call.D).toBe(3)
    expect(scenario.cursors.bet).toEqual(before.bet)
    expect(scenario.cursors.call.V).toBe(before.call.V)
    expect(scenario.cursors.call.R).toBe(before.call.R)
  })

  it('passer de Nash a Libre ne deplace aucun curseur', () => {
    selectProfile('nash')
    setAlpha(4)
    selectProfile('libre')
    expect(scenario.profile).toBe('libre')
    expect(scenario.cursors).toEqual(nashCursors(4))
  })

  it('setAlpha suit les curseurs quand le profil est Nash', () => {
    setAlpha(1)
    expect(scenario.alphaK).toBe(1)
    expect(scenario.cursors).toEqual(nashCursors(1))
    expect(asStrings(currentP1())).toEqual(asStrings(nashP1(Rational.of(1, 12))))
  })

  it('setAlpha ne touche pas aux curseurs d un autre profil', () => {
    selectProfile('collant')
    setAlpha(3)
    expect(scenario.alphaK).toBe(3)
    expect(scenario.cursors).toEqual(PRESETS.collant)
  })

  it('selectProfile(nash) reprend l alpha courant', () => {
    setAlpha(3)
    selectProfile('bluffeur')
    selectProfile('nash')
    expect(scenario.cursors).toEqual(nashCursors(3))
  })

  it('setAlpha refuse un k hors de 0 a 4 ou non entier, sans rien modifier', () => {
    const before = JSON.parse(JSON.stringify(scenario))
    for (const k of [5, -1, 1.5, Number.NaN]) expect(() => setAlpha(k)).toThrow(RangeError)
    expect(JSON.parse(JSON.stringify(scenario))).toEqual(before)
  })

  it('setCursor refuse un k hors de 0 a 12 ou non entier, sans rien modifier', () => {
    const before = JSON.parse(JSON.stringify(scenario))
    for (const k of [13, -1, 2.5, Number.NaN]) expect(() => setCursor('bet', 'V', k)).toThrow(RangeError)
    expect(JSON.parse(JSON.stringify(scenario))).toEqual(before)
    expect(scenario.profile).toBe('nash')
  })

  it('currentP1 construit la CPD en rationnels exacts depuis les curseurs', () => {
    setCursor('bet', 'V', 5)
    expect(currentP1().bet.V.toString()).toBe('5/12')
    expect(currentP1().bet.D.toString()).toBe('0')
  })
})

describe('strategie de J2 et coups observes (INF-03)', () => {
  it('setP2Cursor refuse une valeur hors grille sans rien ecrire', () => {
    const before = JSON.parse(JSON.stringify(scenario.p2))
    for (const k of [13, -1, 2.5, Number.NaN]) expect(() => setP2Cursor('call', 'D', k)).toThrow(RangeError)
    expect(scenario.p2).toEqual(before)
    expect(scenario.p2).toEqual(NASH_P2_CURSORS)
  })

  it('setP2Cursor ne bouge que ce curseur, et resetP2Nash rend NASH_P2_CURSORS', () => {
    setP2Cursor('call', 'D', 6)
    expect(scenario.p2.call.D).toBe(6)
    expect(scenario.p2.call.V).toBe(NASH_P2_CURSORS.call.V)
    expect(scenario.p2.bet).toEqual(NASH_P2_CURSORS.bet)
    resetP2Nash()
    expect(scenario.p2).toEqual(NASH_P2_CURSORS)
  })

  it('resetP2Nash ne partage pas l objet de reference NASH_P2_CURSORS', () => {
    resetP2Nash()
    setP2Cursor('bet', 'V', 7)
    expect(NASH_P2_CURSORS.bet.V).toBe(4)
  })

  it('currentP2 construit la CPD de J2 en rationnels exacts', () => {
    setP2Cursor('call', 'D', 6)
    expect(currentP2().call.D.toString()).toBe('1/2')
    expect(currentP2().bet.V.toString()).toBe('1/3')
  })

  it('setA1 remet a2 au premier coup legal et a3 a null', () => {
    setA1('check')
    expect(scenario.a1).toBe('check')
    expect(scenario.a2).toBe('check')
    expect(scenario.a3).toBeNull()
    setA1('mise')
    expect(scenario.a1).toBe('mise')
    expect(scenario.a2).toBe('suit')
    expect(scenario.a3).toBeNull()
  })

  it('setA2 puis setA3, et setA2 remet a3 a null', () => {
    setA1('check')
    setA2('mise')
    setA3('suit')
    expect(scenario.a2).toBe('mise')
    expect(scenario.a3).toBe('suit')
    setA2('check')
    expect(scenario.a3).toBeNull()
  })

  it('ne change pas quand la langue change', () => {
    setP2Cursor('call', 'D', 6)
    setA1('check')
    setA2('mise')
    setA3('couche')
    const before = JSON.parse(JSON.stringify(scenario))
    setLocale('en')
    expect(JSON.parse(JSON.stringify(scenario))).toEqual(before)
  })
})

describe('tout le module suit la CPD de J2 choisie (INF-03, WEB-06)', () => {
  it('les cles de situation des deux animations changent avec scenario.p2', () => {
    const ve = veSituationKey()
    const ct = ctSituationKey()
    setP2Cursor('call', 'D', 6)
    expect(veSituationKey()).not.toBe(ve)
    expect(ctSituationKey()).not.toBe(ct)
  })

  it('inferenceNetwork utilise currentP2 : la CPD A2 suit un curseur modifie', () => {
    const at = (net: ReturnType<typeof inferenceNetwork>) =>
      net.cpds.A2.get({ C2: 'D', A1: 'mise', A2: 'suit' }).toString()
    expect(at(inferenceNetwork())).toBe('1/3')
    setP2Cursor('call', 'D', 6)
    expect(at(inferenceNetwork())).toBe('1/2')
  })

  it('outside() est identique pour les trois cartes de J2 du calculateur', () => {
    const seen = (['V', 'D', 'R'] as const).map((c2) => {
      scenario.c2 = c2
      const v = outside()
      return JSON.stringify({ z: v.z.toString(), win: v.winMass.toString(), p: v.pWin?.toString() ?? null, rows: v.rows.map((r) => r.mass.toString()) })
    })
    expect(seen[1]).toBe(seen[0])
    expect(seen[2]).toBe(seen[0])
  })

  it('outside() lit a1, a2, a3 du scenario et la CPD de J2 choisie', () => {
    expect(outside().pWin?.toString()).toBe('4/7')
    setP2Cursor('call', 'V', 12)
    expect(outside().pWin?.toString()).not.toBe('4/7')
  })

  it('le calculateur de phase 1 garde NASH_P2 : sa table de Bayes ne change pas avec un curseur de J2', () => {
    const before = render(Calculator).body
    setP2Cursor('call', 'D', 6)
    setP2Cursor('bet', 'R', 0)
    expect(render(Calculator).body).toBe(before)
  })
})
