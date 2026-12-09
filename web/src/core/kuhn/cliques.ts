/**
 * Clique-tree message passing for the calculator query P(C1 | C2 = c2, A1 = a1), recorded step by step (INF-06).
 *
 * The tree has two cliques, {C1, C2, A1, A2} and {C1, A1, A2, A3}, joined by the separator {C1, A1, A2}. The
 * passing is of the Shafer-Shenoy kind, with no division: a message is computed from the potential of its sender
 * alone (mu_{2->1} from Psi_2 only), and a belief is a potential times the message it receives
 * (beta_1 = Psi_1 mu_{2->1}, beta_2 = Psi_2 mu_{1->2}). Messages are never normalised: their raw totals are what
 * the learner reads (the total of mu_{1->2} is Z).
 *
 * The evidence is an indicator factor multiplied into the first clique that holds the variable. It does not reduce
 * the clique, so the sizes stay 72, 72 and 24 whatever the observation (Pitfall 4).
 *
 * Whether the two cliques agree is a fact computed here, cell by cell with exact equality, never assumed: the
 * screen may say "calibrated" only when `calibrated` is true. A zero total ends on an `impossible` step: no
 * posterior, no division, no fallback law (D-05). The only division of the module is the one inside the
 * normalisation of the masses, which refuses a zero total.
 */
import { Factor, type Var } from '../bn/factor'
import { toTraceFactor, type CtStep, type CtTrace, type FactorKind, type TraceFactor } from '../bn/trace'
import type { Rational } from '../num/rational'
import type { A1 } from './calculator'
import { QUERY, VARIABLE_ORDER } from './elimination'
import { PARENTS, type Card, type KuhnNetwork } from './network'

export type CliqueTree = {
  cliques: readonly { id: number; vars: readonly string[] }[]
  separator: readonly string[]
}

/** The tree imposed by INF-06: clique 1 holds C1, C2, A1, A2 ; clique 2 holds C1, A1, A2, A3. */
export const CLIQUES: CliqueTree = {
  cliques: [
    { id: 1, vars: ['C1', 'C2', 'A1', 'A2'] },
    { id: 2, vars: ['C1', 'A1', 'A2', 'A3'] },
  ],
  separator: ['C1', 'A1', 'A2'],
}

const inCanonicalOrder = (names: readonly string[]): string[] =>
  [...names].sort((a, b) => VARIABLE_ORDER.indexOf(a) - VARIABLE_ORDER.indexOf(b))

const sameSet = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((x) => b.includes(x))

/**
 * Check that the cliques form a junction tree of the network: every variable is covered, every family (a variable
 * and its parents) sits in a clique so that each CPD has a home, and the separator is exactly the intersection of
 * the two cliques (which gives the running-intersection property of a two-clique tree). A wrong tree would not
 * fail by itself: it would produce wrong tables in silence. It raises instead, naming the faulty family.
 */
export function assertJunctionTree(tree: CliqueTree, parents: Readonly<Record<string, readonly string[]>>): void {
  if (tree.cliques.length !== 2) {
    throw new Error(`assertJunctionTree: deux cliques attendues, ${tree.cliques.length} trouvées`)
  }
  const [first, second] = tree.cliques
  for (const variable of Object.keys(parents)) {
    if (!tree.cliques.some((c) => c.vars.includes(variable))) {
      throw new Error(`assertJunctionTree: la variable ${variable} n'est dans aucune clique`)
    }
  }
  for (const [variable, ps] of Object.entries(parents)) {
    const family = [variable, ...ps]
    if (!tree.cliques.some((c) => family.every((x) => c.vars.includes(x)))) {
      throw new Error(
        `assertJunctionTree: la famille de ${variable} (${family.join(', ')}) n'est dans aucune clique`,
      )
    }
  }
  const shared = first.vars.filter((x) => second.vars.includes(x))
  if (!sameSet(tree.separator, shared)) {
    throw new Error(
      `assertJunctionTree: le séparateur {${tree.separator.join(', ')}} n'est pas l'intersection des cliques {${shared.join(', ')}}`,
    )
  }
}

