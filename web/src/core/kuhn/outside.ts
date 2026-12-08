/**
 * Outside point of view: P(J2 wins | observed actions) for an observer who sees no card (INF-03).
 *
 * The observer sees the actions only, so every pair of different cards (C1, C2) is a hypothesis, weighted by
 * P(C1, C2) P(A1 | C1) P(A2 | C2, A1) P(A3 | C1, A1, A2), each factor read in the CPDs of the network. The CPD
 * of J2 therefore enters the result. J2's own card is not a parameter: the function never receives it.
 * When the observed path has no mass (Z = 0), `pWin` is null: never 0, 1/2 or NaN (D-15).
 * Pure module: no browser access, no import of state, ui or i18n.
 */
import { Rational } from '../num/rational'
import type { A1 } from './calculator'
import { CARDS, folder, legalA2, legalA3, type Card, type KuhnNetwork } from './network'
import { payoffs, type A2 } from './payoff'

export type OutsideRow = {
  c1: Card
  c2: Card
  pCards: Rational
  pA1: Rational
  pA2: Rational
  /** P(A3 | C1, A1, A2) when J1 has a third move on this row, null when the hand ends before it. */
  pA3: Rational | null
  a3: 'suit' | 'couche' | null
  mass: Rational
  winner: 'j1' | 'j2'
  reason: 'showdown' | 'fold.j1' | 'fold.j2'
}

export type OutsideView = {
  rows: OutsideRow[]
  winMass: Rational
  z: Rational
  pWin: Rational | null
  /** True when J1 still has a third move after (a1, a2): the observed path is check, mise. */
  a3Legal: boolean
}

const REASONS = { 0: 'showdown', 1: 'fold.j1', 2: 'fold.j2' } as const

/**
 * One row per pair of different cards; two rows per pair when A3 is legal and not observed (`a3` null).
 * Rows of zero mass are kept: the learner sees which hypotheses the observation rules out.
 */
export function outsideView(net: KuhnNetwork<Rational>, a1: A1, a2: string, a3: 'suit' | 'couche' | null): OutsideView {
  if (!(legalA2(a1) as readonly string[]).includes(a2)) {
    throw new RangeError(`outsideView : a2 = ${a2} illegal apres ${a1}`)
  }
  const second = a2 as A2
  const third = legalA3(a1, second)
  if (a3 !== null && !third.includes(a3)) {
    throw new RangeError(`outsideView : a3 = ${a3} illegal apres ${a1}, ${a2}`)
  }
  const thirds: ('suit' | 'couche' | null)[] = third.length === 0 ? [null] : a3 === null ? [...third] : [a3]
  const { C1, C2, A1, A2, A3 } = net.cpds

  const rows: OutsideRow[] = []
  for (const c1 of CARDS) {
    for (const c2 of CARDS) {
      if (c1 === c2) continue
      const pCards = C1.get({ C1: c1 }).mul(C2.get({ C1: c1, C2: c2 }))
      const pA1 = A1.get({ C1: c1, A1: a1 })
      const pA2 = A2.get({ C2: c2, A1: a1, A2: a2 })
      for (const t of thirds) {
        const pA3 = t === null ? null : A3.get({ C1: c1, A1: a1, A2: a2, A3: t })
        const mass = pCards.mul(pA1).mul(pA2).mul(pA3 ?? Rational.ONE)
        const fold = folder(a1, a2, t ?? 'aucun')
        const j2Wins = payoffs(c1, c2, a1, second, t ?? 'aucun').j2 > 0
        rows.push({ c1, c2, pCards, pA1, pA2, pA3, a3: t, mass, winner: j2Wins ? 'j2' : 'j1', reason: REASONS[fold] })
      }
    }
  }

  let z = Rational.ZERO
  let winMass = Rational.ZERO
  for (const row of rows) {
    z = z.add(row.mass)
    if (row.winner === 'j2') winMass = winMass.add(row.mass)
  }
  return { rows, winMass, z, pWin: z.isZero() ? null : winMass.div(z), a3Legal: third.length > 0 }
}
