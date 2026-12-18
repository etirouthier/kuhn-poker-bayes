/**
 * Store du module 3 (Apprentissage en ligne) : l'etat propre de l'experience, jamais partage avec les modules 1 et 2.
 * Ce module n'importe ni le store du scenario, ni celui de l'estimation, ni celui du match : changer la graine ou le
 * prior ici ne touche ni l'historique de la phase 3 ni le match, et inversement (04-UI-SPEC, « Etat propre au module »).
 *
 * Etat : graine, prior choisi, position du lecteur de l'etape 1 (0 a LIVE_OBS_MAX), calcul en cours, verrou de la partie.
 * Tout ce qui est aleatoire est une fonction pure de la graine (`core/posterior/session.ts`) : le meme J1 et les memes
 * mains pour tout prior (LIVE-02). Les mains et les comptes cumules (k = 0 a 500) se calculent une fois par graine.
 *
 * Resultats par position : un `Map` ordinaire, hors reactivite (04-RESEARCH, Anti-Patterns), rempli dans l'ordre par
 * `requestPosition`. La methode (exact, Gibbs) est une propriete du resultat de chaque position, jamais de celle
 * affichee. La reactivite vient de `live.computed` (derniere position calculee) et de `epoch` (cache vide).
 * La vraie CPD de J1 (`liveTrueJ1`) n'est lue par aucun composant avant la revelation (D-11, LIVE-01).
 */
import { untrack } from 'svelte'
import { NASH_P2, type P1Cpd } from '../core/kuhn/network'
import { PATTERN_SLOTS, countPatterns, type PatternCounts } from '../core/learn/patterns'
import { toNumberCpd } from '../core/match/script'
import { DIAG_MAX, LIVE_OBS_MAX, type Method } from '../core/posterior/constants'
import { PosteriorError } from '../core/posterior/error'
import { learningStates, type LearnState } from '../core/posterior/learning'
import { posteriorAt, type PosteriorResult } from '../core/posterior/posterior'
import { PRIOR_IDS, type PriorId } from '../core/posterior/priors'
import { truthOf } from '../core/posterior/reveal'
import { drawJ1, observe, stageOneScripts } from '../core/posterior/session'
import { addCounts, toEstHand, type ObservedHand } from '../core/posterior/stats'
import type { ParamName } from '../core/match/prepared'
import { DEFAULT_SEED, SEED_MAX } from '../core/rng'
import { formatCount, formatFloat } from '../ui/format'
import { BATCH_BUDGET_MS, browserBatchIo, runBatches, type BatchIo } from './batches'
import { locale, t } from './locale.svelte'
import { createPlayer } from './player.svelte'

/** Moteur du posterior : injectable pour le test, `posteriorAt` en production. */
export type PosteriorEngine = (counts: PatternCounts, prior: PriorId, seed: number) => PosteriorResult

/** Fabrique de l'executeur par lots : le navigateur par defaut, un executeur de test commande a la main sinon. */
export type BatchIoFactory = (isCancelled: () => boolean, onProgress: (done: number, total: number) => void) => BatchIo

export type LiveError = { k: number; kind: 'impossible' | 'bug' }

const defaults = () => ({
  seed: DEFAULT_SEED,
  prior: 'spec' as PriorId,
  /** Derniere position dont le posterior est dans le cache : les positions 0 a `computed` sont toutes calculees. */
  computed: 0,
  busy: false,
  /** Position visee par le calcul en cours (0 au repos) : le texte `live.busy` la nomme. */
  target: 0,
  progress: { done: 0, total: 0 },
  stopped: false,
  error: null as LiveError | null,
  locked: false,
  revealed: false,
})

/**
 * Lecteur de l'etape 1 : une etape par main, de 0 (le prior seul) a LIVE_OBS_MAX. Au niveau du module : la langue ne le
 * recree pas. Sa porte est branchee sur le cache : une position n'est prete que si le calcul l'a produite pour le prior et
 * la graine courants ; la demander lance (ou prolonge) le calcul ; la partie verrouillee fige le lecteur.
 */
