/**
 * Partie de l'etape 2 du module 3 : l'apprenant joue J2, main apres main, contre le J1 cache de l'etape 1 (LIVE-05, D-12).
 *
 * Flux d'une main : la donne vient du flux `play` de la graine (jamais celui de l'etape 1) ; `openStageTwo` montre la carte de
 * J2 et l'action de J1 ; la valeur de chaque action legale se calcule hors du rendu par `actionValuesAt`, avec les comptes
 * du posterior de depart (la position du lecteur de l'etape 1, D-12) plus ceux des mains deja jouees ; `decide` joue la main
 * (J1 repond selon sa vraie CPD sur le script), range le gain de l'apprenant et celui de Nash sur la meme donne, et ajoute la
 * main observee aux comptes. Seuls des gains REALISES, entiers, sortent d'ici : aucune valeur sous la vraie CPD de J1 (Pitfall 8).
 *
 * Posterior de depart : tant qu'aucune decision n'est jouee (`play.started` faux), deplacer le lecteur, changer le prior ou
 * la graine recalcule les valeurs de la main en cours ; la premiere decision fige le lecteur et les reglages (`lockLive`).
 *
 * Calcul : une tache differee par minuteur (injectable pour le test), jamais pendant un rendu. Un jeton (`gen`) fait taire un
 * calcul depasse ; une erreur du moteur est rangee dans `play.error`, jamais rejetee. Les resultats et les gains vivent hors
 * reactivite profonde (`$state.raw`, republies a chaque changement) ; la cle de situation dit pour quelle donne, quel prior,
 * quelle graine et quelle position ils ont ete calcules : un resultat d'une autre situation n'est jamais rendu.
 * Aucun nombre maximal de mains (D-14, D-19) : les donnes se tirent par blocs de 100, sans fin.
 *
 * Prise des agents (phase 5, D-01, D-02) : `onStageTwo` inscrit un ecouteur que `decide` appelle a chaque main terminee, avec une
 * `StageTwoDeal` ; la partie est alors deja verrouillee (`lockLive`). La donne ne porte ni le script ni la carte de J1 : seul
 * `resolve(a2)`, qui ferme sur la vraie CPD ici, rend la main observee et le gain d'une action (T-05-17).
 */
import { untrack } from 'svelte'
import type { A1 } from '../core/kuhn/calculator'
import type { Card } from '../core/kuhn/network'
import type { A2 } from '../core/kuhn/payoff'
import { PATTERN_SLOTS, countPatterns, type PatternCounts } from '../core/learn/patterns'
import type { ParamName } from '../core/match/prepared'
import type { HandScript } from '../core/match/script'
import { cumulative } from '../core/match/stats'
import { actionValuesAt, type ActionValueEntry } from '../core/posterior/actionValue'
import { learningStates, type LearnState } from '../core/posterior/learning'
import { posteriorAt, type PosteriorResult } from '../core/posterior/posterior'
import { PARAM_IDS, type PriorId } from '../core/posterior/priors'
import { openStageTwo, resolveStageTwo, stageTwoScripts } from '../core/posterior/session'
import { addCounts, toEstHand, type ObservedHand } from '../core/posterior/stats'
import { formatCount } from '../ui/format'
import { announceLive, countsAt, live, liveStatus, liveTrueJ1, lockLive, unlockLive, type BandPoint } from './live.svelte'
import { locale, t } from './locale.svelte'

/** Planificateur d'une tache differee : le minuteur du navigateur par defaut, un appel immediat ou une file pour le test. */
export type Scheduler = (task: () => void) => void

/** Nombre de donnes tirees d'un coup : le flux a des prefixes stables, une partie plus longue en tire d'autres. */
const SCRIPT_BLOCK = 100

const defaultScheduler: Scheduler = (task) => void globalThis.setTimeout(task, 0)

/**
 * Une main terminee de l'etape 2, telle que la voient les agents (D-02) : la carte de J2 et l'action de J1 sont celles que J2 voit,
 * `k` est l'indice de la main a partir de 0 (cle de tous les flux aleatoires des agents). `resolve(a2)` joue l'action `a2` de J2
 * sur la meme donne : la main observee (sans carte de J1 hors abattage) et le gain net de J2. Ni script ni carte cachee n'en sortent.
 */
