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
 * une fonction `resolve(a2)` qui rend la main observee et le gain. Seul le regret, qui depend de la vraie CPD, lit `revealedJ1()`,
 * donc apres « Reveler J1 ». Avant la revelation, aucun acces ne rend une action, une valeur, un gain, un regret ni un compte
 * d'exploration d'agent : ils rendent `null`.
 *
 * Calcul (D-02). Une file de mains, traitee par `runBatches` apres que `decide` a rendu la main : « Main suivante » n'attend jamais
 * les agents. Une etape est une main pour tous les agents qui en sont la ; un agent en retard (le VOI rejoue apres un changement
 * d'horizon) est rattrape main par main avant que les autres avancent. Une erreur arrete son agent seul. Un jeton (`gen`) fait taire
 * un calcul depasse par une remise a zero ou un changement d'horizon.
 *
 * Hasard. Le hasard de chaque agent vient de `drawRng(graine, voie, k)` (`core/agents/step.ts`) : il ne depend ni de l'ordre de
 * calcul ni de l'horizon, donc rejouer un agent redonne exactement ses tirages. `k` est l'indice de la main a partir de 0 ; les
 * numeros de main de l'interface (curseur, erreurs, series) partent de 1.
 */
import { createAverageRun, type AvgBase, type AvgResult } from '../core/agents/average'
import { AGENT_IDS, AVG_J1_COUNT, AVG_MAX_HANDS, VOI_DEFAULT_HORIZON, VOI_HORIZONS, type AgentId, type VoiHorizon } from '../core/agents/constants'
import { agentPosterior, type AgentPosterior } from '../core/agents/moments'
import { cumulativeRegret, oracleValue, regretOf } from '../core/agents/regret'
import { agentStep, type AgentDecision } from '../core/agents/step'
import { PATTERN_SLOTS, countPatterns, type PatternCounts } from '../core/learn/patterns'
import { PosteriorError } from '../core/posterior/error'
import type { PriorId } from '../core/posterior/priors'
import { addCounts, toEstHand, type ObservedHand } from '../core/posterior/stats'
import { formatCount } from '../ui/format'
import { browserBatchIo, runBatches, type BatchIo } from './batches'
import { countsAt, live, revealedJ1, type BatchIoFactory } from './live.svelte'
import { learnerContexts, onStageTwo, stageTwoDeals, type StageTwoDeal } from './liveplay.svelte'
import { locale, t } from './locale.svelte'

/** Une decision d'un agent sur une main, avec la main qu'il a observee et son gain net (de J2). */
export type AgentHandRecord = AgentDecision & { observed: ObservedHand; gain: number }

/** Fonction de decision : `agentStep` en production, injectable pour le test (une panne simulee d'un agent). */
export type AgentStepFn = typeof agentStep

/** Les series cochables des graphiques : l'apprenant, les cinq agents et l'oracle. */
export type SeriesId = 'you' | AgentId | 'oracle'

/** Grandeur affichee par la moyenne : le gain cumule ou le regret cumule. */
export type AvgMetric = 'gain' | 'regret'

/** Provenance d'une moyenne, gardee avec son resultat : tout ce que l'apprenant peut changer apres le calcul s'y compare a l'etat courant. */
export type AvgSetting = { n: number; hands: number; prior: PriorId; horizon: VoiHorizon; position: number; played: number }

const zeros = (): PatternCounts => new Array<number>(PATTERN_SLOTS).fill(0)

/** Etat de la moyenne sur de nombreux J1 (LIVE-09, D-09 amende) : au repos tant que l'apprenant ne la lance pas. */
const avgDefaults = () => ({
  status: 'idle' as 'idle' | 'running' | 'stopped' | 'done',
  /** Etapes faites (une main d'un J1 pour les cinq agents) et etapes prevues. */
  done: 0,
  total: 0,
  /** Agregat des J1 termines ; jamais un J1 a moitie joue. `null` avant le premier J1 termine. */
  result: null as AvgResult | null,
  setting: null as AvgSetting | null,
  /** Vrai quand l'apprenant a joue plus de `AVG_MAX_HANDS` mains : la moyenne porte sur les premieres. */
  capped: false,
  metric: 'gain' as AvgMetric,
  /** Nature de l'erreur qui a arrete le calcul (`PosteriorError.kind` ou `bug`), sinon `null`. */
  error: null as string | null,
})

const defaults = () => ({
  /** Main choisie par le curseur (de 1 au nombre de mains jouees) ; `null` : la derniere main calculee. */
  cursor: null as number | null,
  horizon: VOI_DEFAULT_HORIZON as VoiHorizon,
  series: { you: true, plugin: true, bayes: true, eps: true, ts: true, voi: true, oracle: false } as Record<SeriesId, boolean>,
  /** Nombre de mains que tous les agents encore actifs ont jouees. */
  computed: 0,
  /** Vrai tant qu'une file de mains est en cours de calcul. */
  busy: false,
  /** Agents arretes sur une erreur : `k` est le numero de la main (de 1), `kind` la nature de l'erreur. */
  errors: {} as Partial<Record<AgentId, { k: number; kind: string }>>,
  avg: avgDefaults(),
})

export const agents = $state(defaults())

/** Zone de statut des agents (annonces polies) : une seule, rendue par la section. */
export const agentsStatus = $state({ text: '' })

// ---- Donnees hors reactivite profonde ----

const perAgent = <T>(make: () => T): Record<AgentId, T> => Object.fromEntries(AGENT_IDS.map((a) => [a, make()])) as Record<AgentId, T>

/** Decisions de chaque agent, dans l'ordre des mains ; republiees (`$state.raw`) a chaque lot pour que la lecture reste reactive. */
let records = $state.raw<Record<AgentId, AgentHandRecord[]>>(perAgent(() => []))
/** Mains terminees de la partie, dans l'ordre ; `deals[i].k === i`. */
let deals: StageTwoDeal[] = []
/** Reglages et comptes de depart, copies a la premiere main (la partie est alors verrouillee). */
let game: { seed: number; prior: PriorId; start: PatternCounts } | null = null
/** Comptes de chaque agent apres les mains qu'il a jouees. */
let counts = perAgent(zeros)
/** Nombre de mains jouees par chaque agent (celles de `records[agent]`). */
let progress = perAgent(() => 0)
let step: AgentStepFn = agentStep
let ioFactory: BatchIoFactory = (isCancelled, onProgress) => browserBatchIo(isCancelled, onProgress)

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

const fmt = (n: number): string => formatCount(n, locale.lang)

// ---- Calcul d'une main ----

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
  progress[agent] += 1
}

