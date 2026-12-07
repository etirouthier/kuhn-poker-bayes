/**
 * Net gains of J2 on the leaves of the Kuhn game tree, ante included (D-11).
 *
 * Each side's gain is "pot received - own contribution", computed separately for J1 and for J2, so that
 * j1 + j2 = 0 is a real check and not a definition. The leaves come from the rules of the network
 * (legalA2, legalA3), never from a hand-written list (WEB-04).
 */
import type { Field } from '../num/field'
import { Rational } from '../num/rational'
import type { A1 } from './calculator'
import { A1_DOMAIN, RANK, folder, joint, legalA2, legalA3, type Card, type KuhnNetwork } from './network'

export type A2 = 'suit' | 'couche' | 'check' | 'mise'
export type A3 = 'suit' | 'couche' | 'aucun'

/** Chips added to the pot by each action; every player has already paid the ante of 1. */
export const ACTION_COST: Record<string, number> = { mise: 1, suit: 1, check: 0, couche: 0 }

/** The 5 action paths of the game tree, in the order of the Python tree. */
export function leafPaths(): string[][] {
  const paths: string[][] = []
  for (const a1 of A1_DOMAIN) {
    for (const a2 of legalA2(a1)) {
      const third = legalA3(a1, a2)
      if (third.length === 0) paths.push([a1, a2])
      else for (const a3 of third) paths.push([a1, a2, a3])
    }
  }
  return paths
}

/** Net gains of both players for one leaf: { j1, j2 }, ante included. */
export function payoffs(c1: Card, c2: Card, a1: A1, a2: A2, a3: A3): { j1: number; j2: number } {
  const ante = 1
  const contribution1 = ante + ACTION_COST[a1] + (a3 !== 'aucun' ? ACTION_COST[a3] : 0)
  const contribution2 = ante + ACTION_COST[a2]
  const pot = contribution1 + contribution2
  const fold = folder(a1, a2, a3)
  // 2: J2 folded, J1 wins. 1: J1 folded, J2 wins. 0: the higher card wins at showdown.
  const j1Wins = fold === 2 ? true : fold === 1 ? false : RANK[c1] > RANK[c2]
  const received1 = j1Wins ? pot : 0
  const received2 = j1Wins ? 0 : pot
  return { j1: received1 - contribution1, j2: received2 - contribution2 }
}

/** Value of the game for J2: sum of probability x net gain of J2 over the joint law. */
export function gameValue<T>(field: Field<T>, net: KuhnNetwork<T>): T {
  let s = field.zero
  for (const [a, p] of joint(net).entries()) {
    const { j2 } = payoffs(a.C1 as Card, a.C2 as Card, a.A1 as A1, a.A2 as A2, a.A3 as A3)
    s = field.add(s, field.mul(p, field.fromRational(Rational.of(j2))))
  }
  return s
}
