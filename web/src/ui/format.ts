/**
 * Localised display of exact rationals (WEB-07).
 * UI layer: the core stays free of Intl and of any language notion. `lang` is a plain
 * Intl language tag ('fr', 'en'); this module depends on no store.
 * Rounding is done by Rational.toDecimal in BigInt, never through Number.
 */
import type { Rational } from '../core/num/rational'

/** Digits shown after the decimal separator (01-UI-SPEC, Frac). */
export const DECIMAL_DIGITS = 4

const MINUS = '−'

const separators = new Map<string, string>()

/** Decimal separator of a language, read from Intl and cached per language. */
export function decimalSeparator(lang: string): string {
  const cached = separators.get(lang)
  if (cached !== undefined) return cached
  const part = new Intl.NumberFormat(lang).formatToParts(1.1).find((p) => p.type === 'decimal')
  const sep = part?.value ?? '.'
  separators.set(lang, sep)
  return sep
}

/** Stub (RED, 02-16): the localised count is written in the GREEN step. */
export function formatCount(n: bigint | number, lang: string): string {
  void lang
  return String(n)
}

/** Fraction parts with the U+2212 sign split off; `den` is null for an integer. */
export function formatFraction(r: Rational): { sign: '' | '−'; num: string; den: string | null } {
  const abs = r.n < 0n ? -r.n : r.n
  return {
    sign: r.n < 0n ? MINUS : '',
    num: abs.toString(),
    den: r.d === 1n ? null : r.d.toString(),
  }
}

/**
 * Decimal text in the given language. `approx` is true iff the displayed decimal differs from
 * the value, i.e. n * 10^digits is not divisible by d. The "≈" marker and any "+" prefix are
 * rendered by the Frac component, not here.
 */
export function formatDecimal(
  r: Rational,
  lang: string,
  digits: number = DECIMAL_DIGITS,
): { text: string; approx: boolean } {
  const ascii = r.toDecimal(digits)
  const text = ascii.replace('.', decimalSeparator(lang)).replace('-', MINUS)
  const approx = (r.n * 10n ** BigInt(digits)) % r.d !== 0n
  return { text, approx }
}
