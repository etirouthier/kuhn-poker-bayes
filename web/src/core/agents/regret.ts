/**
 * Regret of an agent's move and value of the oracle, under J1's true CPD (LIVE-09, D-07).
 *
 * Definition (D-07, 05-RESEARCH « Regret »). On a hand with J2's card `c2` and J1's first action `a1`,
 * `r(a) = max_a' ev(a') - ev(a)` with `ev(a) = valueOf(c2, a1, a, theta*, phi*)`, the mean gain of J2 for `a` if J1 plays his
 * true CPD (the conditional expectation given (c2, a1), so the noise of J1's card and of the call's coin disappears: a
 * pseudo-expected regret at common random numbers, and the gaps between agents come from their decisions alone). The
 * cumulative regret is the running sum over the hands; it never decreases.
 *
 * Exactness. The maximum and the played value come from the same function and the same floats, so `max - ev` is exactly
 * >= 0 and exactly 0 for an action that attains the maximum. A difference under `NOISE` (floating noise: two actions that
 * tie to the last bit, e.g. under Nash) is brought to 0, so a sign `-0` or a `1e-16` is never shown (Pitfall 6).
 *
 * Leak boundary (D-06 amended). This is the only module of `core/agents` that takes a CPD of J1, and it only takes the one its
 * caller passes, after the reveal; it holds nothing and reads no card. Pure module: no clock, no random.
 */
import type { A1 } from '../kuhn/calculator'
import { legalA2, type Card, type P1Cpd } from '../kuhn/network'
import type { A2 } from '../kuhn/payoff'
import { valueOf } from '../posterior/actionValue'

/** Floating noise under which a regret is 0 (05-RESEARCH Pitfall 6: the same bound as the information bonus). */
const NOISE = 1e-12

/** True mean gain of J2 for each legal action in (c2, a1) if J1 plays `trueJ1`, in the order of `legalA2`. */
function trueValues(trueJ1: P1Cpd<number>, c2: Card, a1: A1): number[] {
  return (legalA2(a1) as readonly A2[]).map((a2) => valueOf(c2, a1, a2, trueJ1.bet, trueJ1.call))
}

/** Value of the best reply to the true J1 in (c2, a1): the oracle's mean gain on that hand. */
export function oracleValue(trueJ1: P1Cpd<number>, c2: Card, a1: A1): number {
  return Math.max(...trueValues(trueJ1, c2, a1))
}

/** Regret of having played `action` in (c2, a1) against `trueJ1`: >= 0, 0 for a best reply. */
export function regretOf(trueJ1: P1Cpd<number>, c2: Card, a1: A1, action: A2): number {
  const legal = legalA2(a1) as readonly A2[]
  const at = legal.indexOf(action)
  if (at < 0) throw new RangeError(`regretOf : l'action ${action} n'est pas legale apres ${a1}`)
  const values = trueValues(trueJ1, c2, a1)
  const regret = Math.max(...values) - values[at]!
  return regret < NOISE ? 0 : regret
}

/** Running sum of per-hand regrets: entry i is the regret of the first i + 1 hands. Never decreasing, as each term is >= 0. */
export function cumulativeRegret(rows: readonly number[]): number[] {
  const out: number[] = []
  let sum = 0
  for (const r of rows) {
    sum += r
    out.push(sum)
  }
  return out
}
