/**
 * Store des visites guidees (WEB-09, D-15 a D-18). Un petit etat par module : visite ouverte ou repliee, etape courante,
 * devinette de l'etape, annonce de la zone `role="status"`. L'etat vit au niveau du module : il survit a la bascule de langue
 * (le texte affiche vient de `t()`, jamais de l'etat, sauf l'annonce qui est le texte de l'instant).
 *
 * Memoire « vue » (D-17) : la cle `kuhn.tour.{module}.v1` du navigateur recoit la chaine "1" a la premiere ouverture ; toute autre
 * valeur vaut « non vue ». Lecture et ecriture sont gardees (`typeof window`, `try/catch`) : un stockage absent, bloque ou qui
 * leve laisse la visite s'ouvrir a chaque venue, sans message. C'est le seul fichier de l'application qui touche au stockage
 * du navigateur (garde statique de `live-static.test.ts`), et il n'y ecrit rien d'autre qu'un booleen par module (T-05-09).
 *
 * Devinette (D-16, T-05-10) : la bonne reponse est calculee au clic sur « Voir le calcul », a partir de la table de Bayes exacte de
 * la page (memes entrees que `Calculator.svelte`), jamais ecrite d'avance. Une reponse devenue perimee (le reglage de la page a
 * change depuis) est detectee et retiree : le calcul affiche ne contredit jamais la table a l'ecran.
 * La visite lit le scenario et l'ecrit par ses fonctions publiques seulement.
 */
import { bayesTable } from '../core/kuhn/calculator'
import { CARDS, kuhnNetwork, NASH_P2, type Card } from '../core/kuhn/network'
import type { Cursors, ProfileName } from '../core/kuhn/presets'
import { RationalField } from '../core/num/field'
import { Rational } from '../core/num/rational'
import { answerM1 } from '../core/tour/answers'
import {
  TOUR_M1_CONTEXT,
  TOUR_OPTIONS,
  TOUR_STEPS,
  tourStorageKey,
  type TourModule,
  type TourStep,
} from '../core/tour/steps'
import type { MessageKey } from '../i18n/fr'
import { locale, t } from './locale.svelte'
import {
  DEFAULT_ALPHA_K,
  currentP1,
  scenario,
  selectProfile,
  setA1,
  setAlpha,
  setCursor,
} from './scenario.svelte'

/** Valeur ecrite pour « visite vue » : la seule que `readSeen` reconnait. */
const SEEN = '1'

/** True si la visite a deja ete ouverte sur cet appareil ; faux sans navigateur, sans stockage ou si le stockage leve (T-05-08). */
export function readSeen(m: TourModule): boolean {
  if (typeof window === 'undefined') return false
  try {
    return localStorage.getItem(tourStorageKey(m)) === SEEN
  } catch {
    return false
  }
}

/** Note que la visite a ete ouverte ; sans effet (et sans message) quand le stockage est absent ou leve. */
export function markSeen(m: TourModule): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(tourStorageKey(m), SEEN)
  } catch {
    // Stockage indisponible : la visite s'ouvrira a chaque venue, c'est le comportement voulu (D-17).
  }
}

/**
 * Reponse calculee d'une devinette (D-16) : l'option juste, les cles du texte de justification et les nombres exacts du moteur.
 * `rationals` : les parametres rendus par `Frac` ; `refs` : les parametres qui sont un nom de carte ou d'action, traduits au
 * rendu (la reponse survit a la bascule de langue) ; `params` : les autres parametres, en texte. `also` : les autres options
 * qui sont vraies elles aussi (jamais marquees comme fausses).
 */
export type TourAnswer = {
  correct: string | null
  also?: readonly string[]
  key: MessageKey
  params: Record<string, string>
  refs: Record<string, MessageKey>
  rationals: Record<string, Rational>
}

/** Reglage de la page du module 1 : la carte de J2, le coup de J1 et le profil de J1 (alpha, curseurs). Copie profonde. */
export type M1Setting = { c2: Card; a1: 'mise' | 'check'; profile: ProfileName; alphaK: number; cursors: Cursors }

