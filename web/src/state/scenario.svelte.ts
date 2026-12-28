/**
 * Store du scenario : tout ce que la langue ne doit jamais modifier (D-06, Pitfall 4).
 * Ce module n'importe rien de locale.svelte.ts, et inversement.
 * Defaut : J2 tient la Dame, J1 a mise, alpha = 2/12 = 1/6 (indifference exacte), fractions.
 * Le type de a1 est l'union litterale, structurellement egale au type A1 du calculateur.
 *
 * Profil de J1 et six curseurs entiers sur 12 (D-09) :
 * - choisir un profil positionne les curseurs (Nash : famille d'alpha courant ; Libre : rien ne bouge) ;
 * - toucher un curseur bascule en Libre ;
 * - une valeur hors grille leve RangeError avant toute ecriture : jamais d'arrondi silencieux.
 *
 * Point de vue exterieur (INF-03) : `p2` (six curseurs de J2, Nash par defaut) et les coups observes `a2`, `a3`.
 * `setA1` remet `a2` au premier coup legal et `a3` a « pas encore jouee » (null) ; la carte de J2 du calculateur
 * n'entre jamais dans le point de vue exterieur. Le calculateur de phase 1 garde NASH_P2 (currentP2 ne le concerne pas).
 */
import { legalA2, legalA3, type Card, type P1Cpd, type P2Cpd } from '../core/kuhn/network'
import type { A2 } from '../core/kuhn/payoff'
import type { Rational } from '../core/num/rational'
import {
  ALPHA_MAX_K,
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

/** Valeur d'ouverture d'alpha (k/12) : la visite guidee y revient pour la preparation du module 1 (D-18). */
export const DEFAULT_ALPHA_K = 2

export const scenario = $state({
  alphaK: DEFAULT_ALPHA_K,
  display: 'fraction' as 'fraction' | 'decimal',
  c2: 'D' as Card,
  a1: 'mise' as 'mise' | 'check',
  profile: 'nash' as ProfileName,
  cursors: nashCursors(DEFAULT_ALPHA_K) as Cursors,
  p2: copyCursors(NASH_P2_CURSORS),
  a2: 'suit' as A2,
  a3: null as 'suit' | 'couche' | null,
})

/** Copie profonde : assigner PRESETS tel quel ferait ecrire les curseurs dans la table de reference. */
function copyCursors(c: Cursors): Cursors {
  return { bet: { ...c.bet }, call: { ...c.call } }
}

export function selectProfile(name: ProfileName): void {
  if (name === 'nash') scenario.cursors = nashCursors(scenario.alphaK)
  else if (name !== 'libre') scenario.cursors = copyCursors(PRESETS[name])
  scenario.profile = name
}

export function setAlpha(k: number): void {
  assertGridValue(k, ALPHA_MAX_K, 'setAlpha')
  scenario.alphaK = k
  if (scenario.profile === 'nash') scenario.cursors = nashCursors(k)
}

export function setCursor(kind: 'bet' | 'call', card: Card, k: number): void {
  assertGridValue(k, CURSOR_DEN, `setCursor ${kind}.${card}`)
  scenario.cursors[kind][card] = k
  scenario.profile = 'libre'
}

export function currentP1(): P1Cpd<Rational> {
  return toP1Cpd(scenario.cursors)
}

/** Change l'action de J1 (sans effet si elle ne change pas) : le coup de J2 revient au premier coup legal et la reponse de J1 a « pas encore jouee ». */
export function setA1(a1: 'mise' | 'check'): void {
  if (a1 === scenario.a1) return
  scenario.a1 = a1
  scenario.a2 = legalA2(a1)[0]
  scenario.a3 = null
}

/** Change le coup observe de J2 (un coup legal apres l'action de J1) ; la reponse de J1 revient a « pas encore jouee ». */
export function setA2(a2: A2): void {
  if (!(legalA2(scenario.a1) as readonly string[]).includes(a2)) {
    throw new RangeError(`setA2 : ${a2} illegal apres ${scenario.a1}`)
  }
  scenario.a2 = a2
  scenario.a3 = null
}

/** Change la reponse observee de J1 : null (pas encore jouee) ou un coup legal apres (a1, a2). */
export function setA3(a3: 'suit' | 'couche' | null): void {
  if (a3 !== null && !legalA3(scenario.a1, scenario.a2).includes(a3)) {
    throw new RangeError(`setA3 : ${a3} illegal apres ${scenario.a1}, ${scenario.a2}`)
  }
  scenario.a3 = a3
}

/** Curseur de J2 : `call` = P(A2 = suit | C2, mise), `bet` = P(A2 = mise | C2, check). Hors grille : RangeError, rien d'ecrit. */
export function setP2Cursor(kind: 'bet' | 'call', card: Card, k: number): void {
  assertGridValue(k, CURSOR_DEN, `setP2Cursor ${kind}.${card}`)
  scenario.p2[kind][card] = k
}

/** Remet la strategie de J2 sur Nash (copie : la reference NASH_P2_CURSORS n'est jamais ecrite). */
export function resetP2Nash(): void {
  scenario.p2 = copyCursors(NASH_P2_CURSORS)
}

export function currentP2(): P2Cpd<Rational> {
  return toP2Cpd(scenario.p2)
}
