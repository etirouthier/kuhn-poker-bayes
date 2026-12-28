/**
 * One decision of a learning agent (LIVE-07, LIVE-08), pure and deterministic in its inputs.
 *
 * An agent decides from what it observed only: the counts of the hands it has seen (`counts`, already summarised in
 * `posterior`), the prior, the seed of the game, the context (J2's card, J1's first action) and the index `k` of the hand.
 * It is never given J1's hidden card nor J1's true CPD, and no function of this module accepts either (D-03, D-06
 * amended, T-05-06); only `regret.ts` takes a CPD, after the reveal, from its caller.
 *
 * Ties. Two values within `TIE_EPS` are equal. An equality is broken by one uniform common to all agents,
 * `drawRng(seed, AGENT_LANES.tie, k)`, never by the order of the actions: otherwise a fixed bias (always `couche`) would
 * appear, and the plug-in and the predictive greedy would part ways by the mere luck of the tie-break (05-RESEARCH
 * Pitfall 2). The decision then carries `tie: true` and the reason `tie` (`agents.why.tie`).
 *
 * This plan implements the two greedy agents (`plugin`, `bayes`); the epsilon-greedy, Thompson and value-of-information
 * agents reuse these types and are added by plan 05-05.
 */
import type { A1 } from '../kuhn/calculator'
import type { Card } from '../kuhn/network'
import type { A2 } from '../kuhn/payoff'
import type { PatternCounts } from '../learn/patterns'
import type { Method } from '../posterior/constants'
import type { PriorId } from '../posterior/priors'
import { drawRng } from '../rng'
import { AGENT_LANES, TIE_EPS, type AgentId, type VoiHorizon } from './constants'
import type { AgentPosterior } from './moments'
import { pluginValues, predictiveValues, type ActionEntry } from './values'
import { knowledgeGradient } from './voi'

/**
 * Suffix of the `agents.why.*` key that explains a decision. `eps.drawn` is an epsilon draw that fired but picked the
 * action of greatest B anyway, so it is not an exploration move (set by plan 05-05).
 */
export type ReasonKey = 'plugin' | 'bayes' | 'tie' | 'eps.explore' | 'eps.drawn' | 'eps.exploit' | 'ts' | 'voi.explore' | 'voi.exploit'

/** The draw that decided an action, when there is one: the epsilon uniforms or the Thompson joint draw. */
export type AgentDraw =
  | null
  | { kind: 'eps'; uEps: number; uAct: number }
  | { kind: 'ts'; theta: Record<Card, number>; phi: Record<Card, number> }

/** One action of a decision: its value, the information bonus and the total the agent compared (both null for a greedy agent). */
export type DecisionEntry = { action: A2; value: number; bonus: number | null; total: number | null }

/** Everything the panel shows about one decision, in the order of `legalA2(a1)`. */
export type AgentDecision = {
  agent: AgentId
  k: number
  c2: Card
  a1: A1
  method: Method
  entries: DecisionEntry[]
  played: A2
  tie: boolean
  /** True when the move leaves the predictive-greedy action; null for the two greedy agents (no exploration rule). */
  explore: boolean | null
  reason: ReasonKey
  draw: AgentDraw
}

/** What an agent may read to decide. No card of J1 and no true CPD of J1 appear here, by construction. */
export type StepInput = {
  /** Index of the hand in the game, from 0: part of the key of every random stream. */
  k: number
  seed: number
  c2: Card
  a1: A1
  /** Pattern counts of the hands observed before this one. */
  counts: PatternCounts
  prior: PriorId
  posterior: AgentPosterior
  horizon: VoiHorizon
}

/**
 * The action of greatest value among `entries` (given in the order of `legalA2`). The actions within `TIE_EPS` of the
 * top form a tie, broken by `uTie` (index `floor(uTie * count)`); a single top action is `tie: false`.
 */
export function chooseGreedy(entries: readonly ActionEntry[], uTie: number): { action: A2; tie: boolean } {
  if (entries.length === 0) throw new RangeError('chooseGreedy : au moins une action attendue')
  let top = -Infinity
  for (const e of entries) if (e.value > top) top = e.value
  const tied = entries.filter((e) => top - e.value <= TIE_EPS)
  if (tied.length === 1) return { action: tied[0]!.action, tie: false }
  return { action: tied[Math.min(tied.length - 1, Math.floor(uTie * tied.length))]!.action, tie: true }
}

/**
 * The value-of-information agent: `Q_a = B_a + (H - 1) KG_a`, argmax with the common tie rule. `entries[i]` carries the
 * predictive value B, the bonus `(H - 1) KG` and the total Q. A move is an exploration move when it leaves the
 * predictive-greedy action (EXPLORE_DEF), an equality of B excepted; the bonus is `sampled` (« par tirages ») whenever
 * KG is an estimate, and the decision then says so.
 */
function voiStep(input: StepInput): AgentDecision {
  const { k, seed, c2, a1, counts, prior, posterior, horizon } = input
  const base = predictiveValues(posterior.moments, c2, a1)
  const gradient = knowledgeGradient(posterior, counts, prior, seed, k, c2, a1)
  const bonus = base.map((e) => (horizon - 1) * (gradient.kg[e.action] ?? 0))
  const totals = base.map((e, i) => ({ action: e.action, value: e.value + bonus[i]! }))
  const uTie = drawRng(seed, AGENT_LANES.tie, k).next()
  const choice = chooseGreedy(totals, uTie)
  const reference = chooseGreedy(base, uTie)
  const explore = !reference.tie && choice.action !== reference.action
  return {
    agent: 'voi',
    k,
    c2,
    a1,
    method: gradient.method === 'sampled' ? 'sampled' : posterior.method,
    entries: base.map((e, i) => ({ action: e.action, value: e.value, bonus: bonus[i]!, total: totals[i]!.value })),
    played: choice.action,
    tie: choice.tie,
    explore,
    reason: explore ? 'voi.explore' : 'voi.exploit',
    draw: null,
  }
}

/**
 * The decision of agent `agent` on the hand `input.k`. `plugin` plays the argmax of P and `bayes` the argmax of B, both
 * with the common tie rule; `voi` adds its information bonus to B. The epsilon-greedy and Thompson agents raise here
 * until their own streams are in place.
 */
export function agentStep(agent: AgentId, input: StepInput): AgentDecision {
  if (agent === 'voi') return voiStep(input)
  if (agent !== 'plugin' && agent !== 'bayes') {
    throw new RangeError(`agentStep : l'agent ${agent} n'est pas encore implemente (plan 05-05)`)
  }
  const { k, seed, c2, a1, posterior } = input
  const values = agent === 'plugin' ? pluginValues(posterior.moments, c2, a1) : predictiveValues(posterior.moments, c2, a1)
  // The first uniform of the common tie stream: the same for every agent on the same hand.
  const uTie = drawRng(seed, AGENT_LANES.tie, k).next()
  const choice = chooseGreedy(values, uTie)
  return {
    agent,
    k,
    c2,
    a1,
    method: posterior.method,
    entries: values.map((e) => ({ action: e.action, value: e.value, bonus: null, total: null })),
    played: choice.action,
    tie: choice.tie,
    explore: null,
    reason: choice.tie ? 'tie' : agent,
    draw: null,
  }
}
