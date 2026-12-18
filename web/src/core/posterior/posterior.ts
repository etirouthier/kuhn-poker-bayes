/**
 * Facade of the online posterior: from the pattern counts of a history to the numbers a figure shows (mean,
 * 95 % equal-tail interval, density) for the six parameters of J1. One entry point, `posteriorAt`, a pure
 * function of (counts, prior): the same counts and prior always give the same numbers, so a result can be
 * cached by position. The exact mixture is used below `EXACT_BUDGET` aggregated states and Gibbs from there on
 * (D-07): the method is a function of the counts alone, never of the step being displayed (D-10). Pure module:
 * no clock, no ambient random (the `seed` is read by the Gibbs branch only, through `drawRng`).
 */
import type { ParamName } from '../match/prepared'
import type { PatternCounts } from '../learn/patterns'
import { DENSITY_POINTS, EXACT_BUDGET, type Method } from './constants'
import { PosteriorError } from './error'
import { gibbsPosterior } from './gibbs'
import { buildExact, exactStateCount } from './mixture'
import { PARAM_IDS, PRIORS, type PriorId } from './priors'
import { betaPdf, mixMean, mixPdf, mixQuantile, pruned, type BetaMixture } from './special'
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

/** Summary of a mixture of Betas: mean, equal-tail 95 % interval and width, the numbers a figure shows. */
function summary(m: BetaMixture): { mean: number; lo: number; hi: number; width: number } {
  const lo = mixQuantile(m, TAIL_LO)
  const hi = mixQuantile(m, TAIL_HI)
  return { mean: mixMean(m), lo, hi, width: hi - lo }
}

/**
 * Posterior of the six parameters after the hands summarised by `counts`, under `prior`. `seed` is the seed of
 * the Gibbs chains (the exact branch ignores it); chains depend on it only, never on the number of hands.
 */
export function posteriorAt(counts: PatternCounts, prior: PriorId, seed: number): PosteriorResult {
  const stats = sufficientStats(counts)
  const params = {} as Record<ParamName, ParamPosterior>
  if (exactStateCount(stats) >= EXACT_BUDGET) {
    const g = gibbsPosterior(stats, prior, seed)
    for (const p of PARAM_IDS) {
      const m = g.marginal(p)
      // The numbers come from the Rao-Blackwell mixture; the histogram of the raw draws is only the drawing.
      params[p] = { ...summary(m), density: { ...g.histogram(p), steps: true } }
    }
    const diag = g.rhat
    return { method: 'gibbs', hands: stats.hands, components: null, chains: g.chains, iters: g.iters, burn: g.burn, diag, params }
  }
  const exact = buildExact(stats, prior)
  for (const p of PARAM_IDS) {
    const m = exact.marginal(p)
    const xs = densityGrid()
    // The density sweep costs components x grid points: drop the components of negligible mass first (as the quantiles do).
    const light = pruned(m)
    params[p] = { ...summary(m), density: { xs, ys: Float64Array.from(xs, (x) => mixPdf(light, x)), steps: false } }
  }
  return { method: 'exact', hands: stats.hands, components: exact.states, chains: null, iters: null, burn: null, diag: null, params }
}
