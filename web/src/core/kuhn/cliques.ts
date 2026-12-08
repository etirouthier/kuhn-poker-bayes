/**
 * Clique-tree message passing for the calculator query P(C1 | C2 = c2, A1 = a1) (INF-06). Skeleton: the
 * implementation follows the failing tests.
 */
import type { CtTrace } from '../bn/trace'
import type { Rational } from '../num/rational'
import type { A1 } from './calculator'
import type { Card, KuhnNetwork } from './network'

export type CliqueTree = {
  cliques: readonly { id: number; vars: readonly string[] }[]
  separator: readonly string[]
}

export const CLIQUES: CliqueTree = { cliques: [], separator: [] }

export function assertJunctionTree(_tree: CliqueTree, _parents: Readonly<Record<string, readonly string[]>>): void {
  throw new Error('assertJunctionTree: not implemented')
}

export function cliqueTrace(_net: KuhnNetwork<Rational>, _c2: Card, _a1: A1): CtTrace {
  throw new Error('cliqueTrace: not implemented')
}
