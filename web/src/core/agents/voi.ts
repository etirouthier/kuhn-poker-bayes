/**
 * Value of information of the VOI agent: the expected greedy value F and the knowledge gradient KG (LIVE-07, D-11, D-13).
 *
 * F(D) is the expected gain per hand of the predictive-greedy player under a posterior D, F = (1/6) sum over the six
 * situations (c2, a1) of max_a sum_{c != c2} E_D[w_c G_a]: the numerators of the predictive values B, in which the
 * probability of the situation is already counted (same definition as `kuhn_bayes/agents.py`). It is a function of the
 * three moments E[theta_c], E[phi_c], E[theta_c phi_c] only, and is convex in them (a max of linear forms).
 *
 * KG_a = E_{o | a}[ F(D' + o) ] - F(D'), where D' is the posterior after the observation of a1 alone and o the observable
 * result of the action a. KG >= 0 (martingale and convexity of F), KG(couche) = 0 (a fold shows nothing), and KG does not
 * depend on the horizon H: it is computed once per hand and the agent scales it (`Q_a = B_a + (H - 1) KG_a`, in step.ts).
 *
 * Exact level. The result of each action is enumerated with its predictive probability and added as one hypothetical hand
 * to the pattern counts; each hypothetical posterior is the exact mixture (`buildExact`). The moments of D' are the
 * q-weighted mixture of the moments of the posteriors in which J1 held c (moments are linear in a mixture), with
 * q_c = E[w_c] / sum E[w]. A result of probability zero is skipped, never divided by.
 *
 * Sampled level. Above `VOI_EXACT_STATES` aggregated states, or when the agent's posterior is the Gibbs one, no hypothetical
 * posterior is rebuilt: the draws of the agent's posterior are reweighted by the likelihood of each result, and the moments
 * are the weighted means of the draws. The figure is then an estimate and the result says `method: 'sampled'`
 * (« par tirages »): nothing estimated is ever marked exact (D-13, T-05-11).
 *
 * Numerical rule. A |KG| below 1e-12 is set to 0 (05-RESEARCH Pitfall 6): the exact KG shows -8e-17 and 1e-16 where it is 0,
 * and a `-0` or a `-1e-16` must never reach a display or a comparison. A KG clearly negative is a bug of the engine, not a
 * value to round: it raises. Pure module: the only randomness is the `drawRng` lane given to the posterior draws.
 */
import type { A1 } from '../kuhn/calculator'
import { CARDS, legalA2, type Card } from '../kuhn/network'
import type { A2 } from '../kuhn/payoff'
import { countPatterns, type EstHand, type PatternCounts } from '../learn/patterns'
import type { ParamName } from '../match/prepared'
import { PosteriorError } from '../posterior/error'
import { buildExact, exactStateCount } from '../posterior/mixture'
import type { PriorId } from '../posterior/priors'
import { addCounts, sufficientStats } from '../posterior/stats'
import { drawRng } from '../rng'
import { AGENT_LANES, VOI_DRAWS, VOI_EXACT_STATES } from './constants'
import { momentsOf, type AgentPosterior, type Moments } from './moments'

/** The knowledge gradient of each legal action of J2, and how it was obtained (never `exact` for an estimate). */
export type KgResult = { kg: Partial<Record<A2, number>>; method: 'exact' | 'sampled' }

/** Strength of each card: valet < dame < roi. */
const STRENGTH: Readonly<Record<Card, number>> = { V: 0, D: 1, R: 2 }

/** The six situations of J2: its card and J1's opening. */
const SITUATIONS: readonly { c2: Card; a1: A1 }[] = CARDS.flatMap((c2) => (['mise', 'check'] as const).map((a1) => ({ c2, a1 })))

/** Below this distance to zero, a gain of information is zero (05-RESEARCH Pitfall 6). */
const KG_ZERO = 1e-12

/** A KG below this is not rounding noise but a broken invariant (convexity of F): the engine raises. */
const KG_BUG = -1e-9

