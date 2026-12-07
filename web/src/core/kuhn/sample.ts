/**
 * Ancestral sampling of a Kuhn hand from the CPDs of the network (WEB-04, D-20).
 *
 * One draw per decision, root to leaf: C1, then C2 | C1, then A1 | C1, then A2, then A3 | C1, A1, A2 (only
 * when J1 has to answer). Every probability and every legal move is read from the CPDs; nothing is written
 * by hand. The random source is injected (Rng), never global. In the playable hand the learner chooses A2,
 * so the interface calls deal, observeA1, respondA3 and resolve; sampleHand draws A2 from J2's CPD for the
 * tests and for later phases.
 *
 * Each CPD is flattened once per network into plain numbers (the probabilities only cross to floating point
 * here, to compare with a uniform draw), so a draw costs a table lookup and not BigInt arithmetic.
 */
import type { Rational } from '../num/rational'
import type { Rng } from '../rng'
import type { Factor } from '../bn/factor'
import type { A1 } from './calculator'
import { PARENTS, folder, legalA3, type Card, type KuhnNetwork } from './network'
import { payoffs, type A2, type A3 } from './payoff'

type Variable = keyof KuhnNetwork<Rational>['cpds']
type Entry = readonly [value: string, p: number]
type Table = Map<string, Entry[]>

/** Memo of the flattened CPDs: derived data only, keyed by the immutable network object. */
const TABLES = new WeakMap<KuhnNetwork<Rational>, Record<Variable, Table>>()

function flatten(cpd: Factor<Rational>, child: Variable): Table {
  const table: Table = new Map()
  const parents = PARENTS[child] as readonly string[]
  for (const [a, p] of cpd.entries()) {
    const row = parents.map((name) => a[name]).join('|')
    const list = table.get(row) ?? []
    list.push([a[child]!, p.toNumber()])
    table.set(row, list)
  }
  return table
}

function tables(net: KuhnNetwork<Rational>): Record<Variable, Table> {
  let t = TABLES.get(net)
  if (t === undefined) {
    t = {
      C1: flatten(net.cpds.C1, 'C1'),
      C2: flatten(net.cpds.C2, 'C2'),
      A1: flatten(net.cpds.A1, 'A1'),
      A2: flatten(net.cpds.A2, 'A2'),
      A3: flatten(net.cpds.A3, 'A3'),
    }
    TABLES.set(net, t)
  }
  return t
}

/** First value, in domain order, whose cumulative probability exceeds the draw. A zero-probability value is never chosen. */
function draw(entries: readonly Entry[] | undefined, rng: Rng): string {
  if (entries === undefined) throw new Error('draw: ligne de CPD introuvable')
  const r = rng.next()
  let cumulative = 0
  let last: string | undefined
  for (const [value, p] of entries) {
    if (p === 0) continue
    last = value
    cumulative += p
    if (r < cumulative) return value
  }
  // Rounding can leave the cumulative sum a hair under 1: the last possible value takes the remainder.
  if (last === undefined) throw new Error('draw: aucune valeur de probabilite positive')
  return last
}

/** Deals J1's card from C1, then J2's card from C2 given C1. */
export function deal(net: KuhnNetwork<Rational>, rng: Rng): { c1: Card; c2: Card } {
  const t = tables(net)
  const c1 = draw(t.C1.get(''), rng) as Card
  const c2 = draw(t.C2.get(c1), rng) as Card
  return { c1, c2 }
}

/** J1's first action, from A1 given C1. */
export function observeA1(net: KuhnNetwork<Rational>, c1: Card, rng: Rng): A1 {
  return draw(tables(net).A1.get(c1), rng) as A1
}

/**
 * J1's answer after check then J2 mise, from A3 given (C1, A1, A2). 'aucun' without any draw when J1 has
 * nothing to answer (legalA3 is empty), so no randomness is spent on it.
 */
export function respondA3(net: KuhnNetwork<Rational>, c1: Card, a1: A1, a2: A2, rng: Rng): A3 {
  if (legalA3(a1, a2).length === 0) return 'aucun'
  return draw(tables(net).A3.get(`${c1}|${a1}|${a2}`), rng) as A3
}

/** Outcome of a finished hand: who folded, J2's net gain, and J1's card only if there was a showdown. */
export function resolve(
  c1: Card,
  c2: Card,
  a1: A1,
  a2: A2,
  a3: A3,
): { folder: 0 | 1 | 2; j2: number; revealedC1: Card | null } {
  const who = folder(a1, a2, a3)
  return { folder: who, j2: payoffs(c1, c2, a1, a2, a3).j2, revealedC1: who === 0 ? c1 : null }
}

/** A whole hand with J2 drawn from its own CPD. */
export function sampleHand(
  net: KuhnNetwork<Rational>,
  rng: Rng,
): { c1: Card; c2: Card; a1: A1; a2: A2; a3: A3 } {
  const { c1, c2 } = deal(net, rng)
  const a1 = observeA1(net, c1, rng)
  const a2 = draw(tables(net).A2.get(`${c2}|${a1}`), rng) as A2
  const a3 = respondA3(net, c1, a1, a2, rng)
  return { c1, c2, a1, a2, a3 }
}
