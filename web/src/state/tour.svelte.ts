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
 *
 * Module 3 (D-18, T-05-19, T-05-20) : la visite ne touche jamais a une partie. Elle n'importe du store du module 3 que le verrou,
 * le lecteur de l'etape 1, `requestPosition` et la lecture des posteriors : ni `revealLive`, ni `decide`, ni `nextHand`, ni
 * `restartGame`, ni `setLiveSeed`, ni `setLivePrior`, ni la vraie CPD de J1. Sa seule preparation est la position du lecteur.
 */
import { bayesTable } from '../core/kuhn/calculator'
import { CARDS, kuhnNetwork, NASH_P2, type Card } from '../core/kuhn/network'
import type { Cursors, ProfileName } from '../core/kuhn/presets'
import { RationalField } from '../core/num/field'
import { Rational } from '../core/num/rational'
import { PARAM_IDS } from '../core/posterior/priors'
import { CREDIBLE_LEVEL } from '../core/posterior/constants'
import { answerM1, answerM2, answerM3 } from '../core/tour/answers'
import {
  TOUR_M1_CONTEXT,
  TOUR_M3_HANDS,
  TOUR_OPTIONS,
  TOUR_STEPS,
  tourStorageKey,
  type TourModule,
  type TourStep,
} from '../core/tour/steps'
import type { MessageKey } from '../i18n/fr'
import { formatCount, formatLevel } from '../ui/format'
import {
  HIST_PAGE_SIZE,
  estSituationKey,
  estView,
  estimation,
  filteredHands,
  hiddenHands,
  histPage,
  histPageCount,
  selectHand,
  setHistFilter,
  setHistPage,
  setReveal,
  type HistFilter,
} from './estimation.svelte'
import { live, livePlayer, posteriorAtPosition, requestPosition } from './live.svelte'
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
  /** Les parametres qui sont des flottants calcules (log-vraisemblances) : rendus par `Flt` avec leur « ≈ », jamais en texte nu. */
  floats?: Record<string, number>
}

/** Reglage de la page du module 1 : la carte de J2, le coup de J1 et le profil de J1 (alpha, curseurs). Copie profonde. */
export type M1Setting = { c2: Card; a1: 'mise' | 'check'; profile: ProfileName; alphaK: number; cursors: Cursors }

/**
 * Reglage de la page du module 2 que la visite touche (D-18) : la donne de l'etape E (`null` = la premiere donne cachee, le
 * defaut du module), le filtre et la page de l'historique, l'interrupteur « vraie carte ». Copie par valeur.
 */
export type M2Setting = { selected: number | null; filter: HistFilter; page: number; reveal: boolean }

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
  /** Pendants du module 2 de `saved` et `prepared` (le reglage de la page n'a pas la meme forme). */
  savedM2: M2Setting | null
  preparedM2: M2Setting | null
  /** Pendants du module 3 : la position du lecteur de l'etape 1 avant la visite, et celle que la visite a posee. */
  savedPos: number | null
  preparedPos: number | null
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
    savedM2: null,
    preparedM2: null,
    savedPos: null,
    preparedPos: null,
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
 * Une partie en cours verrouille la visite du module 3 (D-18) : la visite ne regle alors rien et la question qui demande de
 * deplacer le lecteur est remplacee. Les modules 1 et 2 n'ont rien a verrouiller, leur visite ne depend d'aucune partie.
 */
export function tourLocked(m: TourModule): boolean {
  return m === 'm3' && live.locked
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
  // Module 2 : la reponse porte sur la trace EM de l'historique ; tout ce qui change l'historique la rend perimee.
  if (m === 'm2') return estSituationKey()
  // Module 3 : la reponse porte sur les posteriors du prior et de la graine de la page.
  if (m === 'm3') return `${live.seed}|${live.prior}`
  if (m !== 'm1') return ''
  return `${scenario.c2}|${scenario.profile}|${JSON.stringify(scenario.cursors)}`
}

/**
 * Module 2 (D-16) : la reponse vient de la trace de log-vraisemblance de l'EM de la page, rien d'autre (`answerM2` ne recoit
 * pas les mains, donc jamais une carte cachee). Bonne option `up` si la trace ne baisse jamais ET que l'EM a abouti ; sinon aucune
 * option n'est donnee pour juste. Les nombres sont rendus au moment de l'affichage (accesseurs), dans la langue du lecteur.
 */
function answerForM2(): TourAnswer | null {
  const run = estimation().em
  if (run.trace.length === 0) return null
  const a = answerM2(run.trace)
  const up = a.id === 'up' && run.status === 'ok'
  return {
    correct: up ? 'up' : null,
    key: up ? 'tour.m2.a.up' : 'tour.m2.a.other',
    params: {
      get it() {
        return formatCount(a.it, locale.lang)
      },
    },
    refs: {},
    rationals: {},
    // Des flottants : la justification les rend par `Flt` (« ≈ »), pas comme du texte exact (WR-B05).
    floats: { first: a.first, last: a.last },
  }
}

