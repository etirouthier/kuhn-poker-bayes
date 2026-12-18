/**
 * Constants of the online posterior (module 3), as resolved by the phase-4 spike (04-RESEARCH, "Constantes
 * resolues"). Each one cites the measurement or the locked decision it comes from. Pure module: no clock,
 * no random, no browser API.
 */

/** How the numbers of a parameter were obtained (UI contract `live.method.*`). */
export type Method = 'exact' | 'gibbs' | 'sampled'

/**
 * Largest number of aggregated states (product S1 x S4 of the two tables) the exact posterior may enumerate.
 * Measured in the phase-4 review fix (dev container, vitest, three runs each; summary = 12 quantiles + 6 densities):
 *   - balanced game (hidden hands spread over J2's three cards, as under Nash), 1.1e6 states: build 120-125 ms,
 *     summary 35-100 ms; the marginals have 1 200 to 1 600 components;
 *   - skewed game (one J2 card carries nearly all hidden hands), 0.98e6 to 1.0e6 states: build 130-180 ms, summary
 *     0.7 to 1.1 s, because the marginal of the dominant card has 5e4 to 1e5 components that every quantile and
 *     every density point walks (pruning the light components before the density saves 15 to 20 %).
 * The earlier figure "build 40 ms + summary 11 ms" held for a balanced game only. `typeTable` is linear in the
 * state count (it visits only the reachable cells): 20 000 hands of one type build in about 20 ms.
 * +100 hands cost 3.3 to 3.8 s in the worst case; under Nash the switch to Gibbs happens around hand 364 to
 * 397 (04-RESEARCH Q1, D-07).
 */
export const EXACT_BUDGET = 1_000_000

/**
 * A state whose relative log-weight is below -LOG_CUT (weight < e^-40, about 4e-18) is not summed. Lost mass
 * is at most states x 4e-18 <= 4e-12 at the budget; agreement with the uncut sum: 0 to 3.5e-18 on the mean.
 */
export const LOG_CUT = 40

/** Gibbs chains: split R-hat needs at least 2; 8 chains of 1 000 equal 4 of 2 500 at equal cost (Q4). */
export const GIBBS_CHAINS = 4
/** Sweeps per chain, warm-up included: Rao-Blackwell quantile error p95 0.004 to 0.005, worst 0.018 (Q4). */
export const GIBBS_ITERS = 1200
/** Warm-up sweeps per chain: 1 000 kept draws per chain, 4 000 in total. */
export const GIBBS_BURN = 200

/**
 * Split R-hat above which the display says the chains disagree. Hypothesis A1 (04-RESEARCH Assumptions Log):
 * 1.05 keeps false alarms rare with these settings, while 1.01 would raise 13 % of them.
 */
export const DIAG_MAX = 1.05

/** Histogram bins of the Gibbs draws, width 1/40: L1 distance to the exact density 0.087 (Q4 spike). */
export const HIST_BINS = 40

/** I.i.d. draws for an action value (D-23): exact posterior from the mixture; Gibbs: 4 chains x 5 500. */
export const EV_DRAWS = 20_000
/** Sweeps per chain of the action-value Gibbs run, warm-up included (4 x 5 500 = 22 000 draws). */
export const EV_GIBBS_ITERS = 5500
/** Warm-up sweeps per chain of the action-value Gibbs run. */
export const EV_GIBBS_BURN = 500

/** Density points on ]0 ; 1[ (abscissae i/102, i = 1..101); the limits 0 and 1 are handled apart (Pitfall 6). */
export const DENSITY_POINTS = 101

/**
 * Mixture components whose cumulative marginal mass is below this are dropped before a quantile is computed:
 * gap of 4e-13 to 2e-12 against the unpruned bisection (04-RESEARCH).
 */
export const QUANTILE_MASS_EPS = 1e-13

/** Steps of the hands axis before the 1-2-5 progression takes over (design choice, no measurement). */
export const HAND_AXIS_STEPS = [25, 50, 100, 200, 500] as const

/**
 * End of the hands axis for a position: the smallest step >= max(position, 1). After the five fixed steps
 * the steps follow the 1-2-5 pattern without end: 1 000, 2 000, 5 000, 10 000, 20 000, ...
 */
export function handAxisMax(position: number): number {
  // NaN makes every comparison below false and the decade loop never exits; Infinity would have no finite answer.
  if (!Number.isFinite(position)) throw new RangeError(`handAxisMax: position finie attendue, recu ${position}`)
  const target = Math.max(position, 1)
  for (const step of HAND_AXIS_STEPS) if (step >= target) return step
  for (let decade = 1000; ; decade *= 10) {
    for (const mult of [1, 2, 5]) if (decade * mult >= target) return decade * mult
  }
}

/** Jump buttons of the player, in hands (D-05). */
export const JUMPS = [10, 100] as const

/** Number of hands whose hidden J1 cards may be revealed live (D-06). */
export const LIVE_OBS_MAX = 500

/** Level of the credible interval (D-09): equal tails, 2.5 % and 97.5 %. */
export const CREDIBLE_LEVEL = 0.95

/** Decimals shown for an exact figure (rational mixture). */
export const DIGITS_EXACT = 3
/** Decimals shown for an approximate figure (Gibbs, draws). */
export const DIGITS_APPROX = 2
