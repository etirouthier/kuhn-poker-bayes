/**
 * Hand patterns for the estimation of J1's CPDs (module 2).
 *
 * J1's likelihood only depends on what J2 sees: J2's card, the path of actions and, when the hand ended on a
 * showdown, J1's card. A history of any length therefore reduces to a vector of at most 24 counts (the
 * "patterns"), and the naive estimate, the EM and the E-step detail are all computed from those counts, never
 * hand by hand (the hand-by-hand EM lives in the tests only, as the oracle of this aggregation).
 *
 * The five legal paths, numbered as `PathId`:
 *   0 mise - suit            (showdown, J1's card revealed)
 *   1 mise - couche          (J2 folded, J1's card hidden)
 *   2 check - check         (showdown, revealed)
 *   3 check - mise - suit    (showdown, revealed; J1 answered a bet: phi is involved)
 *   4 check - mise - couche  (J1 folded, J1's card hidden; phi is involved)
 *
 * Pure module: no browser access, no clock, no global random source.
 */
import type { A1 } from '../kuhn/calculator'
import { assertLegalHand } from '../kuhn/estep'
import { CARDS, type Card } from '../kuhn/network'
import type { A2 } from '../kuhn/payoff'

/** One hand as the estimator sees it: `c1` is null when J1's card was never revealed. */
export type EstHand = { c1: Card | null; c2: Card; a1: A1; a2: A2; a3: 'suit' | 'couche' | null }

export type PathId = 0 | 1 | 2 | 3 | 4

export const PATHS: readonly PathId[] = [0, 1, 2, 3, 4]

/** 3 cards of J2 x 5 paths x 4 slots (three revealed cards, then "hidden"): 60 slots, 24 reachable. */
export const PATTERN_SLOTS = 60

/** Counts per pattern, indexed by `patternIndex`. */
export type PatternCounts = readonly number[]

/** Paths that end without a showdown: J1's card stays hidden. */
export function isHiddenPath(path: PathId): boolean {
  return path === 1 || path === 4
}

/** Path of a legal sequence of actions. Throws a RangeError naming the sequence otherwise. */
export function pathOf(a1: string, a2: string, a3: string | null): PathId {
  if (a1 === 'mise' && a3 === null) {
    if (a2 === 'suit') return 0
    if (a2 === 'couche') return 1
  } else if (a1 === 'check') {
    if (a2 === 'check' && a3 === null) return 2
    if (a2 === 'mise' && a3 === 'suit') return 3
    if (a2 === 'mise' && a3 === 'couche') return 4
  }
  throw new RangeError(`suite d'actions illegale : a1=${a1}, a2=${a2}, a3=${a3 ?? 'aucun'}`)
}

/** Slot of a pattern: (c2 index * 5 + path) * 4 + c1 index, 3 standing for a hidden card. */
export function patternIndex(c2: Card, path: PathId, c1: Card | null): number {
  const c2i = CARDS.indexOf(c2)
  if (c2i < 0) throw new RangeError(`carte de J2 inconnue : ${c2}`)
  const c1i = c1 === null ? 3 : CARDS.indexOf(c1)
  if (c1i < 0) throw new RangeError(`carte de J1 inconnue : ${c1}`)
  return (c2i * 5 + path) * 4 + c1i
}

/**
 * Throws a RangeError unless `hand` is a possible hand of the game, whatever the CPDs are (an illegal
 * sequence of actions, an unknown card, J1 and J2 holding the same card). Returns its path.
 * Whether J1's card is hidden is not checked here: the E-step detail also explains showdown hands as if hidden.
 */
export function assertEstHand(hand: EstHand, label = 'main'): PathId {
  try {
    assertLegalHand({ c2: hand.c2, a1: hand.a1, a2: hand.a2, a3: hand.a3 })
  } catch (e) {
    throw new RangeError(`${label} : ${(e as Error).message}`)
  }
  if (hand.c1 !== null && !(CARDS as readonly string[]).includes(hand.c1)) {
    throw new RangeError(`${label} : carte de J1 inconnue (${hand.c1})`)
  }
  if (hand.c1 !== null && hand.c1 === hand.c2) {
    throw new RangeError(`${label} : J1 et J2 ne peuvent pas avoir la meme carte (${hand.c1})`)
  }
  return pathOf(hand.a1, hand.a2, hand.a3)
}

/** Reduces a history to its pattern counts. Throws a RangeError on a hand that is illegal in the game itself. */
export function countPatterns(hands: readonly EstHand[]): PatternCounts {
  const counts = new Array<number>(PATTERN_SLOTS).fill(0)
  for (const [m, hand] of hands.entries()) {
    const path = assertEstHand(hand, `main ${m}`)
    if (isHiddenPath(path) && hand.c1 !== null) {
      throw new RangeError(`main ${m} : la carte de J1 est cachee sur ce chemin, elle ne peut pas etre connue (${hand.c1})`)
    }
    if (!isHiddenPath(path) && hand.c1 === null) {
      throw new RangeError(`main ${m} : la carte de J1 est revelee sur ce chemin, elle ne peut pas etre nulle`)
    }
    counts[patternIndex(hand.c2, path, hand.c1)]! += 1
  }
  return counts
}

/** The non-zero patterns, in `patternIndex` order. */
export function patternEntries(counts: PatternCounts): { c2: Card; path: PathId; c1: Card | null; count: number }[] {
  if (counts.length !== PATTERN_SLOTS) throw new RangeError(`effectifs de ${PATTERN_SLOTS} cases attendus, recu ${counts.length}`)
  const out: { c2: Card; path: PathId; c1: Card | null; count: number }[] = []
  for (let i = 0; i < PATTERN_SLOTS; i++) {
    const count = counts[i]!
    if (count === 0) continue
    const slot = i % 4
    out.push({ c2: CARDS[Math.floor(i / 20)]!, path: (Math.floor(i / 4) % 5) as PathId, c1: slot === 3 ? null : CARDS[slot]!, count })
  }
  return out
}