/**
 * Module 3 (D-16) : la reponse vient des largeurs d'intervalle des deux posteriors de la page, aux mains 0 et {n}, sous le prior
 * de l'apprenant. `null` tant que l'un des deux n'est pas calcule : « Voir le calcul » reste alors inactif. Ces largeurs ne sont
 * que des comptes observes : ni la carte cachee ni la vraie CPD de J1 n'y entrent (T-05-20).
 */
function answerForM3(): TourAnswer | null {
  const first = posteriorAtPosition(0)
  const last = posteriorAtPosition(TOUR_M3_HANDS)
  if (first === null || last === null) return null
  const widths = (r: NonNullable<typeof first>) => Object.fromEntries(PARAM_IDS.map((p) => [p, r.params[p].width])) as Record<(typeof PARAM_IDS)[number], number>
  const a = answerM3(widths(first), widths(last))
  // Une largeur plus grande n'est pas une largeur egale : quand des intervalles se sont elargis, la justification le dit.
  const key = a.id !== 'all' && a.grew > 0 ? `tour.m3.a.${a.id}.grew` : `tour.m3.a.${a.id}`
  return {
    correct: a.id,
    key: key as MessageKey,
    params: {
      get k() {
        return formatCount(a.k, locale.lang)
      },
      get grew() {
        return formatCount(a.grew, locale.lang)
      },
      get total() {
        return formatCount(a.total, locale.lang)
      },
      get n() {
        return formatCount(TOUR_M3_HANDS, locale.lang)
      },
    },
    refs: {},
    rationals: {},
  }
}

/**
 * Vrai quand la reponse de la devinette peut etre calculee sur la page telle qu'elle est : toujours pour les modules 1 et 2, et
 * pour le module 3 quand les posteriors des mains 0 et {n} sont calcules (« Voir le calcul » reste `aria-disabled` sinon).
 */
export function answerReady(m: TourModule): boolean {
  if (m !== 'm3') return true
  return posteriorAtPosition(0) !== null && posteriorAtPosition(TOUR_M3_HANDS) !== null
}

/** Nombre de mains lues par la question du module 3, en texte dans la langue ; vide pour les autres modules. */
export function questionNumbers(m: TourModule): Record<string, string> {
  if (m !== 'm3') return {}
  return { n: formatCount(TOUR_M3_HANDS, locale.lang), level: formatLevel(CREDIBLE_LEVEL, locale.lang) }
}

/**
 * La reponse du module sur la page telle qu'elle est maintenant. Module 1 : la table de Bayes exacte, construite comme
 * `Calculator.svelte` (J1 selon les curseurs du scenario, J2 Nash), pour la mise de J1 que la question nomme.
 * Module 2 : la trace EM de la page (`answerForM2`). Module 3 : les largeurs d'intervalle des posteriors (`answerForM3`).
 */
export function answerFor(m: TourModule): TourAnswer | null {
  if (m === 'm2') return answerForM2()
  if (m === 'm3') return answerForM3()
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
  if (view.checked || tourLocked(m)) return false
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
  if (m === 'm2') {
    // Sans donne a carte cachee dans l'historique, la visite ne regle rien et n'annonce rien.
    const first = hiddenHands()[0]
    return first === undefined ? '' : t('tour.prep.m2', { deal: formatCount(first.n, locale.lang) })
  }
  if (m === 'm3') return tourLocked('m3') ? '' : t('tour.prep.m3', { n: formatCount(TOUR_M3_HANDS, locale.lang) })
  if (m !== 'm1') return ''
  return t('tour.prep.m1', { c2: t(`card.${TOUR_M1_CONTEXT.c2}.name`), a1: t(`action.${TOUR_M1_CONTEXT.a1}`) })
}

/** Vrai quand la visite a memorise un reglage de l'apprenant a rendre (le bouton « Retablir » est alors propose). */
export function hasSavedSetting(m: TourModule): boolean {
  if (m === 'm2') return tourView.m2.savedM2 !== null
  if (m === 'm3') return tourView.m3.savedPos !== null
  return tourView[m].saved !== null
}

/** Reglage actuel de la page du module 2 : `selected` n'est connu que pour la situation courante (sinon le defaut). */
function currentM2Setting(): M2Setting {
  const fresh = estView.key === estSituationKey()
  return { selected: fresh ? estView.selected : null, filter: estView.filter, page: histPage(), reveal: estView.reveal }
}

/**
 * Module 2 (D-18) : la page affiche la premiere donne a carte de J1 cachee, avec l'interrupteur « vraie carte » desactive (T-05-14),
 * dans la liste de l'historique (filtre « cartes montrees » levé, page de la donne). Memorise le reglage d'avant. Sans donne cachee :
 * ne regle rien, ne memorise rien.
 */
