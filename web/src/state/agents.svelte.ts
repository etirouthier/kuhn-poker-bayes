/**
 * Les cinq agents face au meme J1 (phase 5, LIVE-07, LIVE-09) : a chaque main que l'apprenant termine a l'etape 2, chacun joue
 * la MEME donne (meme script du flux `play`, memes nombres aleatoires communs) avec sa propre action (D-02).
 *
 * Depart (D-01, D-03). Les comptes de depart de chaque agent sont ceux du posterior de l'etape 1 a la position gelee du lecteur,
 * copies de facon synchrone dans l'ecouteur `hand(deal)` de la premiere main, quand la partie est deja verrouillee : la position
 * ne bouge plus, aucun calcul differe ne relit rien. Chaque agent n'ajoute ensuite que SES observations : une carte de J1 reste
 * cachee pour lui s'il se couche. Les tableaux de comptes ne sont jamais mutes (`addCounts` en renvoie un neuf).
 *
 * Fuite (D-03, D-06 amende, T-05-16, T-05-17). Le store ne lit ni la carte cachee ni la vraie CPD : `liveplay` lui passe
 * une fonction `resolve(a2)` qui rend la main observee et le gain. Seul le regret qui depend de la vraie CPD lit `revealedJ1()`, donc
 * apres « Reveler J1 ». Avant la revelation, aucun acces ne rend une action, une valeur, un gain ou un regret d'agent : ils rendent `null`.
 *
 * Hasard et ordre. Le hasard de chaque agent vient de `drawRng(graine, voie, k)` (`core/agents/step.ts`) : il ne depend ni de l'ordre
 * de calcul ni de l'horizon, donc rejouer un agent redonne exactement ses tirages.
 */
import { AGENT_IDS, VOI_DEFAULT_HORIZON, type AgentId, type VoiHorizon } from '../core/agents/constants'
import { agentPosterior, type AgentPosterior } from '../core/agents/moments'
import { agentStep, type AgentDecision } from '../core/agents/step'
import { PATTERN_SLOTS, countPatterns, type PatternCounts } from '../core/learn/patterns'
import type { PriorId } from '../core/posterior/priors'
import { addCounts, toEstHand, type ObservedHand } from '../core/posterior/stats'
import { countsAt, live } from './live.svelte'
import { onStageTwo, type StageTwoDeal } from './liveplay.svelte'

/** Une decision d'un agent sur une main, avec la main qu'il a observee et son gain net (de J2). */
export type AgentHandRecord = AgentDecision & { observed: ObservedHand; gain: number }

/** Fonction de decision : `agentStep` en production, injectable pour le test (une panne simulee d'un agent). */
export type AgentStepFn = typeof agentStep

/** Les series cochables des graphiques : l'apprenant, les cinq agents et l'oracle. */
export type SeriesId = 'you' | AgentId | 'oracle'

const zeros = (): PatternCounts => new Array<number>(PATTERN_SLOTS).fill(0)

const defaults = () => ({
  /** Main choisie par le curseur (de 1 au nombre de mains jouees) ; `null` : la derniere main calculee. */
  cursor: null as number | null,
  horizon: VOI_DEFAULT_HORIZON as VoiHorizon,
  series: { you: true, plugin: true, bayes: true, eps: true, ts: true, voi: true, oracle: false } as Record<SeriesId, boolean>,
  /** Nombre de mains jouees par les cinq agents (celles que tous ont finies). */
  computed: 0,
  busy: false,
  /** Agents arretes sur une erreur : `k` est le numero de la main (de 1), `kind` la nature de l'erreur. */
  errors: {} as Partial<Record<AgentId, { k: number; kind: string }>>,
})

export const agents = $state(defaults())

/** Zone de statut des agents (annonces polies) : une seule, rendue par la section. */
export const agentsStatus = $state({ text: '' })

// ---- Donnees hors reactivite profonde ----

const emptyRecords = (): Record<AgentId, AgentHandRecord[]> => Object.fromEntries(AGENT_IDS.map((a) => [a, [] as AgentHandRecord[]])) as Record<AgentId, AgentHandRecord[]>

