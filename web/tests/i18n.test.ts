import { afterEach, describe, expect, it } from 'vitest'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { detectLocale, locale, setLocale, t } from '../src/state/locale.svelte'

afterEach(() => setLocale('fr'))

describe('detectLocale (D-06)', () => {
  it('ouvre en francais si la premiere langue commence par fr', () => {
    expect(detectLocale(['fr-FR'])).toBe('fr')
    expect(detectLocale(['fr'])).toBe('fr')
    expect(detectLocale(['fr-CA', 'en'])).toBe('fr')
    expect(detectLocale(['FR-fr'])).toBe('fr')
  })
  it('ouvre en anglais sinon, et sans navigator', () => {
    expect(detectLocale(['en-US'])).toBe('en')
    expect(detectLocale(['de-DE', 'fr-FR'])).toBe('en')
    expect(detectLocale([])).toBe('en')
    expect(detectLocale(undefined)).toBe('en')
  })
})

function params(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort()
}

describe('dictionnaires (WEB-02)', () => {
  it('ont les memes cles', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort())
    expect(Object.keys(fr).length).toBeGreaterThan(0)
  })
  it('ont les memes parametres {nom} pour chaque cle, et aucune valeur vide', () => {
    for (const key of Object.keys(fr) as (keyof typeof fr)[]) {
      expect(fr[key].trim(), `fr ${key} vide`).not.toBe('')
      expect(en[key].trim(), `en ${key} vide`).not.toBe('')
      expect(params(en[key]), `parametres de ${key}`).toEqual(params(fr[key]))
    }
  })
})

describe('t', () => {
  it('nomme les cartes selon la langue (D-07)', () => {
    setLocale('fr')
    expect([t('card.V.short'), t('card.D.short'), t('card.R.short')]).toEqual(['V', 'D', 'R'])
    expect([t('card.V.name'), t('card.D.name'), t('card.R.name')]).toEqual(['Valet', 'Dame', 'Roi'])
    setLocale('en')
    expect([t('card.V.short'), t('card.D.short'), t('card.R.short')]).toEqual(['J', 'Q', 'K'])
    expect([t('card.V.name'), t('card.D.name'), t('card.R.name')]).toEqual(['Jack', 'Queen', 'King'])
  })
  it('nomme les actions', () => {
    setLocale('en')
    expect([t('action.mise'), t('action.check'), t('action.suit'), t('action.couche')]).toEqual([
      'bet',
      'check',
      'call',
      'fold',
    ])
  })
  it('lang.toggle nomme l autre langue', () => {
    setLocale('fr')
    expect(t('lang.toggle')).toBe('English')
    setLocale('en')
    expect(t('lang.toggle')).toBe('Français')
  })
  it('remplace les parametres', () => {
    setLocale('fr')
    expect(t('frac.over', { n: '11', d: '27' })).toBe('11 sur 27')
    setLocale('en')
    expect(t('frac.over', { n: '11', d: '27' })).toBe('11 over 27')
  })
  it('laisse {nom} visible si le parametre manque, sans exception', () => {
    setLocale('fr')
    expect(t('frac.over', { n: '11' })).toBe('11 sur {d}')
    expect(t('frac.over')).toBe('{n} sur {d}')
  })
  it('locale.lang suit setLocale', () => {
    setLocale('en')
    expect(locale.lang).toBe('en')
    setLocale('fr')
    expect(locale.lang).toBe('fr')
  })
})
