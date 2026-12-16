/**
 * Sufficient statistics of the online posterior, read from the pattern counts of an observed history.
 *
 * Only the 60 pattern cells are read. A hidden hand (J1 folded, so its card was never revealed) enters by
 * its counts n1[c2] (J1 bet, J2 folded) and n4[c2] (J1 checked, J2 bet, J1 folded) alone: nothing here, and
 * nothing in `mixture.ts`, can read a hidden card (D-11, missing at random). A history whose pattern vector
 * carries a card on a hidden path, or none on a revealed path, is refused instead of being used.
 * Pure module: no clock, no random.
 */
import type { A1 } from '../kuhn/calculator'
import { CARDS, type Card } from '../kuhn/network'
import type { A2 } from '../kuhn/payoff'
import { patternEntries, isHiddenPath, PATTERN_SLOTS, type EstHand, type PatternCounts } from '../learn/patterns'
import type { ParamName } from '../match/prepared'
import { PARAM_IDS } from './priors'

type A3 = 'suit' | 'couche' | null

/**
 * One observed hand as the learner sees it. A hand whose card stayed hidden has NO `c1` field at all, so no
 * code can read a card that was never shown (T-04-09).
 */
export type ObservedHand =
  | { c2: Card; a1: A1; a2: A2; a3: A3; shown: true; c1: Card }
  | { c2: Card; a1: A1; a2: A2; a3: A3; shown: false }

/** The hand in the format of `countPatterns` (`c1` null when the card was not shown). */
export function toEstHand(o: ObservedHand): EstHand {
  return { c1: o.shown ? o.c1 : null, c2: o.c2, a1: o.a1, a2: o.a2, a3: o.a3 }
}

/** Counts of a history reduced to what the posterior needs. `n1` and `n4` are indexed by J2's card, in CARDS order. */
export type SufficientStats = {
  yes: Record<ParamName, number>
  no: Record<ParamName, number>
  n1: [number, number, number]
  n4: [number, number, number]
  hands: number
}

function zeroRecord(): Record<ParamName, number> {
  const out = {} as Record<ParamName, number>
  for (const p of PARAM_IDS) out[p] = 0
  return out
}

/**
 * Statistics of a pattern vector. Revealed paths: 0 (J1 bet and was called) is one "yes" of theta_c1, 2 (check,
 * check) one "no" of theta_c1, 3 (check, J2 bet, J1 called) one "no" of theta_c1 and one "yes" of phi_c1.
 * Hidden paths: 1 and 4 are only counted per J2 card.
 */
export function sufficientStats(counts: PatternCounts): SufficientStats {
  const yes = zeroRecord()
  const no = zeroRecord()
  const n1: [number, number, number] = [0, 0, 0]
  const n4: [number, number, number] = [0, 0, 0]
  let hands = 0
  for (const e of patternEntries(counts)) {
    hands += e.count
    const hiddenPath = isHiddenPath(e.path)
    if (hiddenPath !== (e.c1 === null)) {
      throw new RangeError(
        hiddenPath
          ? `chemin ${e.path} : la carte de J1 est cachee, un effectif avec carte connue est refuse`
          : `chemin ${e.path} : la carte de J1 est revelee, un effectif sans carte est refuse`,
      )
    }
    const j2 = CARDS.indexOf(e.c2)
    if (e.path === 1) n1[j2] += e.count
    else if (e.path === 4) n4[j2] += e.count
    else if (e.c1 !== null) {
      const theta: ParamName = `theta_${e.c1}`
      const phi: ParamName = `phi_${e.c1}`
      if (e.path === 0) yes[theta] += e.count
      else no[theta] += e.count
      if (e.path === 3) yes[phi] += e.count
    }
  }
  return { yes, no, n1, n4, hands }
}

/** Sum of two pattern vectors: counts are additive, so a history is the sum of its parts. */
export function addCounts(a: PatternCounts, b: PatternCounts): PatternCounts {
  if (a.length !== PATTERN_SLOTS || b.length !== PATTERN_SLOTS) {
    throw new RangeError(`effectifs de ${PATTERN_SLOTS} cases attendus, recu ${a.length} et ${b.length}`)
  }
  return a.map((x, i) => x + b[i]!)
}
