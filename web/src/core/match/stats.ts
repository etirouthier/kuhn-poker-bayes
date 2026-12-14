/**
 * Summary statistics of a match (stub of the RED step: the bodies arrive with the GREEN commit).
 */

/** 97.5th percentile of the standard normal, to two decimals (normal approximation of the interval). */
export const Z_95 = 1.96

export type Interval = { lo: number; hi: number }

export type Summary = {
  n: number
  mean: number | null
  sd: number | null
  ci: Interval | null
  degenerate: boolean
}

export function summarize(_xs: ArrayLike<number>): Summary {
  throw new Error('summarize: not implemented')
}

export function pairedSummary(_xs: ArrayLike<number>, _ys: ArrayLike<number>): Summary {
  throw new Error('pairedSummary: not implemented')
}

export function cumulative(_xs: ArrayLike<number>): number[] {
  throw new Error('cumulative: not implemented')
}
