/**
 * Estimation of J1's CPDs (theta = P(mise | C1), phi = P(suit | C1, check, J2 mise)) from pattern counts.
 *
 * Mirrors kuhn_bayes/estimate.py: same constants (D-05), same stop rule, same convention for a parameter with
 * no data. The naive estimate counts revealed hands only (biased: folds hide cards selectively); the EM
 * completes hidden cards with their posterior weights, in closed form.
 *
 * Closed form of the E-step. P(C1) P(C2 | C1) and J2's CPD are the same for the two candidate cards of a
 * hidden hand and cancel in the posterior, so the weight of a candidate c is its likelihood
 * `likelihoodOf(path, c, theta, phi)` normalised over the candidates. The full network oracle of the E-step
 * (kuhn/estep.ts) stays reserved for the tests: it costs about 0.22 ms per call.
 *
 * No substitute value anywhere: a parameter without data is `null`, an impossible observation is a status
 * (`impossible`), never NaN, 0 or a uniform law (D-05, D-06).
 *
 * Pure module: no browser access, no clock, no global random source.
 */
import { CARDS, type Card } from '../kuhn/network'
import { assertEstHand, patternEntries, type EstHand, type PathId, type PatternCounts } from './patterns'

/** Same values as Python's em() (D-05). */
export const EM_TOL = 1e-9
export const EM_MAX_ITERATIONS = 200
export const EM_START = 0.5
/** Largest log-likelihood decrease tolerated as floating-point noise. */
export const LOGLIK_DECREASE_TOLERANCE = 1e-9

export type Params = Record<Card, number>
/** `null`: no data to estimate this parameter. */
export type MaybeParams = Record<Card, number | null>
/** [yes, no] weight per card: theta counts (mise, check), phi counts (suit, couche). */
export type WeightTotals = { bet: Record<Card, [number, number]>; call: Record<Card, [number, number]> }
/** Whole-number counts of revealed hands that bear on each parameter. */
export type InformativeCounts = { bet: Record<Card, number>; call: Record<Card, number> }

export type EmStep = { k: number; theta: Params; phi: Params; loglik: number; gain: number | null }

export type EmResult = {
  status: 'ok' | 'impossible' | 'bug'
  trace: EmStep[]
  /** Last iteration of the trace. */
  stopK: number
  /** True only if the loop stopped because the gain fell below the tolerance (and was not negative). */
  converged: boolean
  /** Final parameters; `null` for a parameter with no data (D-06). */
  theta: MaybeParams
  phi: MaybeParams
  /** EM weights at the final parameters; null when the run failed. */
  weights: WeightTotals | null
  /** Parameters whose EM weight is exactly zero at the final point. */
  noData: { theta: Card[]; phi: Card[] }
  /** Iteration where the run failed (`impossible` or `bug`), null when ok. */
  failedAt: number | null
}

const perCard = <T>(make: (c: Card) => T): Record<Card, T> => ({ V: make('V'), D: make('D'), R: make('R') })

/** Cards J1 can hold: the revealed one, else the two cards other than J2's. */
function candidatesOf(c2: Card, c1: Card | null): Card[] {
  return c1 !== null ? [c1] : CARDS.filter((c) => c !== c2)
}

/**
 * P(J1's actions | C1 = c): the only factor that differs between candidate cards (closed form of Python's
 * `p1_likelihood`). Paths 0 and 1 are a mise, 2 to 4 a check; paths 3 and 4 add J1's answer to J2's bet.
 */
export function likelihoodOf(path: PathId, c: Card, theta: Params, phi: Params): number {
  let p = path <= 1 ? theta[c] : 1 - theta[c]
  if (path >= 3) p *= path === 3 ? phi[c] : 1 - phi[c]
  return p
}

/** Whole-number counts of the revealed hands: exactly the counts `naive` divides. Hidden hands are ignored. */
export function informativeCounts(counts: PatternCounts): InformativeCounts {
  const out: InformativeCounts = { bet: perCard(() => 0), call: perCard(() => 0) }
  for (const { path, c1, count } of patternEntries(counts)) {
    if (c1 === null) continue
    out.bet[c1] += count
    if (path >= 3) out.call[c1] += count
  }
  return out
}

