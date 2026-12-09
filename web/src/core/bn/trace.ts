/**
 * Contract of a variable-elimination trace: every step names the factors it uses and those it creates, and
 * every created factor carries its exact table. The animations of the module read this trace as it is and
 * never recompute a number (Core Value: each number shown is exact).
 */
import { Factor, type Var } from './factor'
import type { Rational } from '../num/rational'

export type FactorKind = 'cpd' | 'raw' | 'posterior'

/** A factor frozen for display: cells in row-major order, variables in canonical order. */
export type TraceFactor = {
  id: string
  name: string
  kind: FactorKind
  vars: Var[]
  cells: Rational[]
  size: number
  nonZero: number
  constant: boolean
  total: Rational
}

export type VeStepKind = 'start' | 'evidence' | 'gather' | 'sum' | 'combine' | 'normalise' | 'impossible'

export type VeStep = {
  kind: VeStepKind
  /** Variable being eliminated (gather and sum steps), null elsewhere. */
  focus: string | null
  /** Ids of the factors this step uses. */
  involved: string[]
  /** Ids of the factors this step creates. */
  created: string[]
  /** Gather step only: a single factor contains the variable, so no product is created. */
  single: boolean
  /** Pairs of variables of a created factor that shared no live factor before the elimination. */
  fillIn: [string, string][]
  /** Ids of the factors on the shelf once the step is done (a gather keeps its inputs, a sum consumes them). */
  alive: string[]
}

export type VeTrace = {
  query: string
  evidence: Record<string, string>
  eliminable: string[]
  order: string[]
  steps: VeStep[]
  factors: Record<string, TraceFactor>
  z: Rational
  masses: Record<string, Rational>
  /** null when the observation is impossible (z = 0): no division, no fallback law. */
  posterior: Record<string, Rational> | null
}

/**
 * What the shelf of factors (the strip that shows which tables are alive at each step) needs from a trace:
 * both the elimination trace and the clique-tree trace satisfy it.
 */
export type ShelfTrace = {
  steps: { alive: string[]; created: string[]; involved: string[] }[]
  factors: Record<string, TraceFactor>
}

export type CtStepKind = 'start' | 'send' | 'absorb' | 'read' | 'normalise' | 'impossible'

export type CtStep = {
  kind: CtStepKind
  /** Clique that sends (send step) or whose message is absorbed (absorb step), null elsewhere. */
  from: number | null
  /** Clique that receives (send and absorb steps), null elsewhere. */
  to: number | null
  /** Send step: variables of the sender that are summed away (those outside the separator). Read step: those summed to reach the query. */
  drop: string[]
  /** Ids of the factors this step uses. */
  involved: string[]
  /** Ids of the factors this step creates. */
  created: string[]
  /** Ids of the factors on the shelf once the step is done. */
  alive: string[]
  /** True once the two beliefs agree on the separator (set by the absorption that reaches it, then kept). */
  calibrated: boolean
}

/**
 * Trace of the two-clique tree {C1, C2, A1, A2} - {C1, A1, A2} - {C1, A1, A2, A3} (Shafer-Shenoy, no division):
 * potentials, one message each way, beliefs, calibration, then the read of the masses.
 */
export type CtTrace = {
  /** The observation the potentials were restricted to (variable -> value), as in VeTrace: the screen names it from here. */
  evidence: Record<string, string>
  cliques: { id: number; vars: string[]; size: number }[]
  separator: { vars: string[]; size: number }
  steps: CtStep[]
  factors: Record<string, TraceFactor>
  /** The two beliefs have equal marginals on the separator, cell by cell (a computed fact, never assumed). */
  calibrated: boolean
  z: Rational
  masses: Record<string, Rational>
  /** null when the observation is impossible (z = 0): no division, no fallback law. */
  posterior: Record<string, Rational> | null
}

/**
 * Freeze a factor for display. Variables are re-indexed to the canonical order (a product puts the variables
 * of its first operand first), by a Factor.fromFn that only rereads the source values.
 */
export function toTraceFactor(
  id: string,
  name: string,
  kind: FactorKind,
  factor: Factor<Rational>,
  canonical: readonly string[],
): TraceFactor {
  const rank = (variable: string): number => {
    const k = canonical.indexOf(variable)
    if (k < 0) throw new Error(`toTraceFactor: variable hors de l'ordre canonique : ${variable}`)
    return k
  }
  const vars = [...factor.vars].sort((a, b) => rank(a.name) - rank(b.name))
  const ordered = Factor.fromFn(factor.field, vars, (a) => factor.get(a))
  const cells: Rational[] = []
  for (const [, value] of ordered.entries()) cells.push(value)
  return {
    id,
    name,
    kind,
    vars,
    cells,
    size: vars.reduce((s, v) => s * v.domain.length, 1),
    nonZero: cells.filter((x) => !x.isZero()).length,
    constant: cells.every((x) => x.eq(cells[0])),
    total: ordered.total(),
  }
}
