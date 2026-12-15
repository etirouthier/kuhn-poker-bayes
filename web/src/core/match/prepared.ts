/**
 * J2's best response to an estimate of J1, as an exact strategy (EST-07, D-08, D-16).
 *
 * The EM and the naive estimator work in floats, but a decision is exact: a tie is declared only when the two
 * expected gains are equal as rationals, never within a tolerance. A double is a dyadic rational, so each float
 * estimate converts to an exact Rational (`floatToRational`, same value as Python's Fraction(x)); the decision
 * then reuses `actionValues` and `bestResponse` of the calculator, the same component the learner sees in
 * module 1 (D-08). A parameter with no data enters at 1/2, the starting value of the EM (D-06).
 *
 * The result is a strategy of J2 with values 0, 1/2 (exact tie) or 1. A situation the estimate makes
 * impossible (zero likelihood for every card of J1) cannot be decided: J2 plays the fallback (Nash) there and
 * the situation says so (`impossible`), never a silent substitute (D-16). Pure module: no clock, no random.
 */
import { actionValues, bestResponse, type A1 } from '../kuhn/calculator'
import { CARDS, NASH_P2, kuhnNetwork, type Card, type P1Cpd, type P2Cpd } from '../kuhn/network'
import { gameValue, type A2 } from '../kuhn/payoff'
import { RationalField } from '../num/field'
import { floatToRational } from '../num/dyadic'
import { Rational } from '../num/rational'

export type ParamName = 'theta_V' | 'theta_D' | 'theta_R' | 'phi_V' | 'phi_D' | 'phi_R'

/** An estimate as the learning layer produces it: floats, `null` where the parameter had no data. */
export type EstimateInput = { theta: Record<Card, number | null>; phi: Record<Card, number | null> }

/** J2's six decision points, in the interface order: card V, D, R, each facing a bet then a check. */
export const SITUATIONS: readonly { c2: Card; a1: A1 }[] = CARDS.flatMap((c2) => [
  { c2, a1: 'mise' as const },
  { c2, a1: 'check' as const },
])

/** Below this exact margin (and above zero) the decision is shown as "close to a tie" (D-17). */
export const NEAR_MARGIN = Rational.of(1, 1000)
/** Value taken by a parameter without data: the starting value of the EM (D-06). */
export const START_VALUE = Rational.of(1, 2)

export type SituationDecision = {
  c2: Card
  a1: A1
  /** Every maximising action, in engine order; empty when the situation is impossible. */
  actions: A2[]
  /** Exact equality of the two expected gains: J2 is indifferent. */
  tie: boolean
  /** Best expected gain minus the other one (exact), zero on a tie; null when impossible. */
  margin: Rational | null
  /** 0 < margin < 1/1000, compared exactly. */
  near: boolean
  /** The estimate gives zero likelihood to every card of J1: J2 plays the fallback (D-16). */
  impossible: boolean
  /** The decision changes with the starting value of a parameter that had no data (D-06). */
  dependsOnStart: boolean
  startParams: ParamName[]
  /** Probability of J2's first move: suit after a bet, mise after a check. */
  p: Rational
}

export type Prepared = {
  cpd: P2Cpd<Rational>
  situations: SituationDecision[]
  /** Parameters without data, which entered at the starting value. */
  usedStart: ParamName[]
}

type Decision = { impossible: true } | { impossible: false; actions: A2[]; tie: boolean; margin: Rational }

/**
 * Exact reading of a margin (D-17): a tie only for a margin exactly zero, "close to a tie" only for a non-zero
 * margin strictly below 1/1000. Both are `Rational.cmp`, never a float tolerance. An impossible situation
 * (margin null) is neither.
 */
export function classifyMargin(margin: Rational | null): { tie: boolean; near: boolean } {
  if (margin === null) return { tie: false, near: false }
  const tie = margin.isZero()
  return { tie, near: !tie && margin.cmp(NEAR_MARGIN) < 0 }
}

/** Exact estimate of J1 from float estimates; a null parameter takes the starting value. */
export function toExactP1(est: EstimateInput): { p1: P1Cpd<Rational>; usedStart: ParamName[] } {
  const usedStart: ParamName[] = []
  const convert = (kind: 'theta' | 'phi', card: Card, value: number | null): Rational => {
    if (value === null) {
      usedStart.push(`${kind}_${card}`)
      return START_VALUE
    }
    const exact = floatToRational(value) // RangeError on NaN and the infinities
    if (exact.cmp(Rational.ZERO) < 0 || exact.cmp(Rational.ONE) > 0) {
      throw new RangeError(`${kind}_${card} = ${value} : une probabilite est dans [0, 1]`)
    }
    return exact
  }
  const bet = { V: Rational.ZERO, D: Rational.ZERO, R: Rational.ZERO }
  const call = { V: Rational.ZERO, D: Rational.ZERO, R: Rational.ZERO }
  for (const card of CARDS) bet[card] = convert('theta', card, est.theta[card])
  for (const card of CARDS) call[card] = convert('phi', card, est.phi[card])
  return { p1: { bet, call }, usedStart }
}

/**
 * Best response in one situation. The CPD of J2 in the network never enters the decision (J2 chooses, only
 * J1's CPDs matter, D-10): Nash only serves to build the complete network.
 */
