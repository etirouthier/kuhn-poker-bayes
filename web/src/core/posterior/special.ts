/**
 * Special functions of the online posterior: log-factorial, regularised incomplete Beta (Lentz continued
 * fraction), Beta density, and mixtures of Betas with a guarded quantile. All Beta parameters are integers
 * >= 1 (a prior is a Beta(a, b) with integer a, b and every posterior component adds counts), which lets
 * `lBeta` read a table of log k!. Each function is validated against an exact oracle in the tests (finite
 * binomial sum in `Rational`). Pure module: no clock, no random, no browser API.
 */
import { QUANTILE_MASS_EPS } from './constants'

/** Table of log k!, extended on demand by a running sum of `Math.log`. Deterministic: same index, same value. */
const LOG_FACTORIAL: number[] = [0]

/** log k! for an integer k >= 0 (the table grows by cumulative sum, so lf(k) = lf(k - 1) + log k). */
export function lf(k: number): number {
  if (!Number.isInteger(k) || k < 0) throw new RangeError(`lf: k doit etre un entier >= 0, recu ${k}`)
  for (let i = LOG_FACTORIAL.length; i <= k; i++) LOG_FACTORIAL.push(LOG_FACTORIAL[i - 1] + Math.log(i))
  return LOG_FACTORIAL[k]
}

function assertParams(a: number, b: number, who: string): void {
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < 1) {
    throw new RangeError(`${who}: a et b doivent etre des entiers >= 1, recu (${a}, ${b})`)
  }
}

/** log B(a, b) = log((a - 1)! (b - 1)! / (a + b - 1)!) for integers a, b >= 1. */
export function lBeta(a: number, b: number): number {
  assertParams(a, b, 'lBeta')
  return lf(a - 1) + lf(b - 1) - lf(a + b - 1)
}

const CF_MAX_ITER = 100000
const CF_EPS = 1e-16
const CF_TINY = 1e-300

/** Continued fraction of the incomplete Beta (modified Lentz). Converges fast for x < (a + 1) / (a + b + 2). */
function betaContinuedFraction(x: number, a: number, b: number): number {
  const qab = a + b
  const qap = a + 1
  const qam = a - 1
  let c = 1
  let d = 1 - (qab * x) / qap
  if (Math.abs(d) < CF_TINY) d = CF_TINY
  d = 1 / d
  let h = d
  for (let m = 1; m <= CF_MAX_ITER; m++) {
    const m2 = 2 * m
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2))
    d = 1 + aa * d
    if (Math.abs(d) < CF_TINY) d = CF_TINY
    c = 1 + aa / c
    if (Math.abs(c) < CF_TINY) c = CF_TINY
    d = 1 / d
    h *= d * c
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2))
    d = 1 + aa * d
    if (Math.abs(d) < CF_TINY) d = CF_TINY
    c = 1 + aa / c
    if (Math.abs(c) < CF_TINY) c = CF_TINY
    d = 1 / d
    const del = d * c
    h *= del
    if (Math.abs(del - 1) < CF_EPS) return h
  }
  // Never silent: a non-converged fraction would be shown as a probability.
  throw new Error(`betaCdf: fraction continue non convergee (x=${x}, a=${a}, b=${b})`)
}

/** Regularised incomplete Beta I_x(a, b) = P(X <= x) for X ~ Beta(a, b), integers a, b >= 1. */
export function betaCdf(x: number, a: number, b: number): number {
  assertParams(a, b, 'betaCdf')
  if (Number.isNaN(x)) throw new RangeError('betaCdf: x est NaN')
  if (x <= 0) return 0
  if (x >= 1) return 1
  const front = Math.exp(-lBeta(a, b) + a * Math.log(x) + b * Math.log1p(-x))
  if (x < (a + 1) / (a + b + 2)) return (front * betaContinuedFraction(x, a, b)) / a
  return 1 - (front * betaContinuedFraction(1 - x, b, a)) / b
}

/**
 * Beta density. At 0 and 1 the limits are applied (Pitfall 6): Beta(1, b) is b at 0 and Beta(a, 1) is a at 1,
 * a finite non-zero density, so a curve drawn from this function does not fall to 0 at the ends for Beta(1, 3).
 */
export function betaPdf(x: number, a: number, b: number): number {
  assertParams(a, b, 'betaPdf')
  if (Number.isNaN(x) || x < 0 || x > 1) return 0
  if (x === 0) return a === 1 ? Math.exp(-lBeta(1, b)) : 0
  if (x === 1) return b === 1 ? Math.exp(-lBeta(a, 1)) : 0
  return Math.exp((a - 1) * Math.log(x) + (b - 1) * Math.log1p(-x) - lBeta(a, b))
}

