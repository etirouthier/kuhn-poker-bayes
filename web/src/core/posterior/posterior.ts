/**
 * Facade of the online posterior: from the pattern counts of a history to the numbers a figure shows (mean,
 * 95 % equal-tail interval, density) for the six parameters of J1. One entry point, `posteriorAt`, a pure
 * function of (counts, prior): the same counts and prior always give the same numbers, so a result can be
 * cached by position. This plan covers the exact branch; beyond `EXACT_BUDGET` states it throws
 * `PosteriorError('budget')` and plan 04-05 replaces that branch with Gibbs without changing the signature.
 * Pure module: no clock, no random (the `seed` is read by the Gibbs branch only).
 */
import type { ParamName } from '../match/prepared'
import type { PatternCounts } from '../learn/patterns'
import { DENSITY_POINTS, EXACT_BUDGET, type Method } from './constants'
import { PosteriorError } from './error'
import { buildExact, exactStateCount } from './mixture'
import { PARAM_IDS, PRIORS, type PriorId } from './priors'
import { betaPdf, mixMean, mixPdf, mixQuantile } from './special'
import { sufficientStats } from './stats'

export { PosteriorError }

/** Equal tails of the 95 % interval (D-09): 2.5 % and 97.5 %. */
const TAIL_LO = 0.025
const TAIL_HI = 0.975

/**
 * Abscissae of every density of the figure: 0, i/102 for i = 1..DENSITY_POINTS, then 1. The ends are computed
 * with the limits of the density (Pitfall 6), so a Beta(1, b) does not fall to 0 at the left border.
 */
export function densityGrid(): Float64Array {
  const xs = new Float64Array(DENSITY_POINTS + 2)
  for (let i = 1; i <= DENSITY_POINTS; i++) xs[i] = i / (DENSITY_POINTS + 1)
  xs[DENSITY_POINTS + 1] = 1
  return xs
}

/** Density of the prior of a parameter on the same grid as the posterior density (D-08). */
export function priorDensity(prior: PriorId, param: ParamName): { xs: Float64Array; ys: Float64Array } {
  const { a, b } = PRIORS[prior][param]
  const xs = densityGrid()
  return { xs, ys: Float64Array.from(xs, (x) => betaPdf(x, a, b)) }
}

export type ParamPosterior = {
  mean: number
  lo: number
  hi: number
  width: number
  density: { xs: Float64Array; ys: Float64Array; steps: boolean }
}

export type PosteriorResult = {
  method: Method
  hands: number
  components: number | null
  chains: number | null
  iters: number | null
  burn: number | null
  diag: Record<ParamName, number> | null
  params: Record<ParamName, ParamPosterior>
}

/**
 * Posterior of the six parameters after the hands summarised by `counts`, under `prior`. `_seed` is the seed
 * of the Gibbs chains; the exact branch ignores it.
 */
export function posteriorAt(counts: PatternCounts, prior: PriorId, _seed: number): PosteriorResult {
  const stats = sufficientStats(counts)
  const states = exactStateCount(stats)
  if (states >= EXACT_BUDGET) {
    throw new PosteriorError('budget', `${states} etats agreges, au-dela du budget ${EXACT_BUDGET}`)
  }
  const exact = buildExact(stats, prior)
  const params = {} as Record<ParamName, ParamPosterior>
  for (const p of PARAM_IDS) {
    const m = exact.marginal(p)
    const lo = mixQuantile(m, TAIL_LO)
    const hi = mixQuantile(m, TAIL_HI)
    const xs = densityGrid()
    params[p] = {
      mean: mixMean(m),
      lo,
      hi,
      width: hi - lo,
      density: { xs, ys: Float64Array.from(xs, (x) => mixPdf(m, x)), steps: false },
    }
  }
  return { method: 'exact', hands: stats.hands, components: exact.states, chains: null, iters: null, burn: null, diag: null, params }
}
