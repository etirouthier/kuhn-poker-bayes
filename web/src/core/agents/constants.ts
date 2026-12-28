/**
 * Constants of the five learning agents and of the average over many P1s (phase 5). Each one cites the row of
 * 05-RESEARCH « Decisions for the planner » or the locked decision it comes from. Pure module: no clock, no
 * random, no browser API, no import.
 */

/**
 * The five agents, in the fixed display order (D-11, D-12): plug-in greedy, predictive greedy (« bayesien »),
 * epsilon-greedy, Thompson, value of information. Never sorted by gain or by regret. The identifiers name the
 * `agents.a.{id}.*` keys and the `ag-*-{id}` test ids of the whole phase.
 */
export const AGENT_IDS = ['plugin', 'bayes', 'eps', 'ts', 'voi'] as const

/** One of the five agents. */
export type AgentId = (typeof AGENT_IDS)[number]

/** Greedy rule that epsilon-greedy and the exploration count refer to: the predictive one (B). 05-RESEARCH `AGENT_BASE_GREEDY`. */
export const AGENT_BASE_GREEDY = 'bayes' as const satisfies AgentId

/** Exploration probability of the epsilon-greedy agent, fixed and displayed (D-12). 05-RESEARCH `AGENT_EPS`: 0.1, 7.9 to 8.1 exploration moves per 150 hands (7.5 expected). */
export const AGENT_EPS = 0.1

/** Horizons offered to the value-of-information agent, in hands (D-13). 05-RESEARCH `VOI_HORIZONS`: 10, 50, 200. */
export const VOI_HORIZONS = [10, 50, 200] as const

/** One horizon of the value-of-information agent. */
export type VoiHorizon = (typeof VOI_HORIZONS)[number]

/** Default horizon: the median value (05-RESEARCH `VOI_HORIZONS`, 05-UI-SPEC). */
export const VOI_DEFAULT_HORIZON: VoiHorizon = 50

/**
 * Largest number of aggregated posterior states for which the information bonus is computed exactly; above it the
 * draws are reweighted and the figure is marked « par tirages ». 05-RESEARCH `VOI_DEF`: exact cost 3 to 25 ms per
 * context up to 60 000 states, 100 to 226 ms at 265 000 to 710 000 states.
 */
export const VOI_EXACT_STATES = 60_000

/** Draws of the sampled information bonus. 05-RESEARCH `VOI_DEF`: 0.4 to 0.7 ms per set of draws. */
export const VOI_DRAWS = 4000

/**
 * Two values within this distance are equal (a tie is broken by a uniform draw common to all agents, never by the
 * order of the actions). 05-RESEARCH « Règle d'égalité » and `Égalité`: (D, bet) is an exact tie under the `spec` prior at hand 0.
 */
export const TIE_EPS = 1e-12

/**
 * Random lanes of `drawRng(seed, lane, k)`, one stream per kind of draw so that no agent changes another one's draws.
 * Lanes 0 to 8 are taken by the posterior engine (Gibbs 0 to 3, values 4 to 7, exact 8); 20 to 23 are reserved.
 * 05-RESEARCH `AGENT_STREAMS`.
 */
export const AGENT_LANES = { tie: 16, eps: 17, ts: 18, voi: 19 } as const

/** Number of P1s drawn for the average (D-09, amended 2026-12-28: 30). 05-RESEARCH `AVG_J1_COUNT`: half-width of the gain interval about 6 to 8, cost about 17 ms x hands per P1. */
export const AVG_J1_COUNT = 30

/** Most hands the average covers (D-09, amended): 30 P1s x 200 hands take about 100 s; beyond, the wait exceeds 2 minutes. 05-RESEARCH `AVG_MAX_HANDS` and Q3. */
export const AVG_MAX_HANDS = 200

/** Light Gibbs engine of the average: 4 chains of 300 sweeps, 100 of them warm-up. 05-RESEARCH `AVG_BATCH`. */
export const AVG_GIBBS = { chains: 4, iters: 300, burn: 100 } as const

/** Percentiles of the spread band between P1s (D-10, locked): 5 and 95, linear interpolation (type 7). 05-RESEARCH `AVG_PERCENTILES`. */
export const AVG_PERCENTILES = [0.05, 0.95] as const