/** J2's showdown gain against J1 holding `c`: +1 if c2 is the stronger card, else -1. */
function showdown(c2: Card, c: Card): number {
  return STRENGTH[c2] > STRENGTH[c] ? 1 : -1
}

/** The candidates for J1's card: the two cards other than J2's. */
function candidatesOf(c2: Card): Card[] {
  return CARDS.filter((c) => c !== c2)
}

/**
 * Sum of the weights E[w_c] over the candidates (`lam`) and, per action, the numerator sum_c E[w_c G_a]: the predictive value
 * of an action is its numerator over `lam`, and F uses the numerators as they are. `w_c = theta_c` after a bet and
 * `1 - theta_c` after a check; E[(1 - theta_c) phi_c] = E[phi_c] - E[theta_c phi_c] is the only place the covariance enters.
 */
function numerators(m: Moments, c2: Card, a1: A1): { lam: number; nums: Partial<Record<A2, number>> } {
  const cs = candidatesOf(c2)
  if (a1 === 'mise') {
    let lam = 0
    let suit = 0
    for (const c of cs) {
      lam += m[c].theta
      suit += 2 * showdown(c2, c) * m[c].theta
    }
    return { lam, nums: { suit, couche: -lam } }
  }
  let lam = 0
  let check = 0
  let mise = 0
  for (const c of cs) {
    const w = 1 - m[c].theta
    const s = showdown(c2, c)
    lam += w
    check += s * w
    mise += w + (2 * s - 1) * (m[c].phi - m[c].thetaPhi)
  }
  return { lam, nums: { check, mise } }
}

/** F(D): expected gain per hand of the predictive-greedy player under a posterior with moments `m`. */
export function expectedGreedyValue(m: Moments): number {
  let total = 0
  for (const { c2, a1 } of SITUATIONS) {
    const { nums } = numerators(m, c2, a1)
    total += Math.max(...Object.values(nums))
  }
  return total / 6
}

/** Moments of the mixture of posteriors with the given weights (summing to 1): moments are linear in a mixture. */
function mixtureOf(parts: readonly { w: number; m: Moments }[]): Moments {
  const out = {} as Moments
  for (const c of CARDS) {
    let theta = 0
    let phi = 0
    let thetaPhi = 0
    for (const { w, m } of parts) {
      theta += w * m[c].theta
      phi += w * m[c].phi
      thetaPhi += w * m[c].thetaPhi
    }
    out[c] = { theta, phi, thetaPhi }
  }
  return out
}

/** Sets a gain of information within rounding noise of zero to an exact `+0`; refuses a clearly negative one. */
function settle(x: number, where: string): number {
  if (x < KG_BUG) throw new PosteriorError('bug', `gain d'information negatif en ${where} : ${x}`)
  return Math.abs(x) < KG_ZERO ? 0 : x
}

/** The pattern counts of one hypothetical hand added to the observed ones; the observed counts are never mutated. */
function withHand(counts: PatternCounts, hand: EstHand): PatternCounts {
  return addCounts(counts, countPatterns([hand]))
}

/** Moments of the exact posterior after the hypothetical `hand`. */
function momentsAfter(counts: PatternCounts, prior: PriorId, hand: EstHand): Moments {
  const stats = sufficientStats(withHand(counts, hand))
  const post = buildExact(stats, prior)
  return momentsOf((p) => post.marginal(p), stats, prior)
}

