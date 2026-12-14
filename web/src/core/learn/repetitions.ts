/**
 * Repetitions of the experiment (EST-06): the learner draws a fresh history at each of three sizes, estimates
 * J1's CPDs with the naive method and the EM, and watches how the estimates spread around the true values.
 *
 * A repetition is a pure function of the repetition stream: `createRepetitionRunner` reads ONE generator
 * sequentially (never a seed per repetition or per hand, D-13), so 500 repetitions begin with the 200 of the
 * same seed and the same settings always give the same records. Batching, the clock and handing control back
 * to the interface live in `state/batches.ts`, never here.
 *
 * No substitute value (D-15, D-17): a parameter without data is `null` and the statistics skip it and count it
 * apart (`noData`); an EM run that did not end `ok` carries no estimate, so it is counted as no data for the
 * EM and never contributes a number; a run that hit the iteration cap is counted by `notConvergedCount`.
 *
 * Pure module: no browser access, no clock, no global random source.
 */
import type { Rational } from '../num/rational'
import { RationalField } from '../num/field'
import type { Rng } from '../rng'
import { CARDS, kuhnNetwork, type Card, type P1Cpd, type P2Cpd } from '../kuhn/network'
import { summarize, type Interval } from '../match/stats'
import type { ParamName } from '../match/prepared'
import { em, naive, type EmResult, type MaybeParams } from './estimate'
import { samplePatternCounts } from './patternSampler'

/** Numbers of repetitions offered to the learner, and the default one. */
export const REPETITIONS = [100, 200, 300, 500] as const
export const DEFAULT_REPETITIONS = 200
/** History sizes drawn at each repetition, in this order. */
export const REPETITION_SIZES = [100, 1000, 10000] as const

/** The estimates of one history size: the naive and the EM (200 iterations at most, tol 1e-9). */
export type SizeResult = {
  size: number
  naive: { theta: MaybeParams; phi: MaybeParams }
  em: { theta: MaybeParams; phi: MaybeParams; status: EmResult['status']; converged: boolean }
}

/** One repetition: `index` counts from 1; `bySize` follows `REPETITION_SIZES`. */
export type RepetitionRecord = { index: number; bySize: SizeResult[] }

/** Statistics of one parameter, at one size, for one method, over the repetitions that had data for it. */
export type ParamStats = {
  /** Repetitions with an estimate of this parameter. */
  count: number
  /** Repetitions without one (no revealed hand for it, or an EM run that did not end `ok`). */
  noData: number
  mean: number | null
  /** Sample sd; null below two values. */
  sd: number | null
  /** mean - true value; null when there is no estimate. */
  bias: number | null
  /** Normal 95 % interval of the bias; null below two values and when degenerate. */
  biasCi: Interval | null
  /** Every estimate is equal: no interval is claimed. */
  degenerate: boolean
}

const NO_PARAMS: MaybeParams = { V: null, D: null, R: null }

/** An EM run that failed has no estimate: its parameters are all `null`, the status says why. */
function emResult(e: EmResult): SizeResult['em'] {
  const ok = e.status === 'ok'
  return {
    theta: ok ? e.theta : { ...NO_PARAMS },
    phi: ok ? e.phi : { ...NO_PARAMS },
    status: e.status,
    converged: e.converged,
  }
}

/**
 * Runner of the repetitions: builds the network once, then each `next()` draws, for every size in order,
 * the counts of a fresh history from the shared stream and estimates them. The counts come from the exact
 * pattern law (`samplePatternCounts`, one uniform per hand), not from hands drawn one by one.
 */
export function createRepetitionRunner(p1: P1Cpd<Rational>, p2: P2Cpd<Rational>, rng: Rng): { next(): RepetitionRecord } {
  const net = kuhnNetwork(RationalField, p1, p2)
  let index = 0
  return {
    next(): RepetitionRecord {
      index += 1
      const bySize = REPETITION_SIZES.map((size): SizeResult => {
        const counts = samplePatternCounts(net, size, rng)
        return { size, naive: naive(counts), em: emResult(em(counts)) }
      })
      return { index, bySize }
    },
  }
}

function splitParam(param: ParamName): { kind: 'theta' | 'phi'; card: Card } {
  const [kind, card] = param.split('_')
  if ((kind !== 'theta' && kind !== 'phi') || !(CARDS as readonly string[]).includes(card ?? '')) {
    throw new RangeError(`parametre inconnu : ${param}`)
  }
  return { kind, card: card as Card }
}

/**
 * Statistics of `param` over the repetitions, at history `size`, for `method`. The values are the non-null
 * estimates (and, for the EM, only those of a run that ended `ok`); the others are counted in `noData`.
 * The bias is mean - truth and its interval is the interval of the mean shifted by the truth.
 * Throws a RangeError for an unknown parameter or a record that has no entry of that size.
 */
export function summarizeParam(
  records: readonly RepetitionRecord[],
  size: number,
  method: 'naive' | 'em',
  param: ParamName,
  truth: Rational,
): ParamStats {
  const { kind, card } = splitParam(param)
  const values: number[] = []
  let noData = 0
  for (const r of records) {
    const s = r.bySize.find((x) => x.size === size)
    if (s === undefined) throw new RangeError(`repetition ${r.index} : aucune entree pour la taille ${size}`)
    const v = s[method][kind][card]
    if (v === null || (method === 'em' && s.em.status !== 'ok')) noData += 1
    else values.push(v)
  }
  const summary = summarize(values)
  const t = truth.toNumber()
  return {
    count: summary.n,
    noData,
    mean: summary.mean,
    sd: summary.sd,
    bias: summary.mean === null ? null : summary.mean - t,
    biasCi: summary.ci === null ? null : { lo: summary.ci.lo - t, hi: summary.ci.hi - t },
    degenerate: summary.degenerate,
  }
}

/** Repetitions, at this size, whose EM ran to the iteration cap without converging (status `ok` only, D-15). */
export function notConvergedCount(records: readonly RepetitionRecord[], size: number): number {
  let n = 0
  for (const r of records) {
    const s = r.bySize.find((x) => x.size === size)
    if (s !== undefined && s.em.status === 'ok' && !s.em.converged) n += 1
  }
  return n
}
