/**
 * J2's Bayes table on J1's card, derived from the factors of the network (WEB-03, WEB-04).
 *
 * P(C1 | C2) is C1 x C2 reduced on C2; the likelihood is A1 reduced on the observed action; the posterior is
 * their product, normalised. The calculator never reads the A2 CPD of J2: that CPD only serves to build the
 * complete network, so the table does not change when J2's strategy changes (D-10, Pitfall 10).
 * An impossible observation is reported explicitly, never replaced by a fallback law (D-05).
 */
import type { Factor } from '../bn/factor'
import { CARDS, type Card, type KuhnNetwork } from './network'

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
