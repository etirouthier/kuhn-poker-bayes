/**
 * Exact conversion of a finite double to a rational (a double is a dyadic rational: m x 2^e).
 * Same value as Python's Fraction(x): floatToRational(0.1) is 3602879701896397/36028797018963968, not 1/10.
 * Used where an estimate computed in floats must be decided exactly (EST-07): nothing is rounded here.
 * The bits are read through a DataView, with no decimal string in between.
 */
import { Rational } from './rational'

const MANTISSA_BITS = 52n
const EXPONENT_BIAS = 1075 // 1023 + 52: x = mantissa x 2^(biased - 1075), subnormals use biased = 1

export function floatToRational(x: number): Rational {
  if (!Number.isFinite(x)) throw new RangeError(`floatToRational: ${x} n'est pas un flottant fini`)
  const view = new DataView(new ArrayBuffer(8))
  view.setFloat64(0, x)
  const bits = view.getBigUint64(0)
  const negative = bits >> 63n === 1n
  const biased = Number((bits >> MANTISSA_BITS) & 0x7ffn)
  const fraction = bits & ((1n << MANTISSA_BITS) - 1n)
  const mantissa = biased === 0 ? fraction : fraction | (1n << MANTISSA_BITS)
  const exponent = (biased === 0 ? 1 : biased) - EXPONENT_BIAS
  const signed = negative ? -mantissa : mantissa
  // Rational.of reduces by the gcd, so the result is the canonical fraction of the dyadic number.
  return exponent >= 0 ? Rational.of(signed << BigInt(exponent), 1n) : Rational.of(signed, 1n << BigInt(-exponent))
}