/** Naive estimate: yes / (yes + no) on revealed hands, null when there is none (never NaN, never 0). */
export function naive(counts: PatternCounts): { theta: MaybeParams; phi: MaybeParams } {
  const yesNo = perCard(() => [0, 0] as [number, number])
  const callYesNo = perCard(() => [0, 0] as [number, number])
  for (const { path, c1, count } of patternEntries(counts)) {
    if (c1 === null) continue
    yesNo[c1][path <= 1 ? 0 : 1] += count
    if (path >= 3) callYesNo[c1][path === 3 ? 0 : 1] += count
  }
  const ratio = ([yes, no]: [number, number]): number | null => (yes + no > 0 ? yes / (yes + no) : null)
  return { theta: perCard((c) => ratio(yesNo[c])), phi: perCard((c) => ratio(callYesNo[c])) }
}

/**
 * E-step on the counts: fractional [yes, no] counts per parameter, hidden hands included. Null when a pattern
 * is impossible under (theta, phi) (every candidate has zero likelihood): no posterior exists and none is invented.
 */
export function expectedCounts(counts: PatternCounts, theta: Params, phi: Params): WeightTotals | null {
  const out: WeightTotals = { bet: perCard(() => [0, 0]), call: perCard(() => [0, 0]) }
  for (const { c2, path, c1, count } of patternEntries(counts)) {
    const cands = candidatesOf(c2, c1)
    const w = cands.map((c) => likelihoodOf(path, c, theta, phi))
    let z = 0
    for (const v of w) z += v
    if (z === 0) return null
    cands.forEach((c, i) => {
      const weight = (count * w[i]!) / z
      out.bet[c][path <= 1 ? 0 : 1] += weight
      if (path >= 3) out.call[c][path === 3 ? 0 : 1] += weight
    })
  }
  return out
}

export type EStepRow = {
  c1: Card
  /** P(J1's actions | C1 = c1) at the displayed parameters. */
  likelihood: number
  /** Posterior weight of this candidate: likelihood / sum of the likelihoods. */
  weight: number
  /** What this completion adds to the counts, in the order theta then phi. */
  adds: { param: 'theta' | 'phi'; card: Card; outcome: 'mise' | 'check' | 'suit' | 'couche' }[]
}
export type EStepDetail = { ok: true; rows: EStepRow[]; total: number } | { ok: false; impossible: true }

/**
 * E-step of one hand, laid out for the screen (EST-05): the candidate cards, their likelihoods, their
 * normalised weights and what each adds to the counts. `total` is the computed sum of the weights, never the
 * constant 1. An observation that the parameters rule out gives `{ ok: false, impossible: true }`; a hand
 * that is illegal in the game itself throws a RangeError (it is bad data, not an impossible observation).
 * A hand on a showdown path with `c1 = null` is explained as if hidden.
 */
export function eStepDetail(hand: EstHand, theta: Params, phi: Params): EStepDetail {
  const path = assertEstHand(hand)
  const cands = candidatesOf(hand.c2, hand.c1)
  const w = cands.map((c) => likelihoodOf(path, c, theta, phi))
  let z = 0
  for (const v of w) z += v
  if (z === 0) return { ok: false, impossible: true }
  const rows: EStepRow[] = cands.map((c, i) => {
    const adds: EStepRow['adds'] = [{ param: 'theta', card: c, outcome: path <= 1 ? 'mise' : 'check' }]
    if (path >= 3) adds.push({ param: 'phi', card: c, outcome: path === 3 ? 'suit' : 'couche' })
    return { c1: c, likelihood: w[i]!, weight: w[i]! / z, adds }
  })
  let total = 0
  for (const r of rows) total += r.weight
  return { ok: true, rows, total }
}

/** Sum over patterns of count x log Z, Z being the likelihood summed over the candidates. Null if some Z is zero. */
export function observedLoglik(counts: PatternCounts, theta: Params, phi: Params): number | null {
  let total = 0
  for (const { c2, path, c1, count } of patternEntries(counts)) {
    let z = 0
    for (const c of candidatesOf(c2, c1)) z += likelihoodOf(path, c, theta, phi)
    if (z === 0) return null
    total += count * Math.log(z)
  }
  return total
}