/** Mixture of Betas: normalised weights `w` and integer parameters `a`, `b`, component by component. */
export type BetaMixture = { w: Float64Array; a: Float64Array; b: Float64Array }

export function mixMean(m: BetaMixture): number {
  let s = 0
  for (let i = 0; i < m.w.length; i++) s += (m.w[i] * m.a[i]) / (m.a[i] + m.b[i])
  return s
}

export function mixCdf(m: BetaMixture, x: number): number {
  let s = 0
  for (let i = 0; i < m.w.length; i++) s += m.w[i] * betaCdf(x, m.a[i], m.b[i])
  return Math.min(1, Math.max(0, s))
}

export function mixPdf(m: BetaMixture, x: number): number {
  let s = 0
  for (let i = 0; i < m.w.length; i++) s += m.w[i] * betaPdf(x, m.a[i], m.b[i])
  return s
}

/** Iteration bound and stop criterion of the quantile search (Pitfall 5, T-04-04). */
export const QUANTILE_MAX_ITER = 60
const QUANTILE_TOL = 1e-14

/** Standard normal quantile, Abramowitz-Stegun 26.2.23 (error < 4.5e-4): a starting point only. */
function normalQuantile(p: number): number {
  const lower = p < 0.5
  const t = Math.sqrt(-2 * Math.log(lower ? p : 1 - p))
  const z = t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t * t * t)
  return lower ? -z : z
}

/**
 * Keeps the heaviest components: the lightest ones, of cumulative mass below QUANTILE_MASS_EPS, are dropped and the rest is
 * renormalised. Used before the quantile search and before a density sweep (`mixPdf` costs one Beta density per component).
 */
export function pruned(m: BetaMixture): BetaMixture {
  const n = m.w.length
  const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => m.w[i] - m.w[j])
  let dropped = 0
  let cut = 0
  while (cut < n - 1 && dropped + m.w[order[cut]] < QUANTILE_MASS_EPS) {
    dropped += m.w[order[cut]]
    cut++
  }
  if (cut === 0) return m
  const keep = order.slice(cut)
  const kept = 1 - dropped
  return {
    w: Float64Array.from(keep, (i) => m.w[i] / kept),
    a: Float64Array.from(keep, (i) => m.a[i]),
    b: Float64Array.from(keep, (i) => m.b[i]),
  }
}

/**
 * Quantile of a mixture of Betas. Newton inside a bracket [lo, hi] that shrinks at every step, with a
 * fallback to bisection when the Newton point leaves the bracket or the density is not usable; at most
 * QUANTILE_MAX_ITER iterations, stop at |F - q| < 1e-14. Always a finite number of [0, 1], never NaN.
 * `stats`, when given, receives the number of iterations used.
 */
export function mixQuantile(m: BetaMixture, q: number, stats?: { iterations: number }): number {
  if (Number.isNaN(q)) throw new RangeError('mixQuantile: q est NaN')
  if (m.w.length === 0) throw new RangeError('mixQuantile: melange vide')
  if (stats !== undefined) stats.iterations = 0
  if (q <= 0) return 0
  if (q >= 1) return 1
  const mix = pruned(m)
  // Start from the normal approximation of the mixture (mean and variance of the mixture).
  let mean = 0
  let second = 0
  for (let i = 0; i < mix.w.length; i++) {
    const s = mix.a[i] + mix.b[i]
    const mu = mix.a[i] / s
    mean += mix.w[i] * mu
    second += mix.w[i] * ((mix.a[i] * mix.b[i]) / (s * s * (s + 1)) + mu * mu)
  }
  const sd = Math.sqrt(Math.max(second - mean * mean, 0))
  let lo = 0
  let hi = 1
  let x = Math.min(1 - 1e-9, Math.max(1e-9, mean + sd * normalQuantile(q)))
  for (let it = 1; it <= QUANTILE_MAX_ITER; it++) {
    if (stats !== undefined) stats.iterations = it
    const f = mixCdf(mix, x) - q
    if (Math.abs(f) < QUANTILE_TOL) return x
    if (f < 0) lo = x
    else hi = x
    const pdf = mixPdf(mix, x)
    let next = x - f / pdf
    if (!(pdf > 0) || !Number.isFinite(next) || next <= lo || next >= hi) next = (lo + hi) / 2
    x = next
  }
  return Math.min(1, Math.max(0, x))
}