function prepareM2(): boolean {
  const first = hiddenHands()[0]
  if (first === undefined) return false
  const view = tourView.m2
  view.savedM2 = currentM2Setting()
  setReveal(false)
  selectHand(first.n)
  // La donne cachee doit figurer dans la liste affichee : le filtre « montrees » l'exclut, une autre page la masque.
  if (estView.filter === 'shown') setHistFilter('all')
  const index = filteredHands().findIndex((h) => h.n === first.n)
  if (index >= 0) setHistPage(Math.min(Math.floor(index / HIST_PAGE_SIZE) + 1, histPageCount()))
  view.preparedM2 = currentM2Setting()
  return true
}

/**
 * Module 3 (D-18) : le lecteur de l'etape 1 passe a la main {n}, rien d'autre. Sur une partie verrouillee, rien n'est regle ni
 * memorise. Le lecteur est mis en pause, le posterior de la main {n} demande (le calcul va jusque-la) puis le lecteur y est place :
 * il s'y rend des que le calcul l'a produit. Ni la graine, ni le prior, ni la revelation, ni la partie ne sont touches.
 */
function prepareM3(): boolean {
  if (tourLocked('m3')) return false
  const view = tourView.m3
  view.savedPos = live.position
  livePlayer.pause()
  void requestPosition(TOUR_M3_HANDS)
  livePlayer.goto(TOUR_M3_HANDS)
  view.preparedPos = TOUR_M3_HANDS
  return true
}

/**
 * Prepare la page pour l'etape qui le demande : memorise le reglage de l'apprenant, puis regle par les fonctions publiques du
 * scenario. Module 1 : J2 tient la Dame, J1 a mise, J1 suit Nash au alpha d'ouverture. Module 2 : une donne a carte cachee
 * (`prepareM2`). Le module 3 a sa preparation dans son plan (05-08). Faux quand le module ne regle rien.
 */
export function prepareTour(m: TourModule): boolean {
  if (m === 'm2') return prepareM2()
  if (m === 'm3') return prepareM3()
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
  tourView[m].savedM2 = null
  tourView[m].preparedM2 = null
  tourView[m].savedPos = null
  tourView[m].preparedPos = null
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
 * Retablissement du module 2, champ par champ : un champ n'est rendu que s'il vaut encore ce que la preparation avait pose
 * (ce que l'apprenant a change depuis est a lui). Les comparaisons sont faites avant toute ecriture : changer le filtre remet la
 * page a 1. La donne `null` (defaut) n'est pas reecrite : le defaut affiche la meme premiere donne cachee.
 */
function restoreM2(): void {
  const { savedM2: saved, preparedM2: prepared } = tourView.m2
  if (saved === null || prepared === null) return
  const now = currentM2Setting()
  const sameSelected = now.selected === prepared.selected
  const sameFilter = now.filter === prepared.filter
  const samePage = now.page === prepared.page
  const sameReveal = now.reveal === prepared.reveal
  if (sameSelected && saved.selected !== null && saved.selected !== prepared.selected) selectHand(saved.selected)
  if (sameFilter && saved.filter !== prepared.filter) setHistFilter(saved.filter)
  if (sameFilter && samePage && histPage() !== saved.page) setHistPage(Math.min(saved.page, histPageCount()))
  if (sameReveal) setReveal(saved.reveal)
  tourView.m2.savedM2 = null
  tourView.m2.preparedM2 = null
  tourStatus.m2 = t('tour.prep.restored')
}

/**
 * Retablissement du module 3 : le lecteur retrouve sa position d'avant, mais seulement s'il est encore a la main {n} que la
 * visite avait posee (l'apprenant l'a deplace : sa position est a lui) et si aucune partie ne le fige.
 */
function restoreM3(): void {
  const { savedPos: saved, preparedPos: prepared } = tourView.m3
  if (saved === null || prepared === null) return
  // Le lecteur est a la main posee par la visite, ou attend encore qu'elle soit calculee. On lit la cible du lecteur, pas celle
  // du calcul : un calcul deja lance vers une main plus lointaine garde sa propre cible (course observee en test).
  const arrived = live.position === prepared
  const heading = livePlayer.pendingTarget === prepared
  if (!live.locked && (arrived || heading)) {
    livePlayer.pause()
    livePlayer.goto(saved)
  }
  tourView.m3.savedPos = null
  tourView.m3.preparedPos = null
  tourStatus.m3 = t('tour.prep.restored')
}

/**
 * « Retablir mon reglage » : remet chaque champ memorise, mais seulement s'il vaut encore la valeur que la preparation avait posee
 * (ce que l'apprenant a change depuis est a lui). Le profil de J1 est un seul champ : profil et curseurs doivent etre intacts.
 */
export function restoreTour(m: TourModule): void {
  if (m === 'm2') return restoreM2()
  if (m === 'm3') return restoreM3()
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