/** Agents qui ont encore des mains a jouer (ni arretes sur une erreur, ni a jour). */
function lagging(): AgentId[] {
  return AGENT_IDS.filter((a) => agents.errors[a] === undefined && progress[a] < deals.length)
}

/** Nombre de mains que tous les agents encore actifs ont jouees ; si tous sont arretes, le plus avance. */
function computedNow(): number {
  const active = AGENT_IDS.filter((a) => agents.errors[a] === undefined)
  if (active.length === 0) return Math.max(...AGENT_IDS.map((a) => progress[a]))
  return Math.min(...active.map((a) => progress[a]))
}

/** Une etape de la file : la main la plus ancienne que des agents n'ont pas jouee, pour tous les agents qui en sont la. */
function stepOnce(): void {
  const behind = lagging()
  if (behind.length === 0) return
  const h = Math.min(...behind.map((a) => progress[a]))
  const deal = deals[h]!
  for (const a of behind) {
    if (progress[a] !== h) continue
    try {
      playHand(a, deal)
    } catch (error) {
      // Une erreur arrete cet agent seul ; rien n'a ete ajoute a son historique (l'ajout est la derniere instruction de `playHand`).
      agents.errors = { ...agents.errors, [a]: { k: h + 1, kind: error instanceof PosteriorError ? error.kind : 'bug' } }
    }
  }
}

