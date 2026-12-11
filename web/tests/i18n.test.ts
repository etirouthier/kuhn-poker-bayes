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
  it('fr : espace insecable (U+00A0) devant « : », « ; », « ? » et « ! », jamais une espace ordinaire (B2-WR-04)', () => {
    const bad = Object.entries(fr).filter(([, value]) => /[^\s\u00a0\u202f] [:;?!]/.test(value))
    expect(bad.map(([key]) => key)).toEqual([])
    // La regle est vivante : elle voit bien l'espace ordinaire, et les chaines de la phase portent bien des U+00A0.
    expect(/[^\s\u00a0\u202f] [:;?!]/.test('Taille : 3')).toBe(true)
    expect(Object.values(fr).filter((value) => /\u00a0[:;?!]/.test(value)).length).toBeGreaterThan(40)
  })
})

// Pitfall 14 (02-RESEARCH) : les textes du module Inference ne citent aucun nombre du jeu. Tout nombre vu par
// l'apprenant passe par Frac ou Freq. Une fois retires les parametres {x}, les noms de variables (C1, C2, A1, A2,
// A3) et les joueurs (J1, J2, P1, P2), il ne reste que les constantes 0 et 1, ecrites comme nombres isoles.
const MODULE_PREFIXES = ['inf.', 'ctl.', 'fig.', 'fac.', 've.', 'ct.', 'cc.', 'jt.', 'fq.', 'out.', 'val.']

function isModuleKey(key: string): boolean {
  return key === 'nav.inference' || MODULE_PREFIXES.some((p) => key.startsWith(p))
}

/** Chiffres restants d'un texte, une fois retires parametres, noms de variables, joueurs et nombres 0 et 1 isoles. */
function gameDigits(text: string): string {
  return text
    .replace(/\{\w+\}/g, '')
    .replace(/\b(?:C1|C2|A1|A2|A3|J1|J2|P1|P2)\b/g, '')
    .replace(/\b[01]\b/g, '')
    .replace(/\D/g, '')
}

describe('dictionnaires : aucun nombre du jeu dans les textes du module (Pitfall 14)', () => {
  const keys = (Object.keys(fr) as (keyof typeof fr)[]).filter(isModuleKey)

  it('couvre des cles du module Inference (garde contre un prefixe faux)', () => {
    expect(keys.length).toBeGreaterThan(20)
    expect(keys).toContain('nav.inference')
  })

  it('aucune valeur ne contient de chiffre hors des nombres isoles 0 et 1, en francais et en anglais', () => {
    const hits: string[] = []
    for (const key of keys) {
      for (const [lang, dict] of [['fr', fr], ['en', en]] as const) {
        const digits = gameDigits(dict[key])
        if (digits !== '') hits.push(`${lang} ${key} : ${dict[key]}`)
      }
    }
    expect(hits).toEqual([])
  })

  it('refuse « 36 cases » et accepte « somme à 1 » (le test lui-meme est teste)', () => {
    expect(gameDigits('36 cases')).not.toBe('')
    expect(gameDigits('somme à 1')).toBe('')
    expect(gameDigits('Z vaut 0')).toBe('')
    expect(gameDigits('P(C1 | C2, A1) pour J1 et P2 avec {x}')).toBe('')
    expect(gameDigits('probabilité 0,5')).not.toBe('')
    expect(gameDigits('1/6')).not.toBe('')
    expect(gameDigits('10 cartes')).not.toBe('')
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
