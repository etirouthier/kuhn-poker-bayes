import { afterEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { Rational } from '../src/core/num/rational'
import { setLocale } from '../src/state/locale.svelte'
import { scenario } from '../src/state/scenario.svelte'
import Frac from '../src/ui/Frac.svelte'

const of = Rational.of

function html(value: Rational, signed = false): string {
  return render(Frac, { props: { value, signed } }).body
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

describe('Frac (WEB-07)', () => {
  it('garde la chaine exacte du moteur dans data-value, quel que soit le mode, la langue et signed', () => {
    for (const display of ['fraction', 'decimal'] as const) {
      for (const lang of ['fr', 'en'] as const) {
        scenario.display = display
        setLocale(lang)
        expect(html(of(11, 27))).toContain('data-value="11/27"')
        expect(html(of(-1, 18), true)).toContain('data-value="-1/18"')
        expect(html(of(1), true)).toContain('data-value="1"')
      }
    }
  })

  it('fraction : numerateur et denominateur empiles, entier seul, signe U+2212', () => {
    scenario.display = 'fraction'
    expect(visibleText(html(of(11, 27)))).toBe('11 27')
    expect(html(of(11, 27))).toContain('class="den')
    expect(visibleText(html(of(3)))).toBe('3')
    expect(visibleText(html(of(-1, 18)))).toBe('− 1 18')
  })

  it('decimal : ≈ seulement si la decimale n egale pas la valeur', () => {
    scenario.display = 'decimal'
    setLocale('fr')
    expect(visibleText(html(of(11, 27)))).toBe('≈ 0,4074')
    expect(visibleText(html(of(1, 2)))).toBe('0,5')
    expect(visibleText(html(of(0)))).toBe('0')
    setLocale('en')
    expect(visibleText(html(of(11, 27)))).toBe('≈ 0.4074')
    expect(visibleText(html(of(1, 2)))).toBe('0.5')
  })

  it('signed prefixe + aux gains positifs seulement', () => {
    scenario.display = 'fraction'
    expect(visibleText(html(of(1), true))).toBe('+ 1')
    expect(visibleText(html(of(1)))).toBe('1')
    expect(visibleText(html(of(0), true))).toBe('0')
    expect(visibleText(html(of(-2), true))).toBe('− 2')
    scenario.display = 'decimal'
    expect(visibleText(html(of(1), true))).toBe('+1')
  })

  it('aria-label traduit', () => {
    scenario.display = 'fraction'
    setLocale('fr')
    expect(html(of(11, 27))).toContain('aria-label="11 sur 27"')
    expect(html(of(-1, 18))).toContain('aria-label="moins 1 sur 18"')
    expect(html(of(1), true)).toContain('aria-label="plus 1"')
    scenario.display = 'decimal'
    expect(html(of(11, 27))).toContain('aria-label="environ 0,4074"')
    setLocale('en')
    expect(html(of(11, 27))).toContain('aria-label="about 0.4074"')
  })
})
