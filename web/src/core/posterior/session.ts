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
import { NASH_P2, kuhnNetwork, legalA2, nashP1, type Card, type P1Cpd, type P2Cpd } from '../kuhn/network'
import type { A2 } from '../kuhn/payoff'
import { isHiddenPath, pathOf } from '../learn/patterns'
import { drawScripts, playScript, toNumberCpd, type HandScript, type PlayedDeal } from '../match/script'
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

/** Nash for J2 as floats, once: stage 2 plays it on the learner's own script, for the comparison. */
const NASH_P2_NUM: P2Cpd<number> = toNumberCpd(NASH_P2)

/** J1's first action on a script: a bet when the script's uniform is below J1's bet probability for his card. */
function firstAction(p1: P1Cpd<number>, s: HandScript): A1 {
  return s.uA1 < p1.bet[s.c1] ? 'mise' : 'check'
}

/** What the learner sees before choosing in stage 2: J2's card, J1's first action and the legal replies. */
export function openStageTwo(p1: P1Cpd<number>, s: HandScript): { c2: Card; a1: A1; legal: readonly A2[] } {
  const a1 = firstAction(p1, s)
  return { c2: s.c2, a1, legal: legalA2(a1) }
}

/**
 * A J2 strategy that plays `a2` with probability 1 in the situation (J2's card `c2`, J1's action `a1`) and
 * Nash everywhere else. Played on a script it gives exactly `a2`: the script's uniform is in [0, 1), so it is
 * always below 1 and never below 0. A reply that is not legal after `a1` is refused.
 */
export function learnerP2(c2: Card, a1: A1, a2: A2): P2Cpd<number> {
  if (!(legalA2(a1) as readonly A2[]).includes(a2)) {
    throw new RangeError(`learnerP2: la reponse ${a2} est illegale apres ${a1}`)
  }
  const call = { ...NASH_P2_NUM.call }
  const bet = { ...NASH_P2_NUM.bet }
  if (a1 === 'mise') call[c2] = a2 === 'suit' ? 1 : 0
  else bet[c2] = a2 === 'mise' ? 1 : 0
  return { call, bet }
}

/**
 * Plays the learner's reply `a2` on the script and, on the same script, Nash. Both are realised hands, so both
 * gains are integers from -2 to 2 (ante included). `observed` is what the posterior sees of the learner's hand.
 */
export function resolveStageTwo(
  p1: P1Cpd<number>,
  s: HandScript,
  a2: A2,
): { observed: ObservedHand; played: PlayedDeal; nash: PlayedDeal } {
  const played = playScript(p1, learnerP2(s.c2, firstAction(p1, s), a2), s)
  if (played.a2 !== a2) throw new Error(`resolveStageTwo: la reponse jouee ${played.a2} differe de ${a2}`)
  return { observed: toObserved(s, played), played, nash: playScript(p1, NASH_P2_NUM, s) }
}