export const livePlayer = createPlayer(() => LIVE_OBS_MAX + 1, undefined, {
  ready: (k) => k <= live.computed,
  request: (k) => void requestPosition(k),
  frozen: () => live.locked,
})

/**
 * Etat du module. `position` est celle du lecteur (une seule source) : un acces en lecture, jamais ecrit ici.
 * `locked` s'ecrit par `lockLive` / `unlockLive`, `revealed` par `revealLive` (a sens unique : seule une nouvelle graine le
 * remet a false, ni le prior ni le redemarrage de la partie).
 */
export const live = $state({
  ...defaults(),
  get position(): number {
    return livePlayer.step
  },
})

/** Zone de statut du module (annonces polies de la section) : une seule, rendue par Live.svelte. */
export const liveStatus = $state({ text: '' })

export function announceLive(text: string): void {
  liveStatus.text = text
}

// ---- Donnees de la graine : J1, mains observees, comptes cumules ----

type SeedData = { seed: number; j1: P1Cpd<number>; observed: ObservedHand[]; counts: PatternCounts[] }

let seedData: SeedData | null = null

/** J1, les LIVE_OBS_MAX mains jouees contre Nash et les comptes cumules (indice k = apres k mains), une fois par graine. */
function dataFor(seed: number): SeedData {
  if (seedData !== null && seedData.seed === seed) return seedData
  const j1 = drawJ1(seed)
  const p2 = toNumberCpd(NASH_P2)
  const observed = stageOneScripts(seed, LIVE_OBS_MAX).map((s) => observe(j1, p2, s).observed)
  const counts: PatternCounts[] = [new Array<number>(PATTERN_SLOTS).fill(0)]
  for (const hand of observed) counts.push(addCounts(counts.at(-1)!, countPatterns([toEstHand(hand)])))
  seedData = { seed, j1, observed, counts }
  return seedData
}

function assertPosition(k: number, label: string): void {
  if (!Number.isInteger(k) || k < 0 || k > LIVE_OBS_MAX) {
    throw new RangeError(`${label} : position entiere de 0 a ${LIVE_OBS_MAX} attendue, recu ${k}`)
  }
}

/** Main `k` de l'etape 1, numerotee a partir de 1 ; `null` a la position 0 (aucune main). Une main cachee n'a pas de `c1`. */
export function observedAt(k: number): ObservedHand | null {
  assertPosition(k, 'observedAt')
  return k === 0 ? null : dataFor(live.seed).observed[k - 1]!
}

/** Comptes cumules apres `k` mains (k = 0 a LIVE_OBS_MAX) : les 60 cases de motifs, tout ce que le moteur lit. */
export function countsAt(k: number): PatternCounts {
  assertPosition(k, 'countsAt')
  return k === 0 ? new Array<number>(PATTERN_SLOTS).fill(0) : dataFor(live.seed).counts[k]!
}

/** Etat d'apprentissage des six parametres apres `k` mains (LIVE-10), lu sur les comptes. */
export function learningAt(k: number): Record<ParamName, LearnState> {
  return learningStates(countsAt(k))
}

/**
 * Vraie CPD de J1 pour la graine courante. Non reactive : aucun composant ne l'appelle avant la revelation (D-11),
 * et changer le prior ne la change pas (LIVE-02).
 */
export function liveTrueJ1(): P1Cpd<number> {
  return dataFor(untrack(() => live.seed)).j1
}

/**
 * Vraie CPD de J1 seulement apres la revelation, `null` avant (T-04-28) : le seul chemin par lequel un composant lit la
 * verite. Reactive sur `live.revealed` et `live.seed` ; une nouvelle graine remet `revealed` a false, donc la valeur change.
 */
export function revealedJ1(): P1Cpd<number> | null {
  return live.revealed ? dataFor(live.seed).j1 : null
}

