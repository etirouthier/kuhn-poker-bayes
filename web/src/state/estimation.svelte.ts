/**
 * Store du module 2 (Estimation) : l'etat propre de l'experience, jamais partage avec le calculateur (D-03).
 * Ce module n'importe ni le store du scenario ni celui de la langue : changer un reglage ici ne touche pas la
 * phase 1, et inversement ; la langue ne change aucun nombre.
 *
 * Etat : vrai J1 (profil et six curseurs entiers sur 12, defaut « trop prudent », D-01), strategie de J2 qui produit
 * l'historique (Nash par defaut), nombre de donnes et graine. La vraie CPD de J1 reste en douziemes entiers : elle
 * n'est convertie en rationnels exacts (`Rational.of(k, 12)`) que par `toP1Cpd`, jamais en flottant (EST-01).
 *
 * Un reglage hors grille leve RangeError avant toute ecriture : jamais d'arrondi silencieux (WEB-05).
 *
 * Calcul : historique, naif et EM sont recalcules de facon synchrone et memoises par cle de situation (RESEARCH,
 * « Anti-Patterns ») ; deux lectures sans changement de reglage renvoient le meme objet. Les mains (jusqu'a 10 000)
 * restent un tableau ordinaire, jamais un `$state` profond.
 */
import type { Card, P1Cpd } from '../core/kuhn/network'
import {
  CURSOR_DEN,
  NASH_P2_CURSORS,
  PRESETS,
  assertGridValue,
  nashCursors,
  toP1Cpd,
  toP2Cpd,
  type Cursors,
  type ProfileName,
} from '../core/kuhn/presets'
import type { Rational } from '../core/num/rational'
import { em, informativeCounts, naive, type EmResult, type InformativeCounts, type MaybeParams } from '../core/learn/estimate'
import { DEFAULT_HISTORY_SIZE, HISTORY_SIZES, simulateHistory, type History, type HistoryHand } from '../core/learn/history'
import { DEFAULT_SEED, SEED_MAX, streamRng } from '../core/rng'
import { createPlayer } from './player.svelte'

/** Ordre des pastilles de profil du module 2 (le profil Nash y est celui de alpha = 2/12, sans curseur alpha). */
export const EST_PROFILE_ORDER = ['bluffeur', 'passif', 'trop_prudent', 'collant', 'nash', 'libre'] as const
/** alpha = 2/12 = 1/6 : le profil Nash du module 2. */
export const EST_NASH_ALPHA_K = 2

export type ParamId = 'theta_V' | 'theta_D' | 'theta_R' | 'phi_V' | 'phi_D' | 'phi_R'
/** Ordre d'affichage : theta_V, theta_D, theta_R, phi_V, phi_D, phi_R. */
export const PARAM_IDS: readonly ParamId[] = ['theta_V', 'theta_D', 'theta_R', 'phi_V', 'phi_D', 'phi_R']

/** theta = J1 mise (`bet`), phi = J1 suit apres un check puis une mise de J2 (`call`). */
export function paramParts(id: ParamId): { kind: 'bet' | 'call'; card: Card } {
  const [symbol, card] = id.split('_') as ['theta' | 'phi', Card]
  return { kind: symbol === 'theta' ? 'bet' : 'call', card }
}

/** Copie profonde : assigner PRESETS tel quel ferait ecrire les curseurs dans la table de reference. */
function copyCursors(c: Cursors): Cursors {
  return { bet: { ...c.bet }, call: { ...c.call } }
}

const defaults = () => ({
  profile: 'trop_prudent' as ProfileName,
  j1: copyCursors(PRESETS.trop_prudent),
  p2: copyCursors(NASH_P2_CURSORS),
  size: DEFAULT_HISTORY_SIZE as number,
  seed: DEFAULT_SEED,
})

export const est = $state(defaults())

export function setEstProfile(name: ProfileName): void {
  if (name === 'nash') est.j1 = nashCursors(EST_NASH_ALPHA_K)
  else if (name !== 'libre') est.j1 = copyCursors(PRESETS[name])
  est.profile = name
}

/** Curseur de J1 : `bet` = theta, `call` = phi. Hors grille : RangeError, rien d'ecrit. Toucher un curseur donne « libre ». */
export function setEstJ1Cursor(kind: 'bet' | 'call', card: Card, k: number): void {
  assertGridValue(k, CURSOR_DEN, `setEstJ1Cursor ${kind}.${card}`)
  est.j1[kind][card] = k
  est.profile = 'libre'
}

/** Curseur de J2 : `call` = P(A2 = suit | C2, mise), `bet` = P(A2 = mise | C2, check). Hors grille : RangeError, rien d'ecrit. */
export function setEstP2Cursor(kind: 'bet' | 'call', card: Card, k: number): void {
  assertGridValue(k, CURSOR_DEN, `setEstP2Cursor ${kind}.${card}`)
  est.p2[kind][card] = k
}

