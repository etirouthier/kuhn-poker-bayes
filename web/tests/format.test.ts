import { describe, expect, it } from 'vitest'
import { Rational } from '../src/core/num/rational'
import {
  DECIMAL_DIGITS,
  decimalSeparator,
  distinguishingDigits,
  formatDecimal,
  formatFloat,
  formatFraction,
  formatLevel,
  formatSci,
  messageParts,
} from '../src/ui/format'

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

describe('formatFloat', () => {
  it('arrondit par toFixed avec le separateur de la langue', () => {
    expect(formatFloat(0.5, 3, 'fr')).toBe('0,500')
    expect(formatFloat(0.5, 3, 'en')).toBe('0.500')
    expect(formatFloat(1 / 3, 2, 'en')).toBe('0.33')
    expect(formatFloat(2, 0, 'fr')).toBe('2')
  })

  it('ecrit le signe moins en U+2212 et « + » seulement si signed et positif', () => {
    expect(formatFloat(-0.25, 3, 'en')).toBe('−0.250')
    expect(formatFloat(0.25, 3, 'en', true)).toBe('+0.250')
    expect(formatFloat(0.25, 3, 'en')).toBe('0.250')
    expect(formatFloat(-0.25, 3, 'en', true)).toBe('−0.250')
  })

  it('n ecrit aucun signe quand le texte arrondi est nul', () => {
    expect(formatFloat(-0.0004, 3, 'fr')).toBe('0,000')
    expect(formatFloat(0.0004, 3, 'fr', true)).toBe('0,000')
    expect(formatFloat(-0, 3, 'en', true)).toBe('0.000')
  })

  it('leve une RangeError pour une valeur non finie', () => {
    expect(() => formatFloat(Number.NaN, 3, 'fr')).toThrow(RangeError)
    expect(() => formatFloat(Number.POSITIVE_INFINITY, 3, 'fr')).toThrow(RangeError)
    expect(() => formatFloat(Number.NEGATIVE_INFINITY, 3, 'en')).toThrow(RangeError)
  })
})

describe('formatSci', () => {
  it('coefficient sans zeros finaux, exposant negatif en U+2212', () => {
    expect(formatSci(1e-9, 'fr')).toEqual({ coefficient: '1', exponent: '−9' })
    expect(formatSci(3.25e-8, 'en', 3)).toEqual({ coefficient: '3.25', exponent: '−8' })
    expect(formatSci(3.2e-8, 'en')).toEqual({ coefficient: '3.2', exponent: '−8' })
  })

  it('separateur de la langue, exposant positif sans signe', () => {
    expect(formatSci(3.25e-8, 'fr', 3).coefficient).toBe('3,25')
    expect(formatSci(1250, 'en', 3)).toEqual({ coefficient: '1.25', exponent: '3' })
  })

  it('zero, valeur negative, nombre de chiffres', () => {
    expect(formatSci(0, 'fr')).toEqual({ coefficient: '0', exponent: '0' })
    expect(formatSci(-4.5e-3, 'fr')).toEqual({ coefficient: '−4,5', exponent: '−3' })
    expect(formatSci(1.23456e-5, 'en', 2)).toEqual({ coefficient: '1.2', exponent: '−5' })
  })

  it('leve une RangeError pour une valeur non finie', () => {
    expect(() => formatSci(Number.NaN, 'fr')).toThrow(RangeError)
    expect(() => formatSci(Number.POSITIVE_INFINITY, 'fr')).toThrow(RangeError)
  })
})

describe('formatLevel', () => {
  it('pourcentage entier, U+00A0 en français, collé en anglais', () => {
    expect(formatLevel(0.95, 'fr')).toBe('95 %')
    expect(formatLevel(0.95, 'en')).toBe('95%')
    expect(formatLevel(0.9, 'fr')).toBe('90 %')
    expect(formatLevel(0.975, 'en')).toBe('98%')
  })

  it('arrondit sans dérive de virgule flottante et refuse une valeur non finie', () => {
    expect(formatLevel(0.57, 'en')).toBe('57%')
    expect(formatLevel(0.29, 'en')).toBe('29%')
    expect(() => formatLevel(Number.NaN, 'fr')).toThrow(RangeError)
  })
})

describe('messageParts', () => {
  it('coupe autour des emplacements listés et laisse les autres {nom} dans le texte', () => {
    expect(messageParts('a {x} b {y}', ['x'])).toEqual([{ text: 'a ' }, { slot: 'x' }, { text: ' b {y}' }])
  })

  it('un emplacement absent du texte n\'apparaît pas, un texte sans marqueur rend une seule partie', () => {
    expect(messageParts('sans marqueur', ['x'])).toEqual([{ text: 'sans marqueur' }])
    expect(messageParts('sans marqueur', [])).toEqual([{ text: 'sans marqueur' }])
    expect(messageParts('a {x}', ['x', 'z'])).toEqual([{ text: 'a ' }, { slot: 'x' }])
  })

  it('emplacements en début, en fin, voisins ou répétés : aucune partie de texte vide', () => {
    expect(messageParts('{a}{b} fin', ['a', 'b'])).toEqual([{ slot: 'a' }, { slot: 'b' }, { text: ' fin' }])
    expect(messageParts('{a} et {a}', ['a'])).toEqual([{ slot: 'a' }, { text: ' et ' }, { slot: 'a' }])
    expect(messageParts('', ['a'])).toEqual([])
  })

  it('le nom d\'un emplacement est pris littéralement (aucune expression régulière)', () => {
    expect(messageParts('x {a.b} {axb}', ['a.b'])).toEqual([{ text: 'x ' }, { slot: 'a.b' }, { text: ' {axb}' }])
  })
})

describe('distinguishingDigits : deux valeurs differentes ne se lisent jamais egales (WR-B01)', () => {
  it('garde les decimales de base quand elles suffisent, ou quand les valeurs sont exactement egales', () => {
    expect(distinguishingDigits([0.4, 0.45], 3)).toBe(3)
    expect(distinguishingDigits([0.5, 0.5], 3)).toBe(3)
    expect(distinguishingDigits([0.5], 2)).toBe(2)
    expect(distinguishingDigits([null, 0.5], 2)).toBe(2)
  })

  it('monte jusqu\'au plus petit nombre de decimales qui separe les valeurs', () => {
    expect(distinguishingDigits([0.42604, 0.42561], 3)).toBe(4)
    expect(distinguishingDigits([0.42604, 0.42601], 3)).toBe(5)
    expect(distinguishingDigits([0.43, 0.434], 2)).toBe(3)
  })

  it('plafonne a 6 ; un zero signe n\'est pas une difference', () => {
    expect(distinguishingDigits([0.1, 0.1 + 1e-9], 3)).toBe(6)
    expect(distinguishingDigits([0, -1e-9], 3)).toBe(6)
    expect(distinguishingDigits([0, -0.0001], 2)).toBe(4)
  })
})