/** Etat d'une visite : ouverte ou repliee, etape courante (0 = premiere), devinette de l'etape et reglage de la page. */
export type TourViewState = {
  open: boolean
  step: number
  choice: string | null
  checked: boolean
  answer: TourAnswer | null
  /** Reglage de la page au moment du calcul de la reponse (voir `guessStale`). */
  situation: string
  /** Reglage de l'apprenant avant la preparation (D-18) : `null` tant que la visite n'a rien regle. */
  saved: M1Setting | null
  /** Reglage que la preparation a pose : `restoreTour` ne touche un champ que s'il vaut encore cette valeur. */
  prepared: M1Setting | null
  /** La page a deja ete preparee pendant cette ouverture : la visite ne la regle qu'une fois. */
  prepDone: boolean
}

function initialView(m: TourModule): TourViewState {
  // Lue avant le premier rendu : aucun clignotement ouvert puis replie (D-17).
  return {
    open: !readSeen(m),
    step: 0,
    choice: null,
    checked: false,
    answer: null,
    situation: '',
    saved: null,
    prepared: null,
    prepDone: false,
  }
}

export const tourView = $state<Record<TourModule, TourViewState>>({
  m1: initialView('m1'),
  m2: initialView('m2'),
  m3: initialView('m3'),
})

/** Annonce courante de chaque visite (zone `role="status"`) : « Etape k sur n : titre », la fin de visite, le motif d'un refus. */
export const tourStatus = $state<Record<TourModule, string>>({ m1: '', m2: '', m3: '' })

/** Les etapes d'un module, dans l'ordre fixe. */
export function stepsOf(m: TourModule): readonly TourStep[] {
  return TOUR_STEPS[m]
}

/** L'etape affichee d'un module. */
export function currentStep(m: TourModule): TourStep {
  return TOUR_STEPS[m][tourView[m].step]!
}

/** Cle du catalogue d'une partie du texte d'une etape (titre, texte ou nom de la cible). */
export function stepKey(m: TourModule, step: TourStep, part: 'title' | 'text' | 'target'): MessageKey {
  return `tour.${m}.${step.id}.${part}` as MessageKey
}

/** « Etape k sur n : titre » dans la langue du lecteur (espace insecable avant les deux-points en francais). */
function stepAnnouncement(m: TourModule): string {
  const n = TOUR_STEPS[m].length
  const colon = locale.lang === 'fr' ? ' : ' : ': '
  return t('tour.step', { k: String(tourView[m].step + 1), n: String(n) }) + colon + t(stepKey(m, currentStep(m), 'title'))
}

/** Ouvre ou replie la visite. Ouvrir note la visite comme vue ; replier garde l'etape. */
export function toggleTour(m: TourModule): void {
  tourView[m].open = !tourView[m].open
  if (tourView[m].open) {
    markSeen(m)
    enterStep(m)
  } else forgetPreparation(m)
}

/** Etape suivante, annoncee une seule fois ; sans effet a la derniere etape (le bouton y devient « Terminer la visite »). */
export function nextStep(m: TourModule): boolean {
  if (tourView[m].step >= TOUR_STEPS[m].length - 1) return false
  tourView[m].step += 1
  tourStatus[m] = stepAnnouncement(m)
  enterStep(m)
  return true
}

/** Etape precedente, annoncee une seule fois ; sans effet a la premiere etape. */
export function prevStep(m: TourModule): boolean {
  if (tourView[m].step <= 0) return false
  tourView[m].step -= 1
  tourStatus[m] = stepAnnouncement(m)
  enterStep(m)
  return true
}

/** Replie la visite sans rien annoncer (Echap, bascule). L'etape courante est gardee pour la reprise. */
export function closeTour(m: TourModule): void {
  tourView[m].open = false
  forgetPreparation(m)
}

/** Termine la visite : replie l'encart, revient a la premiere etape, annonce `tour.done` ; la page reste telle quelle (D-18). */
export function finishTour(m: TourModule): void {
  tourView[m].open = false
  tourView[m].step = 0
  forgetPreparation(m)
  tourStatus[m] = t('tour.done')
}

// ---- Devinette (D-16, T-05-10) ----

/**
 * Une partie en cours verrouille la visite du module 3 (plan 05-08 la definit) : les modules 1 et 2 n'ont rien a verrouiller,
 * leur visite ne depend d'aucune partie.
 */
export function tourLocked(m: TourModule): boolean {
  void m
  return false
}

/** Cartes que J1 peut tenir, dans l'ordre des cartes : les deux autres que celle de J2. Le module 1 en nomme deux (`c1a`, `c1b`). */
function otherCards(): [(typeof CARDS)[number], (typeof CARDS)[number]] {
  const [a, b] = CARDS.filter((c) => c !== scenario.c2)
  return [a!, b!]
}