/** KG of the legal actions of (c2, a1) by exact reconstruction of the hypothetical posteriors. */
function exactGradient(m: Moments, counts: PatternCounts, prior: PriorId, c2: Card, a1: A1): Partial<Record<A2, number>> {
  const { lam } = numerators(m, c2, a1)
  if (!(lam > 0)) throw new PosteriorError('impossible', `observation ${a1} de probabilite nulle (J2 tient ${c2})`)
  const cs = candidatesOf(c2)
  const q = {} as Record<Card, number>
  for (const c of cs) q[c] = (a1 === 'mise' ? m[c].theta : 1 - m[c].theta) / lam
  // The hand in which a1 is followed by a showdown that reveals c: the posterior of "J1 held c".
  const shown = (c: Card): EstHand => (a1 === 'mise' ? { c1: c, c2, a1: 'mise', a2: 'suit', a3: null } : { c1: c, c2, a1: 'check', a2: 'check', a3: null })
  const afterA1 = cs.filter((c) => q[c] > 0).map((c) => ({ c, w: q[c], m: momentsAfter(counts, prior, shown(c)) }))
  const fPrime = expectedGreedyValue(mixtureOf(afterA1))
  const reveal = afterA1.reduce((sum, p) => sum + p.w * expectedGreedyValue(p.m), 0) - fPrime
  if (a1 === 'mise') {
    return { suit: settle(reveal, `(${c2}, mise) suit`), couche: 0 }
  }
  // After a check, `mise` is answered by a call showing c, or by a fold that leaves a hidden hand.
  const outcomes: { w: number; m: Moments }[] = []
  let called = 0
  for (const c of cs) {
    const pCall = (m[c].phi - m[c].thetaPhi) / lam
    if (pCall > 0) {
      called += pCall
      outcomes.push({ w: pCall, m: momentsAfter(counts, prior, { c1: c, c2, a1: 'check', a2: 'mise', a3: 'suit' }) })
    }
  }
  const pFold = 1 - called
  if (pFold > 0) outcomes.push({ w: pFold, m: momentsAfter(counts, prior, { c1: null, c2, a1: 'check', a2: 'mise', a3: 'couche' }) })
  const mise = outcomes.reduce((sum, o) => sum + o.w * expectedGreedyValue(o.m), 0) - fPrime
  return { check: settle(reveal, `(${c2}, check) check`), mise: settle(mise, `(${c2}, check) mise`) }
}

/** Weighted moments E_w[theta_c], E_w[phi_c], E_w[theta_c phi_c] of the draws, each draw i counting `omega[i]` (not all zero). */
function weightedMoments(draws: Record<ParamName, Float64Array>, omega: Float64Array): Moments {
  const out = {} as Moments
  let z = 0
  for (let i = 0; i < omega.length; i++) z += omega[i]!
  for (const c of CARDS) {
    const th = draws[`theta_${c}`]
    const ph = draws[`phi_${c}`]
    let theta = 0
    let phi = 0
    let thetaPhi = 0
    for (let i = 0; i < omega.length; i++) {
      const w = omega[i]!
      theta += w * th[i]!
      phi += w * ph[i]!
      thetaPhi += w * th[i]! * ph[i]!
    }
    out[c] = { theta: theta / z, phi: phi / z, thetaPhi: thetaPhi / z }
  }
  return out
}

/**
 * One result of an action: its likelihood weight per draw, from which its probability and the moments after it follow.
 * The probability is the share of the total weight of the observation a1 (`sum_c w_c`), so the results of one action
 * sum to 1 and their moments mix back into the moments of D'.
 */
type Outcome = { omega: Float64Array }

/** `omega[i] = f(i)` over the draws. */
function weights(n: number, f: (i: number) => number): Float64Array {
  const out = new Float64Array(n)
  for (let i = 0; i < n; i++) out[i] = f(i)
  return out
}

/**
 * KG of the legal actions of (c2, a1) by reweighting the draws of the agent's posterior, never by rebuilding a posterior.
 * Observing a result o multiplies the density of the parameters by its likelihood; the posterior after it is the draws
 * weighted by that likelihood. The results are the same as at the exact level: a showdown that shows c (likelihood
 * `w_c`, or `(1 - theta_c) phi_c` for a call after J2's bet) and, after J2's bet, J1's fold (`sum_c (1 - theta_c)(1 - phi_c)`).
 * Their likelihoods sum to `sum_c w_c`, which is why the mixture of their moments is exactly the moments of D', and why
 * `sum P(o) F(M_o) - F(M')` is >= 0 by the convexity of F up to rounding. The figure is an estimate: `method: 'sampled'`.
 */