export type StageTwoDeal = {
  k: number
  c2: Card
  a1: A1
  resolve(a2: A2): { observed: ObservedHand; gain: number }
}

/**
 * Ecouteur de la partie : `hand` a chaque main terminee (partie verrouillee), `reset` a chaque remise a zero. Si l'un des deux
 * leve une exception, la partie de l'apprenant continue (D-02 : il n'attend jamais les agents, et ils ne le cassent pas) et `fail`,
 * s'il existe, recoit l'erreur et la donne (`null` pour une remise a zero) pour la consigner du cote de l'ecouteur.
 */
export type StageTwoListener = { hand(deal: StageTwoDeal): void; reset(): void; fail?(error: unknown, deal: StageTwoDeal | null): void }

const listeners = new Set<StageTwoListener>()

/** Appelle chaque ecouteur sans qu'aucun ne puisse interrompre la partie de l'apprenant ni les ecouteurs suivants. */
function notifyListeners(call: (listener: StageTwoListener) => void, deal: StageTwoDeal | null): void {
  for (const listener of [...listeners]) {
    try {
      call(listener)
    } catch (error) {
      try {
        listener.fail?.(error, deal)
      } catch {
        // Rien de plus a faire : la partie de l'apprenant continue.
      }
    }
  }
}

/** Inscrit un ecouteur de l'etape 2 ; rend la fonction qui le retire. */
export function onStageTwo(listener: StageTwoListener): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export type PlayCurrent = { c2: Card; a1: A1; legal: readonly A2[] }
export type PlayLast = { a2: A2; a3: 'suit' | 'couche' | null; j2: number; shownC1: Card | null }

const defaults = () => ({
  /** Numero de la main en cours, a partir de 1. */
  hand: 1,
  phase: 'deciding' as 'deciding' | 'done',
  current: null as PlayCurrent | null,
  last: null as PlayLast | null,
  /** Vrai tant qu'un calcul (valeurs de la main en cours) est en attente ou en cours. */
  busy: false,
  error: null as { hand: number } | null,
  /** Panne du seul remplissage des bandes (un point manquant) : le posterior de la prochaine main, lui, est affiche. */
  bandsError: null as { hand: number } | null,
  /** Vrai des la premiere decision : le lecteur et les reglages de l'etape 1 sont figes. */
  started: false,
  /** Numero de la donne (augmente a chaque distribution) : fait partie de la cle de situation des valeurs. */
  deal: 0,
  /** Nombre de mains du posterior qui a servi aux valeurs affichees (`live.ev.after`). */
  valuesHands: 0,
  /** Main choisie par le curseur du gain (de 1 au nombre de mains terminees) ; 0 tant qu'aucune main n'est terminee. */
  gainCursor: 0,
})

export const play = $state(defaults())

// ---- Donnees hors reactivite profonde ----

const zeros = (): PatternCounts => new Array<number>(PATTERN_SLOTS).fill(0)
const total = (counts: PatternCounts): number => counts.reduce((a, b) => a + b, 0)

let scripts: HandScript[] = []
let scriptsSeed: number | null = null
/** Prise de test : des scripts explicites remplacent ceux du flux `play` (`resetLivePlay({ scripts })`). */
let fixedScripts: readonly HandScript[] | null = null
/** Action de J2 jouee par l'apprenant a chaque main terminee (`learnerContexts`) : `learnerA2[i]` est celle de la main `i`. */
let learnerA2: A2[] = []
/** Graine de la donne en cours : si le reglage la change avant la premiere decision, la main est redistribuee. */
let dealtSeed = 0

let counts = $state.raw<PatternCounts>(zeros())
let gains = $state.raw<{ you: number[]; nash: number[] }>({ you: [], nash: [] })
let values = $state.raw<ActionValueEntry[] | null>(null)
let valuesKey = $state.raw<string | null>(null)
/** Posterior de toutes les mains vues (celui de la prochaine main) et la situation pour laquelle il est calcule. */
let posterior = $state.raw<PosteriorResult | null>(null)
let posteriorKey = $state.raw<string | null>(null)
/** Augmente a chaque main terminee et a chaque remise a zero : les comptes de l'etape 2 ont change. */
let statsVersion = $state.raw(0)

const emptyBands = (): Record<ParamName, BandPoint[]> =>
  Object.fromEntries(PARAM_IDS.map((p) => [p, [] as BandPoint[]])) as Record<ParamName, BandPoint[]>

