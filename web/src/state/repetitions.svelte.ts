/**
 * Store des repetitions de l'experience (module 2, EST-06, D-14) : le nombre de repetitions, le parametre affiche,
 * l'etat du calcul et les enregistrements. Aucune relance automatique : le calcul ne part que d'un clic (`runRepetitions`),
 * il lit un instantane des reglages pris a ce moment-la (J1, J2 de l'historique, graine), et un changement de reglage
 * ne fait que rendre les resultats perimes (`repStale`) sans jamais les effacer ni les recalculer.
 *
 * Calcul : par lots interruptibles (`runBatches`, 25 ms, la main est rendue a l'interface entre deux lots), un seul a la
 * fois, annulable ; une annulation garde exactement les `done` repetitions terminees. Le runner lit le flux `reps` de la
 * graine (D-13) : memes reglages et meme graine donnent la meme table, et 500 repetitions commencent par les 200 de la
 * meme graine. La langue n'entre dans aucune cle de calcul.
 *
 * Les enregistrements (jusqu'a 500 x 3 tailles) restent hors de l'etat profond (`$state.raw`) et sont reassignes a chaque
 * lot ; la vraie CPD de J1 de l'instantane sert aux statistiques, de sorte qu'une table perimee reste coherente avec ses
 * propres donnees.
 */
import type { P1Cpd } from '../core/kuhn/network'
import { toP1Cpd, toP2Cpd } from '../core/kuhn/presets'
import {
  DEFAULT_REPETITIONS,
  REPETITIONS,
  REPETITION_SIZES,
  createRepetitionRunner,
  notConvergedCount,
  summarizeParam,
  type ParamStats,
  type RepetitionRecord,
} from '../core/learn/repetitions'
import type { ParamName } from '../core/match/prepared'
import type { Rational } from '../core/num/rational'
import { streamRng } from '../core/rng'
import { BATCH_BUDGET_MS, browserBatchIo, runBatches, type BatchIo } from './batches'
import { PARAM_IDS, announceEst, est, paramParts } from './estimation.svelte'
import { locale, t } from './locale.svelte'
import { formatCount } from '../ui/format'

export type RepStatus = 'empty' | 'running' | 'done' | 'cancelled'

const defaults = () => ({
  /** Nombre de repetitions du prochain calcul. */
  n: DEFAULT_REPETITIONS as number,
  /** Parametre affiche (nuage de points et table). */
  param: 'theta_V' as ParamName,
  status: 'empty' as RepStatus,
  /** Repetitions terminees. */
  done: 0,
  /** Repetitions demandees par le calcul en cours ou le dernier calcul. */
  total: 0,
})

export const rep = $state(defaults())

/** Instantane du dernier lancement : cle de situation, vraie CPD de J1 et enregistrements (reassignes a chaque lot). */
type Run = { key: string; trueP1: P1Cpd<Rational> | null; records: readonly RepetitionRecord[] }
const emptyRun = (): Run => ({ key: '', trueP1: null, records: [] })
let run = $state.raw<Run>(emptyRun())

/** Annulation demandee : variable ordinaire, lue entre deux lots par `isCancelled`. */
let cancelRequested = false

/** Cle de situation des repetitions : J1, J2 de l'historique et graine. La taille de l'historique unique n'y entre pas. */
export function repSituationKey(): string {
  return JSON.stringify({ j1: est.j1, p2: est.p2, seed: est.seed })
}

/** Les resultats affiches viennent-ils de reglages differents des reglages courants ? Faux avant tout calcul. */
export function repStale(): boolean {
  return rep.status !== 'empty' && run.key !== repSituationKey()
}

/** Nombre de repetitions offert a l'apprenant. Hors de `REPETITIONS` : RangeError, rien d'ecrit. */
export function setRepN(n: number): void {
  if (!(REPETITIONS as readonly number[]).includes(n)) {
    throw new RangeError(`setRepN : ${n} absent de REPETITIONS (${REPETITIONS.join(', ')})`)
  }
  rep.n = n
}

/** Parametre affiche. Hors de `PARAM_IDS` : RangeError, rien d'ecrit. Ne relance rien. */
export function setRepParam(param: string): void {
  if (!(PARAM_IDS as readonly string[]).includes(param)) {
    throw new RangeError(`setRepParam : parametre ${String(param)} inconnu (${PARAM_IDS.join(', ')})`)
  }
  rep.param = param as ParamName
}

/** Demande l'arret du calcul en cours ; sans effet hors calcul. L'arret prend effet entre deux lots. */
export function cancelRepetitions(): void {
  if (rep.status === 'running') cancelRequested = true
}

/**
 * Lance les repetitions des reglages courants. Ignore si un calcul tourne. `io` n'est injecte que par les tests (horloge et
 * rendu de la main factices) ; son annulation et sa progression s'ajoutent a celles du store, jamais ne les remplacent.
 */
