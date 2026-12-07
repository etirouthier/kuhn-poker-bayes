/**
 * Store de langue (WEB-02, D-06). Separe du store de scenario : changer de langue ne touche
 * aucun champ du scenario (Pitfall 4), et ce module n'importe pas scenario.svelte.ts.
 * Ni stockage local ni parametre d'URL : la langue d'ouverture vient seulement du navigateur.
 */
import { en } from '../i18n/en'
import { fr, type MessageKey } from '../i18n/fr'

export type Lang = 'fr' | 'en'

const DICTIONARIES: Readonly<Record<Lang, Readonly<Record<MessageKey, string>>>> = { fr, en }

/** Liste blanche a deux valeurs : francais si la premiere langue commence par « fr », anglais sinon. */
export function detectLocale(languages: readonly string[] | undefined): Lang {
  const first = languages?.[0]
  return typeof first === 'string' && first.toLowerCase().startsWith('fr') ? 'fr' : 'en'
}

// Pitfall 5 : aucun acces a navigator sans garde (tests Vitest en environnement node).
export const locale = $state({
  lang: detectLocale(typeof navigator === 'undefined' ? undefined : navigator.languages),
})

export function setLocale(lang: Lang): void {
  locale.lang = lang
}

/** Texte de la langue active ; chaque {nom} est remplace, un parametre manquant reste visible. */
export function t(key: MessageKey, params?: Record<string, string>): string {
  return DICTIONARIES[locale.lang][key].replace(/\{(\w+)\}/g, (whole, name: string) => params?.[name] ?? whole)
}
