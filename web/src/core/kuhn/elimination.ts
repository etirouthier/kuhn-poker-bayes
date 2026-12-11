/**
 * Variable elimination for the calculator query P(C1 | C2 = c2, A1 = a1), recorded step by step (INF-04).
 *
 * The trace is the computation itself: the five CPDs, the restriction by the evidence, then for each variable
 * eliminated the product of the factors that contain it and the sum over it, then the product of what is
 * left (the masses P(C1, C2 = c2, A1 = a1)) and its normalisation. A zero total ends on an `impossible` step:
 * no division, no fallback law (D-05).
 *
 * Nothing here is written by hand from the Kuhn numbers: scopes, sizes, shelves and fill-in links are derived
 * from the factors the engine actually builds.
 */
import type { Factor } from '../bn/factor'
import { toTraceFactor, type FactorKind, type TraceFactor, type VeStep, type VeTrace } from '../bn/trace'
import type { Rational } from '../num/rational'
import type { A1 } from './calculator'
import { PARENTS, type Card, type KuhnNetwork } from './network'

/** The calculator query: J1's card (decision "Requête de l'élimination de variables"). */
export const QUERY = 'C1'

/** Canonical variable order of the network: the keys of PARENTS (C1, C2, A1, A2, A3). */
export const VARIABLE_ORDER: readonly string[] = Object.keys(PARENTS)

/** Variables to eliminate: neither observed nor queried, in canonical order (A2 then A3 here). */
export function eliminableVariables(evidence: Readonly<Record<string, string>>, query: string): string[] {
  return VARIABLE_ORDER.filter((v) => !(v in evidence) && v !== query)
}

type Live = { id: string; factor: Factor<Rational> }

const hasVar = (f: Factor<Rational>, name: string): boolean => f.vars.some((v) => v.name === name)

/** Pairs of variables of `scope` that no factor of `before` contained together. */
function fillInPairs(scope: readonly string[], before: readonly Live[]): [string, string][] {
  const pairs: [string, string][] = []
  for (let i = 0; i < scope.length; i++) {
    for (let j = i + 1; j < scope.length; j++) {
      const together = before.some((x) => hasVar(x.factor, scope[i]) && hasVar(x.factor, scope[j]))
      if (!together) pairs.push([scope[i], scope[j]])
    }
  }
  return pairs
}

export function eliminationTrace(net: KuhnNetwork<Rational>, c2: Card, a1: A1, order: readonly string[]): VeTrace {
  const evidence: Record<string, string> = { C2: c2, A1: a1 }
  const eliminable = eliminableVariables(evidence, QUERY)
  const wanted = [...eliminable].sort()
  if (order.length !== wanted.length || [...order].sort().some((v, k) => v !== wanted[k])) {
    throw new RangeError(
      `eliminationTrace: l'ordre [${order.join(', ')}] n'est pas une permutation de [${eliminable.join(', ')}]`,
    )
  }

  const factors: Record<string, TraceFactor> = {}
  const steps: VeStep[] = []
  const freeze = (id: string, name: string, kind: FactorKind, f: Factor<Rational>): void => {
    factors[id] = toTraceFactor(id, name, kind, f, VARIABLE_ORDER)
  }
  const ids = (xs: readonly Live[]): string[] => xs.map((x) => x.id)

  // start: the five CPDs
  let live: Live[] = VARIABLE_ORDER.map((v) => ({ id: `f_${v}`, factor: net.cpds[v as keyof typeof net.cpds] }))
  for (const x of live) freeze(x.id, x.id, 'cpd', x.factor)
  steps.push({ kind: 'start', focus: null, involved: [], created: ids(live), single: false, fillIn: [], alive: ids(live) })

  // evidence: restrict every factor whose scope holds an observed variable
  const involvedByEvidence: string[] = []
  const createdByEvidence: string[] = []
  live = live.map((x) => {
    const observed = Object.keys(evidence).filter((name) => hasVar(x.factor, name))
    if (observed.length === 0) return x
    const restricted = observed.reduce((f, name) => f.reduce(name, evidence[name]), x.factor)
    const id = `${x.id}|e`
    freeze(id, id, 'raw', restricted)
    involvedByEvidence.push(x.id)
    createdByEvidence.push(id)
    return { id, factor: restricted }
  })
  steps.push({
    kind: 'evidence',
    focus: null,
    involved: involvedByEvidence,
    created: createdByEvidence,
    single: false,
    fillIn: [],
    alive: ids(live),
  })

  // elimination, one variable at a time
  order.forEach((v, index) => {
    const k = index + 1
    const hit = live.filter((x) => hasVar(x.factor, v))
    const rest = live.filter((x) => !hasVar(x.factor, v))
    if (hit.length === 0) throw new Error(`eliminationTrace: aucun facteur ne contient ${v}`)
    const single = hit.length === 1
    const product = hit.slice(1).reduce((acc, x) => acc.product(x.factor), hit[0].factor)
    const productScope = [...product.vars].sort((a, b) => VARIABLE_ORDER.indexOf(a.name) - VARIABLE_ORDER.indexOf(b.name))
    const piId = `pi_${k}`
    const tauId = `tau_${k}`

    if (!single) freeze(piId, `π_${k}`, 'raw', product)
    steps.push({
      kind: 'gather',
      focus: v,
      involved: ids(hit),
      created: single ? [] : [piId],
      single,
      fillIn: single ? [] : fillInPairs(productScope.map((x) => x.name), live),
      alive: single ? ids(live) : [...ids(live), piId],
    })

    const tau = product.sumOut(v)
    freeze(tauId, `τ_${k}`, 'raw', tau)
    const tauScope = [...tau.vars].sort((a, b) => VARIABLE_ORDER.indexOf(a.name) - VARIABLE_ORDER.indexOf(b.name))
    live = [...rest, { id: tauId, factor: tau }]
    steps.push({
      kind: 'sum',
      focus: v,
      involved: single ? ids(hit) : [piId],
      created: [tauId],
      single: false,
      fillIn: fillInPairs(tauScope.map((x) => x.name), [...rest, ...hit]),
      alive: ids(live),
    })
  })

  // combine: everything left is a factor over the query alone
  const mass = live.slice(1).reduce((acc, x) => acc.product(x.factor), live[0].factor)
  freeze('mass', 'm', 'raw', mass)
  steps.push({ kind: 'combine', focus: null, involved: ids(live), created: ['mass'], single: false, fillIn: [], alive: ['mass'] })
  // Same invariant as cliqueTrace: no empty posterior in place of a malformed factor (a bug must not look like data).
  if (mass.vars.length !== 1 || mass.vars[0]!.name !== QUERY) {
    throw new Error(`eliminationTrace: les masses ne portent pas sur ${QUERY}`)
  }
  const domain = mass.vars[0]!.domain
  const masses: Record<string, Rational> = {}
  for (const value of domain) masses[value] = mass.get({ [QUERY]: value })

  const normalised = mass.normalize()
  let posterior: Record<string, Rational> | null = null
  if (normalised.ok) {
    freeze('post', 'P(C1 | C2, A1)', 'posterior', normalised.factor)
    steps.push({ kind: 'normalise', focus: null, involved: ['mass'], created: ['post'], single: false, fillIn: [], alive: ['mass', 'post'] })
    posterior = {}
    for (const value of domain) posterior[value] = normalised.factor.get({ [QUERY]: value })
  } else {
    steps.push({ kind: 'impossible', focus: null, involved: ['mass'], created: [], single: false, fillIn: [], alive: ['mass'] })
  }

  return { query: QUERY, evidence, eliminable, order: [...order], steps, factors, z: mass.total(), masses, posterior }
}
