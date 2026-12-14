/**
 * Match scripts (stub of the RED step: the bodies arrive with the GREEN commit).
 */
import type { Rational } from '../num/rational'
import type { Rng } from '../rng'
import type { A1 } from '../kuhn/calculator'
import type { A2 } from '../kuhn/payoff'
import type { Card, KuhnNetwork, P1Cpd, P2Cpd } from '../kuhn/network'

export const DRAWS_PER_DEAL = 5
export const MATCH_SIZES = [100, 300, 1000, 3000, 10000] as const
export const DEFAULT_MATCH_SIZE = 1000

export const STRATEGY_IDS = ['em', 'naive', 'nash', 'oracle'] as const
export type StrategyId = (typeof STRATEGY_IDS)[number]

export type HandScript = { c1: Card; c2: Card; uA1: number; uTie: number; uA3: number }
export type PlayedDeal = { a1: A1; a2: A2; a3: 'suit' | 'couche' | null; j2: number }
export type MatchPlay = {
  scripts: readonly HandScript[]
  plays: Record<StrategyId, readonly PlayedDeal[]>
  gains: Record<StrategyId, Int8Array>
}

type CpdOf<T> = { bet: Record<Card, T>; call: Record<Card, T> }

export function drawScripts(_net: KuhnNetwork<Rational>, _rng: Rng, _n: number): HandScript[] {
  throw new Error('drawScripts: not implemented')
}

export function toNumberCpd(_cpd: CpdOf<Rational>): CpdOf<number> {
  throw new Error('toNumberCpd: not implemented')
}

export function playScript(_p1: P1Cpd<number>, _p2: P2Cpd<number>, _s: HandScript): PlayedDeal {
  throw new Error('playScript: not implemented')
}

export function playMatch(
  _trueP1: P1Cpd<Rational>,
  _strategies: Record<StrategyId, P2Cpd<Rational>>,
  _scripts: readonly HandScript[],
): MatchPlay {
  throw new Error('playMatch: not implemented')
}