function sampledGradient(draws: Record<ParamName, Float64Array>, c2: Card, a1: A1): Partial<Record<A2, number>> {
  const n = draws.theta_V.length
  if (n === 0) throw new PosteriorError('bug', 'aucun tirage du posterior pour estimer le bonus')
  const cs = candidatesOf(c2)
  const th = (c: Card): Float64Array => draws[`theta_${c}`]
  const ph = (c: Card): Float64Array => draws[`phi_${c}`]
  const wOf = (c: Card): ((i: number) => number) => (a1 === 'mise' ? (i) => th(c)[i]! : (i) => 1 - th(c)[i]!)
  /** Mixture D' of the results, and the expected value of F after them, for a list of results. */
  const gain = (outcomes: readonly Outcome[]): number => {
    const mass = outcomes.map((o) => o.omega.reduce((a, b) => a + b, 0))
    const total = mass.reduce((a, b) => a + b, 0)
    if (!(total > 0)) throw new PosteriorError('impossible', `observation ${a1} de poids nul (J2 tient ${c2})`)
    const parts = outcomes.flatMap((o, j) => (mass[j]! > 0 ? [{ w: mass[j]! / total, m: weightedMoments(draws, o.omega) }] : []))
    return parts.reduce((sum, p) => sum + p.w * expectedGreedyValue(p.m), 0) - expectedGreedyValue(mixtureOf(parts))
  }
  // A showdown reveals c: one result per candidate, of likelihood w_c.
  const reveal = gain(cs.map((c) => ({ omega: weights(n, wOf(c)) })))
  if (a1 === 'mise') return { suit: settle(reveal, `(${c2}, mise) suit par tirages`), couche: 0 }
  // After a check, J2's bet is called with c, likelihood (1 - theta_c) phi_c, or folded, likelihood sum_c (1 - theta_c)(1 - phi_c).
  const called = cs.map((c) => ({ omega: weights(n, (i) => (1 - th(c)[i]!) * ph(c)[i]!) }))
  const folded = { omega: weights(n, (i) => cs.reduce((sum, c) => sum + (1 - th(c)[i]!) * (1 - ph(c)[i]!), 0)) }
  const mise = gain([...called, folded])
  return { check: settle(reveal, `(${c2}, check) check par tirages`), mise: settle(mise, `(${c2}, check) mise par tirages`) }
}

/**
 * The sampled level of `knowledgeGradient`, callable on its own (the tests compare it with the exact level on the same
 * posterior). The draws are the agent's posterior draws on the lane `AGENT_LANES.voi` of the hand `k`: reproducible, and
 * apart from every other draw of the game. Always marked `sampled`.
 */
export function sampledKnowledgeGradient(posterior: AgentPosterior, seed: number, k: number, c2: Card, a1: A1): KgResult {
  const draws = posterior.draws(drawRng(seed, AGENT_LANES.voi, k), VOI_DRAWS)
  const kg = sampledGradient(draws, c2, a1)
  const ordered: Partial<Record<A2, number>> = {}
  for (const action of legalA2(a1) as readonly A2[]) ordered[action] = kg[action]
  return { kg: ordered, method: 'sampled' }
}

/**
 * The knowledge gradient of each legal action of J2 in (c2, a1), for the hand `k` of the game of `seed`, from the
 * posterior of the agent that saw `counts`. Exact when the posterior is the exact one and under `VOI_EXACT_STATES`
 * states; by reweighting of draws otherwise (marked `sampled`). Independent of the horizon.
 */
export function knowledgeGradient(
  posterior: AgentPosterior,
  counts: PatternCounts,
  prior: PriorId,
  seed: number,
  k: number,
  c2: Card,
  a1: A1,
): KgResult {
  if (posterior.method !== 'exact' || exactStateCount(posterior.stats) >= VOI_EXACT_STATES) {
    return sampledKnowledgeGradient(posterior, seed, k, c2, a1)
  }
  const kg = exactGradient(posterior.moments, counts, prior, c2, a1)
  // Keep the order of legalA2 and nothing else.
  const ordered: Partial<Record<A2, number>> = {}
  for (const action of legalA2(a1) as readonly A2[]) ordered[action] = kg[action]
  return { kg: ordered, method: 'exact' }
}
