import type { Rational } from '../num/rational'
import type { A1 } from './calculator'
import type { Card, KuhnNetwork } from './network'

export type EnumerationResult = {
  masses: Record<Card, Rational>
  z: Rational
  posterior: Record<Card, Rational> | null
  size: number
}

export function enumerationMasses(_net: KuhnNetwork<Rational>, _c2: Card, _a1: A1): EnumerationResult {
  throw new Error('enumerationMasses: pas encore ecrit')
}
