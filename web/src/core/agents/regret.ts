// RED stub: replaced by the implementation in the next commit.
import type { A1 } from '../kuhn/calculator'
import type { Card, P1Cpd } from '../kuhn/network'
import type { A2 } from '../kuhn/payoff'

export function oracleValue(_trueJ1: P1Cpd<number>, _c2: Card, _a1: A1): number {
  return 0
}

export function regretOf(_trueJ1: P1Cpd<number>, _c2: Card, _a1: A1, _action: A2): number {
  return -1
}

export function cumulativeRegret(_rows: number[]): number[] {
  return []
}
