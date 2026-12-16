/**
 * Value of J2's actions under the online posterior (D-18, LIVE-06).
 *
 * Definition (D-18). The value of an action of J2 in a situation (J2's card `c2`, J1's first action `a1`) is
 * the mean net gain of J2 if J1 played the CPD (theta, phi), averaged over the posterior of (theta, phi) given
 * the hands seen before this one. It is computed from the OBSERVED counts and a prior only: nothing here takes
 * the true CPD of J1, so a value can never leak it (Pitfall 8, T-04-14).
 *
 * Closed form (04-RESEARCH Q7). The candidates for J1's card are the two cards other than `c2`; `s_c` is J2's
 * gain at the showdown against c, +1 if c2 beats c and -1 otherwise (V < D < R).
 * - after a bet:   `suit`   = sum_c [theta_c / sum theta] 2 s_c ;  `couche` = -1 (constant).
 * - after a check: p_c = (1 - theta_c) / sum (1 - theta) ;
 *                  `check`  = sum_c p_c s_c ;
 *                  `mise`   = sum_c p_c [phi_c 2 s_c + (1 - phi_c)].
 *
 * Constants (Pitfall 3, D-20). Seven of the twelve (situation, action) values do not depend on the CPD at all:
 * (V, mise) suit -2 and couche -1; (D, mise) couche -1; (R, mise) suit +2 and couche -1; (V, check) check -1;
 * (R, check) check +1. They are returned as exact integers (`Rational`), with no draw, no interval and no
 * method. The five others get a mean and an equal-tail 95 % interval from the same `EV_DRAWS` draws of
 * (theta, phi) under the posterior before the hand: i.i.d. draws of the exact mixture (`sampled`) or, beyond
 * `EXACT_BUDGET` states, the draws of a Gibbs run on lanes 4 to 7 (`gibbs`). Both actions of a decision read
 * the same draws, so the numbers are deterministic for (seed, counts, prior, situation) and never depend on
 * the hand being played (the lane of the draws is fixed).
 *
 * Order and neutrality (D-13). Entries follow `legalA2(a1)`: they are never sorted by value, two equal values
 * stay two entries, and nothing here compares one action with another. Pure module: no clock, no ambient
 * random source.
 */
import type { A1 } from '../kuhn/calculator'
import { CARDS, legalA2, type Card } from '../kuhn/network'
import type { A2 } from '../kuhn/payoff'
import type { PatternCounts } from '../learn/patterns'
import type { ParamName } from '../match/prepared'
import { Rational } from '../num/rational'
import { drawRng } from '../rng'
import { EV_DRAWS, EV_GIBBS_BURN, EV_GIBBS_ITERS, EXACT_BUDGET } from './constants'
import { PosteriorError } from './error'
import { gibbsPosterior } from './gibbs'
import { buildExact, exactStateCount } from './mixture'
import type { PriorId } from './priors'
import { sufficientStats } from './stats'

/** Equal tails of the 95 % interval (D-09): 2.5 % and 97.5 %. */
const TAIL_LO = 0.025
const TAIL_HI = 0.975

/** Strength of each card: valet < dame < roi. */
const STRENGTH: Readonly<Record<Card, number>> = { V: 0, D: 1, R: 2 }

/** Lane of the action-value draws of the exact posterior (`drawRng` lanes: 8 = i.i.d. action-value draws). */
const EXACT_LANE = 8
/** First lane of the action-value Gibbs chains (lanes 4 to 7). */
const GIBBS_LANE0 = 4

export type ActionValueEntry =
  | { action: A2; kind: 'constant'; value: Rational }
  | { action: A2; kind: 'posterior'; method: 'sampled' | 'gibbs'; mean: number; lo: number; hi: number }

/** The value of an action that does not depend on J1's CPD, or null when it does. */
function constantOf(c2: Card, a1: A1, a2: A2): number | null {
  if (a1 === 'mise') {
    if (a2 === 'couche') return -1
    // suit: J2 loses 2 against both cards when it holds the lowest, wins 2 against both when it holds the highest.
    if (c2 === 'V') return -2
    if (c2 === 'R') return 2
    return null
  }
  // check: showdown for 1, the sign is the same against both candidates for the lowest and the highest card.
  if (a2 === 'check') {
    if (c2 === 'V') return -1
    if (c2 === 'R') return 1
    return null
  }
  return null
}

/** True for the seven (situation, action) pairs whose value is the same under every CPD of J1 (Pitfall 3). */
export function isConstantAction(c2: Card, a1: A1, a2: A2): boolean {
  return constantOf(c2, a1, a2) !== null
}

/** The exact integer value of a constant action; a non-constant one is a caller bug. */
export function constantValue(c2: Card, a1: A1, a2: A2): Rational {
  const v = constantOf(c2, a1, a2)
  if (v === null) throw new RangeError(`constantValue: (${c2}, ${a1}) ${a2} depend de la CPD de J1`)
  return Rational.of(v)
}

