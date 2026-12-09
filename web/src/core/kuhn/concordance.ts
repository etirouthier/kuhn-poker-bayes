/**
 * Concordance of the three exact methods and of the calculator (INF-07).
 *
 * Variable elimination, clique-tree message passing and enumeration of the joint law each answer
 * P(C1 | C2 = c2, A1 = a1). Whether they agree is a fact computed here, cell by cell, with `Rational.eq`: never a
 * comparison of strings or of decimals, and never assumed. The screen may say "identical" only when `agree` is true;
 * a disagreement would be a bug, and it is reported as such rather than hidden.
 *
 * Z is compared between the three methods only. It is the probability of the evidence P(C2, A1), not the total of the
 * calculator's Bayes table (P(A1 | C2)), so the calculator is checked on the posteriors (`bayes`).
 */
import type { Rational } from '../num/rational'
import { bayesTable, type A1 } from './calculator'
import { cliqueTrace } from './cliques'
import { eliminationTrace } from './elimination'
import { enumerationMasses } from './enumeration'
import { orderCost } from './orders'
import { CARDS, type Card, type KuhnNetwork } from './network'

export type MethodResult = {
  id: 've' | 'ct' | 'enum'
  z: Rational
  masses: Record<Card, Rational>
  posterior: Record<Card, Rational> | null
  /** Largest table the method builds or walks, read from its own trace. */
  maxSize: number
}

/** One row of the comparison: Z, or the posterior of one card. `values` has one entry per method, in `methods` order. */
export type ConcordRow = { key: 'z' | Card; values: Rational[]; equal: boolean }

export type Concordance = {
  methods: MethodResult[]
  rows: ConcordRow[]
  /** Every row is equal and the three methods agree on whether the observation is possible. */
  agree: boolean
  impossible: boolean
  /** The calculator's Bayes table against the posterior of the elimination, per possible card (empty if impossible). */
  bayes: { card: Card; posterior: Rational; equal: boolean }[]
}

const allEqual = (values: readonly Rational[]): boolean => values.every((v) => v.eq(values[0]))

export function concordance(net: KuhnNetwork<Rational>, c2: Card, a1: A1, order: readonly string[]): Concordance {
  const ve = eliminationTrace(net, c2, a1, order)
  const ct = cliqueTrace(net, c2, a1)
  const en = enumerationMasses(net, c2, a1)
  const asCards = (m: Record<string, Rational>): Record<Card, Rational> =>
    Object.fromEntries(CARDS.map((card) => [card, m[card]])) as Record<Card, Rational>
  const asPosterior = (p: Record<string, Rational> | null): Record<Card, Rational> | null => (p === null ? null : asCards(p))

  const methods: MethodResult[] = [
    { id: 've', z: ve.z, masses: asCards(ve.masses), posterior: asPosterior(ve.posterior), maxSize: orderCost(ve).maxSize },
    {
      id: 'ct',
      z: ct.z,
      masses: asCards(ct.masses),
      posterior: asPosterior(ct.posterior),
      maxSize: ct.cliques.reduce((m, c) => Math.max(m, c.size), 0),
    },
    { id: 'enum', z: en.z, masses: en.masses, posterior: en.posterior, maxSize: en.size },
  ]

  const impossible = methods.every((m) => m.posterior === null)
  const sameVerdict = impossible || methods.every((m) => m.posterior !== null)

  const zValues = methods.map((m) => m.z)
  const rows: ConcordRow[] = [{ key: 'z', values: zValues, equal: allEqual(zValues) }]
  if (!impossible && sameVerdict) {
    // J1 cannot hold J2's card: its prior is zero, so only the other cards get a row.
    for (const card of CARDS.filter((c) => c !== c2)) {
      const values = methods.map((m) => (m.posterior as Record<Card, Rational>)[card])
      rows.push({ key: card, values, equal: allEqual(values) })
    }
  }

  const bayes: Concordance['bayes'] = []
  const table = bayesTable(net, c2, a1)
  const elimination = methods[0].posterior
  if (table.ok && elimination !== null) {
    for (const row of table.rows) bayes.push({ card: row.card, posterior: row.posterior, equal: row.posterior.eq(elimination[row.card]) })
  }

  // The calculator must also call the observation possible exactly when the methods do.
  const calculatorSameVerdict = table.ok !== impossible
  return { methods, rows, agree: sameVerdict && calculatorSameVerdict && rows.every((r) => r.equal), impossible, bayes }
}