// ---- File et annonces ----

let gen = 0
let running: { gen: number; promise: Promise<void>; done: () => void } | null = null
/** Quelle annonce est affichee : une annonce de retard n'est dite qu'une fois par periode de calcul, jamais une par nombre. */
let statusKind: 'busy' | 'lag' | 'horizon' | null = null

function refresh(): void {
  agents.computed = computedNow()
  records = { ...records }
}

/** Abandonne le calcul en cours (remise a zero, changement d'horizon) : ses lots suivants se taisent et ceux qui l'attendent reprennent. */
function abandon(): void {
  gen += 1
  running?.done()
  running = null
  agents.busy = false
}

/** Retard annonce une seule fois : `agents.busy` pour une main en attente, `agents.lag` des que deux le sont. */
function announcePending(): void {
  if (statusKind === 'horizon') return
  const pending = deals.length - computedNow()
  if (pending >= 2 && statusKind !== 'lag') {
    agentsStatus.text = t('agents.lag', { k: fmt(computedNow()), n: fmt(deals.length) })
    statusKind = 'lag'
  } else if (pending >= 1 && statusKind === null) {
    agentsStatus.text = t('agents.busy', { k: fmt(deals.length) })
    statusKind = 'busy'
  }
}

async function run(me: { gen: number; done: () => void }): Promise<void> {
  try {
    const io: BatchIo = ioFactory(
      () => me.gen !== gen,
      () => {
        if (me.gen === gen) refresh()
      },
    )
    // Rend la main avant le premier lot : `decide` et `nextHand` reviennent avant tout calcul d'agent.
    await io.yieldToUi()
    if (me.gen !== gen) return
    const behind = lagging()
    if (behind.length > 0) {
      const total = deals.length - Math.min(...behind.map((a) => progress[a]))
      await runBatches(total, stepOnce, io)
    }
  } finally {
    if (me.gen === gen) {
      running = null
      agents.busy = false
      refresh()
      if (statusKind === 'busy' || statusKind === 'lag') agentsStatus.text = ''
      statusKind = null
      // Des mains ont pu arriver pendant le dernier lot.
      schedule()
    }
    me.done()
  }
}

/** Lance la file si elle ne tourne pas et qu'il y a des mains a jouer. */
function schedule(): void {
  if (running !== null || lagging().length === 0) return
  let done!: () => void
  const promise = new Promise<void>((resolve) => {
    done = resolve
  })
  const me = { gen, promise, done }
  running = me
  agents.busy = true
  void run(me)
}

/** Attend que la file soit vide ; sans calcul en cours, rend tout de suite (le test et les e2e s'en servent). */
export async function agentsReady(): Promise<void> {
  while (running !== null) await running.promise
}

// ---- Moyenne sur de nombreux J1 (LIVE-09, D-09 amende) ----

/** Jeton de la moyenne : une remise a zero ou un arret le change, et le calcul depasse se tait. */
let avgGen = 0
let avgRunning: Promise<void> | null = null
/** Le run en cours (ses J1 termines se lisent par `result()`) ; `null` apres une remise a zero. */
let avgRun: ReturnType<typeof createAverageRun> | null = null
/** Nombre de J1 de la moyenne ; `AVG_J1_COUNT` en production, reduit seulement par les tests (`resetAgents({ avgJ1Count })`). */
let avgJ1Count: number = AVG_J1_COUNT

/**
 * Lance la moyenne des cinq agents sur `AVG_J1_COUNT` J1 tires de la loi de generation, avec le prior, la position de l'etape 1 et
 * l'horizon VOI courants, sur autant de mains d'etape 2 que l'apprenant en a jouees (au plus `AVG_MAX_HANDS`). Jamais lancee seule ;
 * refusee (rend `false`) sans main d'etape 2 ou si un calcul tourne deja. Les reglages sont lus une seule fois, ici : un
 * `setHorizon` pendant le calcul ne le change pas, il le marque seulement perime (`avgStale`).
 */