/**
 * Prolongement des bandes de l'etape 1 par la partie : un resume (moyenne, bornes, largeur, methode) du posterior apres chaque main
 * terminee, `k` = position gelee du lecteur + numero de la main jouee. Seuls des resumes sont gardes, jamais une densite.
 */
let bands = $state.raw<Record<ParamName, BandPoint[]>>(emptyBands())
/** Comptes de l'etape 2 apres chaque main terminee (`history[j - 1]` apres `j` mains) : de quoi calculer un point manquant. */
let history: PatternCounts[] = []

let scheduler: Scheduler = defaultScheduler
/** Jeton de calcul : augmente a chaque nouveau calcul et a chaque remise a zero ; un calcul garde le sien et se tait s'il change. */
let gen = 0
let running: { gen: number; vKey: string; pKey: string; promise: Promise<void> } | null = null
/** Dernier texte `live.status.hand` annonce par ce module : on ne l'ecrase pas avec lui-meme, on n'ecrase pas un autre message. */
let lastHandText = ''

/** Comptes des mains terminees de l'etape 2 (un jeu de 60 cases), sans celles de l'etape 1. */
export function playCounts(): PatternCounts {
  return counts
}

/**
 * Etat d'apprentissage des six parametres sur les SEULES mains de l'etape 2 (LIVE-10, D-16, D-21) : lu sur `playCounts()`, donc
 * sur la strategie effectivement jouee par l'apprenant, jamais sur celle de Nash de l'etape 1. Reactif : il change a chaque main
 * terminee et revient a « pas encore d'occasion » apres un redemarrage. Un parametre non appris ici garde son posterior : l'etat ne
 * touche que l'indicateur, le posterior vient de `currentPosterior()` (comptes de l'etape 1 plus ceux de la partie).
 */
export function playLearning(): Record<ParamName, LearnState> {
  return learningStates(counts)
}

/**
 * Points de la bande d'un parametre pour les mains de l'etape 2, a la suite de `bandSeries(param, position)` : un point par main
 * terminee (`k` = position gelee + `j`, `j` de 1 a `mains terminees`), avec la methode propre au calcul de chaque point. Vide
 * apres un redemarrage. Un point manque seulement tant que son posterior n'est pas calcule (jamais celui d'une autre main).
 */
export function playBandPoints(param: ParamName): readonly BandPoint[] {
  return bands[param]
}

/** Gains cumules entiers de l'apprenant et de Nash, et nombre de mains terminees. */
export function cumulativeGains(): { you: number; nash: number; hands: number } {
  const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0)
  return { you: sum(gains.you), nash: sum(gains.nash), hands: gains.you.length }
}

/**
 * Gains cumules entiers de l'apprenant et de Nash sur les memes donnes : une valeur par main terminee, `you[k - 1]` est le cumul
 * apres la main `k` (la serie ne contient pas le zero d'avant la main 1). Seuls des gains REALISES : aucune esperance sous la vraie
 * CPD de J1 n'existe dans ce module (Pitfall 8, T-04-27).
 */
export function gainSeries(): { you: number[]; nash: number[] } {
  return { you: cumulative(gains.you).slice(1), nash: cumulative(gains.nash).slice(1) }
}

/** Choisit la main du curseur du gain (1 a `mains terminees`) ; hors de ce domaine : `RangeError`, l'etat ne change pas. */
export function setGainCursor(k: number): void {
  if (!Number.isInteger(k) || k < 1 || k > gains.you.length) {
    throw new RangeError(`setGainCursor : ${String(k)} hors de 1..${gains.you.length}`)
  }
  play.gainCursor = k
}

/** Nombre total de mains du posterior courant : l'etape 1 jusqu'a la position du lecteur, plus les mains jouees. */
export function postHands(): number {
  return total(countsAt(live.position)) + total(counts)
}

/** Valeurs de la main en cours, dans l'ordre de `legalA2` ; `null` tant qu'elles ne sont pas calculees pour la situation courante. */
export function currentValues(): ActionValueEntry[] | null {
  return valuesKey === valuesKeyNow() ? values : null
}

/**
 * Vrai quand le calcul du posterior de la situation courante a echoue : l'affichage montre alors l'erreur (`play.error`), pas
 * « calcul en cours ». Faux tant qu'il se calcule ou que sa situation a change (WR-B04).
 */
