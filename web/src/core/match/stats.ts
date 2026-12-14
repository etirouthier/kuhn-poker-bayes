/**
 * Summary statistics of a match: mean, sample standard deviation and normal 95 % interval of per-deal
 * gains, paired gaps between two strategies played on the same scripts, and cumulative gains.
 *
 * The interval is the normal approximation, mean +/- Z_95 * sd / sqrt(n), with the sample sd (Bessel's
 * correction). It is the method the interface names. The operations run in the same order as the Python
 * reference (`kuhn_bayes/match.py`): sum then division, so the two agree to rounding.
 *
 * Never NaN and never a false certainty (D-17): below two values there is no sd and no interval, and when
 * every value is equal (zero standard error) no interval is claimed and `degenerate` is true.
 */

/** 97.5th percentile of the standard normal, to two decimals (normal approximation of the interval). */
export const Z_95 = 1.96

export type Interval = { lo: number; hi: number }

export type Summary = {
  n: number
  /** null for an empty sample. */
  mean: number | null
  /** Sample sd (Bessel); null below two values. */
  sd: number | null
  /** 95 % interval; null below two values and when degenerate. */
  ci: Interval | null
  /** Every value is equal: the standard error is zero, so no interval is claimed. */
  degenerate: boolean
}

export function summarize(xs: ArrayLike<number>): Summary {
  const n = xs.length
  if (n === 0) return { n: 0, mean: null, sd: null, ci: null, degenerate: false }
  let total = 0
  for (let i = 0; i < n; i++) total += xs[i]!
  const mean = total / n
  if (n === 1) return { n: 1, mean, sd: null, ci: null, degenerate: false }
  let squares = 0
  for (let i = 0; i < n; i++) {
    const d = xs[i]! - mean
    squares += d * d
  }
  const sd = Math.sqrt(squares / (n - 1))
  const se = sd / Math.sqrt(n)
  if (se === 0) return { n, mean, sd, ci: null, degenerate: true }
  return { n, mean, sd, ci: { lo: mean - Z_95 * se, hi: mean + Z_95 * se }, degenerate: false }
}

/** Summary of the per-deal differences x_i - y_i of two strategies played on the same scripts. */
export function pairedSummary(xs: ArrayLike<number>, ys: ArrayLike<number>): Summary {
  if (xs.length !== ys.length) {
    throw new RangeError(`pairedSummary: les echantillons doivent avoir la meme longueur, recu ${xs.length} et ${ys.length}`)
  }
  const diffs = new Float64Array(xs.length)
  for (let i = 0; i < xs.length; i++) diffs[i] = xs[i]! - ys[i]!
  return summarize(diffs)
}

/** Running total of the gains: length n + 1, starting at 0 (the point before the first deal). */
export function cumulative(xs: ArrayLike<number>): number[] {
  const out = new Array<number>(xs.length + 1)
  out[0] = 0
  for (let i = 0; i < xs.length; i++) out[i + 1] = out[i]! + xs[i]!
  return out
}
