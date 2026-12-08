/**
 * E-step in floats, derived from the same network code as the exact calculation (WEB-03, WEB-04):
 * P(C1 | C2, A1, A2, A3 ; theta, phi). Only the field changes (FloatField instead of RationalField).
 * An impossible observation gives null, never a fallback law (D-05). A hand that is illegal in the game
 * itself (an A2 that cannot follow the A1, an A3 incoherent with the path) is bad data, not an observation
 * the parameters rule out: it throws, so the two cases are never confused.
 */
import { FloatField } from '../num/field'
import { Rational } from '../num/rational'
import {
  A1_DOMAIN,
  A2_DOMAIN,
  CARDS,
  a3FromNullable,
  joint,
  kuhnNetwork,
  legalA2,
  legalA3,
  type Card,
  type P1Cpd,
  type P2Cpd,
} from './network'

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

/** Throws unless `hand` is a possible hand of the game, whatever theta and phi are (same rule as Python's check_legal). */
export function assertLegalHand(hand: ObservedHand): void {
  const bad = (why: string): never => {
    throw new Error(`posteriorC1: main illegale (${JSON.stringify(hand)}) : ${why}`)
  }
  if (!(CARDS as readonly string[]).includes(hand.c2)) bad(`c2 ${hand.c2} n'est pas une carte`)
  if (!(A1_DOMAIN as readonly string[]).includes(hand.a1)) bad(`a1 ${hand.a1} n'est ni mise ni check`)
  const a1 = hand.a1 as (typeof A1_DOMAIN)[number]
  if (!(legalA2(a1) as readonly string[]).includes(hand.a2)) bad(`a2 ${hand.a2} illegal apres a1 ${hand.a1}`)
  const a2 = hand.a2 as (typeof A2_DOMAIN)[number]
  const faced = legalA3(a1, a2).length > 0
  if (faced !== (hand.a3 !== null)) bad('a3 incoherent avec la suite des actions')
  if (hand.a3 !== null && !(legalA3(a1, a2) as readonly string[]).includes(hand.a3)) bad(`a3 ${hand.a3} inconnu`)
}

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
  assertLegalHand(hand)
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