export function posteriorFailed(): boolean {
  return posteriorKey === posteriorKeyNow() && posterior === null && play.error !== null
}

/**
 * Posterior de toutes les mains vues : l'etape 1 jusqu'a la position du lecteur, plus les mains terminees de l'etape 2. C'est
 * celui de la prochaine main. `null` tant qu'il n'est pas calcule pour la situation courante (jamais celui d'une autre).
 */
export function currentPosterior(): PosteriorResult | null {
  return posteriorKey === posteriorKeyNow() ? posterior : null
}

// ---- Donnes ----

function scriptAt(i: number, seed: number): HandScript {
  if (fixedScripts !== null) {
    if (i >= fixedScripts.length) throw new RangeError(`scriptAt : ${i + 1} mains demandees, ${fixedScripts.length} scripts fournis`)
    return fixedScripts[i]!
  }
  if (scriptsSeed !== seed) {
    scripts = []
    scriptsSeed = seed
  }
  if (i >= scripts.length) scripts = stageTwoScripts(seed, (Math.floor(i / SCRIPT_BLOCK) + 1) * SCRIPT_BLOCK)
  return scripts[i]!
}

/** Distribue la main `play.hand` : carte de J2 et action de J1 (jamais la carte de J1). */
function dealHand(): void {
  const seed = untrack(() => live.seed)
  dealtSeed = seed
  play.current = openStageTwo(liveTrueJ1(), scriptAt(play.hand - 1, seed))
  play.last = null
  play.phase = 'deciding'
  play.deal += 1
}

function announceHand(always: boolean): void {
  const current = play.current
  if (current === null) return
  const text = t('live.status.hand', { k: formatCount(play.hand, locale.lang), action: t(`action.${current.a1}`) })
  // Une annonce de l'etape 1 (calcul arrete, fin du lecteur) n'est jamais ecrasee par un simple recalcul.
  if (always || liveStatus.text === '' || liveStatus.text === lastHandText) {
    announceLive(text)
    lastHandText = text
  }
}

/** La main `i` (de 0) comme la voient les agents ; `resolve` ferme sur la vraie CPD de J1 et le script, qui ne sortent pas d'ici. */
function dealOf(i: number, seed: number): StageTwoDeal {
  const j1 = liveTrueJ1()
  const script = scriptAt(i, seed)
  const { c2, a1 } = openStageTwo(j1, script)
  return {
    k: i,
    c2,
    a1,
    resolve: (a2) => {
      const out = resolveStageTwo(j1, script, a2)
      return { observed: out.observed, gain: out.played.j2 }
    },
  }
}

/** Les mains terminees de l'etape 2, reconstruites depuis les scripts de la partie, dans l'ordre : `[i].k === i`. */
export function stageTwoDeals(): readonly StageTwoDeal[] {
  void gains // reactif : les mains terminees changent avec les gains
  return learnerA2.map((_, i) => dealOf(i, dealtSeed))
}

/** Pour chaque main terminee : la donne vue par J2 et l'action que l'apprenant y a jouee (le regret de l'apprenant en est calcule). */
export function learnerContexts(): readonly { k: number; c2: Card; a1: A1; a2: A2 }[] {
  void gains
  return learnerA2.map((a2, i) => {
    const { c2, a1 } = dealOf(i, dealtSeed)
    return { k: i, c2, a1, a2 }
  })
}

// ---- Calcul des valeurs ----

/** Cle de situation des valeurs : graine, prior, position du lecteur, donne. Lue dans un rendu : elle rend la lecture reactive. */
function valuesKeyNow(): string {
  return `${live.seed}|${live.prior}|${live.position}|${play.deal}`
}

/** Cle du posterior : graine, prior, position du lecteur, etat des comptes de l'etape 2. */
function posteriorKeyNow(): string {
  return `${live.seed}|${live.prior}|${live.position}|${statsVersion}`
}

/**
 * Range le resume du posterior calcule apres `playedHands` mains, et ceux des mains terminees avant lui dont aucun calcul n'est
 * alle au bout (une main jouee avant la fin du calcul de la precedente) : chaque point est celui du posterior de SA main.
 * Les reglages sont figes des la premiere decision, donc un point rangé reste valable jusqu'au redemarrage.
 */
