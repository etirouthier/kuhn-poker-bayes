/**
 * The session of module 3: everything random in the online posterior is a pure function of (seed, position).
 *
 * Three streams of the seed feed the session, "distincts" in the sense of `rng.ts` (their derived seeds
 * differ; nothing stronger is promised):
 * - `truth`: J1's six probabilities, drawn once from the generation law (the `spec` prior, D-01);
 * - `deal`: the hand scripts of stage 1, J1 against `NASH_P2` (D-04), read sequentially so the first k hands
 *   are the same whatever path leads to k (jumps of 10 or 100 equal single steps, D-05);
 * - `play`: the hand scripts of stage 2, played by the learner, never the `deal` stream (D-12).
 *
 * A script holds everything random about a deal, J1's card included. The hidden card exists only there: the
 * hand the learner sees (`ObservedHand`) is built without a `c1` field when no card was shown, so the posterior
 * cannot read what was never revealed (D-11, missing at random). Nothing here computes a value of a decision
 * under J1's true CPD: stage 2 only returns realised integer gains (Pitfall 8).
 * Pure module: no clock, no global random source.
 */
import type { A1 } from '../kuhn/calculator'
import { NASH_P2, kuhnNetwork, nashP1, type Card, type P1Cpd, type P2Cpd } from '../kuhn/network'
import type { A2 } from '../kuhn/payoff'
import { isHiddenPath, pathOf } from '../learn/patterns'
import { drawScripts, playScript, type HandScript, type PlayedDeal } from '../match/script'
import { RationalField } from '../num/field'
import { Rational } from '../num/rational'
import { streamRng, type Rng } from '../rng'
import { PARAM_IDS, PRIORS } from './priors'
import type { ObservedHand } from './stats'

/**
 * Network of the scripts. `drawScripts` only reads the cards' CPDs (C1 uniform, C2 given C1), so the actions'
 * CPDs below do not matter: any strategy would give the same scripts.
 */
const SCRIPT_NET = kuhnNetwork(RationalField, nashP1(Rational.of(1, 6)), NASH_P2)

/** Beta(a, b) with integer a, b >= 1: the a-th smallest of a + b - 1 uniforms (04-RESEARCH, exact, no rejection). */
function betaOrder(a: number, b: number, rng: Rng): number {
  const n = a + b - 1
  const u = Array.from({ length: n }, () => rng.next()).sort((p, q) => p - q)
  return u[a - 1]!
}

/**
 * J1's true CPD for a seed: each parameter is drawn from its generation law (`spec` prior) with the `truth`
 * stream, in the order of `PARAM_IDS` (theta_V ... phi_R), 3 uniforms each, 18 in all. The prior chosen for
 * the posterior does not enter: changing it never changes J1 (LIVE-02).
 */
export function drawJ1(seed: number): P1Cpd<number> {
  const rng = streamRng(seed, 'truth')
  const spec = PRIORS.spec
  const value = {} as Record<(typeof PARAM_IDS)[number], number>
  for (const id of PARAM_IDS) value[id] = betaOrder(spec[id].a, spec[id].b, rng)
  return {
    bet: { V: value.theta_V, D: value.theta_D, R: value.theta_R },
    call: { V: value.phi_V, D: value.phi_D, R: value.phi_R },
  }
}

/** `n` scripts of stage 1 (stream `deal`). The first k scripts of a longer draw are those of a shorter one. */
export function stageOneScripts(seed: number, n: number): HandScript[] {
  if (n === 0) return []
  return drawScripts(SCRIPT_NET, streamRng(seed, 'deal'), n)
}

/** `n` scripts of stage 2 (stream `play`, never `deal`, D-12); no upper bound, same prefix rule as stage 1. */
export function stageTwoScripts(seed: number, n: number): HandScript[] {
  if (n === 0) return []
  return drawScripts(SCRIPT_NET, streamRng(seed, 'play'), n)
}

/**
 * The hand as the learner sees it after a deal was played. J1's card is kept only on a showdown path; on the
 * two hidden paths (J1 bet and J2 folded, J1 checked then folded) the object is built without the field.
 */
export function toObserved(s: HandScript, played: PlayedDeal): ObservedHand {
  const { c2 } = s
  const { a1, a2, a3 } = played
  if (isHiddenPath(pathOf(a1, a2, a3))) return { c2, a1, a2, a3, shown: false }
  return { c2, a1, a2, a3, shown: true, c1: s.c1 }
}

/** Plays one script of stage 1 (J1 against `p2`) and returns what the learner sees besides what was played. */
export function observe(
  p1: P1Cpd<number>,
  p2: P2Cpd<number>,
  s: HandScript,
): { observed: ObservedHand; played: PlayedDeal } {
  const played = playScript(p1, p2, s)
  return { observed: toObserved(s, played), played }
}

// RED stubs of task 2: replaced by the implementation in the next commit.
export function openStageTwo(_p1: P1Cpd<number>, _s: HandScript): { c2: Card; a1: A1; legal: readonly A2[] } {
  throw new Error('openStageTwo: pas encore implemente')
}

export function learnerP2(_c2: Card, _a1: A1, _a2: A2): P2Cpd<number> {
  throw new Error('learnerP2: pas encore implemente')
}

export function resolveStageTwo(
  _p1: P1Cpd<number>,
  _s: HandScript,
  _a2: A2,
): { observed: ObservedHand; played: PlayedDeal; nash: PlayedDeal } {
  throw new Error('resolveStageTwo: pas encore implemente')
}
