/** RED stub: replaced in the GREEN commit. */
import type { Rng } from '../rng'
import type { A1 } from './calculator'
import type { A2, A3 } from './payoff'
import type { Card, KuhnNetwork } from './network'
import type { Rational } from '../num/rational'

export function deal(_net: KuhnNetwork<Rational>, _rng: Rng): { c1: Card; c2: Card } {
  throw new Error('deal: not implemented')
}
export function observeA1(_net: KuhnNetwork<Rational>, _c1: Card, _rng: Rng): A1 {
  throw new Error('observeA1: not implemented')
}
export function respondA3(_net: KuhnNetwork<Rational>, _c1: Card, _a1: A1, _a2: A2, _rng: Rng): A3 {
  throw new Error('respondA3: not implemented')
}
export function resolve(
  _c1: Card,
  _c2: Card,
  _a1: A1,
  _a2: A2,
  _a3: A3,
): { folder: 0 | 1 | 2; j2: number; revealedC1: Card | null } {
  throw new Error('resolve: not implemented')
}
export function sampleHand(
  _net: KuhnNetwork<Rational>,
  _rng: Rng,
): { c1: Card; c2: Card; a1: A1; a2: A2; a3: A3 } {
  throw new Error('sampleHand: not implemented')
}