function recordBands(
  latest: PosteriorResult,
  input: { playedHands: number; startK: number; base: PatternCounts; prior: PriorId; seed: number },
): void {
  const have = bands.theta_V.length
  if (input.playedHands <= have) return
  const next = Object.fromEntries(PARAM_IDS.map((p) => [p, [...bands[p]]])) as Record<ParamName, BandPoint[]>
  for (let j = have + 1; j <= input.playedHands; j++) {
    const result =
      j === input.playedHands ? latest : posteriorAt(addCounts(input.base, history[j - 1]!), input.prior, input.seed)
    for (const p of PARAM_IDS) {
      const q = result.params[p]
      next[p].push({ k: input.startK + j, method: result.method, mean: q.mean, lo: q.lo, hi: q.hi, width: q.width })
    }
  }
  bands = next
}

function fail(): void {
  play.error = { hand: play.hand }
  announceLive(t('live.err.compute', { k: formatCount(play.hand, locale.lang) }))
}

/** Panne du rattrapage des bandes seul : signalee a part, le posterior deja calcule reste valable. */
function failBands(): void {
  play.bandsError = { hand: play.hand }
  announceLive(t('live.err.compute', { k: formatCount(play.hand, locale.lang) }))
}

/**
 * Lance le calcul des valeurs (si `needValues`) puis du posterior (si `needPosterior`), chacun dans sa tache differee : les
 * valeurs s'affichent avant que le posterior soit pret. Les entrees sont figees au lancement ; la cle dit pour quelle
 * situation chaque resultat est calcule.
 */
function startCompute(vKey: string, pKey: string, needValues: boolean, needPosterior: boolean): void {
  gen += 1
  const g = gen
  let done!: () => void
  const promise = new Promise<void>((resolve) => {
    done = resolve
  })
  running = { gen: g, vKey, pKey, promise }
  play.busy = true
  play.error = null
  play.bandsError = null
  const prior = live.prior
  const seed = live.seed
  const startK = live.position
  const base = countsAt(startK)
  const played = counts
  const playedHands = history.length
  const current = play.current

  const finish = (): void => {
    running = null
    play.busy = false
    done()
    // Les entrees ont pu changer pendant le calcul : on relance pour la nouvelle situation.
    syncPlay()
  }
  const computePosterior = (): void => {
    if (g !== gen) {
      done()
      return
    }
    if (needPosterior) {
      let latest: PosteriorResult | null = null
      try {
        latest = posteriorAt(addCounts(base, played), prior, seed)
      } catch {
        fail()
      }
      posterior = latest
      posteriorKey = pKey
      // Le rattrapage des bandes a son propre essai : sa panne n'est pas celle du posterior, qui reste affiche.
      if (latest !== null) {
        try {
          recordBands(latest, { playedHands, startK, base, prior, seed })
        } catch {
          failBands()
        }
      }
    }
    finish()
  }
  scheduler(() => {
    if (g !== gen) {
      done()
      return
    }
    if (needValues) {
      try {
        if (current === null) throw new RangeError('valeurs : aucune main en cours')
        const used = addCounts(base, played)
        values = actionValuesAt(used, prior, seed, current.c2, current.a1)
        play.valuesHands = total(used)
      } catch {
        values = null
        fail()
      }
      valuesKey = vKey
    }
    if (needPosterior) scheduler(computePosterior)
    else computePosterior()
  })
}

/**
 * Met le calcul a jour pour la situation courante. Appele par la section depuis un `$effect` (deplacement du lecteur, prior,
 * graine), et par chaque fonction qui change la donne. Avant la premiere decision, une autre graine redistribue la main
 * (un autre J1). `announce` : annoncer `live.status.hand` pour une main dont les valeurs sont recalculees.
 */
export function syncPlay(announce = false): void {
  if (!play.started && dealtSeed !== live.seed) dealHand()
  const vKey = valuesKeyNow()
  const pKey = posteriorKeyNow()
  const needValues = valuesKey !== vKey
  const needPosterior = posteriorKey !== pKey
  if (!needValues && !needPosterior) return
  if (running !== null && running.vKey === vKey && running.pKey === pKey) return
  if (announce && needValues && !play.started) announceHand(false)
  startCompute(vKey, pKey, needValues, needPosterior)
}

