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
 * Pitfall 2). The decision then carries `tie: true` and the reason `tie` (`agents.why.tie`); so do the exploring agents when their
 * exploit or greedy choice is an exact tie and the move is not an exploration move: « greater value » would be false there.
 *
 * The five agents: the two greedy ones (`plugin`, `bayes`) and the three that explore (`eps`, `ts`, `voi`). Each draws on its
 * own lane (`AGENT_LANES`), keyed by the hand index `k`, in a fixed order: a setting of one agent (the VOI horizon) or the
 * addition of another never changes the draws of the others (05-RESEARCH Pitfall 7, T-05-12).
 */
import type { A1 } from '../kuhn/calculator'
import type { Card } from '../kuhn/network'
import type { A2 } from '../kuhn/payoff'
import type { PatternCounts } from '../learn/patterns'
import type { Method } from '../posterior/constants'
import type { PriorId } from '../posterior/priors'
import { drawRng } from '../rng'
import { legalA2 } from '../kuhn/network'
import { valueOf } from '../posterior/actionValue'
import { AGENT_EPS, AGENT_LANES, TIE_EPS, type AgentId, type VoiHorizon } from './constants'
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
  /**
   * Method of the values in `entries[i].value` (the immediate values, before any bonus): the method of the agent's posterior. It
   * differs from `method` only for the VOI agent, whose decision is `sampled` whenever the bonus is estimated while its
   * immediate predictive value B stays exact under an exact posterior.
   */
  valueMethod: Method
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
  const { explore } = exploration(base, uTie, choice.action)
  return {
    agent: 'voi',
    k,
    c2,
    a1,
    method: gradient.method === 'sampled' ? 'sampled' : posterior.method,
    valueMethod: posterior.method,
    entries: base.map((e, i) => ({ action: e.action, value: e.value, bonus: bonus[i]!, total: totals[i]!.value })),
    played: choice.action,
    tie: choice.tie,
    explore,
    // An exact tie of the totals that did not leave the greedy action is a coin flip, not a « greater value » (IN-A01, WR-B04).
    reason: explore ? 'voi.explore' : choice.tie ? 'tie' : 'voi.exploit',
    draw: null,
  }
}

/**
 * The reference of every exploration count (EXPLORE_DEF): the action of greatest predictive value B, the equality of B
 * being broken by the common uniform. A move is an exploration move when it leaves this action; when B is tied there is no
 * such action, so nothing is an exploration move (`explore` false).
 */
function exploration(base: readonly ActionEntry[], uTie: number, played: A2): { explore: boolean; reference: A2 } {
  const reference = chooseGreedy(base, uTie)
  return { explore: !reference.tie && played !== reference.action, reference: reference.action }
}

/**
 * The epsilon-greedy agent: on its own stream `drawRng(seed, AGENT_LANES.eps, k)` it reads `uEps` then `uAct`, always both,
 * so the stream never depends on the branch taken. `uEps < AGENT_EPS` plays the action `legal[floor(uAct * 2)]`; otherwise
 * the greedy action of B. The reason is derived from the exploration flag, never from the draw alone: a triggered draw that
 * lands on the greedy action (or on a tied B) is `eps.drawn`, not an exploration move, so the sentence and the count
 * describe the same event (T-05-37).
 */
function epsStep(input: StepInput): AgentDecision {
  const { k, seed, c2, a1, posterior } = input
  const base = predictiveValues(posterior.moments, c2, a1)
  const rng = drawRng(seed, AGENT_LANES.eps, k)
  const uEps = rng.next()
  const uAct = rng.next()
  const uTie = drawRng(seed, AGENT_LANES.tie, k).next()
  const legal = legalA2(a1) as readonly A2[]
  const triggered = uEps < AGENT_EPS
  const greedy = chooseGreedy(base, uTie)
  const played = triggered ? legal[Math.min(legal.length - 1, Math.floor(uAct * legal.length))]! : greedy.action
  const { explore } = exploration(base, uTie, played)
  return {
    agent: 'eps',
    k,
    c2,
    a1,
    method: posterior.method,
    valueMethod: posterior.method,
    entries: base.map((e) => ({ action: e.action, value: e.value, bonus: null, total: null })),
    played,
    tie: !triggered && greedy.tie,
    explore,
    // Not triggered on a tied B: the action is a coin flip between equal values, so « greater value » would be false (WR-B04).
    reason: !triggered ? (greedy.tie ? 'tie' : 'eps.exploit') : explore ? 'eps.explore' : 'eps.drawn',
    draw: { kind: 'eps', uEps, uAct },
  }
}

/**
 * The Thompson agent: one joint draw of (theta, phi) from its posterior per hand, on its own stream
 * `drawRng(seed, AGENT_LANES.ts, k)`, then the action of greatest value under that draw as if it were true. The displayed
 * values are the values at the draw, and the draw itself is kept for the panel; it comes from the agent's posterior, never
 * from the hidden card.
 */
function tsStep(input: StepInput): AgentDecision {
  const { k, seed, c2, a1, posterior } = input
  const draw = posterior.sampleJoint(drawRng(seed, AGENT_LANES.ts, k))
  const values = (legalA2(a1) as readonly A2[]).map((action) => ({ action, value: valueOf(c2, a1, action, draw.theta, draw.phi) }))
  const uTie = drawRng(seed, AGENT_LANES.tie, k).next()
  const choice = chooseGreedy(values, uTie)
  const { explore } = exploration(predictiveValues(posterior.moments, c2, a1), uTie, choice.action)
  return {
    agent: 'ts',
    k,
    c2,
    a1,
    method: posterior.method,
    valueMethod: posterior.method,
    entries: values.map((e) => ({ action: e.action, value: e.value, bonus: null, total: null })),
    played: choice.action,
    tie: choice.tie,
    explore,
    reason: choice.tie && !explore ? 'tie' : 'ts',
    draw: { kind: 'ts', theta: draw.theta, phi: draw.phi },
  }
}

/**
 * The decision of agent `agent` on the hand `input.k`. `plugin` plays the argmax of P and `bayes` the argmax of B, both
 * with the common tie rule; `eps`, `ts` and `voi` explore, each on its own stream, and share the exploration flag.
 */
export function agentStep(agent: AgentId, input: StepInput): AgentDecision {
  if (agent === 'voi') return voiStep(input)
  if (agent === 'eps') return epsStep(input)
  if (agent === 'ts') return tsStep(input)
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
    valueMethod: posterior.method,
    entries: values.map((e) => ({ action: e.action, value: e.value, bonus: null, total: null })),
    played: choice.action,
    tie: choice.tie,
    explore: null,
    reason: choice.tie ? 'tie' : agent,
    draw: null,
  }
}