export async function runRepetitions(io?: BatchIo): Promise<void> {
  if (rep.status === 'running') return
  const n = rep.n
  const key = repSituationKey()
  const trueP1 = toP1Cpd(est.j1)
  const runner = createRepetitionRunner(trueP1, toP2Cpd(est.p2), streamRng(est.seed, 'reps'))

  cancelRequested = false
  const acc: RepetitionRecord[] = []
  const publish = (): void => {
    run = { key, trueP1, records: acc.slice() }
  }
  run = { key, trueP1, records: [] }
  rep.status = 'running'
  rep.done = 0
  rep.total = n
  announceEst(t('est.rep.progress', { k: formatCount(0, locale.lang), n: formatCount(n, locale.lang) }))

  const base = io ?? browserBatchIo(() => false, () => undefined)
  const wrapped: BatchIo = {
    now: () => base.now(),
    yieldToUi: () => base.yieldToUi(),
    isCancelled: () => cancelRequested || base.isCancelled(),
    onProgress: (done, total) => {
      rep.done = done
      publish()
      base.onProgress(done, total)
    },
  }

  let result: { done: number; cancelled: boolean }
  try {
    result = await runBatches(n, () => void acc.push(runner.next()), wrapped, BATCH_BUDGET_MS)
  } catch (error) {
    // Un calcul qui echoue ne reste jamais « en cours » : les repetitions terminees restent affichees, et l'echec est
    // annonce (IN-07) ; l'erreur est relancee pour l'appelant, qui la journalise.
    rep.done = acc.length
    publish()
    rep.status = 'cancelled'
    announceEst(t('est.rep.error', { k: formatCount(acc.length, locale.lang), n: formatCount(n, locale.lang) }))
    throw error
  }
  // runBatches n'appelle jamais onProgress apres une annulation : `done` se lit sur son retour (== acc.length).
  rep.done = result.done
  publish()
  if (result.cancelled) {
    rep.status = 'cancelled'
    announceEst(t('est.rep.cancelled', { k: formatCount(result.done, locale.lang), n: formatCount(n, locale.lang) }))
  } else {
    rep.status = 'done'
    announceEst(t('est.rep.done', { n: formatCount(n, locale.lang) }))
  }
}

/** Enregistrements du dernier calcul (ceux d'un calcul interrompu compris). */
export function repRecords(): readonly RepetitionRecord[] {
  return run.records
}

/** Vraie valeur exacte d'un parametre dans l'instantane du dernier lancement ; `null` avant tout calcul. */
export function repTruth(param: ParamName): Rational | null {
  if (run.trueP1 === null) return null
  const { kind, card } = paramParts(param)
  return run.trueP1[kind][card]
}

export type SizeStats = {
  naive: ParamStats
  em: ParamStats
  /** Repetitions dont l'EM a atteint le plafond d'iterations sans converger (D-15, comptees sans alarme). */
  notConverged: number
  /** Repetitions dont l'EM n'a pas abouti : aucune estimation EM, ce qui n'est pas un manque de donnees. */
  emFailed: number
}

const NO_STATS: ParamStats = { count: 0, noData: 0, mean: null, sd: null, bias: null, biasCi: null, degenerate: false }

let memo: { records: readonly RepetitionRecord[]; param: ParamName; value: Record<number, SizeStats> } | null = null

/**
 * Statistiques du parametre affiche, une entree par taille d'historique. Memoise par enregistrements et parametre : deux
 * lectures sans changement renvoient le meme objet. Avant tout calcul, des statistiques vides (aucun nombre invente).
 */
export function repStats(): Record<number, SizeStats> {
  const records = run.records
  const param = rep.param
  if (memo !== null && memo.records === records && memo.param === param) return memo.value
  const truth = repTruth(param)
  const value: Record<number, SizeStats> = {}
  for (const size of REPETITION_SIZES) {
    const stats = (method: 'naive' | 'em'): ParamStats =>
      truth === null ? { ...NO_STATS } : summarizeParam(records, size, method, param, truth)
    let emFailed = 0
    for (const r of records) {
      const s = r.bySize.find((x) => x.size === size)
      if (s !== undefined && s.em.status !== 'ok') emFailed += 1
    }
    value[size] = { naive: stats('naive'), em: stats('em'), notConverged: notConvergedCount(records, size), emFailed }
  }
  memo = { records, param, value }
  return value
}

/**
 * Estimations a dessiner pour un parametre, une taille et une methode : indice (a partir de 1) et valeur des seules
 * repetitions qui ont une estimation. Meme regle que `summarizeParam` : un `null` (aucune donnee, EM non abouti) n'est
 * jamais dessine, jamais remplace par une valeur.
 */
export function repPoints(size: number, method: 'naive' | 'em', param: ParamName): { index: number; value: number }[] {
  const { kind, card } = paramParts(param)
  const sym = kind === 'bet' ? 'theta' : 'phi'
  const out: { index: number; value: number }[] = []
  for (const r of run.records) {
    const s = r.bySize.find((x) => x.size === size)
    const v = s === undefined ? null : s[method][sym][card]
    if (v !== null && !(method === 'em' && s!.em.status !== 'ok')) out.push({ index: r.index, value: v })
  }
  return out
}

/** Remet le module a son etat d'ouverture (tests). Un calcul en cours n'est pas interrompu : a utiliser entre deux calculs. */
export function resetRepetitions(): void {
  Object.assign(rep, defaults())
  run = emptyRun()
  cancelRequested = false
  memo = null
}
