import { describe, expect, it } from 'vitest'
import { Rational } from '../src/core/num/rational'
import { DECIMAL_DIGITS, decimalSeparator, formatDecimal, formatFraction } from '../src/ui/format'

const of = Rational.of

describe('decimalSeparator', () => {
  it('suit la langue', () => {
    expect(decimalSeparator('fr')).toBe(',')
    expect(decimalSeparator('en')).toBe('.')
  })
})

describe('formatDecimal', () => {
  it('utilise 4 chiffres par defaut', () => {
    expect(DECIMAL_DIGITS).toBe(4)
  })

  it('marque approx quand la decimale n egale pas la valeur', () => {
    expect(formatDecimal(of(11, 27), 'fr')).toEqual({ text: '0,4074', approx: true })
    expect(formatDecimal(of(11, 27), 'en')).toEqual({ text: '0.4074', approx: true })
    expect(formatDecimal(of(-1, 18), 'en', 3)).toEqual({ text: '−0.056', approx: true })
  })

  it('ne marque pas approx quand la decimale est exacte', () => {
    expect(formatDecimal(of(1, 4), 'fr')).toEqual({ text: '0,25', approx: false })
    expect(formatDecimal(of(-1, 2), 'fr')).toEqual({ text: '−0,5', approx: false })
    expect(formatDecimal(of(3), 'en')).toEqual({ text: '3', approx: false })
    expect(formatDecimal(Rational.ZERO, 'fr')).toEqual({ text: '0', approx: false })
  })

  it('marque approx une valeur arrondie a zero, sans signe moins', () => {
    expect(formatDecimal(of(-1, 30000), 'en')).toEqual({ text: '0', approx: true })
  })

  it('un demi exact arrondi vers le haut est approx', () => {
    expect(formatDecimal(of(1, 8), 'en', 2)).toEqual({ text: '0.13', approx: true })
  })
})

describe('formatFraction', () => {
  it('separe le signe U+2212', () => {
    expect(formatFraction(of(-1, 18))).toEqual({ sign: '−', num: '1', den: '18' })
  })

  it('den est null pour un entier', () => {
    expect(formatFraction(of(2))).toEqual({ sign: '', num: '2', den: null })
    expect(formatFraction(Rational.ZERO)).toEqual({ sign: '', num: '0', den: null })
  })
})
