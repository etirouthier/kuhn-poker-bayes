/**
 * Store des visites guidees (WEB-09, D-15 a D-18). Un petit etat par module : visite ouverte ou repliee, etape courante,
 * annonce de la zone `role="status"`. L'etat vit au niveau du module : il survit a la bascule de langue (le texte
 * affiche vient de `t()`, jamais de l'etat).
 *
 * Memoire « vue » (D-17) : la cle `kuhn.tour.{module}.v1` du navigateur recoit la chaine "1" a la premiere ouverture ; toute autre
 * valeur vaut « non vue ». Lecture et ecriture sont gardees (`typeof window`, `try/catch`) : un stockage absent, bloque ou qui
 * leve laisse la visite s'ouvrir a chaque venue, sans message. C'est le seul fichier de l'application qui touche au stockage
 * du navigateur (garde statique de `live-static.test.ts`), et il n'y ecrit rien d'autre qu'un booleen par module (T-05-09).
 */
import { TOUR_STEPS, tourStorageKey, type TourModule, type TourStep } from '../core/tour/steps'
import type { Rational } from '../core/num/rational'
import type { MessageKey } from '../i18n/fr'
import { locale, t } from './locale.svelte'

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
 * rendu (la reponse survit a la bascule de langue) ; `params` : les autres parametres, en texte.
 */
export type TourAnswer = {
  correct: string | null
  also?: readonly string[]
  key: MessageKey
  params: Record<string, string>
  refs: Record<string, MessageKey>
  rationals: Record<string, Rational>
}

/** Etat d'une visite : ouverte ou repliee, etape courante (0 = premiere) et devinette de l'etape. */
export type TourViewState = {
  open: boolean
  step: number
  choice: string | null
  checked: boolean
  answer: TourAnswer | null
}

function initialView(m: TourModule): TourViewState {
  // Lue avant le premier rendu : aucun clignotement ouvert puis replie (D-17).
  return { open: !readSeen(m), step: 0, choice: null, checked: false, answer: null }
}

export const tourView = $state<Record<TourModule, TourViewState>>({
  m1: initialView('m1'),
  m2: initialView('m2'),
  m3: initialView('m3'),
})

/** Annonce courante de chaque visite (zone `role="status"`) : « Etape k sur n : titre », la fin de visite, le reglage retabli. */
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
  if (tourView[m].open) markSeen(m)
}

/** Etape suivante, annoncee une seule fois ; sans effet a la derniere etape (le bouton y devient « Terminer la visite »). */
export function nextStep(m: TourModule): boolean {
  if (tourView[m].step >= TOUR_STEPS[m].length - 1) return false
  tourView[m].step += 1
  tourStatus[m] = stepAnnouncement(m)
  return true
}

/** Etape precedente, annoncee une seule fois ; sans effet a la premiere etape. */
export function prevStep(m: TourModule): boolean {
  if (tourView[m].step <= 0) return false
  tourView[m].step -= 1
  tourStatus[m] = stepAnnouncement(m)
  return true
}

/** Replie la visite sans rien annoncer (Echap, bascule). L'etape courante est gardee pour la reprise. */
export function closeTour(m: TourModule): void {
  tourView[m].open = false
}

/** Termine la visite : replie l'encart, revient a la premiere etape, annonce `tour.done` ; la page reste telle quelle (D-18). */
export function finishTour(m: TourModule): void {
  tourView[m].open = false
  tourView[m].step = 0
  tourStatus[m] = t('tour.done')
}

// ---- Devinette (D-16) : RED stubs (plan 05-04, task 2), replaced by the real functions in the GREEN commit ----

export function chooseOption(m: TourModule, id: string): boolean {
  void m
  void id
  return false
}

export function checkGuess(m: TourModule): boolean {
  void m
  return false
}

export function retryGuess(m: TourModule): void {
  void m
}

export function guessVerdict(m: TourModule): 'match' | 'miss' | null {
  void m
  return null
}

export function guessStale(m: TourModule): boolean {
  void m
  return false
}

export function dropStaleGuess(m: TourModule): void {
  void m
}

export function tourLocked(m: TourModule): boolean {
  void m
  return false
}
