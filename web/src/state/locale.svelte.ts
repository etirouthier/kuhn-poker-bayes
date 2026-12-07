export type Lang = 'fr' | 'en'
export const locale = $state({ lang: 'en' as Lang })
export function detectLocale(_languages: readonly string[] | undefined): Lang {
  return 'en'
}
export function setLocale(_lang: Lang): void {}
export function t(key: string, _params?: Record<string, string>): string {
  return key
}
