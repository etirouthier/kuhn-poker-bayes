/**
 * Elimination orders and what they cost (INF-05). Stub for the RED commit: the signatures are final, the
 * behaviour is not written yet.
 */
import type { VeTrace } from '../bn/trace'

export type NamedOrders = { topo: string[]; inverse: string[] }
export type StepCost = {
  variable: string
  product: { id: string; size: number } | null
  summed: { id: string; size: number }
  result: { id: string; size: number }
}
export type OrderCost = { rows: StepCost[]; maxSize: number; createdTotal: number }
export type ComparisonEntry = { id: 'topo' | 'inverse' | 'libre'; order: string[] }

export function namedOrders(eliminable: readonly string[]): NamedOrders {
  return { topo: [...eliminable], inverse: [...eliminable] }
}

export function orderCost(_trace: VeTrace): OrderCost {
  return { rows: [], maxSize: 0, createdTotal: 0 }
}

export function compareOrders(_entries: readonly { id: string; cost: OrderCost }[]): string | null {
  return null
}

export function comparisonEntries(_named: NamedOrders, _free: readonly string[] | null): ComparisonEntry[] {
  return []
}

export function moveInOrder(_order: readonly string[], _index: number, _dir: -1 | 1): string[] | null {
  return null
}
