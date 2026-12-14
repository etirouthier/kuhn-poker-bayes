/**
 * The match: four J2 strategies played on shared hand scripts (common random numbers, D-09).
 *
 * A script fixes everything random about one deal: the two cards and three uniform draws, always drawn
 * together, so every deal consumes exactly DRAWS_PER_DEAL = 5 numbers of the match stream (deal: 2, then
 * uA1, uTie, uA3, whatever the play). The draws are never conditional: a match of 100 deals is the prefix of
 * a match of 1 000 from the same stream, and two J2 strategies played on the same script differ only by
 * their own decisions.
 *
 * - uA1:  J1's first action, read by J1 alone: a bet when uA1 < bet[c1], so it never depends on J2.
 * - uTie: J2's action, shared by J2's two nodes (call after a bet, bet after a check). Only one of the two is
 *         reached in a deal, so two strategies with the same probability in the situation play the same move.
 * - uA3:  J1's answer to a J2 bet (a call when uA3 < call[c1]), drawn even when J1 never has to answer.
 *
 * The first action is taken when the uniform is below its probability, as `simulate_hand` does in Python.
 * The cards come from `deal` (a single definition of the game); the gain of J2 on a deal is `payoffs(...).j2`,
 * an integer in -2..2, ante included.
 */
import type { Rational } from '../num/rational'
import type { Rng } from '../rng'
import type { A1 } from '../kuhn/calculator'
import { payoffs, type A2 } from '../kuhn/payoff'
import { deal } from '../kuhn/sample'
import type { Card, KuhnNetwork, P1Cpd, P2Cpd } from '../kuhn/network'

/** Numbers drawn from the match stream per deal: 2 for the cards, 3 for the uniforms. Always. */
export const DRAWS_PER_DEAL = 5

/** Match sizes offered by the interface (same sizes as the history). */
export const MATCH_SIZES = [100, 300, 1000, 3000, 10000] as const
export const DEFAULT_MATCH_SIZE = 1000

/** The four J2 strategies played on every script, in display order. */
export const STRATEGY_IDS = ['em', 'naive', 'nash', 'oracle'] as const
export type StrategyId = (typeof STRATEGY_IDS)[number]

export type HandScript = { c1: Card; c2: Card; uA1: number; uTie: number; uA3: number }
export type PlayedDeal = { a1: A1; a2: A2; a3: 'suit' | 'couche' | null; j2: number }

export type MatchPlay = {
  scripts: readonly HandScript[]
  plays: Record<StrategyId, readonly PlayedDeal[]>
  /** J2's net gain per deal, one Int8Array per strategy, aligned with `scripts`. */
  gains: Record<StrategyId, Int8Array>
}

/** Shape shared by P1Cpd and P2Cpd (both are a bet table and a call table). */
type CpdOf<T> = { bet: Record<Card, T>; call: Record<Card, T> }

/** `n` scripts from the match stream, in order: the first k scripts of a longer draw are those of a shorter one. */
export function drawScripts(net: KuhnNetwork<Rational>, rng: Rng, n: number): HandScript[] {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`drawScripts: n doit etre un entier >= 1, recu ${n}`)
  const scripts: HandScript[] = []
  for (let i = 0; i < n; i++) {
    const { c1, c2 } = deal(net, rng)
    const uA1 = rng.next()
    const uTie = rng.next()
    const uA3 = rng.next()
    scripts.push({ c1, c2, uA1, uTie, uA3 })
  }
  return scripts
}

function cardsToNumber(table: Record<Card, Rational>): Record<Card, number> {
  return { V: table.V.toNumber(), D: table.D.toNumber(), R: table.R.toNumber() }
}

/** Probabilities as floats, once per match: the comparison with a uniform draw is the only float use. */
export function toNumberCpd(cpd: CpdOf<Rational>): CpdOf<number> {
  return { bet: cardsToNumber(cpd.bet), call: cardsToNumber(cpd.call) }
}

/** Plays one script: at each node the first action is taken when the node's uniform is below its probability. */
export function playScript(p1: P1Cpd<number>, p2: P2Cpd<number>, s: HandScript): PlayedDeal {
  const a1: A1 = s.uA1 < p1.bet[s.c1] ? 'mise' : 'check'
  if (a1 === 'mise') {
    const a2: A2 = s.uTie < p2.call[s.c2] ? 'suit' : 'couche'
    return { a1, a2, a3: null, j2: payoffs(s.c1, s.c2, a1, a2, 'aucun').j2 }
  }
  const a2: A2 = s.uTie < p2.bet[s.c2] ? 'mise' : 'check'
  if (a2 === 'check') return { a1, a2, a3: null, j2: payoffs(s.c1, s.c2, a1, a2, 'aucun').j2 }
  // J1 answers the bet with the uniform already drawn for this deal.
  const a3 = s.uA3 < p1.call[s.c1] ? 'suit' : 'couche'
  return { a1, a2, a3, j2: payoffs(s.c1, s.c2, a1, a2, a3).j2 }
}

/** Plays the four J2 strategies on the same scripts against the true J1. */
export function playMatch(
  trueP1: P1Cpd<Rational>,
  strategies: Record<StrategyId, P2Cpd<Rational>>,
  scripts: readonly HandScript[],
): MatchPlay {
  const p1 = toNumberCpd(trueP1)
  const plays = {} as Record<StrategyId, PlayedDeal[]>
  const gains = {} as Record<StrategyId, Int8Array>
  for (const id of STRATEGY_IDS) {
    const p2 = toNumberCpd(strategies[id])
    const played = scripts.map((s) => playScript(p1, p2, s))
    plays[id] = played
    gains[id] = Int8Array.from(played, (d) => d.j2)
  }
  return { scripts, plays, gains }
}
