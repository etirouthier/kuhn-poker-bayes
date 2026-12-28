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

/**
 * A whole count ("out of 1 000 deals") in the given language, with the thousands separator of that language
 * (a narrow no-break space in French, a comma in English). Display only: the rounding is the engine's
 * (`roundCount`), this never rounds. `Intl.NumberFormat` is native, so no dependency.
 */
export function formatCount(n: bigint | number, lang: string): string {
  return new Intl.NumberFormat(lang).format(n)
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
 * Text of a floating-point estimate (module 2), fixed to `digits` decimals in the language of the reader.
 * A float is never exact: the "≈" marker is rendered by the Flt component, not here. A value that rounds to
 * zero carries no sign (no "−0,000"); "+" is written only when `signed` and the rounded value is positive.
 * A non-finite value is a bug of the caller (absent data is `null`, handled by Flt), never displayed (D-06).
 */
export function formatFloat(x: number, digits: number, lang: string, signed: boolean = false): string {
  if (!Number.isFinite(x)) throw new RangeError(`formatFloat: non-finite value ${String(x)}`)
  const fixed = x.toFixed(digits)
  const zero = !/[1-9]/.test(fixed)
  const text = fixed.replace('-', '').replace('.', decimalSeparator(lang))
  if (zero) return text
  if (x < 0) return MINUS + text
  return signed ? '+' + text : text
}

/** `x` fixed to `digits` decimals as the reader sees it: a value that rounds to zero carries no sign (as `formatFloat`). */
function fixedKey(x: number, digits: number): string {
  const fixed = x.toFixed(digits)
  return /[1-9]/.test(fixed) ? fixed : fixed.replace('-', '')
}

/**
 * Smallest number of decimals, from `base` up to `cap` (6), at which the compared `values` all show differently. Two values that
 * differ must not read as equal (« ≈ 0,426 contre ≈ 0,426 » next to « the greater »): the digits of the numbers of one sentence or
 * one column are chosen together. Values that are exactly equal stay at `base` (nothing to tell apart); `null` is ignored. When
 * the values still collide at `cap` it returns `cap`, the best the display can do.
 */
export function distinguishingDigits(values: readonly (number | null)[], base: number, cap: number = 6): number {
  const numbers = values.filter((v): v is number => v !== null && Number.isFinite(v))
  const distinct = new Set(numbers).size
  if (distinct < 2) return base
  for (let d = base; d <= cap; d++) {
    if (new Set(numbers.map((v) => fixedKey(v, d))).size === distinct) return d
  }
  return Math.max(base, cap)
}

/**
 * Scientific notation of a float, as the two parts Flt renders around "× 10": the coefficient (trailing zeros
 * removed, decimal separator of the language) and the exponent (U+2212 for a negative one). `digits` is the
 * number of significant digits. Used for tiny magnitudes (EM gain, stopping threshold).
 */
export function formatSci(x: number, lang: string, digits: number = 3): { coefficient: string; exponent: string } {
  if (!Number.isFinite(x)) throw new RangeError(`formatSci: non-finite value ${String(x)}`)
  const [mantissa, exp] = x.toExponential(digits - 1).split('e') as [string, string]
  const trimmed = mantissa.includes('.') ? mantissa.replace(/\.?0+$/, '') : mantissa
  return {
    coefficient: trimmed.replace('.', decimalSeparator(lang)).replace('-', MINUS),
    exponent: String(Number(exp)).replace('-', MINUS),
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

/**
 * Credible level as a whole percentage in the reader's language ("95 %" with a no-break space in French,
 * "95%" in English). Display only: the level itself stays the engine's `CREDIBLE_LEVEL`.
 */
export function formatLevel(level: number, lang: string): string {
  if (!Number.isFinite(level)) throw new RangeError(`formatLevel: non-finite value ${String(level)}`)
  const percent = String(Math.round(level * 100))
  return lang === 'fr' ? `${percent} %` : `${percent}%`
}

/** One piece of a translated message: plain text, or the place where a component goes. */
export type MessagePart = { text: string } | { slot: string }

/**
 * Splits a translated message around its `{slot}` markers so that a component (PosteriorNumber, PosteriorInterval,
 * TruthNumber) can sit inside the sentence instead of a number formatted as text. Only the listed slots are cut:
 * any other `{name}` stays in the text. A slot absent from the text yields no part, a repeated slot yields one
 * part per occurrence, and empty text between two markers is dropped.
 */
export function messageParts(text: string, slots: readonly string[]): MessagePart[] {
  if (slots.length === 0) return text === '' ? [] : [{ text }]
  const escaped = slots.map((slot) => slot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const marker = new RegExp(`\\{(${escaped.join('|')})\\}`, 'g')
  const parts: MessagePart[] = []
  let last = 0
  for (const match of text.matchAll(marker)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) })
    parts.push({ slot: match[1]! })
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}
