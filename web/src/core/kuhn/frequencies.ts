/**
 * Natural frequencies, "out of 1 000 hands" (INF-09).
 *
 * A count is n x p with n = NATURAL_BASE, kept as an exact rational. It is marked approximate if and only if it is
 * not an integer. The rounding is half up, computed once in exact integers: `toDecimal(0)` here, and
 * `round_half_up` in the Python reference (never a float, never the banker's rounding of Python's `round()`).
 *
 * The proportion handed to the display is the exact posterior of the Bayes table, never rebuilt from the rounded
 * counts: 28 / (28 + 83) is 28/111, not 1/4.
 */
import { Rational } from '../num/rational'
import { CARDS, type Card, type KuhnNetwork } from './network'
import { bayesTable, type A1 } from './calculator'

export const NATURAL_BASE = 1000

export type Count = { exact: Rational; rounded: bigint; approx: boolean }

/** Nearest integer, a half going up. Counts are never negative. */
export function roundCount(r: Rational): bigint {
  if (r.n < 0n) throw new RangeError(`roundCount: effectif negatif ${r.toString()}`)
  return BigInt(r.toDecimal(0))
}

const toCount = (exact: Rational): Count => ({ exact, rounded: roundCount(exact), approx: exact.d !== 1n })

export type NaturalFrequencies = {
  n: number
  /** Hands where J2 holds `c2`. */
  c2: Count
  /** Of those, the hands where J1 holds each other card. */
  c1: Partial<Record<Card, Count>>
  /** Of those, the hands where J1 holds that card and plays `a1`. */
  a1: Partial<Record<Card, Count>>
  /** Exact P(C1 | C2, A1), or null for an impossible observation. */
  posterior: Record<Card, Rational> | null
}

export function naturalFrequencies(net: KuhnNetwork<Rational>, c2: Card, a1: A1): NaturalFrequencies {
  const base = Rational.of(NATURAL_BASE)
  const deal = net.cpds.C1.product(net.cpds.C2) // P(C1) P(C2 | C1)
  const withAction = deal.product(net.cpds.A1.reduce('A1', a1))

  const c1: Partial<Record<Card, Count>> = {}
  const played: Partial<Record<Card, Count>> = {}
  for (const card of CARDS) {
    const prior = deal.get({ C1: card, C2: c2 })
    if (prior.isZero()) continue // J2's own card is not a candidate for J1
    c1[card] = toCount(base.mul(prior))
    played[card] = toCount(base.mul(withAction.get({ C1: card, C2: c2 })))
  }

  const table = bayesTable(net, c2, a1)
  let posterior: Record<Card, Rational> | null = null
  if (table.ok) {
    posterior = { V: Rational.ZERO, D: Rational.ZERO, R: Rational.ZERO }
    for (const row of table.rows) posterior[row.card] = row.posterior
  }
  return {
    n: NATURAL_BASE,
    c2: toCount(base.mul(deal.sumOut('C1').get({ C2: c2 }))),
    c1,
    a1: played,
    posterior,
  }
}
