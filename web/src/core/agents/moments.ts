/**
 * Posterior of one learning agent and its three moments per card (LIVE-07, D-03, D-13).
 *
 * An agent builds its posterior from what it observed and nothing else: the pattern counts of the hands it has seen,
 * the prior, and the seed of the game. The rule is the learner's own (`posterior/posterior.ts`): the exact mixture
 * while the aggregated states stay under `EXACT_BUDGET`, a Gibbs run with the default chains beyond; the method is
 * returned with the posterior so that every decision can say which one it used (D-13). No card of J1 and no true CPD
 * can reach this module: its inputs are counts (hidden hands enter by `n1` and `n4` only, missing at random).
 *
 * Moments. Every agent value is a function of E[theta_c], E[phi_c] and E[theta_c phi_c] (05-RESEARCH « Trois moments
 * du posterior »). The third one comes from the marginal of theta_c alone: in each component k of that mixture,
 * Beta(a_k, b_k) with b_k = (prior b + revealed "no" of theta_c) + x_k, the hidden hands of path 4 given to c number x_k,
 * and phi_c is Beta(a_phi, b_phi + x_k) at the same state, so E[theta_c phi_c | k] = a_k / (a_k + b_k) times
 * a_phi / (a_phi + b_phi + x_k). The Python reference writes the sum over the joint components; on the exact path the
 * two writings are the same number, and the golden test at 1e-12 arbitrates. It also holds for the Rao-Blackwell
 * mixture of the Gibbs sampler, whose components carry the same (m, x). Pure module: no clock, no ambient random.
 */
import { CARDS, type Card } from '../kuhn/network'
import type { PatternCounts } from '../learn/patterns'
import type { ParamName } from '../match/prepared'
import { EXACT_BUDGET } from '../posterior/constants'
import { gibbsPosterior } from '../posterior/gibbs'
import { buildExact, exactStateCount } from '../posterior/mixture'
import { PRIORS, type PriorId } from '../posterior/priors'
import { mixMean, type BetaMixture } from '../posterior/special'
import { sufficientStats, type SufficientStats } from '../posterior/stats'
import type { Rng } from '../rng'

/** The three moments of one card: E[theta_c], E[phi_c] and E[theta_c phi_c]. */
export type CardMoments = { theta: number; phi: number; thetaPhi: number }

/** The moments of the six parameters, by J2's candidate card for J1. */
export type Moments = Record<Card, CardMoments>

/** One joint draw of the six parameters, as the two CPDs of J1. */
export type JointDraw = { theta: Record<Card, number>; phi: Record<Card, number> }

/** The posterior of an agent: its method, the statistics it was built from, its moments, and the means to draw from it. */
export type AgentPosterior = {
  method: 'exact' | 'gibbs'
  stats: SufficientStats
  moments: Moments
  /** Marginal mixture of one parameter: the source of every moment. */
  marginal(param: ParamName): BetaMixture
  /** One joint draw of (theta, phi): the Thompson agent's single draw per hand. */
  sampleJoint(rng: Rng): JointDraw
  /**
   * Draws of the six parameters, the source of the sampled information bonus of the VOI agent: `n` i.i.d. draws from the
   * exact mixture read on `rng`, or, for a Gibbs posterior, the draws it retained (every chain, `rng` and `n` unused).
   */
  draws(rng: Rng, n: number): Record<ParamName, Float64Array>
}

/**
 * The three moments per card from the marginals of a posterior. `marginal` is the `marginal` of `buildExact` or of
 * `gibbsPosterior`; `stats` and `prior` give the revealed counts the formula subtracts to recover x_k.
 */
export function momentsOf(marginal: (param: ParamName) => BetaMixture, stats: SufficientStats, prior: PriorId): Moments {
  const pr = PRIORS[prior]
  const out = {} as Moments
  for (const c of CARDS) {
    const thetaParam: ParamName = `theta_${c}`
    const phiParam: ParamName = `phi_${c}`
    const thm = marginal(thetaParam)
    const phm = marginal(phiParam)
    const bTheta = pr[thetaParam].b + stats.no[thetaParam]
    const aPhi = pr[phiParam].a + stats.yes[phiParam]
    const bPhi = pr[phiParam].b + stats.no[phiParam]
    let thetaPhi = 0
    for (let k = 0; k < thm.w.length; k++) {
      const x = thm.b[k]! - bTheta
      thetaPhi += thm.w[k]! * (thm.a[k]! / (thm.a[k]! + thm.b[k]!)) * (aPhi / (aPhi + bPhi + x))
    }
    out[c] = { theta: mixMean(thm), phi: mixMean(phm), thetaPhi }
  }
  return out
}

/** Reads one joint draw, at index `i`, of the six draw arrays. */
function jointAt(draws: Record<ParamName, Float64Array>, i: number): JointDraw {
  const theta = { V: 0, D: 0, R: 0 }
  const phi = { V: 0, D: 0, R: 0 }
  for (const c of CARDS) {
    theta[c] = draws[`theta_${c}`][i]!
    phi[c] = draws[`phi_${c}`][i]!
  }
  return { theta, phi }
}

/**
 * The posterior of an agent that saw the hands summarised by `counts`, under `prior`, for the game of `seed`: exact
 * under `EXACT_BUDGET` states, Gibbs (lanes 0 to 3, like the learner's posterior) beyond. The inputs are observed
 * counts only: an impossible history raises the typed `PosteriorError`, never a substituted posterior.
 */
export function agentPosterior(counts: PatternCounts, prior: PriorId, seed: number): AgentPosterior {
  const stats = sufficientStats(counts)
  if (exactStateCount(stats) >= EXACT_BUDGET) {
    const g = gibbsPosterior(stats, prior, seed)
    return {
      method: 'gibbs',
      stats,
      moments: momentsOf((p) => g.marginal(p), stats, prior),
      marginal: (p) => g.marginal(p),
      // A retained sweep chosen by the agent's own generator.
      sampleJoint: (rng) => jointAt(g.draws, Math.min(g.draws.theta_V.length - 1, Math.floor(rng.next() * g.draws.theta_V.length))),
      draws: () => g.draws,
    }
  }
  const exact = buildExact(stats, prior)
  return {
    method: 'exact',
    stats,
    moments: momentsOf((p) => exact.marginal(p), stats, prior),
    marginal: (p) => exact.marginal(p),
    sampleJoint: (rng) => jointAt(exact.sample(1, rng), 0),
    draws: (rng, n) => exact.sample(n, rng),
  }
}