/** Remet la strategie de J2 sur Nash (copie : la reference NASH_P2_CURSORS n'est jamais ecrite). */
export function resetEstP2Nash(): void {
  est.p2 = copyCursors(NASH_P2_CURSORS)
}

export function setEstSize(n: number): void {
  if (!(HISTORY_SIZES as readonly number[]).includes(n)) {
    throw new RangeError(`setEstSize : taille ${n} absente de HISTORY_SIZES (${HISTORY_SIZES.join(', ')})`)
  }
  est.size = n
}

/** Graine : un entier de 0 a SEED_MAX (32 bits non signes). Autre valeur : RangeError, la graine precedente reste. */
export function setEstSeed(seed: number): void {
  if (!Number.isInteger(seed) || seed < 0 || seed > SEED_MAX) {
    throw new RangeError(`setEstSeed : entier de 0 a ${SEED_MAX} attendu, recu ${seed}`)
  }
  est.seed = seed
}

export type EstimationResult = {
  key: string
  history: History
  /** Vraie CPD de J1, en rationnels exacts (douziemes). */
  trueP1: P1Cpd<Rational>
  /** Estimation naive ; `null` pour un parametre sans main revelee (D-06). */
  naive: { theta: MaybeParams; phi: MaybeParams }
  /** Effectifs entiers des mains revelees, ceux que le naif divise. */
  informative: InformativeCounts
  /** Resultat de l'EM. Brancher sur `em.status` : hors `ok`, les poids sont null et `failedAt` est renseigne. */
  em: EmResult
  /** Parametres sans aucun poids EM (aucune main informative, D-02). */
  noDataParams: ParamId[]
}

/** Cle de situation : tout ce qui change l'historique. Ni la langue ni l'affichage fraction/decimal n'y entrent. */
export function estSituationKey(): string {
  return JSON.stringify({ j1: est.j1, p2: est.p2, size: est.size, seed: est.seed })
}

// Un seul resultat garde : le dernier calcule. Variable ordinaire (pas un $state) : l'historique de 10 000 mains ne devient
// jamais un proxy reactif, et la reactivite vient de la lecture des reglages dans estSituationKey().
let cache: EstimationResult | null = null

/** Historique, naif et EM de la situation courante : recalcul synchrone au premier appel apres un changement de reglage. */
export function estimation(): EstimationResult {
  const key = estSituationKey()
  if (cache !== null && cache.key === key) return cache
  const trueP1 = toP1Cpd(est.j1)
  const history = simulateHistory(trueP1, toP2Cpd(est.p2), est.size, streamRng(est.seed, 'history'))
  const result = em(history.counts)
  const noData = result.noData
  cache = {
    key,
    history,
    trueP1,
    naive: naive(history.counts),
    informative: informativeCounts(history.counts),
    em: result,
    noDataParams: PARAM_IDS.filter((id) => {
      const { kind, card } = paramParts(id)
      return (kind === 'bet' ? noData.theta : noData.phi).includes(card)
    }),
  }
  return cache
}

/**
 * Lecteur de la courbe EM : une etape par iteration, de 0 a K (la trace de `estimation().em`). Au niveau du module,
 * comme `vePlayer` : la bascule de langue ne le recree pas. EmCurve appelle `syncSituation(estSituationKey())`, donc
 * changer un reglage remet l'iteration a 0, en pause ; rien n'est jamais programme a la creation (WEB-08).
 */
export const emPlayer = createPlayer(() => estimation().em.trace.length)

/** Zone de statut du module (annonces polies de la section) : une seule, rendue par Estimation.svelte. */
export const estStatus = $state({ text: '' })

export function announceEst(text: string): void {
  estStatus.text = text
}

// ---- Navigation de l'historique et donne de l'etape E (EST-02, EST-05) ----

/** Lignes par page de l'historique (T-03-28 : le rendu reste borne quelle que soit la taille de l'historique). */
export const HIST_PAGE_SIZE = 25
export const HIST_FILTERS = ['all', 'hidden', 'shown'] as const
export type HistFilter = (typeof HIST_FILTERS)[number]

/**
 * Etat de navigation : filtre, page, interrupteur « vraie carte » (desactive par defaut, T-03-29) et donne choisie.
 * `selected: null` veut dire « la premiere donne cachee ». `page` et `selected` appartiennent a la situation `key` ;
 * des que la situation change (autre profil, autre graine...), ils reprennent leur defaut (page 1, premiere donne
 * cachee). La remise a zero est paresseuse, faite a la lecture et a la prochaine ecriture : ecrire un $state pendant
 * le calcul de `estimation()` (appele depuis un $derived ou le gabarit) est interdit par Svelte. Le filtre et
 * l'interrupteur, eux, survivent au changement de situation.
 */
