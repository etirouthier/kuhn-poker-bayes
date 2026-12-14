/**
 * Simulated history of hands seen by J2 (module 2): J1 plays a profile, J2 plays its CPD, and J1's card is
 * revealed only when the hand went to a showdown.
 *
 * Every hand comes from `sampleHand` (the one definition of the game, WEB-04) and `resolve`; nothing about
 * the game tree is written here. The history reads only the generator it is given, which the caller derives
 * from the session seed (`streamRng(seed, 'history')`), so a longer history extends a shorter one and drawing
 * in another stream never changes it (WEB-05).
 *
 * Pure module: no browser access, no clock, no global random source.
 */
import type { Rng } from '../rng'
import type { Rational } from '../num/rational'
import { RationalField } from '../num/field'
import { kuhnNetwork, type Card, type KuhnNetwork, type P1Cpd, type P2Cpd } from '../kuhn/network'
import type { A1 } from '../kuhn/calculator'
import type { A2 } from '../kuhn/payoff'
import { resolve, sampleHand } from '../kuhn/sample'
import { PATTERN_SLOTS, countPatterns, pathOf, patternIndex, type EstHand, type PatternCounts } from './patterns'

/** Sizes offered to the learner. */
export const HISTORY_SIZES = [100, 300, 1000, 3000, 10000] as const
export const DEFAULT_HISTORY_SIZE = 1000

/** One simulated hand with J1's true card; `revealed` says whether J2 got to see it. */
export type HistoryHand = {
  n: number
  c1: Card
  c2: Card
  a1: A1
  a2: A2
  a3: 'suit' | 'couche' | null
  revealed: boolean
}

export type History = { hands: readonly HistoryHand[]; counts: PatternCounts; hidden: number }

/** The hand as J2 observes it: J1's card is null unless revealed. */
export function observedHand(h: HistoryHand): EstHand {
  return { c1: h.revealed ? h.c1 : null, c2: h.c2, a1: h.a1, a2: h.a2, a3: h.a3 }
}

/** Draws `n` hands (n an integer >= 1, numbered from 1) and reduces them to pattern counts. */
export function simulateHistory(p1: P1Cpd<Rational>, p2: P2Cpd<Rational>, n: number, rng: Rng): History {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`n doit etre un entier >= 1, recu ${n}`)
  const net = kuhnNetwork(RationalField, p1, p2)
  const hands: HistoryHand[] = []
  for (let i = 1; i <= n; i++) {
    const h = sampleHand(net, rng)
    const { revealedC1 } = resolve(h.c1, h.c2, h.a1, h.a2, h.a3)
    hands.push({
      n: i,
      c1: h.c1,
      c2: h.c2,
      a1: h.a1,
      a2: h.a2,
      a3: h.a3 === 'aucun' ? null : h.a3,
      revealed: revealedC1 !== null,
    })
  }
  return { hands, counts: countPatterns(hands.map(observedHand)), hidden: hands.filter((h) => !h.revealed).length }
}

/**
 * Pattern counts of `n` hands (an integer >= 1) without building the hands: one `sampleHand` per hand, exactly
 * like `simulateHistory`, so the generator advances identically and the counts are the same. For the repetitions
 * (EST-06), which need the counts of thousands of histories and never look at an individual hand.
 */
export function sampleCounts(net: KuhnNetwork<Rational>, n: number, rng: Rng): PatternCounts {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`n doit etre un entier >= 1, recu ${n}`)
  const counts = new Array<number>(PATTERN_SLOTS).fill(0)
  for (let i = 0; i < n; i++) {
    const h = sampleHand(net, rng)
    const { revealedC1 } = resolve(h.c1, h.c2, h.a1, h.a2, h.a3)
    counts[patternIndex(h.c2, pathOf(h.a1, h.a2, h.a3 === 'aucun' ? null : h.a3), revealedC1)]! += 1
  }
  return counts
}
