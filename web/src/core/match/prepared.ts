import type { A1 } from '../kuhn/calculator'
import type { Card, P1Cpd, P2Cpd } from '../kuhn/network'
import type { A2 } from '../kuhn/payoff'
import type { Rational } from '../num/rational'

/** Stub (RED): the implementation lands in the GREEN commit. */
export type ParamName = 'theta_V' | 'theta_D' | 'theta_R' | 'phi_V' | 'phi_D' | 'phi_R'
export type EstimateInput = { theta: Record<Card, number | null>; phi: Record<Card, number | null> }
export type SituationDecision = {
  c2: Card
  a1: A1
  actions: A2[]
  tie: boolean
  margin: Rational | null
  near: boolean
  impossible: boolean
  dependsOnStart: boolean
  startParams: ParamName[]
  p: Rational
}
export type Prepared = { cpd: P2Cpd<Rational>; situations: SituationDecision[]; usedStart: ParamName[] }

export const SITUATIONS: readonly { c2: Card; a1: A1 }[] = []

export function preparedStrategy(_est: EstimateInput, _fallback?: P2Cpd<Rational>): Prepared {
  throw new Error('preparedStrategy: non implemente')
}

export function oracleStrategy(_trueP1: P1Cpd<Rational>): Prepared {
  throw new Error('oracleStrategy: non implemente')
}

export function strategyValue(_trueP1: P1Cpd<Rational>, _p2: P2Cpd<Rational>): Rational {
  throw new Error('strategyValue: non implemente')
}