/** Attend la fin du calcul en cours ; sans calcul necessaire, rend tout de suite (le test et les e2e s'en servent). */
export async function playReady(): Promise<void> {
  syncPlay()
  while (running !== null) await running.promise
}

// ---- Decision, main suivante ----

function signed(n: number): string {
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatCount(Math.abs(n), locale.lang)}`
}

/**
 * Joue l'action `a2` de J2 sur la main en cours. La premiere decision fige le lecteur de l'etape 1 et les reglages (D-19).
 * J1 repond selon sa vraie CPD sur le script de la donne ; Nash (NASH_P2, via `resolveStageTwo`) est joue sur le meme script. Sans effet hors de la phase de decision.
 */
export function decide(a2: A2): void {
  const current = play.current
  if (play.phase !== 'deciding' || current === null) return
  if (!current.legal.includes(a2)) throw new RangeError(`decide : ${a2} n'est pas legal apres ${current.a1}`)
  if (!play.started) {
    play.started = true
    lockLive()
  }
  const resolved = resolveStageTwo(liveTrueJ1(), scriptAt(play.hand - 1, dealtSeed), a2)
  counts = addCounts(counts, countPatterns([toEstHand(resolved.observed)]))
  history.push(counts)
  gains.you.push(resolved.played.j2)
  gains.nash.push(resolved.nash.j2)
  gains = { you: gains.you, nash: gains.nash }
  learnerA2.push(a2)
  // Le curseur du gain revient sur la derniere main terminee : la courbe montre toujours la partie jusqu'ici.
  play.gainCursor = gains.you.length
  statsVersion += 1
  play.last = {
    a2,
    a3: resolved.played.a3,
    j2: resolved.played.j2,
    shownC1: resolved.observed.shown ? resolved.observed.c1 : null,
  }
  play.phase = 'done'
  announceLive(t('live.status.result', { k: formatCount(play.hand, locale.lang), gain: signed(resolved.played.j2) }))
  // Les agents jouent la meme donne : la partie est verrouillee, leur point de depart (le lecteur) ne bougera plus (D-01, D-19).
  const deal = dealOf(play.hand - 1, dealtSeed)
  notifyListeners((listener) => listener.hand(deal), deal)
  syncPlay()
}

/** Distribue la main suivante, jamais refusee par un plafond (D-14). Sans effet tant que la main en cours n'est pas jouee. */
export function nextHand(): void {
  if (play.phase !== 'done') return
  play.hand += 1
  dealHand()
  announceHand(true)
  syncPlay()
}

/**
 * Recommence la partie : gains et comptes de l'etape 2 vides, premiere donne redistribuee, verrous leves. J1, le prior, la
 * graine, la position du lecteur de l'etape 1 et la revelation sont conserves (D-19). Le calcul en cours est abandonne.
 */
export function restartGame(): void {
  gen += 1
  running = null
  counts = zeros()
  history = []
  bands = emptyBands()
  gains = { you: [], nash: [] }
  learnerA2 = []
  statsVersion += 1
  values = null
  valuesKey = null
  notifyListeners((listener) => listener.reset(), null)
  Object.assign(play, defaults(), { deal: play.deal })
  unlockLive()
  dealHand()
  announceLive(t('live.restart.done'))
  lastHandText = ''
  syncPlay()
}

/**
 * Remet la partie a son etat d'ouverture (tests). Un calcul en cours est abandonne. `schedule` remplace le minuteur par un
 * planificateur de test jusqu'au prochain appel. Le store `live` n'est pas touche : le test appelle `resetLive` de son cote.
 */
export function resetLivePlay(options: { schedule?: Scheduler; scripts?: readonly HandScript[] } = {}): void {
  gen += 1
  running = null
  scheduler = options.schedule ?? defaultScheduler
  scripts = []
  scriptsSeed = null
  fixedScripts = options.scripts ?? null
  learnerA2 = []
  notifyListeners((listener) => listener.reset(), null)
  counts = zeros()
  history = []
  bands = emptyBands()
  gains = { you: [], nash: [] }
  values = null
  valuesKey = null
  posterior = null
  posteriorKey = null
  statsVersion += 1
  lastHandText = ''
  Object.assign(play, defaults(), { deal: play.deal })
  dealHand()
}

// Premiere main de l'etape 2 : distribuee a l'ouverture de la page (elle ne coute que le tirage de J1 et d'une donne).
dealHand()
