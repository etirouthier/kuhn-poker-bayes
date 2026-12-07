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
 */
import type { Card, P1Cpd } from '../core/kuhn/network'
import type { Rational } from '../core/num/rational'
import {
  ALPHA_MAX_K,
  CURSOR_DEN,
  PRESETS,
  assertGridValue,
  nashCursors,
  toP1Cpd,
  type Cursors,
  type ProfileName,
} from '../core/kuhn/presets'

export const scenario = $state({
  alphaK: 2,
  display: 'fraction' as 'fraction' | 'decimal',
  c2: 'D' as Card,
  a1: 'mise' as 'mise' | 'check',
  profile: 'nash' as ProfileName,
  cursors: nashCursors(2) as Cursors,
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
