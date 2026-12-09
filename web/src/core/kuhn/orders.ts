/**
 * Elimination orders and what they cost (INF-05).
 *
 * The order does not change the result, only the work: each variable eliminated builds a product table (unless a
 * single factor holds the variable) and a sum table, and the cost of an order is read from the trace of that
 * order. Orders are compared by the pair (largest factor handled, total cells of the tables created), smaller
 * is better, lexicographically. Nothing is written by hand from the Kuhn numbers: every size comes from
 * `trace.factors[id].size`, so the verdict "most economical" is a conclusion of the computation, never a label.
 */
import type { VeTrace } from '../bn/trace'
import { VARIABLE_ORDER } from './elimination'

/** The two named orders: parents first (canonical order of the network), and its reverse (children first). */
export type NamedOrders = { topo: string[]; inverse: string[] }

/** One elimination: the product (null when a single factor holds the variable), the table summed, the result. */
export type StepCost = {
  variable: string
  product: { id: string; size: number } | null
  /** The table that is summed over `variable`: the product created, or the single factor itself. */
  summed: { id: string; size: number }
  result: { id: string; size: number }
}

export type OrderCost = {
  rows: StepCost[]
  /** Largest table among the tables summed and the results. */
  maxSize: number
  /** Total cells of the tables created: the products π_k and the results τ_k. */
  createdTotal: number
}

export type ComparisonEntry = { id: 'topo' | 'inverse' | 'libre'; order: string[] }

/** Named orders of the variables to eliminate: canonical (parents first) order, then its reverse. */
export function namedOrders(eliminable: readonly string[]): NamedOrders {
  const topo = [...eliminable].sort((a, b) => VARIABLE_ORDER.indexOf(a) - VARIABLE_ORDER.indexOf(b))
  return { topo, inverse: [...topo].reverse() }
}

/** Cost of the order a trace was built with: one row per variable, read from its gather and sum steps. */
export function orderCost(trace: VeTrace): OrderCost {
  const size = (id: string): { id: string; size: number } => ({ id, size: trace.factors[id]!.size })
  const rows: StepCost[] = []
  let product: StepCost['product'] = null
  for (const step of trace.steps) {
    if (step.kind === 'gather') {
      product = step.created.length > 0 ? size(step.created[0]!) : null
    } else if (step.kind === 'sum' && step.focus !== null) {
      // a sum step consumes the product, or the single factor that held the variable
      rows.push({ variable: step.focus, product, summed: size(step.involved[0]!), result: size(step.created[0]!) })
      product = null
    }
  }
  let maxSize = 0
  let createdTotal = 0
  for (const row of rows) {
    maxSize = Math.max(maxSize, row.summed.size, row.result.size)
    createdTotal += (row.product?.size ?? 0) + row.result.size
  }
  return { rows, maxSize, createdTotal }
}

/**
 * Id of the single order with the smallest (maxSize, createdTotal), or null when two orders share that minimum
 * (or when there is nothing to compare): a tie is shown as a tie, never as a verdict.
 */
export function compareOrders(entries: readonly { id: string; cost: OrderCost }[]): string | null {
  if (entries.length < 2) return null
  const before = (a: OrderCost, b: OrderCost): number =>
    a.maxSize !== b.maxSize ? a.maxSize - b.maxSize : a.createdTotal - b.createdTotal
  const ranked = [...entries].sort((a, b) => before(a.cost, b.cost))
  return before(ranked[0]!.cost, ranked[1]!.cost) === 0 ? null : ranked[0]!.id
}

const sameOrder = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((v, k) => v === b[k])

/** The orders to compare: the two named ones, plus the free order only when it differs from both. */
export function comparisonEntries(named: NamedOrders, free: readonly string[] | null): ComparisonEntry[] {
  const entries: ComparisonEntry[] = [
    { id: 'topo', order: [...named.topo] },
    { id: 'inverse', order: [...named.inverse] },
  ]
  if (free !== null && !sameOrder(free, named.topo) && !sameOrder(free, named.inverse)) {
    entries.push({ id: 'libre', order: [...free] })
  }
  return entries
}

/** Swap the variable at `index` with its neighbour in direction `dir`; null at the ends (or out of range). */
export function moveInOrder(order: readonly string[], index: number, dir: -1 | 1): string[] | null {
  const target = index + dir
  if (index < 0 || index >= order.length || target < 0 || target >= order.length) return null
  const next = [...order]
  next[index] = order[target]!
  next[target] = order[index]!
  return next
}
