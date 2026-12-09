/**
 * Etat du module Inference : le reseau, l'ordre et la trace d'elimination de la situation du calculateur,
 * et le lecteur de l'animation. Le scenario est lu ici, jamais ecrit ; ce module n'importe rien de
 * locale.svelte.ts (la langue ne change ni l'etape ni la trace).
 * La CPD de J2 est celle des six curseurs du scenario (currentP2, Nash par defaut) : toute la chaine d'inference du module
 * (elimination, cliques, enumeration, loi jointe, frequences, point de vue exterieur) en derive. Le calculateur de
 * phase 1 garde NASH_P2 et ne lit pas ce module.
 */
import type { CtTrace, VeTrace } from '../core/bn/trace'
import { cliqueTrace } from '../core/kuhn/cliques'
import { QUERY, eliminableVariables, eliminationTrace } from '../core/kuhn/elimination'
import type { JointLevelName } from '../core/kuhn/jointTable'
import { comparisonEntries, moveInOrder, namedOrders, orderCost, type ComparisonEntry, type OrderCost } from '../core/kuhn/orders'
import { kuhnNetwork, legalA2, legalA3, type KuhnNetwork } from '../core/kuhn/network'
import { outsideView, type OutsideView } from '../core/kuhn/outside'
import type { A2 } from '../core/kuhn/payoff'
import { RationalField } from '../core/num/field'
import type { Rational } from '../core/num/rational'
import { createPlayer } from './player.svelte'
import { currentP1, currentP2, scenario } from './scenario.svelte'

export function inferenceNetwork(): KuhnNetwork<Rational> {
  return kuhnNetwork(RationalField, currentP1(), currentP2())
}

/**
 * Coups observes (A2, A3) lus dans le scenario, ramenes a un etat legal apres l'action de J1. setA1/setA2/setA3 ne
 * produisent jamais d'etat illegal ; ce garde ne sert qu'a une ecriture directe de scenario.a1 (tests, outils), pour que
 * le calcul ne leve pas : le premier coup legal et « pas encore jouee » sont les valeurs par defaut du module.
 */
export function observedMoves(): { a2: A2; a3: 'suit' | 'couche' | null } {
  const legal = legalA2(scenario.a1) as readonly A2[]
  const a2 = legal.includes(scenario.a2) ? scenario.a2 : legal[0]!
  const a3 = scenario.a3 !== null && legalA3(scenario.a1, a2).includes(scenario.a3) ? scenario.a3 : null
  return { a2, a3 }
}

/**
 * Point de vue exterieur : P(J2 gagne | coups observes), pour un observateur qui ne voit aucune carte. La carte de J2 du
 * calculateur n'est pas lue (outsideView ne la recoit pas) ; la CPD de J2 est celle des curseurs.
 */
export function outside(): OutsideView {
  const { a2, a3 } = observedMoves()
  return outsideView(inferenceNetwork(), scenario.a1, a2, a3)
}

export type OrderMode = 'topo' | 'inverse' | 'libre'

// Choix de l'ordre d'elimination : le mode et, en mode libre, la sequence. Au niveau du module, comme `vePlayer` : la
// bascule de langue ne les recree pas. La sequence libre n'evolue que par moveInOrder (echange de voisins), donc c'est
// toujours une permutation des variables a eliminer.
const orderState = $state({ mode: 'topo' as OrderMode, free: [] as string[] })

const eliminable = (): string[] => eliminableVariables({ C2: scenario.c2, A1: scenario.a1 }, QUERY)

/** Sequence libre si c'est une permutation des variables a eliminer ; sinon null (l'ordre topologique la remplace). */
function validFree(): string[] | null {
  const wanted = [...eliminable()].sort()
  const given = [...orderState.free].sort()
  return wanted.length === given.length && wanted.every((v, k) => v === given[k]) ? [...orderState.free] : null
}

export function veOrderMode(): OrderMode {
  return orderState.mode
}

/** Sequence de l'ordre libre (vide tant qu'on n'est jamais passe en mode libre). */
export function veFreeOrder(): string[] {
  return [...orderState.free]
}