/** Vraie valeur d'un parametre apres la revelation, `null` avant. */
export function revealedTruth(param: ParamName): number | null {
  const j1 = revealedJ1()
  return j1 === null ? null : truthOf(j1, param)
}

/**
 * Revele J1 (D-14) : sans confirmation, a sens unique. Sans effet si J1 est deja revele ; ne bloque ni le lecteur ni la partie
 * (l'apprenant peut continuer l'etape 1 ou jouer l'etape 2 sur la meme graine).
 */
export function revealLive(): void {
  if (live.revealed) return
  live.revealed = true
  announceLive(t('live.reveal.done'))
}

// ---- Resultats par position ----

const cache = new Map<number, PosteriorResult>()
/** Augmente a chaque vidage du cache (prior, graine) : fait relire `posteriorAtPosition`. */
let epoch = $state(0)

let engine: PosteriorEngine = posteriorAt
let ioFactory: BatchIoFactory = (isCancelled, onProgress) => browserBatchIo(isCancelled, onProgress)

/** Posterior a la position `k` s'il est calcule pour le prior et la graine courants ; `null` sinon (jamais un autre). */
export function posteriorAtPosition(k: number): PosteriorResult | null {
  assertPosition(k, 'posteriorAtPosition')
  void epoch
  void live.computed
  return cache.get(k) ?? null
}

/** Premiere position calculee en Gibbs pour la situation courante ; `null` tant que tout est exact. Non reactive : lue par `switchPosition`. */
let switchAt: number | null = null
/** Vrai une fois la bascule annoncee pour la situation courante (graine, prior) : revenir en arriere ne la reannonce pas. */
let switchAnnounced = false

/** Calcule et range la position `k` ; sans effet si la situation (prior, graine) a change depuis le lancement du calcul. */
function computeOne(k: number, gen: number): void {
  if (gen !== generation) return
  const result = engine(countsAt(k), live.prior, live.seed)
  cache.set(k, result)
  // Les positions se calculent dans l'ordre : la premiere en Gibbs est la bascule (la methode ne depend que des comptes).
  if (switchAt === null && result.method === 'gibbs') switchAt = k
  live.computed = k
}

/** Un point de la bande d'un parametre : la moyenne et l'intervalle du posterior a la main `k`, avec la methode de ce calcul. */
export type BandPoint = { k: number; method: Method; mean: number; lo: number; hi: number; width: number }

/**
 * Serie de la bande d'un parametre : un point par position calculee de 0 a `upTo` (jamais au-dela de la derniere calculee).
 * Les nombres sont ceux du moteur, avec la methode propre a chaque position (D-10).
 */
export function bandSeries(param: ParamName, upTo: number): BandPoint[] {
  assertPosition(upTo, 'bandSeries')
  void epoch
  void live.computed
  const out: BandPoint[] = []
  for (let k = 0; k <= upTo; k++) {
    const result = cache.get(k)
    if (result === undefined) break
    const p = result.params[param]
    out.push({ k, method: result.method, mean: p.mean, lo: p.lo, hi: p.hi, width: p.width })
  }
  return out
}

/** Premiere position calculee en Gibbs (la bascule exact -> Gibbs), `null` tant qu'aucune n'a eu lieu dans les mains calculees. */
export function switchPosition(): number | null {
  void epoch
  void live.computed
  return switchAt
}

/**
 * Annonce la bascule exact -> Gibbs, une seule fois par situation (graine, prior), quand la position AFFICHEE la franchit :
 * la franchir en lecture, par un saut ou en revenant puis en repartant n'annonce rien de plus. Appelee quand le calcul
 * s'arrete et par le panneau de methode a chaque changement de position affichee.
 */
export function noteShownPosition(k: number): void {
  if (switchAnnounced || switchAt === null || k < switchAt) return
  switchAnnounced = true
  announceLive(t('live.switch.announce', { k: formatCount(switchAt, locale.lang) }))
}

