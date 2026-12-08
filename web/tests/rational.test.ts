import { describe, expect, it } from 'vitest'
import { Rational } from '../src/core/num/rational'

const of = Rational.of

describe('Rational (base)', () => {
  it('reduit et normalise le signe', () => {
    expect(of(2, 4).toString()).toBe('1/2')
    expect(of(1, -2).toString()).toBe('-1/2')
  })

  it('refuse un nombre non entier', () => {
    expect(() => of(0.5)).toThrow(RangeError)
  })

  it('parse strictement', () => {
    expect(() => Rational.parse('3/0')).toThrow()
    expect(() => Rational.parse('1.5')).toThrow()
    expect(Rational.parse('-1/18').eq(of(-1, 18))).toBe(true)
  })

  it('calcule exactement', () => {
    expect(of(1, 3).add(of(1, 6)).toString()).toBe('1/2')
    expect(() => Rational.ONE.div(Rational.ZERO)).toThrow()
  })

  it('compare', () => {
    expect(of(1, 3).cmp(of(1, 2))).toBe(-1)
    expect(of(1, 2).cmp(of(2, 4))).toBe(0)
    expect(of(3, 2).cmp(of(1, 2))).toBe(1)
  })
})

describe('Rational.toDecimal (BigInt, demi-ecart vers l infini)', () => {
  it('arrondit a digits chiffres', () => {
    expect(of(11, 27).toDecimal(4)).toBe('0.4074')
    expect(of(-1, 18).toDecimal(3)).toBe('-0.056')
    expect(of(2, 3).toDecimal(0)).toBe('1')
  })

  it('retire les zeros finaux et le point final', () => {
    expect(of(1).toDecimal(4)).toBe('1')
    expect(of(1, 4).toDecimal(4)).toBe('0.25')
    expect(of(3).toDecimal(2)).toBe('3')
  })

  it('arrondit les demis en s eloignant de zero', () => {
    expect(of(1, 8).toDecimal(2)).toBe('0.13')
    expect(of(-1, 8).toDecimal(2)).toBe('-0.13')
  })

  it('ne produit jamais -0', () => {
    expect(of(-1, 30000).toDecimal(4)).toBe('0')
    expect(Rational.ZERO.toDecimal(4)).toBe('0')
  })

  it('ne passe pas par Number sur de grandes valeurs', () => {
    const big = of(10n ** 30n + 1n, 10n ** 30n)
    expect(big.toDecimal(4)).toBe('1')
    expect(of(10n ** 30n + 1n, 3n * 10n ** 29n).toDecimal(2)).toBe('3.33')
  })

  it('refuse un nombre de chiffres invalide', () => {
    expect(() => of(1, 2).toDecimal(-1)).toThrow(RangeError)
    expect(() => of(1, 2).toDecimal(1.5)).toThrow(RangeError)
  })
})

describe('Rational.toNumber (jamais de NaN silencieux)', () => {
  it('reste exact sur les valeurs ordinaires', () => {
    expect(of(1, 4).toNumber()).toBe(0.25)
    expect(of(-3, 8).toNumber()).toBe(-0.375)
    expect(Rational.ZERO.toNumber()).toBe(0)
  })

  it('met les operandes hors plage a l echelle au lieu de renvoyer NaN', () => {
    const x = of(10n ** 400n, 10n ** 400n + 1n).toNumber()
    expect(Number.isFinite(x)).toBe(true)
    expect(x).toBeCloseTo(1, 12)
    expect(of(-(10n ** 400n), 2n * 10n ** 400n).toNumber()).toBeCloseTo(-0.5, 12)
    expect(of(10n ** 400n + 1n, 10n ** 400n).toNumber()).toBeCloseTo(1, 12)
  })

  it('ne leve pas a tort quand le quotient tient dans un flottant', () => {
    expect(of(2n ** 1010n, 3n).toNumber()).toBeCloseTo(2 ** 1010 / 3, -290)
    expect(of(2n ** 1100n, 2n ** 1090n).toNumber()).toBe(1024)
    expect(of(1n, 3n * 2n ** 1100n).toNumber()).toBe(0)
  })

  it('leve une RangeError quand le quotient depasse la plage des flottants', () => {
    expect(() => of(10n ** 400n, 3n).toNumber()).toThrow(RangeError)
    expect(() => of(2n ** 1030n, 1n).toNumber()).toThrow(RangeError)
    expect(() => of(-(10n ** 400n), 3n).toNumber()).toThrow(RangeError)
  })
})