/** Noms de cartes de la question du module 1, du reglage actuel de la page (J2 et les deux cartes que J1 peut tenir). */
export function questionRefs(m: TourModule): Record<string, MessageKey> {
  if (m !== 'm1') return {}
  const [c1a, c1b] = otherCards()
  return { c2: `card.${scenario.c2}.name`, c1a: `card.${c1a}.name`, c1b: `card.${c1b}.name` }
}

/**
 * Le reglage de la page dont depend la reponse : la carte de J2 et la CPD de J1 (profil, curseurs). Le module 1 pose la question
 * pour une mise de J1 : le coup observe n'en fait pas partie.
 */
function situationKey(m: TourModule): string {
  if (m !== 'm1') return ''
  return `${scenario.c2}|${scenario.profile}|${JSON.stringify(scenario.cursors)}`
}

/**
 * La reponse du module sur la page telle qu'elle est maintenant. Module 1 : la table de Bayes exacte, construite comme
 * `Calculator.svelte` (J1 selon les curseurs du scenario, J2 Nash), pour la mise de J1 que la question nomme.
 * Les modules 2 et 3 ont leur reponse dans leurs plans (05-06, 05-08) : `null` ici.
 */
function answerFor(m: TourModule): TourAnswer | null {
  if (m !== 'm1') return null
  const [c1a, c1b] = otherCards()
  const net = kuhnNetwork(RationalField, currentP1(), NASH_P2)
  const table = bayesTable(net, scenario.c2, TOUR_M1_CONTEXT.a1)
  const refs = questionRefs('m1')
  const answer = answerM1(table, c1a, c1b)
  if (answer === null) {
    // Observation impossible : aucune loi de repli, le texte de l'etat impossible tient lieu de justification.
    return { correct: null, key: 'bayes.impossible', params: {}, refs: { ...refs, action: `action.${TOUR_M1_CONTEXT.a1}` }, rationals: {} }
  }
  return {
    correct: answer.id,
    // Quand la mise rend la carte certaine, « elle devient egale a 1 » est vrai aussi : l'option n'est pas donnee pour fausse.
    ...(answer.id === 'up' && answer.post.eq(Rational.ONE) ? { also: ['sure'] } : {}),
    key: `tour.m1.a.${answer.id}` as MessageKey,
    params: {},
    refs,
    rationals: { prior: answer.prior, post: answer.post },
  }
}

/** Coche une option ; refuse (faux) une option inconnue de la question ou une devinette deja verifiee. */
export function chooseOption(m: TourModule, id: string): boolean {
  if (tourView[m].checked || !TOUR_OPTIONS[m].includes(id)) return false
  tourView[m].choice = id
  return true
}

/**
 * « Voir le calcul » : calcule la reponse sur la page telle qu'elle est et verrouille les options. Sans choix, rien ne change et le
 * motif est annonce ; deja verifiee, rien n'est recalcule (une seule annonce de verdict).
 */
export function checkGuess(m: TourModule): boolean {
  const view = tourView[m]
  if (view.checked) return false
  if (view.choice === null) {
    tourStatus[m] = t('tour.guess.pick')
    return false
  }
  const answer = answerFor(m)
  if (answer === null) return false
  view.answer = answer
  view.situation = situationKey(m)
  view.checked = true
  return true
}

/** « Changer de reponse » : deverrouille et efface le retour ; le choix reste coche pour etre modifie. */
export function retryGuess(m: TourModule): void {
  tourView[m].checked = false
  tourView[m].answer = null
  tourStatus[m] = ''
}

/** Les options vraies d'une reponse : la bonne et celles qui sont vraies aussi. */
export function acceptedOptions(answer: TourAnswer): readonly string[] {
  return answer.correct === null ? [] : [answer.correct, ...(answer.also ?? [])]
}

/** Verdict de la devinette verifiee : « deviné juste » ou « pas celle-là » ; `null` avant la verification et sans reponse possible. */
export function guessVerdict(m: TourModule): 'match' | 'miss' | null {
  const { checked, answer, choice } = tourView[m]
  if (!checked || answer === null || answer.correct === null || choice === null) return null
  return acceptedOptions(answer).includes(choice) ? 'match' : 'miss'
}

/** Vrai quand la page a change depuis le calcul de la reponse : elle ne dirait plus ce que montre la table a l'ecran. */
export function guessStale(m: TourModule): boolean {
  return tourView[m].checked && tourView[m].situation !== situationKey(m)
}