/** Seuil du diagnostic de Gibbs (`DIAG_MAX`) en texte, a deux decimales dans la langue : le composant ne formate aucun flottant. */
export function diagThresholdText(lang: string): string {
  return formatFloat(DIAG_MAX, 2, lang)
}

// ---- Calcul par lots ----

/**
 * Jeton de situation : augmente a chaque changement de graine ou de prior et a chaque remise a zero. Un calcul garde celui de
 * son lancement et ne range ni n'annonce rien si le jeton a change (T-04-18) : aucun lot d'un autre prior ou d'une autre
 * graine n'entre jamais dans le cache.
 */
let generation = 0
let cancelRequested = false
let runTarget = 0
let runBase = 0
let running: Promise<void> | null = null

/** Position gardee a l'affichage : la position du lecteur, jamais au-dela de la derniere calculee. */
function keptPosition(): number {
  return Math.min(livePlayer.step, live.computed)
}

function fail(error: unknown): void {
  const kind = error instanceof PosteriorError && error.kind === 'impossible' ? 'impossible' : 'bug'
  const k = keptPosition()
  live.error = { k, kind }
  announceLive(
    kind === 'impossible'
      ? `${t('bayes.impossible.title')}. ${t('live.err.impossible')}`
      : t('live.err.compute', { k: formatCount(k, locale.lang) }),
  )
}

async function drive(): Promise<void> {
  const gen = generation
  const stale = (): boolean => gen !== generation
  live.busy = true
  live.stopped = false
  live.error = null
  cancelRequested = false
  runBase = live.computed
  live.target = runTarget
  live.progress = { done: 0, total: runTarget - runBase }
  const io = ioFactory(
    () => stale() || cancelRequested,
    () => {
      if (!stale()) live.progress = { done: live.computed - runBase, total: runTarget - runBase }
    },
  )
  let cancelled = false
  let failure: { error: unknown } | null = null
  try {
    while (!cancelled && !stale() && live.computed < runTarget) {
      const from = live.computed + 1
      const result = await runBatches(runTarget - live.computed, (i) => computeOne(from + i, gen), io, BATCH_BUDGET_MS)
      cancelled = result.cancelled
    }
  } catch (error) {
    failure = { error }
  }
  // Un autre prior ou une autre graine a pris la main : l'etat appartient au nouveau calcul, celui-ci se tait.
  if (stale()) return
  live.progress = { done: live.computed - runBase, total: runTarget - runBase }
  live.busy = false
  live.target = 0
  // La cible est consommee : un calcul arrete ne reprend pas tout seul au prochain pas.
  runTarget = 0
  running = null
  // Le lecteur se place sur la derniere main calculee (calcul termine, arrete ou en erreur), puis on annonce. Une partie
  // commencee (verrou) fige la position : le lecteur ne bouge pas, le calcul abandonne a la premiere decision se tait.
  // Un calcul arrete ou en erreur coupe aussi la lecture automatique : sinon `tick` le relancerait au delai suivant (WR-B01).
  if (cancelled || failure !== null) livePlayer.pause()
  if (!live.locked) livePlayer.settle()
  if (failure === null) noteShownPosition(livePlayer.step)
  if (failure !== null) fail(failure.error)
  else if (cancelled && !live.locked) {
    live.stopped = true
    announceLive(t('live.obs.stopped', { k: formatCount(keptPosition(), locale.lang) }))
  }
}

/**
 * Calcule, dans l'ordre, les positions manquantes jusqu'a `k` (un pas = une position). Une seule execution a la fois :
 * une cible plus loin la prolonge. Rend une promesse qui ne rejette jamais (l'erreur du moteur est dans `live.error`).
 */
export function requestPosition(k: number): Promise<void> {
  assertPosition(k, 'requestPosition')
  if (k <= live.computed) return running ?? Promise.resolve()
  runTarget = Math.max(runTarget, k)
  if (running === null) running = drive()
  else {
    live.target = runTarget
    live.progress = { done: live.progress.done, total: runTarget - runBase }
  }
  return running
}

