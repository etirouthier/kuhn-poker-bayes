/**
 * Etat du module Inference : le reseau, l'ordre et la trace d'elimination de la situation du calculateur,
 * et le lecteur de l'animation. Le scenario est lu ici, jamais ecrit ; ce module n'importe rien de
 * locale.svelte.ts (la langue ne change ni l'etape ni la trace).
 * Pour l'instant J2 joue Nash comme dans le calculateur ; la CPD de J2 reglable vient avec le point de vue exterieur.
 */
import type { VeTrace } from '../core/bn/trace'
import { QUERY, eliminableVariables, eliminationTrace } from '../core/kuhn/elimination'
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

// Une seule trace calculee par changement de situation : le lecteur ne la recalcule pas a chaque lecture.
const stepCount = $derived(veTrace().steps.length)

/** Cree au niveau du module : la bascule de langue ne le recree jamais. */
export const vePlayer = createPlayer(() => stepCount)
