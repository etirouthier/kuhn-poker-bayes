/**
 * Etat du module Inference : le reseau, l'ordre et la trace d'elimination de la situation du calculateur,
 * et le lecteur de l'animation. Le scenario est lu ici, jamais ecrit ; ce module n'importe rien de
 * locale.svelte.ts (la langue ne change ni l'etape ni la trace).
 * Pour l'instant J2 joue Nash comme dans le calculateur ; la CPD de J2 reglable vient avec le point de vue exterieur.
 */
import type { VeTrace } from '../core/bn/trace'
import { QUERY, eliminableVariables, eliminationTrace } from '../core/kuhn/elimination'
import type { OrderCost } from '../core/kuhn/orders'
import { NASH_P2, kuhnNetwork, type KuhnNetwork } from '../core/kuhn/network'
import { RationalField } from '../core/num/field'
import type { Rational } from '../core/num/rational'
import { createPlayer } from './player.svelte'
import { currentP1, scenario } from './scenario.svelte'

export function inferenceNetwork(): KuhnNetwork<Rational> {
  return kuhnNetwork(RationalField, currentP1(), NASH_P2)
}

/** Ordre d'elimination : variables ni observees ni demandees, en ordre topologique (parents d'abord). */
export function veOrder(): string[] {
  return eliminableVariables({ C2: scenario.c2, A1: scenario.a1 }, QUERY)
}

export function veTrace(): VeTrace {
  return eliminationTrace(inferenceNetwork(), scenario.c2, scenario.a1, veOrder())
}

/**
 * Cle de la situation qui pilote l'animation : carte de J2, action de J1, profil, curseurs et alpha de J1.
 * Ni l'affichage (fraction/decimal) ni la langue n'y entrent : les changer garde l'etape. Lue par un $effect
 * qui la passe a `vePlayer.syncSituation`.
 */
export function veSituationKey(): string {
  return JSON.stringify({
    c2: scenario.c2,
    a1: scenario.a1,
    profile: scenario.profile,
    alphaK: scenario.alphaK,
    cursors: scenario.cursors,
  })
}

// Une seule trace calculee par changement de situation : le lecteur ne la recalcule pas a chaque lecture.
const stepCount = $derived(veTrace().steps.length)

/** Cree au niveau du module : la bascule de langue ne le recree jamais. */
export const vePlayer = createPlayer(() => stepCount)

/**
 * Facteur dont la bulle est ouverte dans l'animation d'elimination (id de la trace), ou null. Au niveau du module,
 * comme `vePlayer` : la bascule de langue ne le recree pas. Ecrit par Inference.svelte (ouverture, fermeture,
 * regle de bubbleAfterStep) ; la trace de l'etape courante dit si ce facteur existe encore.
 */
export const veBubble = $state({ open: null as string | null })

// Stub for the RED commit: the order state is not written yet.
export type OrderMode = 'topo' | 'inverse' | 'libre'
export function veOrderMode(): OrderMode {
  return 'topo'
}
export function veFreeOrder(): string[] {
  return []
}
export function setOrderMode(_mode: OrderMode): void {}
export function moveFree(_index: number, _dir: -1 | 1): boolean {
  return false
}
export function veOrderCosts(): { id: 'topo' | 'inverse' | 'libre'; order: string[]; cost: OrderCost }[] {
  return []
}
