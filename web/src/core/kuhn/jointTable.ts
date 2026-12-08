/**
 * Joint law of (C1, C2) at three levels of evidence (INF-08).
 *
 * none: the deal alone, P(C1) P(C2 | C1). a1: the same joint times the likelihood of J1's observed action,
 * normalised. all: only the column of J2's card is kept, normalised: its row totals are the posterior of the
 * calculator's Bayes table.
 *
 * Only the CPDs of C1, C2 and A1 are read: J2's strategy cannot change a single cell, since the sum of its CPD
 * over A2 is 1 whatever its values. A level whose total is 0 is flagged `impossible` and never renormalised: its
 * cells keep their (zero) masses (D-05, no fallback law).
 */
import { Factor } from '../bn/factor'
import { Rational } from '../num/rational'
import { CARDS, type Card, type KuhnNetwork } from './network'
import type { A1 } from './calculator'

export const JOINT_LEVELS = ['none', 'a1', 'all'] as const
export type JointLevelName = (typeof JOINT_LEVELS)[number]

/** same: C1 = C2 (cannot happen); out: discarded by the evidence (mass 0); live: still possible. */
export type JointKind = 'same' | 'out' | 'live'

export type JointLevel = {
  /** cells[c1][c2], normalised; the zero masses of an impossible level. */
  cells: Record<Card, Record<Card, Rational>>
  kinds: Record<Card, Record<Card, JointKind>>
  rowTotals: Record<Card, Rational>
  colTotals: Record<Card, Rational>
  /** 1 for a possible level, 0 for an impossible one. */
  total: Rational
  impossible: boolean
}

function toLevel(masses: Factor<Rational>): JointLevel {
  const normalized = masses.normalize()
  const impossible = !normalized.ok
  const source = normalized.ok ? normalized.factor : masses
  const at = (f: Factor<Rational>, c1: Card, c2: Card) => f.get({ C1: c1, C2: c2 })

  const row = <T>(fn: (c1: Card) => T) => Object.fromEntries(CARDS.map((c1) => [c1, fn(c1)])) as Record<Card, T>
  const cells = row((c1) => row((c2) => at(source, c1, c2)))
  const kinds = row((c1) =>
    row<JointKind>((c2) => (c1 === c2 ? 'same' : at(masses, c1, c2).isZero() ? 'out' : 'live')),
  )
  const sum = (xs: Rational[]) => xs.reduce((s, x) => s.add(x), Rational.ZERO)
  const rowTotals = row((c1) => sum(CARDS.map((c2) => cells[c1][c2])))
  const colTotals = row((c2) => sum(CARDS.map((c1) => cells[c1][c2])))
  return { cells, kinds, rowTotals, colTotals, total: sum(CARDS.map((c1) => rowTotals[c1])), impossible }
}

export function jointLevels(net: KuhnNetwork<Rational>, c2: Card, a1: A1): Record<JointLevelName, JointLevel> {
  const deal = net.cpds.C1.product(net.cpds.C2) // P(C1) P(C2 | C1), over (C1, C2)
  const withAction = deal.product(net.cpds.A1.reduce('A1', a1))
  const column = withAction.vars.find((v) => v.name === 'C2')
  if (column === undefined) throw new Error('jointLevels: la variable C2 manque')
  const onlyC2 = Factor.fromFn(net.field, [column], (a) => (a.C2 === c2 ? net.field.one : net.field.zero))
  return { none: toLevel(deal), a1: toLevel(withAction), all: toLevel(withAction.product(onlyC2)) }
}
