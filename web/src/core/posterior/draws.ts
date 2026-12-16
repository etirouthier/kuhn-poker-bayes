/**
 * Random draws of the online posterior: Gamma (Marsaglia-Tsang), Beta (ratio of two Gammas) and Binomial
 * (Knuth's Beta splitting beyond n = 40). Every function takes the `Rng` as its first argument: no global
 * state, no ambient random source, so a draw is reproducible from the seed of its generator. Validated in
 * the tests by Kolmogorov-Smirnov (Beta) and chi-square (Binomial). Pure module.
 */
import type { Rng } from '../rng'

/** Standard normal by Box-Muller on the given generator (the second variate is dropped: no hidden state). */
function normalDraw(rng: Rng): number {
  const u1 = 1 - rng.next() // in (0, 1], so the logarithm is finite
  const u2 = rng.next()
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
}

/** Gamma(shape, 1) for shape >= 1 (Marsaglia and Tsang 2000). */
export function gammaDraw(rng: Rng, shape: number): number {
  if (!(shape >= 1) || !Number.isFinite(shape)) throw new RangeError(`gammaDraw: shape doit etre >= 1, recu ${shape}`)
  const d = shape - 1 / 3
  const c = 1 / Math.sqrt(9 * d)
  for (;;) {
    const x = normalDraw(rng)
    let v = 1 + c * x
    if (v <= 0) continue
    v = v * v * v
    const u = rng.next()
    if (u < 1 - 0.0331 * x * x * x * x) return d * v
    if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v
  }
}

/** Beta(a, b) for a, b >= 1, as the ratio of two Gammas. */
export function betaDraw(rng: Rng, a: number, b: number): number {
  const ga = gammaDraw(rng, a)
  const gb = gammaDraw(rng, b)
  const total = ga + gb
  // Pitfall 9: a vanished sum would turn into NaN, and a NaN must never be shown as a zero.
  if (!(total > 0)) throw new Error(`betaDraw: somme de gammas nulle (a=${a}, b=${b})`)
  return ga / total
}

/** Above this size a Binomial is split (Knuth) instead of counted: the cost per draw stays small (D-19). */
const DIRECT_COUNT_MAX = 40

/**
 * Binomial(n, p). Beyond n = 40, Knuth's splitting (TAOCP 3.4.1 exercise 27): the a-th smallest of n
 * uniforms, with a = 1 + floor(n / 2), is Beta(a, n + 1 - a); comparing it with p says how many of the n
 * uniforms fall below p, and the problem recurses on a half-sized one. Then direct Bernoulli counting.
 */
export function binomialDraw(rng: Rng, n: number, p: number): number {
  if (!Number.isInteger(n) || n < 0) throw new RangeError(`binomialDraw: n doit etre un entier >= 0, recu ${n}`)
  if (!(p >= 0 && p <= 1)) throw new RangeError(`binomialDraw: p doit etre dans [0, 1], recu ${p}`)
  if (n === 0 || p === 0) return 0
  if (p === 1) return n
  let k = 0
  let q = p
  while (n > DIRECT_COUNT_MAX) {
    const a = 1 + Math.floor(n / 2)
    const b = 1 + n - a
    const x = betaDraw(rng, a, b)
    if (x >= q) {
      n = a - 1
      q = q / x
    } else {
      k += a
      n = b - 1
      q = Math.min(1, (q - x) / (1 - x))
    }
  }
  for (let i = 0; i < n; i++) if (rng.next() < q) k++
  return k
}
