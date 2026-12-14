// RED stub: the contract (types and constants) without behaviour; replaced by the implementation (GREEN).
import type { Rational } from '../num/rational'
import type { Rng } from '../rng'
import type { P1Cpd, P2Cpd } from '../kuhn/network'
import type { EmResult, MaybeParams } from './estimate'
import type { Interval } from '../match/stats'
import type { ParamName } from '../match/prepared'

export const REPETITIONS = [100, 200, 300, 500] as const
export const DEFAULT_REPETITIONS = 200
export const REPETITION_SIZES = [100, 1000, 10000] as const

export type SizeResult = {
  size: number
  naive: { theta: MaybeParams; phi: MaybeParams }
  em: { theta: MaybeParams; phi: MaybeParams; status: EmResult['status']; converged: boolean }
}
export type RepetitionRecord = { index: number; bySize: SizeResult[] }
export type ParamStats = {
  count: number
  noData: number
  mean: number | null
  sd: number | null
  bias: number | null
  biasCi: Interval | null
  degenerate: boolean
}

export function createRepetitionRunner(_p1: P1Cpd<Rational>, _p2: P2Cpd<Rational>, _rng: Rng): { next(): RepetitionRecord } {
  return { next: () => ({ index: 0, bySize: [] }) }
}

export function summarizeParam(
  _records: readonly RepetitionRecord[],
  _size: number,
  _method: 'naive' | 'em',
  _param: ParamName,
  _truth: Rational,
): ParamStats {
  return { count: 0, noData: 0, mean: null, sd: null, bias: null, biasCi: null, degenerate: false }
}

export function notConvergedCount(_records: readonly RepetitionRecord[], _size: number): number {
  return 0
}
