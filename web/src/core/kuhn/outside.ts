/**
 * Outside point of view: P(J2 wins | observed actions) for an observer who sees no card (INF-03).
 * Pure module: no browser access, no import of state, ui or i18n.
 */
import type { Rational } from '../num/rational'
import { Rational as R } from '../num/rational'
import type { Card, KuhnNetwork } from './network'
import type { A1 } from './calculator'

export type OutsideRow = {
  c1: Card
  c2: Card
  pCards: Rational
  pA1: Rational
  pA2: Rational
  pA3: Rational | null
  a3: 'suit' | 'couche' | null
  mass: Rational
  winner: 'j1' | 'j2'
  reason: 'showdown' | 'fold.j1' | 'fold.j2'
}

export type OutsideView = { rows: OutsideRow[]; winMass: Rational; z: Rational; pWin: Rational | null; a3Legal: boolean }

export function outsideView(_net: KuhnNetwork<Rational>, _a1: A1, _a2: string, _a3: 'suit' | 'couche' | null): OutsideView {
  return { rows: [], winMass: R.ZERO, z: R.ZERO, pWin: null, a3Legal: false }
}