/**
 * Stop rule on the log-likelihood gain of one iteration: a real decrease is a bug signal, never convergence
 * (and a decrease within float noise is not convergence either); `tol = 0` never stops early.
 */
export function classifyGain(gain: number, tol: number): 'continue' | 'converged' | 'bug' {
  if (gain < -LOGLIK_DECREASE_TOLERANCE) return 'bug'
  if (tol > 0 && gain >= 0 && gain < tol) return 'converged'
  return 'continue'
}

/** M-step ratio; a parameter with no weight at all keeps its previous value, as in Python. */
function mStep(yesNo: [number, number], previous: number): number {
  const total = yesNo[0] + yesNo[1]
  return total > 0 ? yesNo[0] / total : previous
}

function noDataOf(weights: WeightTotals, which: 'bet' | 'call'): Card[] {
  return CARDS.filter((c) => weights[which][c][0] + weights[which][c][1] === 0)
}

/**
 * EM (maximum likelihood) on pattern counts, with a trace and the stop rule of Python's em().
 * Throws a RangeError if `maxIterations < 1` or `tol < 0`. An impossible pattern or a log-likelihood
 * decrease ends the run with `status` `impossible` or `bug` and `failedAt`, never an exception or a NaN.
 */
export function em(counts: PatternCounts, options: { maxIterations?: number; tol?: number; start?: number } = {}): EmResult {
  const maxIterations = options.maxIterations ?? EM_MAX_ITERATIONS
  const tol = options.tol ?? EM_TOL
  const start = options.start ?? EM_START
  if (!Number.isInteger(maxIterations) || maxIterations < 1) throw new RangeError(`maxIterations doit etre un entier >= 1, recu ${maxIterations}`)
  if (!(tol >= 0)) throw new RangeError(`tol doit etre >= 0, recu ${tol}`)

  let theta: Params = perCard(() => start)
  let phi: Params = perCard(() => start)
  const trace: EmStep[] = []

  const failed = (status: 'impossible' | 'bug', failedAt: number): EmResult => {
    const last = trace.length > 0 ? trace[trace.length - 1]! : null
    return {
      status,
      trace,
      stopK: last === null ? 0 : last.k,
      converged: false,
      theta: { ...(last?.theta ?? theta) },
      phi: { ...(last?.phi ?? phi) },
      weights: null,
      noData: { theta: [], phi: [] },
      failedAt,
    }
  }

  const loglik0 = observedLoglik(counts, theta, phi)
  if (loglik0 === null) return failed('impossible', 0)
  trace.push({ k: 0, theta, phi, loglik: loglik0, gain: null })

  let converged = false
  for (let k = 1; k <= maxIterations; k++) {
    const weights = expectedCounts(counts, theta, phi)
    if (weights === null) return failed('impossible', k)
    const prevTheta = theta
    const prevPhi = phi
    theta = perCard((c) => mStep(weights.bet[c], prevTheta[c]))
    phi = perCard((c) => mStep(weights.call[c], prevPhi[c]))
    const loglik = observedLoglik(counts, theta, phi)
    if (loglik === null) return failed('impossible', k)
    const gain = loglik - trace[trace.length - 1]!.loglik
    trace.push({ k, theta, phi, loglik, gain })
    const verdict = classifyGain(gain, tol)
    if (verdict === 'bug') return { ...failed('bug', k), stopK: k }
    if (verdict === 'converged') {
      converged = true
      break
    }
  }

  const last = trace[trace.length - 1]!
  const weights = expectedCounts(counts, last.theta, last.phi)
  if (weights === null) return failed('impossible', last.k + 1)
  const noData = { theta: noDataOf(weights, 'bet'), phi: noDataOf(weights, 'call') }
  return {
    status: 'ok',
    trace,
    stopK: last.k,
    converged,
    theta: perCard((c) => (noData.theta.includes(c) ? null : last.theta[c])),
    phi: perCard((c) => (noData.phi.includes(c) ? null : last.phi[c])),
    weights,
    noData,
    failedAt: null,
  }
}
