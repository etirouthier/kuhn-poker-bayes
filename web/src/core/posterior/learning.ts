/**
 * Learning indicator of module 3 (LIVE-10, D-16, D-21): for each parameter, whether the hands of the stage on
 * display feed it. Read from the pattern counts only, so a hidden card is never looked at, and computed on the
 * strategy that was actually played, never fixed in advance (not even under Nash). Pure module.
 *
 * - theta_c is fed at every hand: J1 always plays first (state `always`). `occasions` counts the hands that
 *   could be a hand of J1 holding c (J2's card is not c); `shown` those where c was revealed; `hidden` the
 *   hands whose J1 card stayed hidden and could be c.
 * - phi_c: an occasion is a hand where J1 checked and J2's card is not c (J1 may hold c, and if J2 bets J1 must
 *   decide). `fed` if J2 bet after at least one such check, `pending` if there was no occasion yet, `unfed` if
 *   there was one and J2 never bet. `shown` counts the hands that reveal J1's answer with c (check, bet, call);
 *   `hidden` those where J1 folded after a bet and J2's card is not c: the card was not seen, but it may be c.
 */
import { CARDS, type Card } from '../kuhn/network'
import { patternEntries, type PatternCounts } from '../learn/patterns'
import type { ParamName } from '../match/prepared'

export type LearnState = {
  state: 'always' | 'fed' | 'pending' | 'unfed'
  shown: number
  hidden: number
  occasions: number
}

/** Tallies of the pattern cells, by J2's card (`byC2`) or by J1's revealed card (`byC1`). */
type Tally = Record<Card, number>

function zero(): Tally {
  return { V: 0, D: 0, R: 0 }
}

/** Learning state of the six parameters after the hands summarised by `counts`. */
export function learningStates(counts: PatternCounts): Record<ParamName, LearnState> {
  const hands = zero() // hands by J2's card
  const checks = zero() // J1 checked (paths 2, 3, 4), by J2's card
  const bets = zero() // J1 checked then J2 bet (paths 3, 4), by J2's card
  const hiddenHands = zero() // J1's card hidden (paths 1, 4), by J2's card
  const hiddenAfterBet = zero() // J1 checked, J2 bet, J1 folded (path 4), by J2's card
  const revealed = zero() // J1's card shown, by that card
  const answered = zero() // J1 called J2's bet with a shown card (path 3), by that card
  for (const e of patternEntries(counts)) {
    hands[e.c2] += e.count
    if (e.path >= 2) checks[e.c2] += e.count
    if (e.path >= 3) bets[e.c2] += e.count
    if (e.c1 === null) hiddenHands[e.c2] += e.count
    else revealed[e.c1] += e.count
    if (e.path === 4) hiddenAfterBet[e.c2] += e.count
    if (e.path === 3 && e.c1 !== null) answered[e.c1] += e.count
  }
  /** Sum of a tally over J2's cards other than c: the hands in which J1 may hold c. */
  const others = (t: Tally, c: Card): number => CARDS.reduce((s, c2) => (c2 === c ? s : s + t[c2]), 0)

  const out = {} as Record<ParamName, LearnState>
  for (const c of CARDS) {
    out[`theta_${c}`] = {
      state: 'always',
      shown: revealed[c],
      hidden: others(hiddenHands, c),
      occasions: others(hands, c),
    }
    const occasions = others(checks, c)
    const fed = others(bets, c)
    out[`phi_${c}`] = {
      state: occasions === 0 ? 'pending' : fed > 0 ? 'fed' : 'unfed',
      shown: answered[c],
      hidden: others(hiddenAfterBet, c),
      occasions,
    }
  }
  return out
}