export const estView = $state({
  filter: 'all' as HistFilter,
  page: 1,
  reveal: false,
  selected: null as number | null,
  key: '',
})

/** Variables ordinaires, comme `cache` : un tableau de 10 000 mains ne devient jamais un proxy reactif. */
let handLists: { key: string; hidden?: readonly HistoryHand[]; shown?: readonly HistoryHand[] } | null = null

function listOf(which: 'hidden' | 'shown'): readonly HistoryHand[] {
  const result = estimation()
  if (handLists === null || handLists.key !== result.key) handLists = { key: result.key }
  const known = handLists[which]
  if (known !== undefined) return known
  const made = result.history.hands.filter((h) => (which === 'hidden' ? !h.revealed : h.revealed))
  handLists[which] = made
  return made
}

/** Donnes a carte de J1 cachee, dans l'ordre du tirage, avec leur numero d'origine. Memoise par situation. */
export function hiddenHands(): readonly HistoryHand[] {
  return listOf('hidden')
}

/** Donnes du filtre courant, dans l'ordre du tirage, numeros d'origine conserves. Memoise par situation et filtre. */
export function filteredHands(): readonly HistoryHand[] {
  switch (estView.filter) {
    case 'hidden':
      return listOf('hidden')
    case 'shown':
      return listOf('shown')
    default:
      return estimation().history.hands
  }
}

/** Le numero de page et la donne choisie sont-ils ceux de la situation courante ? */
function viewIsFresh(): boolean {
  return estView.key === estSituationKey()
}

/** Avant toute ecriture : si la situation a change, repart des defauts (page 1, premiere donne cachee). */
function adoptSituation(): void {
  const key = estSituationKey()
  if (estView.key === key) return
  estView.page = 1
  estView.selected = null
  estView.key = key
}

/** Nombre de pages du filtre courant : toujours au moins 1, meme sans aucune ligne. */
export function histPageCount(): number {
  return Math.max(1, Math.ceil(filteredHands().length / HIST_PAGE_SIZE))
}

/** Page affichee, de 1 a `histPageCount()`. */
export function histPage(): number {
  return Math.min(viewIsFresh() ? estView.page : 1, histPageCount())
}

/** Les lignes de la page affichee (au plus `HIST_PAGE_SIZE`). */
export function histRows(): readonly HistoryHand[] {
  const start = (histPage() - 1) * HIST_PAGE_SIZE
  return filteredHands().slice(start, start + HIST_PAGE_SIZE)
}

/** Change le filtre et revient a la page 1. Filtre inconnu : RangeError, rien d'ecrit. */
export function setHistFilter(filter: HistFilter): void {
  if (!(HIST_FILTERS as readonly string[]).includes(filter)) {
    throw new RangeError(`setHistFilter : filtre ${String(filter)} inconnu (${HIST_FILTERS.join(', ')})`)
  }
  adoptSituation()
  estView.filter = filter
  estView.page = 1
}

/** Va a la page `page` du filtre courant. Hors de 1..histPageCount() ou non entier : RangeError, rien d'ecrit. */
export function setHistPage(page: number): void {
  const count = histPageCount()
  if (!Number.isInteger(page) || page < 1 || page > count) {
    throw new RangeError(`setHistPage : page ${page} hors de 1 a ${count}`)
  }
  adoptSituation()
  estView.page = page
}

/** Interrupteur « vraie carte » : montre la vraie carte des donnes cachees, sans jamais l'ecrire dans les donnees de l'estimateur. */
export function setReveal(on: boolean): void {
  estView.reveal = on
}

/** Choisit la donne de l'etape E, par son numero d'origine (de 1 au nombre de donnes). Autre numero : RangeError, rien d'ecrit. */
export function selectHand(n: number): void {
  const total = estimation().history.hands.length
  if (!Number.isInteger(n) || n < 1 || n > total) throw new RangeError(`selectHand : donne ${n} hors de 1 a ${total}`)
  adoptSituation()
  estView.selected = n
}

/**
 * Donne de l'etape E : celle du bouton « Etape E » de l'historique, la meme pour le panneau (une seule source), ou,
 * tant que rien n'a ete choisi dans cette situation, la premiere donne cachee. `null` sans donne cachee ni choix.
 */
export function selectedHand(): HistoryHand | null {
  if (viewIsFresh() && estView.selected !== null) return estimation().history.hands[estView.selected - 1] ?? null
  return hiddenHands()[0] ?? null
}

/** Remet le module a son etat d'ouverture (tests). */
export function resetEstimation(): void {
  Object.assign(est, defaults())
  Object.assign(estView, { filter: 'all', page: 1, reveal: false, selected: null, key: '' })
  estStatus.text = ''
  cache = null
  handLists = null
}