/** J2's showdown gain against J1 holding `c`: +1 if c2 is the stronger card, else -1. */
function showdown(c2: Card, c: Card): number {
  return STRENGTH[c2] > STRENGTH[c] ? 1 : -1
}

/**
 * Mean net gain of J2 for `a2` in the situation (c2, a1) if J1 played (theta, phi): the closed form above.
 * A zero or non-finite normalising sum cannot come from a posterior draw (parameters lie in ]0 ; 1[), so it is
 * a bug of the engine and raises `PosteriorError('bug')`: no value is substituted.
 */
export function valueOf(c2: Card, a1: A1, a2: A2, theta: Record<Card, number>, phi: Record<Card, number>): number {
  const constant = constantOf(c2, a1, a2)
  if (constant !== null) return constant
  const others = CARDS.filter((c) => c !== c2)
  const weight = (c: Card): number => (a1 === 'mise' ? theta[c] : 1 - theta[c])
  const total = others.reduce((sum, c) => sum + weight(c), 0)
  if (!(total > 0) || !Number.isFinite(total)) {
    throw new PosteriorError('bug', `valeur d'action : somme des poids nulle ou non finie (${total})`)
  }
  let value = 0
  for (const c of others) {
    const p = weight(c) / total
    const s = showdown(c2, c)
    if (a1 === 'mise') value += p * 2 * s
    else if (a2 === 'check') value += p * s
    else value += p * (phi[c] * 2 * s + (1 - phi[c]))
  }
  if (!Number.isFinite(value)) throw new PosteriorError('bug', `valeur d'action non finie (${value})`)
  return value
}

/** Linear-interpolation quantile (rank q (n - 1)) of an ascending array. */
function quantileSorted(sorted: Float64Array, q: number): number {
  const rank = q * (sorted.length - 1)
  const lo = Math.floor(rank)
  const hi = Math.min(sorted.length - 1, lo + 1)
  return sorted[lo]! + (rank - lo) * (sorted[hi]! - sorted[lo]!)
}

/**
 * The entries of a decision from draws of (theta, phi): constants as exact integers, the others as mean and
 * equal-tail 95 % interval of `valueOf` on the draws. The draws are not modified; both actions read them.
 */
export function entriesFromDraws(
  draws: Record<ParamName, Float64Array>,
  c2: Card,
  a1: A1,
  method: 'sampled' | 'gibbs',
): ActionValueEntry[] {
  const n = draws.theta_V.length
  if (n < 1) throw new RangeError('entriesFromDraws: au moins un tirage attendu')
  const theta = { V: 0, D: 0, R: 0 }
  const phi = { V: 0, D: 0, R: 0 }
  return (legalA2(a1) as readonly A2[]).map((action): ActionValueEntry => {
    if (isConstantAction(c2, a1, action)) return { action, kind: 'constant', value: constantValue(c2, a1, action) }
    const values = new Float64Array(n)
    let sum = 0
    for (let i = 0; i < n; i++) {
      for (const c of CARDS) {
        theta[c] = draws[`theta_${c}`][i]!
        phi[c] = draws[`phi_${c}`][i]!
      }
      const v = valueOf(c2, a1, action, theta, phi)
      values[i] = v
      sum += v
    }
    values.sort((x, y) => x - y)
    return {
      action,
      kind: 'posterior',
      method,
      mean: sum / n,
      lo: quantileSorted(values, TAIL_LO),
      hi: quantileSorted(values, TAIL_HI),
    }
  })
}

/**
 * Values of the legal actions of J2 for the hand being played, in the order of `legalA2(a1)`. `counts` are the
 * pattern counts of the hands BEFORE this one, `seed` the session seed of the draws. No draw at all when both
 * actions are constants.
 */
export function actionValuesAt(counts: PatternCounts, prior: PriorId, seed: number, c2: Card, a1: A1): ActionValueEntry[] {
  const legal = legalA2(a1) as readonly A2[]
  if (legal.every((a2) => isConstantAction(c2, a1, a2))) {
    return legal.map((action) => ({ action, kind: 'constant', value: constantValue(c2, a1, action) }))
  }
  const stats = sufficientStats(counts)
  if (exactStateCount(stats) >= EXACT_BUDGET) {
    const g = gibbsPosterior(stats, prior, seed, { lane0: GIBBS_LANE0, iters: EV_GIBBS_ITERS, burn: EV_GIBBS_BURN })
    return entriesFromDraws(g.draws, c2, a1, 'gibbs')
  }
  const draws = buildExact(stats, prior).sample(EV_DRAWS, drawRng(seed, EXACT_LANE, 0))
  return entriesFromDraws(draws, c2, a1, 'sampled')
}