/**
 * Ordre d'elimination actif : variables ni observees ni demandees. Les ordres nommes viennent du moteur (namedOrders :
 * parents d'abord, puis l'inverse) ; l'ordre libre est la sequence choisie par l'apprenant.
 */
export function veOrder(): string[] {
  const named = namedOrders(eliminable())
  if (orderState.mode === 'inverse') return named.inverse
  if (orderState.mode === 'libre') return validFree() ?? named.topo
  return named.topo
}

/** Change de mode. Entrer en mode libre part de la sequence active : rien ne saute au changement de mode. */
export function setOrderMode(mode: OrderMode): void {
  if (mode === orderState.mode) return
  if (mode === 'libre') orderState.free = veOrder()
  orderState.mode = mode
}

/** Echange la variable `index` de l'ordre libre avec son voisin ; false (rien ne change) aux bornes ou hors du mode libre. */
export function moveFree(index: number, dir: -1 | 1): boolean {
  if (orderState.mode !== 'libre') return false
  const next = moveInOrder(veOrder(), index, dir)
  if (next === null) return false
  orderState.free = next
  return true
}

/** Les ordres a comparer (nommes, plus le libre s'il differe) et le cout de chacun, lu dans la trace du moteur. */
export function veOrderCosts(): (ComparisonEntry & { cost: OrderCost })[] {
  const net = inferenceNetwork()
  const free = orderState.mode === 'libre' ? veOrder() : null
  return comparisonEntries(namedOrders(eliminable()), free).map((entry) => ({
    ...entry,
    cost: orderCost(eliminationTrace(net, scenario.c2, scenario.a1, entry.order)),
  }))
}

export function veTrace(): VeTrace {
  return eliminationTrace(inferenceNetwork(), scenario.c2, scenario.a1, veOrder())
}

/** Part de la cle de situation commune aux deux animations : ce qui change les tables, sans l'ordre d'elimination. */
function situationBase() {
  return {
    c2: scenario.c2,
    a1: scenario.a1,
    profile: scenario.profile,
    alphaK: scenario.alphaK,
    cursors: scenario.cursors,
    p2: scenario.p2,
  }
}

/**
 * Cle de la situation qui pilote l'animation d'elimination : carte de J2, action de J1, profil, curseurs et alpha de J1,
 * strategie de J2 (six curseurs),
 * et ordre d'elimination (la sequence, pas le mode : un ordre libre egal a un ordre nomme ne remet rien a zero).
 * Ni l'affichage (fraction/decimal) ni la langue n'y entrent : les changer garde l'etape. Lue par un $effect
 * qui la passe a `vePlayer.syncSituation`.
 */
export function veSituationKey(): string {
  return JSON.stringify({ ...situationBase(), order: veOrder() })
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

/** Trace de l'arbre de cliques de la situation du calculateur : elle ne depend pas de l'ordre d'elimination. */
export function ctTrace(): CtTrace {
  return cliqueTrace(inferenceNetwork(), scenario.c2, scenario.a1)
}

/**
 * Cle de situation de l'arbre de cliques : celle de l'elimination sans l'ordre (l'arbre n'en depend pas, changer l'ordre
 * ne remet donc pas l'arbre a zero, T-02-33). Meme regle pour l'affichage et la langue : ils ne la changent pas.
 */
export function ctSituationKey(): string {
  return JSON.stringify(situationBase())
}

const ctStepCount = $derived(ctTrace().steps.length)

/** Lecteur de l'arbre de cliques, distinct de `vePlayer` : les deux animations ne se pilotent jamais (T-02-33). */
export const ctPlayer = createPlayer(() => ctStepCount)

/** Facteur dont la bulle est ouverte dans l'arbre de cliques (id de la trace), ou null ; distinct de `veBubble`. */
export const ctBubble = $state({ open: null as string | null })

/**
 * Niveau d'evidence montre par la loi jointe (INF-08) : aucune, l'action de J1, ou l'action de J1 et la carte de J2.
 * Au niveau du module, comme `vePlayer` : la bascule de langue ne le recree pas, et changer la situation du calculateur
 * ne le change pas (le niveau est un choix de lecture, pas une donnee de la situation). Un objet, car un etat reassigne
 * ne peut pas etre exporte.
 */
export const jtStage = $state({ value: 'all' as JointLevelName })
