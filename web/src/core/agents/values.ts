/**
 * Plug-in value (P) and predictive value (B) of each legal action of J2, from the three moments of an agent's
 * posterior (LIVE-07, D-14). Entries follow `legalA2(a1)`: never sorted by value, two equal values stay two entries.
 *
 * Notation. The candidates for J1's card are the two cards other than `c2`; `s_c` is +1 if c2 beats c, else -1.
 * The weight of candidate c is `w_c = theta_c` after a bet and `1 - theta_c` after a check.
 *
 * - Plug-in (P): `valueOf` at the posterior means (certainty equivalence), the same function as the learner's value
 *   and the regret's oracle.
 * - Predictive (B): the ratio of expectations E[w_c G_a] / E[w_c], summed over c. It is NOT the learner's value M of
 *   phase 4 (`actionValuesAt`, the mean of V(theta, phi) over the posterior): M, P and B are three different
 *   numbers (05-RESEARCH Pitfall 3), and this module never reads `actionValuesAt`.
 *
 * Closed forms (verified against the exact Python reference to 1.5e-15).
 *   after a bet:   P(suit) = B(suit) = 2 sum s_c E[theta_c] / sum E[theta_c],   P(couche) = B(couche) = -1;
 *   after a check: P(check) = B(check) = sum s_c E[1 - theta_c] / sum E[1 - theta_c];
 *                  P(mise) = sum (1 - Etheta_c)(1 + (2 s_c - 1) Ephi_c) / sum (1 - Etheta_c);
 *                  B(mise) = sum [E(1 - theta_c) + (2 s_c - 1)(E phi_c - E theta_c phi_c)] / sum E(1 - theta_c),
 *                  so B - P = - sum (2 s_c - 1) Cov(theta_c, phi_c) / sum (1 - Etheta_c).
 *
 * P and B differ only for `mise` after a check, and only where Cov(theta_c, phi_c) is not 0, which needs hidden hands of
 * path 4 for that card (theta_c and phi_c are independent given the hidden hands' assignment). That is rare: measured on
 * 24 seeds, P and B pick a different action in 0 to 2 contexts out of 144 (05-RESEARCH Pitfall 1). Nothing displayed may
 * promise a frequent contrast between the two. The constant actions (seven of the twelve) are returned as exact integers
 * through `constantValue`, so a rounding error never breaks a tie that is exact.
 */
import type { A1 } from '../kuhn/calculator'
import { CARDS, legalA2, type Card } from '../kuhn/network'
import type { A2 } from '../kuhn/payoff'
import { constantValue, isConstantAction, valueOf } from '../posterior/actionValue'
import type { Moments } from './moments'

/** The value of one legal action of J2. */
export type ActionEntry = { action: A2; value: number }

/** Strength of each card: valet < dame < roi. */
const STRENGTH: Readonly<Record<Card, number>> = { V: 0, D: 1, R: 2 }

/** J2's showdown gain against J1 holding `c`: +1 if c2 is the stronger card, else -1. */
function showdown(c2: Card, c: Card): number {
  return STRENGTH[c2] > STRENGTH[c] ? 1 : -1
}

/** Value of each legal action at the posterior means: certainty equivalence. */
export function pluginValues(m: Moments, c2: Card, a1: A1): ActionEntry[] {
  const theta = { V: m.V.theta, D: m.D.theta, R: m.R.theta }
  const phi = { V: m.V.phi, D: m.D.phi, R: m.R.phi }
  return (legalA2(a1) as readonly A2[]).map((action) => ({ action, value: valueOf(c2, a1, action, theta, phi) }))
}

/** Predictive value of one non-constant action: the ratio of expectations E[w_c G_a] / E[w_c]. */
function predictiveOf(m: Moments, c2: Card, a1: A1, action: A2): number {
  const others = CARDS.filter((c) => c !== c2)
  const weight = (c: Card): number => (a1 === 'mise' ? m[c].theta : 1 - m[c].theta)
  const total = others.reduce((sum, c) => sum + weight(c), 0)
  let numerator = 0
  for (const c of others) {
    const s = showdown(c2, c)
    if (a1 === 'mise') numerator += 2 * s * weight(c)
    else if (action === 'check') numerator += s * weight(c)
    // E[(1 - theta) phi] = E[phi] - E[theta phi]: the covariance enters here and nowhere else.
    else numerator += weight(c) + (2 * s - 1) * (m[c].phi - m[c].thetaPhi)
  }
  return numerator / total
}

/** Predictive value of each legal action: the ratio of expectations over the posterior. */
export function predictiveValues(m: Moments, c2: Card, a1: A1): ActionEntry[] {
  return (legalA2(a1) as readonly A2[]).map((action) => ({
    action,
    value: isConstantAction(c2, a1, action) ? constantValue(c2, a1, action).toNumber() : predictiveOf(m, c2, a1, action),
  }))
}
