/**
 * Answers of the tour questions (WEB-09, D-16), computed from the exact numbers of the engine on the prepared page, never
 * written down by hand. Pure module: no browser API, no import of state, ui or i18n, and no access to the hidden card of J1
 * (the module-1 question has none). The module-3 answer reads credible-interval widths only: never the hidden card of J1 nor
 * the true CPD of J1.
 */
import type { BayesTableResult } from '../kuhn/calculator'
import type { Card } from '../kuhn/network'
import type { ParamName } from '../match/prepared'
import type { Rational } from '../num/rational'
import { PARAM_IDS } from '../posterior/priors'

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

/** Relative tolerance under which a log-likelihood decrease is floating-point noise, not a decrease. */
export const EM_MONOTONE_TOL = 1e-9

/** Verdict of the module-2 question and the numbers that justify it: first and last log-likelihood, number of iterations. */
export type AnswerM2 = { id: 'up' | 'flat' | 'other'; first: number; last: number; it: number }

/**
 * Module 2: what becomes of the observed log-likelihood along the EM iterations? EM never lowers it (the EM theorem), so the
 * answer is `up` when no step of the trace lowers it beyond the tolerance AND the last value is strictly above the first (beyond
 * the same tolerance): « it rises » is claimed only for a trace that rises. A trace of one point, or one that starts at a fixed
 * point, is `flat` (neutral: nothing rose, nothing fell). Otherwise `other`. Neither `flat` nor `other` marks an option right (a
 * trace that decreased would contradict the lesson, so the page does not assert it). It receives the log-likelihood trace
 * only: it cannot read the hidden card of any hand. An empty trace is a caller bug and throws.
 */
export function answerM2(trace: readonly { loglik: number }[]): AnswerM2 {
  if (trace.length === 0) throw new RangeError('answerM2 : trace vide')
  let monotone = true
  for (let k = 0; k < trace.length; k++) {
    const cur = trace[k]!.loglik
    if (!Number.isFinite(cur)) monotone = false
    if (k + 1 < trace.length && trace[k + 1]!.loglik < cur - EM_MONOTONE_TOL * Math.max(1, Math.abs(cur))) monotone = false
  }
  const first = trace[0]!.loglik
  const last = trace[trace.length - 1]!.loglik
  const rises = last > first + EM_MONOTONE_TOL * Math.max(1, Math.abs(first))
  return { id: !monotone ? 'other' : rises ? 'up' : 'flat', first, last, it: trace.length - 1 }
}

/**
 * Verdict of the module-3 question: how many of the six parameters have a narrower credible interval after the hands (`k`), how
 * many have a wider one (`grew`) and how many an equal one (`same`); `k + grew + same = total`.
 */
export type AnswerM3 = { id: 'all' | 'some' | 'none'; k: number; total: number; grew: number; same: number }

/**
 * Module 3: from hand 0 to hand n under the learner's prior, do the credible intervals of the six parameters shrink? `w0` and `wn`
 * are the interval widths at the two positions. A parameter shrinks only when its width is strictly smaller: an equal width (a
 * parameter that saw no occasion to learn) does not count, and neither does a wider one (data that contradict the prior move the
 * posterior and can widen it): both are counted apart (`same`, `grew`) so the copy never gives a wrong cause. `all` when the six
 * shrink, `none` when none does, `some` otherwise. It receives widths only: it cannot read the hidden card of any hand nor the true CPD of J1. A non-finite width is a caller bug.
 */
export function answerM3(w0: Record<ParamName, number>, wn: Record<ParamName, number>): AnswerM3 {
  let k = 0
  let grew = 0
  let same = 0
  for (const p of PARAM_IDS) {
    if (!Number.isFinite(w0[p]) || !Number.isFinite(wn[p])) throw new RangeError(`answerM3 : largeur non finie pour ${p}`)
    if (wn[p] < w0[p]) k += 1
    else if (wn[p] > w0[p]) grew += 1
    else same += 1
  }
  const total = PARAM_IDS.length
  return { id: k === total ? 'all' : k === 0 ? 'none' : 'some', k, total, grew, same }
}
