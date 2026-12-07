import { Rational } from './rational'

/** Arithmetic the Bayesian-network code is generic over (exact rationals or floats). */
export interface Field<T> {
  zero: T
  one: T
  add(a: T, b: T): T
  sub(a: T, b: T): T
  mul(a: T, b: T): T
  div(a: T, b: T): T
  eq(a: T, b: T): boolean
  isZero(a: T): boolean
  fromRational(r: Rational): T
}

export const RationalField: Field<Rational> = {
  zero: Rational.ZERO,
  one: Rational.ONE,
  add: (a, b) => a.add(b),
  sub: (a, b) => a.sub(b),
  mul: (a, b) => a.mul(b),
  div: (a, b) => a.div(b),
  eq: (a, b) => a.eq(b),
  isZero: (a) => a.isZero(),
  fromRational: (r) => r,
}

export const FloatField: Field<number> = {
  zero: 0,
  one: 1,
  add: (a, b) => a + b,
  sub: (a, b) => a - b,
  mul: (a, b) => a * b,
  div: (a, b) => a / b,
  eq: (a, b) => a === b,
  isZero: (a) => a === 0,
  fromRational: (r) => r.toNumber(),
}
