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

/** RED stub (plan 05-04, task 2): replaced by the real computation in the GREEN commit. */
export function answerM1(table: BayesTableResult<Rational>, c1a: Card, c1b: Card): AnswerM1 | null {
  void table
  void c1a
  void c1b
  return null
}
