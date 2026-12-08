/**
 * J1 profiles on the 1/12 grid (D-08, D-09): six integer cursors from 0 to 12, step 1/12.
 * The 1/12 step is compatible with 1/6 and 1/2 and reaches alpha max = 1/3 = 4/12.
 * Every CPD value is built as Rational.of(k, 12), never from a float (INF-01).
 * Pure module: no browser access, no import of state, ui or i18n.
 */
import type { Card, P1Cpd, P2Cpd } from './network'
import { CARDS } from './network'
import { Rational } from '../num/rational'

export type ProfileName = 'nash' | 'bluffeur' | 'passif' | 'trop_prudent' | 'collant' | 'libre'
/** Numerators over CURSOR_DEN: bet = theta (A1 = mise), call = phi (A3 = suit after check, J2 mise). */
export type Cursors = { bet: Record<Card, number>; call: Record<Card, number> }

export const CURSOR_DEN = 12
/** alpha max = 1/3 = 4/12. */
export const ALPHA_MAX_K = 4

/** PROFILES of kuhn_bayes/model.py, multiplied by 12. Each changes one trait of Nash alpha = 1/6. */
export const PRESETS: Record<'bluffeur' | 'passif' | 'trop_prudent' | 'collant', Cursors> = {
  // bets with V one time in two, outside the Nash family where theta_V <= 1/3
  bluffeur: { bet: { V: 6, D: 0, R: 6 }, call: { V: 0, D: 6, R: 12 } },
  // almost never bets, R twice as often as V
  passif: { bet: { V: 1, D: 0, R: 2 }, call: { V: 0, D: 6, R: 12 } },
  // folds D 5 times out of 6: phi_D = 1/6 < 1/3, the minimum of the Nash family
  trop_prudent: { bet: { V: 2, D: 0, R: 6 }, call: { V: 0, D: 2, R: 12 } },
  // calls a third of the time with V and always with D
  collant: { bet: { V: 2, D: 0, R: 6 }, call: { V: 4, D: 12, R: 12 } },
}

/** Refuses anything but an integer in [0, max]: a cursor value is never rounded in silence. */
export function assertGridValue(k: number, max: number, what: string): void {
  if (!Number.isInteger(k) || k < 0 || k > max) {
    throw new RangeError(`${what} : entier de 0 a ${max} attendu, recu ${k}`)
  }
}

/** Nash family for alpha = k/12: theta = (alpha, 0, 3 alpha), phi = (0, alpha + 1/3, 1). */
export function nashCursors(alphaK: number): Cursors {
  assertGridValue(alphaK, ALPHA_MAX_K, 'nashCursors')
  return {
    bet: { V: alphaK, D: 0, R: 3 * alphaK },
    call: { V: 0, D: alphaK + 4, R: CURSOR_DEN },
  }
}

/** Nash CPD of J2 on the 1/12 grid (call V 0, D 1/3, R 1 ; bet V 1/3, D 0, R 1). */
export const NASH_P2_CURSORS: Cursors = { call: { V: 0, D: 4, R: 12 }, bet: { V: 4, D: 0, R: 12 } }

/** Exact CPD of J2: each value is Rational.of(k, 12). `bet` = P(A2 = mise | C2, check), `call` = P(A2 = suit | C2, mise). */
export function toP2Cpd(c: Cursors): P2Cpd<Rational> {
  const out: P2Cpd<Rational> = {
    call: { V: Rational.ZERO, D: Rational.ZERO, R: Rational.ZERO },
    bet: { V: Rational.ZERO, D: Rational.ZERO, R: Rational.ZERO },
  }
  for (const card of CARDS) {
    assertGridValue(c.call[card], CURSOR_DEN, `toP2Cpd call.${card}`)
    assertGridValue(c.bet[card], CURSOR_DEN, `toP2Cpd bet.${card}`)
    out.call[card] = Rational.of(c.call[card], CURSOR_DEN)
    out.bet[card] = Rational.of(c.bet[card], CURSOR_DEN)
  }
  return out
}

/** True when the six cursors give exactly the Nash CPD of J2 (integer numerators over the same 1/12 grid). */
export function isNashP2(c: Cursors): boolean {
  return CARDS.every((card) => c.call[card] === NASH_P2_CURSORS.call[card] && c.bet[card] === NASH_P2_CURSORS.bet[card])
}

/** Exact CPD of J1: each value is Rational.of(k, 12). */
export function toP1Cpd(c: Cursors): P1Cpd<Rational> {
  const out: P1Cpd<Rational> = {
    bet: { V: Rational.ZERO, D: Rational.ZERO, R: Rational.ZERO },
    call: { V: Rational.ZERO, D: Rational.ZERO, R: Rational.ZERO },
  }
  for (const card of CARDS) {
    assertGridValue(c.bet[card], CURSOR_DEN, `toP1Cpd bet.${card}`)
    assertGridValue(c.call[card], CURSOR_DEN, `toP1Cpd call.${card}`)
    out.bet[card] = Rational.of(c.bet[card], CURSOR_DEN)
    out.call[card] = Rational.of(c.call[card], CURSOR_DEN)
  }
  return out
}
