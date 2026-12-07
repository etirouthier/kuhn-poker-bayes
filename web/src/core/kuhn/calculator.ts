/**
 * J2's Bayes table on J1's card, derived from the factors of the network (WEB-03, WEB-04).
 *
 * P(C1 | C2) is C1 x C2 reduced on C2; the likelihood is A1 reduced on the observed action; the posterior is
 * their product, normalised. The calculator never reads the A2 CPD of J2: that CPD only serves to build the
 * complete network, so the table does not change when J2's strategy changes (D-10, Pitfall 10).
 * An impossible observation is reported explicitly, never replaced by a fallback law (D-05).
 *
 * The expected gain of each J2 action (D-12) is read from the same network: the posterior on J1's card from
 * the Bayes table, then, for each card, the CPD of A3 (phi) on the legal third moves, times the net gain of
 * the leaf. The best action is decided on exact rationals only, never on floats (D-13).
 */
import type { Factor } from '../bn/factor'
import type { Field } from '../num/field'
import { Rational } from '../num/rational'
import { CARDS, legalA2, legalA3, type Card, type KuhnNetwork } from './network'
import { payoffs, type A2 } from './payoff'

export type A1 = 'mise' | 'check'

export type BayesRow<T> = { card: Card; prior: T; likelihood: T; product: T; posterior: T }

export type BayesTableResult<T> =
  | { ok: true; rows: BayesRow<T>[]; total: T }
  | { ok: false; impossible: true; rows: Omit<BayesRow<T>, 'posterior'>[]; total: T }

/** Value of a factor over the single variable C1. */
const atCard = <T>(f: Factor<T>, card: Card): T => f.get({ C1: card })

export function bayesTable<T>(net: KuhnNetwork<T>, c2: Card, a1: A1): BayesTableResult<T> {
  const { field } = net
  const priorResult = net.cpds.C1.product(net.cpds.C2).reduce('C2', c2).normalize()
  // Each card of J2 has probability 1/3, so the prior is always possible.
  if (!priorResult.ok) throw new Error(`bayesTable: prior impossible pour C2 = ${c2}`)
  const prior = priorResult.factor
  const likelihood = net.cpds.A1.reduce('A1', a1)
  const product = prior.product(likelihood)

  // J2's own card is excluded by the network itself: its prior is zero.
  const cards = CARDS.filter((card) => !field.isZero(atCard(prior, card)))
  const partial = cards.map((card) => ({
    card,
    prior: atCard(prior, card),
    likelihood: atCard(likelihood, card),
    product: atCard(product, card),
  }))

  const posterior = product.normalize()
  if (!posterior.ok) return { ok: false, impossible: true, rows: partial, total: product.total() }
  return {
    ok: true,
    rows: partial.map((row) => ({ ...row, posterior: atCard(posterior.factor, row.card) })),
    total: posterior.z,
  }
}

/** One leaf reached after J2's action: its path, its probability given J1's card, and J2's net gain. */
export type Branch<T> = { path: string[]; prob: T; gain: number }
/** One card of J1: posterior, branches below J2's action, and value = sum of prob x gain. */
export type Term<T> = { card: Card; posterior: T; branches: Branch<T>[]; value: T }
export type ActionValue<T> = { action: A2; terms: Term<T>[]; ev: T }
export type BestResponse = { actions: A2[]; tie: boolean; margin: Rational }

/**
 * Expected net gain of each legal action of J2, by card of J1. Branches of probability zero are omitted.
 * The CPD of A2 never intervenes: J2 chooses, so only the CPDs of J1 matter.
 */
export function actionValues<T>(
  field: Field<T>,
  net: KuhnNetwork<T>,
  c2: Card,
  a1: A1,
): { ok: true; values: ActionValue<T>[] } | { ok: false; impossible: true } {
  const table = bayesTable(net, c2, a1)
  if (!table.ok) return { ok: false, impossible: true }
  const values: ActionValue<T>[] = []
  for (const a2 of legalA2(a1)) {
    const third = legalA3(a1, a2)
    const terms: Term<T>[] = table.rows.map((row) => {
      const branches: Branch<T>[] = []
      if (third.length === 0) {
        branches.push({ path: [a1, a2], prob: field.one, gain: payoffs(row.card, c2, a1, a2, 'aucun').j2 })
      } else {
        for (const a3 of third) {
          const prob = net.cpds.A3.get({ C1: row.card, A1: a1, A2: a2, A3: a3 })
          if (field.isZero(prob)) continue
          branches.push({ path: [a1, a2, a3], prob, gain: payoffs(row.card, c2, a1, a2, a3).j2 })
        }
      }
      let value = field.zero
      for (const b of branches) value = field.add(value, field.mul(b.prob, field.fromRational(Rational.of(b.gain))))
      return { card: row.card, posterior: row.posterior, branches, value }
    })
    let ev = field.zero
    for (const t of terms) ev = field.add(ev, field.mul(t.posterior, t.value))
    values.push({ action: a2, terms, ev })
  }
  return { ok: true, values }
}

/** Maximising actions in engine order; `margin` is max - min (zero on an exact tie). Exact comparison only. */
export function bestResponse(values: ActionValue<Rational>[]): BestResponse {
  if (values.length === 0) throw new Error('bestResponse: aucune action')
  let max = values[0].ev
  let min = values[0].ev
  for (const v of values) {
    if (v.ev.cmp(max) > 0) max = v.ev
    if (v.ev.cmp(min) < 0) min = v.ev
  }
  const actions = values.filter((v) => v.ev.cmp(max) === 0).map((v) => v.action)
  return { actions, tie: actions.length >= 2, margin: max.sub(min) }
}