export function runAverage(): boolean {
  if (agents.avg.status === 'running') return false
  const played = stageTwoDeals().length
  if (played === 0) return false
  const hands = Math.min(played, AVG_MAX_HANDS)
  const base: AvgBase = { seed: live.seed, prior: live.prior, position: live.position, hands, horizon: agents.horizon, j1Count: avgJ1Count }
  const run = createAverageRun(base)
  const me = (avgGen += 1)
  agents.avg = {
    status: 'running',
    done: 0,
    total: run.total,
    result: null,
    setting: { n: avgJ1Count, hands, prior: base.prior, horizon: base.horizon, position: base.position, played },
    capped: played > AVG_MAX_HANDS,
    metric: agents.avg.metric,
    error: null,
  }
  avgRun = run
  const publish = (done: number): void => {
    agents.avg.done = done
    publishResult(run.result())
  }
  const io = ioFactory(
    () => me !== avgGen,
    (done) => {
      if (me === avgGen) publish(done)
    },
  )
  const promise: Promise<void> = runBatches(run.total, (i) => run.step(i), io)
    .then(({ done }) => {
      if (me !== avgGen) return
      publish(done)
      agents.avg.status = 'done'
    })
    .catch((error: unknown) => {
      if (me !== avgGen) return
      agents.avg.status = 'stopped'
      agents.avg.error = error instanceof PosteriorError ? error.kind : 'bug'
    })
    .finally(() => {
      if (avgRunning === promise) avgRunning = null
    })
  avgRunning = promise
  return true
}

/** Publie l'agregat quand un J1 de plus est termine ; tant qu'aucun ne l'est, `result` reste `null` (jamais une courbe vide). */
function publishResult(result: AvgResult): void {
  if (result.j1Done === 0) return
  if (agents.avg.result === null || agents.avg.result.j1Done !== result.j1Done) agents.avg.result = result
}

/**
 * Arrete la moyenne en cours : `stopped`, avec l'agregat des J1 TERMINES seulement (les donnees d'un J1 inacheve restent dans le
 * run, qui ne repart pas). Les etapes ne s'executent que par lots entiers, donc l'agregat lu ici est celui du dernier lot rendu.
 * Sans calcul en cours : sans effet.
 */
export function cancelAverage(): void {
  if (agents.avg.status !== 'running' || avgRun === null) return
  publishResult(avgRun.result())
  avgGen += 1
  avgRunning = null
  agents.avg.status = 'stopped'
}

/** Choisit la grandeur affichee par la moyenne ; une autre valeur : `RangeError`, rien d'ecrit. */
export function setAvgMetric(metric: AvgMetric): void {
  if (metric !== 'gain' && metric !== 'regret') throw new RangeError(`setAvgMetric : gain ou regret attendu, recu ${String(metric)}`)
  agents.avg.metric = metric
}

/**
 * Chaque entree de `setting` que l'apprenant peut changer apres le calcul, comparee a l'etat courant : mains jouees (`hands`), horizon
 * du VOI (`horizon`), prior (`prior`), position de l'etape 1 (`position`). Un drapeau vrai dit que la moyenne affichee ne correspond plus
 * a la partie ; elle n'est ni recalculee ni remplacee. Le prior et la position sont verrouilles pendant l'etape 2 (D-19 de la phase 4) :
 * leur comparaison est une garde. Sans moyenne, tout est faux.
 */
export function avgStale(): { hands: boolean; horizon: boolean; prior: boolean; position: boolean } {
  const setting = agents.avg.setting
  if (setting === null || agents.avg.result === null) return { hands: false, horizon: false, prior: false, position: false }
  return {
    hands: setting.played !== stageTwoDeals().length,
    horizon: setting.horizon !== agents.horizon,
    prior: setting.prior !== live.prior,
    position: setting.position !== live.position,
  }
}

