/**
 * Exact rational number on BigInt, always reduced (gcd) with a positive denominator.
 * No floating point in the arithmetic: only toNumber() converts, at the display border.
 */

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a
  let y = b < 0n ? -b : b
  while (y !== 0n) {
    ;[x, y] = [y, x % y]
  }
  return x
}

function toBigInt(v: bigint | number, what: string): bigint {
  if (typeof v === 'bigint') return v
  if (!Number.isSafeInteger(v)) {
    throw new RangeError(`Rational: ${what} doit etre un entier sur, recu ${v}`)
  }
  return BigInt(v)
}

export class Rational {
  readonly n: bigint
  readonly d: bigint

  private constructor(n: bigint, d: bigint) {
    this.n = n
    this.d = d
  }

  static readonly ZERO = new Rational(0n, 1n)
  static readonly ONE = new Rational(1n, 1n)

  static of(n: bigint | number, d: bigint | number = 1n): Rational {
    const num = toBigInt(n, 'le numerateur')
    const den = toBigInt(d, 'le denominateur')
    if (den === 0n) throw new RangeError('Rational: denominateur nul')
    const sign = den < 0n ? -1n : 1n
    const g = gcd(num, den)
    return new Rational((sign * num) / (g === 0n ? 1n : g), (sign * den) / (g === 0n ? 1n : g))
  }

  /** Strict parser for "n" or "n/d" (no spaces, no decimals, non-zero denominator). */
  static parse(s: string): Rational {
    const m = /^(-?\d+)(?:\/(\d+))?$/.exec(s)
    if (m === null) throw new Error(`Rational.parse: chaine invalide "${s}"`)
    const den = m[2] === undefined ? 1n : BigInt(m[2])
    if (den === 0n) throw new Error(`Rational.parse: denominateur nul dans "${s}"`)
    return Rational.of(BigInt(m[1]), den)
  }

  add(o: Rational): Rational {
    return Rational.of(this.n * o.d + o.n * this.d, this.d * o.d)
  }

  sub(o: Rational): Rational {
    return Rational.of(this.n * o.d - o.n * this.d, this.d * o.d)
  }

  mul(o: Rational): Rational {
    return Rational.of(this.n * o.n, this.d * o.d)
  }

  div(o: Rational): Rational {
    if (o.n === 0n) throw new Error('Rational.div: division par zero')
    return Rational.of(this.n * o.d, this.d * o.n)
  }

  neg(): Rational {
    return new Rational(-this.n, this.d)
  }

  cmp(o: Rational): -1 | 0 | 1 {
    const l = this.n * o.d
    const r = o.n * this.d
    return l < r ? -1 : l > r ? 1 : 0
  }

  eq(o: Rational): boolean {
    return this.n === o.n && this.d === o.d
  }

  isZero(): boolean {
    return this.n === 0n
  }

  toString(): string {
    return this.d === 1n ? this.n.toString() : `${this.n}/${this.d}`
  }

  /**
   * Nearest-float approximation, for the display border and the float field only.
   * Never a silent NaN/Infinity: when an operand is beyond the float range, the quotient is
   * computed in BigInt (about 64 significant bits) and rescaled by a power of two; a quotient
   * that does not fit a finite float throws a RangeError. Underflow rounds to 0, as float() does.
   */
  toNumber(): number {
    const n = Number(this.n)
    const d = Number(this.d)
    let x = n / d
    if (!Number.isFinite(n) || !Number.isFinite(d)) {
      const abs = this.n < 0n ? -this.n : this.n
      const k = 64 - (abs.toString(2).length - this.d.toString(2).length) // q has 64 or 65 bits
      const q = k >= 0 ? (abs << BigInt(k)) / this.d : abs / (this.d << BigInt(-k))
      const half = Math.trunc(-k / 2)
      x = Number(q) * 2 ** half * 2 ** (-k - half)
      if (this.n < 0n) x = -x
    }
    if (!Number.isFinite(x)) {
      throw new RangeError(`Rational.toNumber: ${this.toString()} hors de la plage des flottants`)
    }
    return x
  }

  /**
   * Decimal string rounded to `digits` places, entirely in BigInt (never via Number):
   * half away from zero, ASCII "-" and ".", trailing zeros removed, never "-0".
   * Language-neutral on purpose: localisation belongs to the UI layer.
   */
  toDecimal(digits: number): string {
    if (!Number.isInteger(digits) || digits < 0) {
      throw new RangeError(`Rational.toDecimal: digits doit etre un entier >= 0, recu ${digits}`)
    }
    const negative = this.n < 0n
    const abs = negative ? -this.n : this.n
    const scale = 10n ** BigInt(digits)
    const num = abs * scale
    let q = num / this.d
    if (2n * (num % this.d) >= this.d) q += 1n // half away from zero (on |n|)
    const s = q.toString().padStart(digits + 1, '0')
    const intPart = s.slice(0, s.length - digits)
    const frac = s.slice(s.length - digits).replace(/0+$/, '')
    const body = frac === '' ? intPart : `${intPart}.${frac}`
    return negative && q !== 0n ? `-${body}` : body
  }
}