function decide(p1: P1Cpd<Rational>, c2: Card, a1: A1): Decision {
  const av = actionValues(RationalField, kuhnNetwork(RationalField, p1, NASH_P2), c2, a1)
  if (!av.ok) return { impossible: true }
  const best = bestResponse(av.values)
  return { impossible: false, actions: best.actions, tie: best.tie, margin: best.margin }
}

/**
 * Parameters without data that enter the situation: theta_c for each candidate card c != c2 (J1's bet depends
 * on its card), plus phi_c for c != c2 after a check (J1 then answers a bet of J2).
 */
export function startParamsOf(c2: Card, a1: A1, usedStart: readonly ParamName[]): ParamName[] {
  const entering: ParamName[] = CARDS.filter((c) => c !== c2).map((c) => `theta_${c}` as ParamName)
  if (a1 === 'check') entering.push(...CARDS.filter((c) => c !== c2).map((c) => `phi_${c}` as ParamName))
  return entering.filter((name) => usedStart.includes(name))
}

/**
 * Corner rule: EV(a) - EV(b) is multi-affine in the parameters entering the situation (as long as the Bayes
 * denominator stays positive), so its sign is constant on the box [0, 1]^U when it is constant on the 2^|U|
 * corners. An impossible corner counts as a different decision: over-marking, never under-marking.
 */
function dependsOnStart(p1: P1Cpd<Rational>, c2: Card, a1: A1, unknown: readonly ParamName[]): boolean {
  const seen = new Set<string>()
  for (let mask = 0; mask < 1 << unknown.length; mask++) {
    const bet = { ...p1.bet }
    const call = { ...p1.call }
    unknown.forEach((name, i) => {
      const card = name.slice(name.indexOf('_') + 1) as Card
      const value = (mask >> i) & 1 ? Rational.ONE : Rational.ZERO
      if (name.startsWith('theta_')) bet[card] = value
      else call[card] = value
    })
    const d = decide({ bet, call }, c2, a1)
    seen.add(d.impossible ? 'impossible' : `${d.actions.join('+')}|${d.tie}`)
  }
  return seen.size > 1
}

function prepare(p1: P1Cpd<Rational>, usedStart: ParamName[], fallback: P2Cpd<Rational>): Prepared {
  const cpd: P2Cpd<Rational> = {
    call: { V: Rational.ZERO, D: Rational.ZERO, R: Rational.ZERO },
    bet: { V: Rational.ZERO, D: Rational.ZERO, R: Rational.ZERO },
  }
  const half = Rational.of(1, 2)
  const situations: SituationDecision[] = SITUATIONS.map(({ c2, a1 }) => {
    const slot = a1 === 'mise' ? cpd.call : cpd.bet
    const first: A2 = a1 === 'mise' ? 'suit' : 'mise'
    const entering = startParamsOf(c2, a1, usedStart)
    const depends = entering.length > 0 && dependsOnStart(p1, c2, a1, entering)
    const startParams = depends ? entering : []
    const d = decide(p1, c2, a1)
    if (d.impossible) {
      const p = (a1 === 'mise' ? fallback.call : fallback.bet)[c2]
      slot[c2] = p
      return {
        c2,
        a1,
        actions: [],
        tie: false,
        margin: null,
        near: false,
        impossible: true,
        dependsOnStart: depends,
        startParams,
        p,
      }
    }
    const p = d.tie ? half : d.actions[0] === first ? Rational.ONE : Rational.ZERO
    slot[c2] = p
    const { near } = classifyMargin(d.margin)
    return {
      c2,
      a1,
      actions: d.actions,
      tie: d.tie,
      margin: d.margin,
      near,
      impossible: false,
      dependsOnStart: depends,
      startParams,
      p,
    }
  })
  return { cpd, situations, usedStart }
}

/** J2's best response to an estimate (floats, null = no data); `fallback` is played where it is impossible. */
export function preparedStrategy(est: EstimateInput, fallback: P2Cpd<Rational> = NASH_P2): Prepared {
  const { p1, usedStart } = toExactP1(est)
  return prepare(p1, usedStart, fallback)
}

/** The same computation on the true CPD of J1, with no conversion: what J2 earns when it knows J1. */
export function oracleStrategy(trueP1: P1Cpd<Rational>, fallback: P2Cpd<Rational> = NASH_P2): Prepared {
  return prepare(trueP1, [], fallback)
}

/**
 * Exact probability of J2's situation (C2 = c2, A1 = a1) under a CPD of J1:
 * Σ_{c1 ≠ c2} P(C1 = c1, C2 = c2) · P(A1 = a1 | C1 = c1), with P(C1 = c1, C2 = c2) = 1/3 · 1/2.
 * J2's CPD does not enter (J1 moves first). Zero means this J1 never reaches the situation: a "‡" there is then
 * not a gap of the estimate, and the action J2 plays there has no effect on the expectation (WR-02).
 */
export function situationProbability(p1: P1Cpd<Rational>, c2: Card, a1: A1): Rational {
  const deal = Rational.of(1, 6)
  let total = Rational.ZERO
  for (const c1 of CARDS) {
    if (c1 === c2) continue
    const bet = p1.bet[c1]
    total = total.add(deal.mul(a1 === 'mise' ? bet : Rational.ONE.sub(bet)))
  }
  return total
}

/** J2's exact expected net gain per hand against the true CPD of J1. */
export function strategyValue(trueP1: P1Cpd<Rational>, p2: P2Cpd<Rational>): Rational {
  return gameValue(RationalField, kuhnNetwork(RationalField, trueP1, p2))
}
