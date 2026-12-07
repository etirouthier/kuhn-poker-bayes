import { afterEach, describe, expect, it } from 'vitest'
import { CARDS, nashP1, type P1Cpd } from '../src/core/kuhn/network'
import { PRESETS, nashCursors } from '../src/core/kuhn/presets'
import { Rational } from '../src/core/num/rational'
import { locale, setLocale } from '../src/state/locale.svelte'
import { currentP1, scenario, selectProfile, setAlpha, setCursor } from '../src/state/scenario.svelte'

/** Remet le scenario a son etat d'ouverture, sans passer par les fonctions testees. */
function resetScenario() {
  scenario.alphaK = 2
  scenario.display = 'fraction'
  scenario.c2 = 'D'
  scenario.a1 = 'mise'
  scenario.profile = 'nash'
  scenario.cursors = nashCursors(2)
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