/** Retire une reponse perimee : la devinette redevient modifiable, le choix est garde. */
export function dropStaleGuess(m: TourModule): void {
  if (guessStale(m)) retryGuess(m)
}

// ---- Preparation de la page et retablissement (D-18) ----

/** Copie profonde du reglage de la page du module 1 (jamais une reference aux curseurs vivants du scenario). */
function copySetting(): M1Setting {
  return {
    c2: scenario.c2,
    a1: scenario.a1,
    profile: scenario.profile,
    alphaK: scenario.alphaK,
    cursors: { bet: { ...scenario.cursors.bet }, call: { ...scenario.cursors.call } },
  }
}

function sameCursors(a: Cursors, b: Cursors): boolean {
  return CARDS.every((c) => a.bet[c] === b.bet[c] && a.call[c] === b.call[c])
}

/** La liste des changements que la preparation annonce (`tour.prep.notice`), construite par le code ; vide si le module ne regle rien. */
export function prepareChanges(m: TourModule): string {
  if (m !== 'm1') return ''
  return t('tour.prep.m1', { c2: t(`card.${TOUR_M1_CONTEXT.c2}.name`), a1: t(`action.${TOUR_M1_CONTEXT.a1}`) })
}

/**
 * Prepare la page pour l'etape qui le demande : memorise le reglage de l'apprenant, puis regle par les fonctions publiques du
 * scenario. Module 1 : J2 tient la Dame, J1 a mise, J1 suit Nash au alpha d'ouverture. Les modules 2 et 3 ont leur preparation
 * dans leurs plans (05-06, 05-08). Faux quand le module ne regle rien.
 */
export function prepareTour(m: TourModule): boolean {
  if (m !== 'm1') return false
  const view = tourView.m1
  view.saved = copySetting()
  scenario.c2 = TOUR_M1_CONTEXT.c2
  setA1(TOUR_M1_CONTEXT.a1)
  setAlpha(DEFAULT_ALPHA_K)
  selectProfile('nash')
  view.prepared = copySetting()
  return true
}

/**
 * Passage sur l'etape courante : si elle prepare la page (`prepares`), que la visite est ouverte, qu'aucune partie ne la verrouille
 * et que la page n'a pas deja ete preparee pendant cette ouverture, la prepare. Jamais avant l'etape qui le demande.
 */
export function enterStep(m: TourModule): boolean {
  const view = tourView[m]
  if (!view.open || view.prepDone || tourLocked(m) || !currentStep(m).prepares) return false
  view.prepDone = true
  return prepareTour(m)
}

/** La visite se ferme : le reglage memorise est oublie (le bouton « Retablir » disparait), la page reste telle quelle (D-18). */
function forgetPreparation(m: TourModule): void {
  tourView[m].saved = null
  tourView[m].prepared = null
  tourView[m].prepDone = false
}

/** Remet le profil de J1 memorise : Nash au alpha courant, un profil nomme, ou les six curseurs un par un (profil libre). */
function restoreProfile(saved: M1Setting): void {
  if (saved.profile === 'libre') {
    for (const c of CARDS) {
      setCursor('bet', c, saved.cursors.bet[c])
      setCursor('call', c, saved.cursors.call[c])
    }
  } else selectProfile(saved.profile)
}

/**
 * « Retablir mon reglage » : remet chaque champ memorise, mais seulement s'il vaut encore la valeur que la preparation avait posee
 * (ce que l'apprenant a change depuis est a lui). Le profil de J1 est un seul champ : profil et curseurs doivent etre intacts.
 */
export function restoreTour(m: TourModule): void {
  const { saved, prepared } = tourView[m]
  if (m !== 'm1' || saved === null || prepared === null) return
  const sameC2 = scenario.c2 === prepared.c2
  const sameA1 = scenario.a1 === prepared.a1
  const sameAlpha = scenario.alphaK === prepared.alphaK
  const sameProfile = scenario.profile === prepared.profile && sameCursors(scenario.cursors, prepared.cursors)
  if (sameC2) scenario.c2 = saved.c2
  if (sameA1) setA1(saved.a1)
  if (sameAlpha) setAlpha(saved.alphaK)
  if (sameProfile) restoreProfile(saved)
  tourView[m].saved = null
  tourView[m].prepared = null
  tourStatus[m] = t('tour.prep.restored')
}
