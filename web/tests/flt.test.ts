import { afterEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { fr } from '../src/i18n/fr'
import { setLocale } from '../src/state/locale.svelte'
import { scenario } from '../src/state/scenario.svelte'
import Flt from '../src/ui/Flt.svelte'

function html(props: { value: number | null; digits?: number; signed?: boolean; testid?: string }): string {
  return render(Flt, { props }).body
}

function visibleText(markup: string): string {
  return markup
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

afterEach(() => {
  scenario.display = 'fraction'
  setLocale('fr')
})

describe('Flt (EST-03, exact contre flottant)', () => {
  it('rend « ≈ » puis la decimale a 3 chiffres, data-kind="float" et data-value', () => {
    setLocale('fr')
    const markup = html({ value: 0.5 })
    expect(visibleText(markup)).toBe('≈ 0,500')
    expect(markup).toContain('data-kind="float"')
    expect(markup).toContain('data-value="0.5"')
    expect(markup).toContain('role="math"')
    setLocale('en')
    expect(visibleText(html({ value: 0.5 }))).toBe('≈ 0.500')
  })

  it('ne suit pas la bascule fraction / decimal du bandeau', () => {
    for (const display of ['fraction', 'decimal'] as const) {
      scenario.display = display
      expect(visibleText(html({ value: 0.5 }))).toBe('≈ 0,500')
      expect(html({ value: 0.5 })).not.toContain('class="den')
    }
  })

  it('aria-label dit « environ », le signe vient apres comme pour Frac', () => {
    setLocale('fr')
    expect(html({ value: 0.5 })).toContain('aria-label="environ 0,500"')
    expect(html({ value: -0.25 })).toContain('aria-label="moins environ 0,250"')
    expect(html({ value: 0.25, signed: true })).toContain('aria-label="plus environ 0,250"')
    setLocale('en')
    expect(html({ value: 0.5 })).toContain('aria-label="about 0.500"')
  })

  it('digits, signe U+2212 et « + » seulement si signed et positif', () => {
    setLocale('en')
    expect(visibleText(html({ value: -0.25 }))).toBe('≈ −0.250')
    expect(visibleText(html({ value: 0.25, signed: true }))).toBe('≈ +0.250')
    expect(visibleText(html({ value: 0.25 }))).toBe('≈ 0.250')
    expect(visibleText(html({ value: -0.0004, signed: true }))).toBe('≈ 0.000')
    expect(visibleText(html({ value: 1 / 3, digits: 5 }))).toBe('≈ 0.33333')
  })

  it('pose testid en data-testid', () => {
    expect(html({ value: 0.5, testid: 'est-cmp-em' })).toContain('data-testid="est-cmp-em"')
    expect(html({ value: null, testid: 'est-cmp-em' })).toContain('data-testid="est-cmp-em"')
  })

  it('null : tiret cercle et « aucune donnée », jamais un nombre (D-06)', () => {
    setLocale('fr')
    const markup = html({ value: null })
    expect(markup).toContain('data-kind="none"')
    expect(markup).not.toContain('data-kind="float"')
    expect(markup).toContain('aria-hidden="true"')
    const text = visibleText(markup)
    expect(text).toBe(fr['est.nodata'])
    expect(text).not.toMatch(/[0-9≈]/)
    setLocale('en')
    expect(visibleText(html({ value: null }))).toBe('no data')
  })

  it('NaN et ±Infinity levent une erreur, aucun rendu ne contient « NaN »', () => {
    expect(() => html({ value: Number.NaN })).toThrow(RangeError)
    expect(() => html({ value: Number.POSITIVE_INFINITY })).toThrow(RangeError)
    expect(() => html({ value: Number.NEGATIVE_INFINITY })).toThrow(RangeError)
    for (const value of [null, 0, 0.5, -0.25, 1e-12]) {
      expect(html({ value })).not.toContain('NaN')
    }
  })
})
