/**
 * Answers of the tour questions (WEB-09, D-16), computed from the exact numbers of the engine on the prepared page, never
 * written down by hand. Pure module: no browser API, no import of state, ui or i18n, and no access to the hidden card of J1
 * (the module-1 question has none). Module 2 and module 3 answers come with their own plans.
 */
import type { BayesTableResult } from '../kuhn/calculator'
import type { Card } from '../kuhn/network'
import type { Rational } from '../num/rational'

/** Verdict of the module-1 question and the two exact numbers that justify it. */
export type AnswerM1 = { id: 'up' | 'down' | 'same'; prior: Rational; post: Rational }

/**
 * Module 1: after J1 has bet, does the probability that J1 holds `c1b` go up, down, or stay the same? Compares, with exact
 * equality of rationals, the posterior row of `c1b` with its prior row in the Bayes table of the page. `null` when the
 * observation is impossible (the table has no posterior): there is no answer, and none is invented. A card that is not in the
 * table (J2's own card, or a repeated card) is a caller bug and throws.
 */
export function answerM1(table: BayesTableResult<Rational>, c1a: Card, c1b: Card): AnswerM1 | null {
  const rowA = table.rows.find((r) => r.card === c1a)
  const rowB = table.rows.find((r) => r.card === c1b)
  if (rowA === undefined || rowB === undefined || c1a === c1b) {
    throw new RangeError(`answerM1 : cartes ${c1a} et ${c1b} absentes de la table ou identiques`)
  }
  if (!table.ok) return null
  const posterior = table.rows.find((r) => r.card === c1b)!.posterior
  const order = posterior.cmp(rowB.prior)
  return { id: order > 0 ? 'up' : order < 0 ? 'down' : 'same', prior: rowB.prior, post: posterior }
}