/** Arrete le calcul en cours : la position affichee reste a la derniere main calculee, et la lecture automatique s'arrete. */
export function cancelLiveCompute(): void {
  if (running === null) return
  cancelRequested = true
  livePlayer.pause()
}

// ---- Reglages : graine, prior ----

function situationKey(): string {
  return `${live.seed}|${live.prior}`
}

/** Vide le cache, revient a la main 0 et calcule le prior seul (immediat). */
function restart(change: { seed?: number; prior?: PriorId }, message: string): void {
  generation += 1
  cancelRequested = false
  running = null
  runTarget = 0
  if (change.seed !== undefined) {
    live.seed = change.seed
    // Un autre J1 : la verite revelee etait celle de l'ancien, elle tombe (D-14). Un autre prior ne touche pas a J1.
    live.revealed = false
  }
  if (change.prior !== undefined) live.prior = change.prior
  cache.clear()
  switchAt = null
  switchAnnounced = false
  epoch += 1
  live.computed = 0
  live.busy = false
  live.target = 0
  live.stopped = false
  live.error = null
  live.progress = { done: 0, total: 0 }
  computeOne(0, generation)
  livePlayer.syncSituation(situationKey())
  announceLive(message)
}

/** Choisit le prior : meme J1, memes mains, retour a la main 0. `false` si verrouille ; hors liste : RangeError, rien d'ecrit. */
export function setLivePrior(id: PriorId): boolean {
  if (!(PRIOR_IDS as readonly string[]).includes(id)) {
    throw new RangeError(`setLivePrior : prior ${String(id)} absent de ${PRIOR_IDS.join(', ')}`)
  }
  if (live.locked) return false
  if (id === live.prior) return true
  restart({ prior: id }, t('live.prior.changed', { prior: t(`live.prior.${id}`) }))
  return true
}

/** Change la graine : un autre J1 et d'autres mains, retour a la main 0. `false` si verrouille ; hors 0 a SEED_MAX : RangeError. */
export function setLiveSeed(seed: number): boolean {
  if (!Number.isInteger(seed) || seed < 0 || seed > SEED_MAX) {
    throw new RangeError(`setLiveSeed : entier de 0 a ${SEED_MAX} attendu, recu ${seed}`)
  }
  if (live.locked) return false
  if (seed === live.seed) return true
  restart({ seed }, t('live.seed.changed', { seed: formatCount(seed, locale.lang) }))
  return true
}

/**
 * Fige le lecteur et les reglages (D-19) : pose par la premiere decision de l'etape 2. Coupe une lecture en cours, annule le
 * calcul de l'etape 1 encore en attente et abandonne la cible du lecteur : le posterior de depart de la partie ne bouge plus.
 */
export function lockLive(): void {
  live.locked = true
  cancelLiveCompute()
  livePlayer.pause()
  livePlayer.abandonTarget()
}

export function unlockLive(): void {
  live.locked = false
}

/**
 * Remet le module a son etat d'ouverture (tests). Un calcul en cours est abandonne. `engine` et `io` remplacent le moteur et
 * l'executeur par lots jusqu'au prochain appel : sans option, le moteur et l'executeur du navigateur reviennent.
 */
export function resetLive(options: { engine?: PosteriorEngine; io?: BatchIoFactory } = {}): void {
  generation += 1
  cancelRequested = false
  running = null
  runTarget = 0
  engine = options.engine ?? posteriorAt
  ioFactory = options.io ?? ((isCancelled, onProgress) => browserBatchIo(isCancelled, onProgress))
  Object.assign(live, defaults())
  cache.clear()
  switchAt = null
  switchAnnounced = false
  seedData = null
  epoch += 1
  liveStatus.text = ''
  livePlayer.reset()
  livePlayer.setSpeed('normal')
  computeOne(0, generation)
  livePlayer.syncSituation(situationKey())
}

// Position 0 : le prior seul, calcule a l'ouverture (aucune main, aucun cout).
computeOne(0, generation)
livePlayer.syncSituation(situationKey())