const sumOutAll = (f: Factor<Rational>, names: readonly string[]): Factor<Rational> =>
  names.reduce((acc, name) => acc.sumOut(name), f)

/** Same scope and the same exact value in every cell. */
function sameTable(a: TraceFactor, b: TraceFactor): boolean {
  return (
    a.vars.length === b.vars.length &&
    a.vars.every((v, k) => v.name === b.vars[k].name) &&
    a.cells.every((x, k) => x.eq(b.cells[k]))
  )
}

export function cliqueTrace(net: KuhnNetwork<Rational>, c2: Card, a1: A1): CtTrace {
  assertJunctionTree(CLIQUES, PARENTS)
  const [clique1, clique2] = CLIQUES.cliques
  const separator = inCanonicalOrder(CLIQUES.separator)
  const sendDrop1 = inCanonicalOrder(clique1.vars.filter((v) => !separator.includes(v)))
  const sendDrop2 = inCanonicalOrder(clique2.vars.filter((v) => !separator.includes(v)))
  const readDrop = inCanonicalOrder(clique1.vars.filter((v) => v !== QUERY))
  const { field } = net

  const cpds = net.cpds as Record<string, Factor<Rational>>
  const variables = new Map<string, Var>()
  for (const f of Object.values(cpds)) for (const v of f.vars) variables.set(v.name, v)
  const variable = (name: string): Var => {
    const v = variables.get(name)
    if (v === undefined) throw new Error(`cliqueTrace: variable inconnue ${name}`)
    return v
  }
  const sizeOf = (names: readonly string[]): number => names.reduce((s, n) => s * variable(n).domain.length, 1)

  // Each CPD goes to the first clique that holds its family; each indicator to the first clique that holds its variable.
  const holder = (needed: readonly string[]) => CLIQUES.cliques.find((c) => needed.every((x) => c.vars.includes(x)))
  const assigned = new Map<number, Factor<Rational>[]>(CLIQUES.cliques.map((c) => [c.id, []]))
  for (const name of VARIABLE_ORDER) {
    const home = holder([name, ...PARENTS[name as keyof typeof PARENTS]])
    if (home === undefined) throw new Error(`cliqueTrace: la famille de ${name} n'est dans aucune clique`)
    assigned.get(home.id)?.push(cpds[name])
  }
  const evidence: Record<string, string> = { C2: c2, A1: a1 }
  for (const [name, value] of Object.entries(evidence)) {
    const v = variable(name)
    if (!v.domain.includes(value)) throw new RangeError(`cliqueTrace: ${value} n'est pas une valeur de ${name}`)
    const home = holder([name])
    if (home === undefined) throw new Error(`cliqueTrace: la variable ${name} n'est dans aucune clique`)
    assigned.get(home.id)?.push(Factor.fromFn(field, [v], (a) => (a[name] === value ? field.one : field.zero)))
  }
  const potential = (id: number): Factor<Rational> => {
    const parts = assigned.get(id) ?? []
    if (parts.length === 0) throw new Error(`cliqueTrace: aucun facteur pour la clique ${id}`)
    return parts.slice(1).reduce((acc, f) => acc.product(f), parts[0])
  }

  const psi1 = potential(clique1.id)
  const psi2 = potential(clique2.id)
  const mu12 = sumOutAll(psi1, sendDrop1) // from Psi_1 alone
  const mu21 = sumOutAll(psi2, sendDrop2) // from Psi_2 alone
  const beta1 = psi1.product(mu21)
  const beta2 = psi2.product(mu12)
  const sep1 = sumOutAll(beta1, sendDrop1)
  const sep2 = sumOutAll(beta2, sendDrop2)
  const mass = sumOutAll(beta1, readDrop)
  if (mass.vars.length !== 1 || mass.vars[0].name !== QUERY) {
    throw new Error(`cliqueTrace: les masses ne portent pas sur ${QUERY}`)
  }

  const factors: Record<string, TraceFactor> = {}
  const freeze = (id: string, name: string, kind: FactorKind, f: Factor<Rational>): void => {
    factors[id] = toTraceFactor(id, name, kind, f, VARIABLE_ORDER)
  }
  freeze('psi_1', 'Ψ_1', 'raw', psi1)
  freeze('psi_2', 'Ψ_2', 'raw', psi2)
  freeze('mu_1_2', 'μ_{1→2}', 'raw', mu12)
  freeze('mu_2_1', 'μ_{2→1}', 'raw', mu21)
  freeze('beta_1', 'β_1', 'raw', beta1)
  freeze('beta_2', 'β_2', 'raw', beta2)
  freeze('sep_1', `Σ_{${sendDrop1.join(', ')}} β_1`, 'raw', sep1)
  freeze('sep_2', `Σ_{${sendDrop2.join(', ')}} β_2`, 'raw', sep2)
  freeze('mass', 'm', 'raw', mass)

  // The flag the screen will rely on: equal marginals of the two beliefs on the separator, cell by cell.
  const calibrated = sameTable(factors['sep_1'], factors['sep_2'])

  const domain = variable(QUERY).domain
  const masses: Record<string, Rational> = {}
  for (const value of domain) masses[value] = mass.get({ [QUERY]: value })

  const step = (s: Omit<CtStep, 'calibrated'> & { calibrated?: boolean }): CtStep => ({ calibrated: false, ...s })
  const start = ['psi_1', 'psi_2']
  const afterSend1 = [...start, 'mu_1_2']
  const afterAbsorb2 = [...afterSend1, 'beta_2']
  const afterSend2 = [...afterAbsorb2, 'mu_2_1']
  const afterAbsorb1 = [...afterSend2, 'beta_1', 'sep_1', 'sep_2']
  const steps: CtStep[] = [
    step({ kind: 'start', from: null, to: null, drop: [], involved: [], created: start, alive: start }),
    step({ kind: 'send', from: clique1.id, to: clique2.id, drop: sendDrop1, involved: ['psi_1'], created: ['mu_1_2'], alive: afterSend1 }),
    step({ kind: 'absorb', from: clique1.id, to: clique2.id, drop: [], involved: ['psi_2', 'mu_1_2'], created: ['beta_2'], alive: afterAbsorb2 }),
    step({ kind: 'send', from: clique2.id, to: clique1.id, drop: sendDrop2, involved: ['psi_2'], created: ['mu_2_1'], alive: afterSend2 }),
    step({
      kind: 'absorb',
      from: clique2.id,
      to: clique1.id,
      drop: [],
      involved: ['psi_1', 'mu_2_1'],
      created: ['beta_1', 'sep_1', 'sep_2'],
      alive: afterAbsorb1,
      calibrated,
    }),
    step({ kind: 'read', from: null, to: null, drop: readDrop, involved: ['beta_1'], created: ['mass'], alive: ['beta_1', 'mass'], calibrated }),
  ]

  let posterior: Record<string, Rational> | null = null
  const normalised = mass.normalize()
  if (normalised.ok) {
    freeze('post', 'P(C1 | C2, A1)', 'posterior', normalised.factor)
    steps.push(step({ kind: 'normalise', from: null, to: null, drop: [], involved: ['mass'], created: ['post'], alive: ['mass', 'post'], calibrated }))
    posterior = {}
    for (const value of domain) posterior[value] = normalised.factor.get({ [QUERY]: value })
  } else {
    steps.push(step({ kind: 'impossible', from: null, to: null, drop: [], involved: ['mass'], created: [], alive: ['mass'], calibrated }))
  }

  return {
    evidence,
    cliques: CLIQUES.cliques.map((c) => ({ id: c.id, vars: inCanonicalOrder(c.vars), size: sizeOf(c.vars) })),
    separator: { vars: separator, size: sizeOf(separator) },
    steps,
    factors,
    calibrated,
    z: mass.total(),
    masses,
    posterior,
  }
}