let records = $state.raw<Record<AgentId, AgentHandRecord[]>>(emptyRecords())
/** Les mains terminees de la partie, dans l'ordre ; `deals[i].k === i`. */
let deals: StageTwoDeal[] = []
/** Reglages et comptes de depart, copies a la premiere main (la partie est alors verrouillee). */
let game: { seed: number; prior: PriorId; start: PatternCounts } | null = null
const agentCounts = (): Record<AgentId, PatternCounts> => Object.fromEntries(AGENT_IDS.map((a) => [a, zeros()])) as Record<AgentId, PatternCounts>
let counts = agentCounts()
let step: AgentStepFn = agentStep

/** Posteriors deja construits, par (prior, graine, comptes) : deux agents aux memes comptes en partagent un. */
const memo = new Map<string, AgentPosterior>()
const MEMO_MAX = 48

function posteriorFor(c: PatternCounts, prior: PriorId, seed: number): AgentPosterior {
  const key = `${prior}|${seed}|${c.join(',')}`
  const hit = memo.get(key)
  if (hit !== undefined) return hit
  const built = agentPosterior(c, prior, seed)
  if (memo.size >= MEMO_MAX) memo.delete(memo.keys().next().value!)
  memo.set(key, built)
  return built
}

/** Joue la main `deal` pour un agent : sa decision `agentStep(agent, entree)` depuis ses comptes, puis ce qu'il observe, puis ses nouveaux comptes. */
function playHand(agent: AgentId, deal: StageTwoDeal): void {
  const g = game!
  const posterior = posteriorFor(counts[agent], g.prior, g.seed)
  const decision = step(agent, {
    k: deal.k,
    seed: g.seed,
    c2: deal.c2,
    a1: deal.a1,
    counts: counts[agent],
    prior: g.prior,
    posterior,
    horizon: agents.horizon,
  })
  const { observed, gain } = deal.resolve(decision.played)
  counts[agent] = addCounts(counts[agent], countPatterns([toEstHand(observed)]))
  records[agent].push({ ...decision, observed, gain })
}

function reset(): void {
  records = emptyRecords()
  deals = []
  game = null
  counts = agentCounts()
  memo.clear()
  agents.cursor = null
  agents.computed = 0
  agents.busy = false
  agents.errors = {}
}

onStageTwo({
  hand(deal) {
    if (game === null) {
      // Premiere main : la partie est verrouillee, la position du lecteur est figee ; on copie le depart tout de suite.
      game = { seed: live.seed, prior: live.prior, start: [...countsAt(live.position)] }
      for (const a of AGENT_IDS) counts[a] = [...game.start]
    }
    deals.push(deal)
    for (const a of AGENT_IDS) playHand(a, deal)
    agents.computed = deals.length
  },
  reset,
})

/** Comptes de l'etape 1 copies au depart de la partie (publics : ceux du lecteur) ; `null` tant qu'aucune main n'est jouee. */
export function agentStartCounts(): PatternCounts | null {
  return game === null ? null : [...game.start]
}

/**
 * Les decisions des agents a la main `k` (de 1), ou `null` avant « Reveler J1 » (D-06 amende, T-05-16) et hors des mains jouees.
 * Un agent absent n'a pas encore calcule cette main (retard) ou s'est arrete sur une erreur.
 */
export function agentRecords(k: number): Partial<Record<AgentId, AgentHandRecord>> | null {
  if (!live.revealed || !Number.isInteger(k) || k < 1) return null
  const out: Partial<Record<AgentId, AgentHandRecord>> = {}
  for (const a of AGENT_IDS) {
    const r = records[a][k - 1]
    if (r !== undefined) out[a] = r
  }
  return Object.keys(out).length === 0 ? null : out
}

/** Remet le store a son etat d'ouverture (tests) ; `step` remplace la decision jusqu'au prochain appel. */
export function resetAgents(options: { step?: AgentStepFn } = {}): void {
  step = options.step ?? agentStep
  reset()
  Object.assign(agents, defaults())
  agentsStatus.text = ''
}
