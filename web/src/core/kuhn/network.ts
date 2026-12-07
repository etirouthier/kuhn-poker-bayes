/**
 * Kuhn poker as a Bayesian network built from its five CPDs.
 * Cards: V (valet) < D (dame) < R (roi). J1 acts first; we play J2.
 * Generic in T: the same code runs on exact rationals and on floats.
 */
import { Factor, type Assignment, type Var } from '../bn/factor'
import type { Field } from '../num/field'
import { Rational } from '../num/rational'

export type Card = 'V' | 'D' | 'R'
export const CARDS: readonly Card[] = ['V', 'D', 'R']
export const RANK: Readonly<Record<Card, number>> = { V: 0, D: 1, R: 2 }

export const A1_DOMAIN = ['mise', 'check'] as const
export const A2_DOMAIN = ['suit', 'couche', 'check', 'mise'] as const
export const A3_DOMAIN = ['suit', 'couche', 'aucun'] as const

type A1 = (typeof A1_DOMAIN)[number]
type A2 = (typeof A2_DOMAIN)[number]

/** theta_c = P(A1 = mise | C1 = c) ; phi_c = P(A3 = suit | C1 = c, check, J2 mise). */
export type P1Cpd<T> = { bet: Record<Card, T>; call: Record<Card, T> }
/** call_c = P(A2 = suit | C2 = c, J1 mise) ; bet_c = P(A2 = mise | C2 = c, J1 check). */
export type P2Cpd<T> = { call: Record<Card, T>; bet: Record<Card, T> }

/** Arcs of the network (D-02). */
export const PARENTS = {
  C1: [],
  C2: ['C1'],
  A1: ['C1'],
  A2: ['C2', 'A1'],
  A3: ['C1', 'A1', 'A2'],
} as const

export type KuhnNetwork<T> = {
  field: Field<T>
  cpds: { C1: Factor<T>; C2: Factor<T>; A1: Factor<T>; A2: Factor<T>; A3: Factor<T> }
}

const V_C1: Var = { name: 'C1', domain: CARDS }
const V_C2: Var = { name: 'C2', domain: CARDS }
const V_A1: Var = { name: 'A1', domain: A1_DOMAIN }
const V_A2: Var = { name: 'A2', domain: A2_DOMAIN }
const V_A3: Var = { name: 'A3', domain: A3_DOMAIN }

/** Legal J2 moves after J1's action, in the order of the Python game tree. */
export function legalA2(a1: A1): readonly ['suit', 'couche'] | readonly ['check', 'mise'] {
  return a1 === 'mise' ? ['suit', 'couche'] : ['check', 'mise']
}

/** Legal J1 moves at the third step: only after check then J2 mise. */
export function legalA3(a1: A1, a2: A2): readonly ('suit' | 'couche')[] {
  return a1 === 'check' && a2 === 'mise' ? ['suit', 'couche'] : []
}

/** Only border between the fixture's null and the domain's 'aucun'. */
export function a3FromNullable(a3: string | null): 'suit' | 'couche' | 'aucun' {
  if (a3 === null) return 'aucun'
  if (a3 === 'suit' || a3 === 'couche') return a3
  throw new Error(`a3FromNullable: valeur inconnue ${a3}`)
}

/** Kuhn (1950) equilibrium family for J1, alpha in [0, 1/3]. */
export function nashP1(alpha: Rational): P1Cpd<Rational> {
  if (alpha.cmp(Rational.ZERO) < 0 || alpha.cmp(Rational.of(1, 3)) > 0) {
    throw new RangeError(`nashP1: alpha hors de [0, 1/3] : ${alpha.toString()}`)
  }
  return {
    bet: { V: alpha, D: Rational.ZERO, R: Rational.of(3).mul(alpha) },
    call: { V: Rational.ZERO, D: alpha.add(Rational.of(1, 3)), R: Rational.ONE },
  }
}

export const NASH_P2: P2Cpd<Rational> = {
  call: { V: Rational.ZERO, D: Rational.of(1, 3), R: Rational.ONE },
  bet: { V: Rational.of(1, 3), D: Rational.ZERO, R: Rational.ONE },
}

export function kuhnNetwork<T>(field: Field<T>, p1: P1Cpd<T>, p2: P2Cpd<T>): KuhnNetwork<T> {
  const { zero, one, sub } = field
  const third = field.div(one, field.fromRational(Rational.of(3)))
  const half = field.div(one, field.fromRational(Rational.of(2)))
  const c = (a: Assignment) => a.C1 as Card
  const c2 = (a: Assignment) => a.C2 as Card

  const C1 = Factor.fromFn(field, [V_C1], () => third)
  const C2 = Factor.fromFn(field, [V_C1, V_C2], (a) => (a.C2 !== a.C1 ? half : zero))
  const A1 = Factor.fromFn(field, [V_C1, V_A1], (a) => (a.A1 === 'mise' ? p1.bet[c(a)] : sub(one, p1.bet[c(a)])))
  const A2 = Factor.fromFn(field, [V_C2, V_A1, V_A2], (a) => {
    const a1 = a.A1 as A1
    if (!(legalA2(a1) as readonly string[]).includes(a.A2)) return zero
    if (a1 === 'mise') return a.A2 === 'suit' ? p2.call[c2(a)] : sub(one, p2.call[c2(a)])
    return a.A2 === 'mise' ? p2.bet[c2(a)] : sub(one, p2.bet[c2(a)])
  })
  const A3 = Factor.fromFn(field, [V_C1, V_A1, V_A2, V_A3], (a) => {
    const legal = legalA3(a.A1 as A1, a.A2 as A2)
    if (legal.length === 0) return a.A3 === 'aucun' ? one : zero
    if (a.A3 === 'suit') return p1.call[c(a)]
    if (a.A3 === 'couche') return sub(one, p1.call[c(a)])
    return zero
  })
  return { field, cpds: { C1, C2, A1, A2, A3 } }
}

/** Joint law: product of the five CPDs. */
export function joint<T>(net: KuhnNetwork<T>): Factor<T> {
  const { C1, C2, A1, A2, A3 } = net.cpds
  return C1.product(C2).product(A1).product(A2).product(A3)
}

/** 2 for J1 mise then J2 couche, 1 for check, J2 mise, J1 couche, 0 for a showdown. */
export function folder(a1: string, a2: string, a3: string): 0 | 1 | 2 {
  if (a1 === 'mise' && a2 === 'couche') return 2
  if (a1 === 'check' && a2 === 'mise' && a3 === 'couche') return 1
  return 0
}

/** Probability that J1's card is not revealed (someone folded). */
export function hiddenProbability<T>(net: KuhnNetwork<T>): T {
  const { field } = net
  let s = field.zero
  for (const [a, p] of joint(net).entries()) {
    if (folder(a.A1, a.A2, a.A3) !== 0) s = field.add(s, p)
  }
  return s
}
