import type { Rational } from '../num/rational'
import type { A1 } from './calculator'
import type { Card, KuhnNetwork } from './network'

export type MethodResult = {
  id: 've' | 'ct' | 'enum'
  z: Rational
  masses: Record<Card, Rational>
  posterior: Record<Card, Rational> | null
  maxSize: number
}
export type ConcordRow = { key: 'z' | Card; values: Rational[]; equal: boolean }
export type Concordance = {
  methods: MethodResult[]
  rows: ConcordRow[]
  agree: boolean
  impossible: boolean
  bayes: { card: Card; posterior: Rational; equal: boolean }[]
}

export function concordance(_net: KuhnNetwork<Rational>, _c2: Card, _a1: A1, _order: readonly string[]): Concordance {
  throw new Error('concordance: pas encore ecrit')
}