/** Attend la fin de la moyenne en cours ; sans calcul, rend tout de suite (les tests et les e2e s'en servent). */
export async function averageReady(): Promise<void> {
  while (avgRunning !== null) await avgRunning
}

// ---- Ecouteur de la partie ----

function reset(): void {
  abandon()
  records = perAgent(() => [])
  deals = []
  game = null
  counts = perAgent(zeros)
  progress = perAgent(() => 0)
  memo.clear()
  statusKind = null
  agentsStatus.text = ''
  agents.cursor = null
  agents.computed = 0
  agents.errors = {}
  // « Recommencer la partie » efface la moyenne (D-09 amende) ; la grandeur affichee est un choix d'affichage, elle reste.
  avgGen += 1
  avgRunning = null
  avgRun = null
  agents.avg = { ...avgDefaults(), metric: agents.avg.metric }
}

/**
 * Consigne une panne de l'ecouteur (la main n'a pas pu etre prise en compte, ou la remise a zero a echoue) : les agents qui n'etaient
 * pas deja arretes s'arretent a cette main (`k` de 1), avec la nature de l'erreur. La partie de l'apprenant n'en est pas touchee ;
 * l'erreur n'est montree qu'apres « Reveler J1 », comme toute erreur d'agent.
 */
export function recordListenerFailure(error: unknown, deal: StageTwoDeal | null): void {
  const kind = error instanceof PosteriorError ? error.kind : 'bug'
  const k = (deal === null ? deals.length : deal.k) + 1
  const next = { ...agents.errors }
  for (const a of AGENT_IDS) if (next[a] === undefined) next[a] = { k, kind }
  agents.errors = next
}

onStageTwo({
  fail: recordListenerFailure,
  hand(deal) {
    if (game === null) {
      // Premiere main : la partie est verrouillee, la position du lecteur est figee ; on copie le depart tout de suite.
      game = { seed: live.seed, prior: live.prior, start: [...countsAt(live.position)] }
      for (const a of AGENT_IDS) counts[a] = [...game.start]
    }
    // Un store charge apres le debut de la partie (jamais en production) rattrape les mains deja terminees.
    if (deals.length === deal.k) deals.push(deal)
    else deals = [...stageTwoDeals()]
    agents.computed = computedNow()
    schedule()
    announcePending()
  },
  reset,
})

// ---- Reglages et curseur ----

/**
 * Change l'horizon de l'agent valeur de l'information : seul cet agent rejoue la partie depuis la premiere main, par la meme file.
 * Le rejeu complet (plutot qu'incremental) rend son historique identique, par construction, a celui d'une partie jouee des le
 * depart avec ce nouvel horizon ; les autres agents et les donnes ne changent pas.
 */
export function setHorizon(h: VoiHorizon): void {
  if (!(VOI_HORIZONS as readonly number[]).includes(h)) {
    throw new RangeError(`setHorizon : ${String(h)} absent de ${VOI_HORIZONS.join(', ')}`)
  }
  if (h === agents.horizon) return
  agents.horizon = h
  if (game === null || deals.length === 0) return
  abandon()
  records = { ...records, voi: [] }
  progress.voi = 0
  counts.voi = [...game.start]
  const { voi: _stopped, ...otherErrors } = agents.errors
  agents.errors = otherErrors
  agentsStatus.text = t('agents.horizon.changed', { h: fmt(h), k: fmt(deals.length) })
  statusKind = 'horizon'
  agents.computed = computedNow()
  schedule()
}

/** Choisit la main du curseur (de 1 au nombre de mains jouees) ou `null` : la derniere main calculee. Hors domaine : `RangeError`. */
export function setCursor(k: number | null): void {
  if (k !== null && (!Number.isInteger(k) || k < 1 || k > deals.length)) {
    throw new RangeError(`setCursor : ${String(k)} hors de 1..${deals.length}`)
  }
  agents.cursor = k
}

