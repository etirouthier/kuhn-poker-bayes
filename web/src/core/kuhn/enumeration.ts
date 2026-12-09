/**
 * Enumeration of the joint law, the third exact route to P(C1 | C2 = c2, A1 = a1) (INF-07).
 *
 * It does what the definition says and nothing cleverer: walk every cell of the joint law (216 of them), keep the
 * cells that agree with the evidence, add each one to the mass of its C1, then divide by the total. It uses neither
 * `reduce` nor `sumOut`, so it shares no code with variable elimination or the clique tree beyond the CPDs and the
 * product that builds the joint law: agreement between the three is a check, not a tautology.
 * A zero total is reported as a null posterior: no division, no fallback law (D-05).
 */
import type { Rational } from '../num/rational'
import type { A1 } from './calculator'
import { CARDS, joint, type Card, type KuhnNetwork } from './network'

export type EnumerationResult = {
  /** P(C1 = c, C2 = c2, A1 = a1) for each card of J1. */
  masses: Record<Card, Rational>
  /** Sum of the masses: the probability of the evidence. */
  z: Rational
  posterior: Record<Card, Rational> | null
  /** Number of cells of the joint law that were walked. */
  size: number
}

export function enumerationMasses(net: KuhnNetwork<Rational>, c2: Card, a1: A1): EnumerationResult {
  const { field } = net
  const masses = Object.fromEntries(CARDS.map((card) => [card, field.zero])) as Record<Card, Rational>
  let size = 0
  for (const [cell, p] of joint(net).entries()) {
    size += 1
    if (cell.C2 === c2 && cell.A1 === a1) masses[cell.C1 as Card] = field.add(masses[cell.C1 as Card], p)
  }
  const z = CARDS.reduce((sum, card) => field.add(sum, masses[card]), field.zero)
  if (field.isZero(z)) return { masses, z, posterior: null, size }
  const posterior = Object.fromEntries(CARDS.map((card) => [card, field.div(masses[card], z)])) as Record<Card, Rational>
  return { masses, z, posterior, size }
}
