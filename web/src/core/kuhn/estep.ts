/**
 * E-step in floats, derived from the same network code as the exact calculation (WEB-03, WEB-04):
 * P(C1 | C2, A1, A2, A3 ; theta, phi). Only the field changes (FloatField instead of RationalField).
 * An impossible observation gives null, never a fallback law (D-05).
 */
import { FloatField } from '../num/field'
import { Rational } from '../num/rational'
import { CARDS, a3FromNullable, joint, kuhnNetwork, type Card, type P1Cpd, type P2Cpd } from './network'

/**
 * J2 indifferent everywhere. The posterior of C1 does not depend on J2, because P(A2 | C2, A1) is a factor
 * that is constant in C1. A uniform J2 avoids the structural zeros of Nash (J2 never folding with R, for
 * instance), which would make an observed hand "impossible" for a reason that has nothing to do with J1 (Pitfall 10).
 */
const HALF = Rational.of(1, 2).toNumber()
export const UNIFORM_P2: P2Cpd<number> = {
  call: { V: HALF, D: HALF, R: HALF },
  bet: { V: HALF, D: HALF, R: HALF },
}

/** One observed hand from J2's point of view: J1's card is hidden, a3 is null unless J1 faced a bet. */
export type ObservedHand = { c2: Card; a1: string; a2: string; a3: string | null }

/**
 * Posterior of J1's card given an observed hand, for float parameters (theta, phi) of J1.
 * The cards returned are the candidates of non-zero prior given C2 (all but C2); a candidate whose posterior
 * is zero stays present with the value 0, as in Python. `p2` only completes the network and never changes the result.
 */
export function posteriorC1(
  p1: P1Cpd<number>,
  hand: ObservedHand,
  p2: P2Cpd<number> = UNIFORM_P2,
): Partial<Record<Card, number>> | null {
  const net = kuhnNetwork(FloatField, p1, p2)
  const observed = joint(net)
    .reduce('C2', hand.c2)
    .reduce('A1', hand.a1)
    .reduce('A2', hand.a2)
    .reduce('A3', a3FromNullable(hand.a3))
  // After the reductions only C1 remains: no sum-out is needed before normalising.
  const posterior = observed.normalize()
  if (!posterior.ok) return null
  // Candidates derived as in bayesTable: the cards of non-zero prior given C2 (C2 itself has prior zero).
  const prior = net.cpds.C1.product(net.cpds.C2).reduce('C2', hand.c2)
  const out: Partial<Record<Card, number>> = {}
  for (const card of CARDS) {
    if (!FloatField.isZero(prior.get({ C1: card }))) out[card] = posterior.factor.get({ C1: card })
  }
  return out
}