/** Main montree : celle du curseur, sinon la derniere main qu'un agent a calculee (0 tant qu'aucune). */
export function shownHand(): number {
  if (agents.cursor !== null) return agents.cursor
  return Math.max(...AGENT_IDS.map((a) => records[a].length))
}

/** Coche ou decoche une serie des graphiques ; les autres ne changent pas. */
export function toggleSeries(id: SeriesId): void {
  agents.series[id] = !agents.series[id]
}

// ---- Acces gardes par la revelation (D-06 amende, T-05-16) ----

/**
 * Les decisions des agents a la main `k` (de 1), ou `null` avant « Reveler J1 » et hors des mains jouees. Un agent absent n'a pas
 * encore calcule cette main (retard) ou s'est arrete sur une erreur.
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

/** Somme courante : l'entree `i` est la somme des `i + 1` premieres. */
function runningSum(xs: readonly number[]): number[] {
  const out: number[] = []
  let sum = 0
  for (const x of xs) {
    sum += x
    out.push(sum)
  }
  return out
}

/** Gains cumules entiers d'un agent main apres main ; `null` avant la revelation. */
export function agentGainSeries(agent: AgentId): number[] | null {
  if (!live.revealed) return null
  return runningSum(records[agent].map((r) => r.gain))
}

/** Regret cumule d'un agent sous la vraie CPD de J1 ; `null` tant que J1 n'est pas revele. */
export function regretSeries(agent: AgentId): number[] | null {
  const j1 = revealedJ1()
  if (j1 === null) return null
  return cumulativeRegret(records[agent].map((r) => regretOf(j1, r.c2, r.a1, r.played)))
}

/** Regret cumule de l'apprenant sur ses propres mains ; `null` tant que J1 n'est pas revele. */
export function learnerRegretSeries(): number[] | null {
  const j1 = revealedJ1()
  if (j1 === null) return null
  return cumulativeRegret(learnerContexts().map((c) => regretOf(j1, c.c2, c.a1, c.a2)))
}

/** Gain cumule moyen de l'oracle (la meilleure reponse au vrai J1) sur les donnes de l'apprenant ; `null` tant que J1 n'est pas revele. */
export function oracleGainSeries(): number[] | null {
  const j1 = revealedJ1()
  if (j1 === null) return null
  return runningSum(learnerContexts().map((c) => oracleValue(j1, c.c2, c.a1)))
}

/**
 * Nombre de coups d'exploration d'un agent sur ses `k` premieres mains (definition unique de `core/agents/step.ts`) ; `null` pour
 * les deux gloutons, qui n'ont pas de regle d'exploration, et avant la revelation (il decrirait des actions d'agent).
 */
export function exploreCount(agent: AgentId, k: number): number | null {
  if (!live.revealed || agent === 'plugin' || agent === 'bayes') return null
  return records[agent].slice(0, Math.max(0, k)).filter((r) => r.explore === true).length
}

/** Comptes de l'etape 1 copies au depart de la partie (publics : ceux du lecteur) ; `null` tant qu'aucune main n'est jouee. */
export function agentStartCounts(): PatternCounts | null {
  return game === null ? null : [...game.start]
}

/** Remet le store a son etat d'ouverture (tests) ; `io`, `step` et `avgJ1Count` remplacent l'executeur par lots, la decision et le nombre de J1 de la moyenne jusqu'au prochain appel. */
export function resetAgents(options: { io?: BatchIoFactory; step?: AgentStepFn; avgJ1Count?: number } = {}): void {
  ioFactory = options.io ?? ((isCancelled, onProgress) => browserBatchIo(isCancelled, onProgress))
  step = options.step ?? agentStep
  avgJ1Count = options.avgJ1Count ?? AVG_J1_COUNT
  reset()
  Object.assign(agents, defaults())
}
