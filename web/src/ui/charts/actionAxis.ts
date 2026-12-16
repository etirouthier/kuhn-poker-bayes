/**
 * Axe commun du graphique des valeurs d'action (`ActionIntervals`, D-13). Les bornes ne sont pas ecrites a la main : ce sont le
 * plus petit et le plus grand gain net de J2 sur les feuilles du jeu, lus dans le moteur de paiement (`payoffs`, `leafPaths`).
 * Les graduations et leurs libelles se fabriquent ici : un composant n'ecrit jamais de formateur de nombre.
 */
import { CARDS } from '../../core/kuhn/network'
import { leafPaths, payoffs, type A2, type A3 } from '../../core/kuhn/payoff'
import type { A1 } from '../../core/kuhn/calculator'
import { tickLabel } from './scale'

/** Gain net minimal et maximal de J2 sur toutes les feuilles et toutes les paires de cartes distinctes. */
export function payoffBounds(): { min: number; max: number } {
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  for (const path of leafPaths()) {
    const a1 = path[0] as A1
    const a2 = path[1] as A2
    const a3 = (path[2] ?? 'aucun') as A3
    for (const c1 of CARDS) {
      for (const c2 of CARDS) {
        if (c1 === c2) continue
        const { j2 } = payoffs(c1, c2, a1, a2, a3)
        if (j2 < min) min = j2
        if (j2 > max) max = j2
      }
    }
  }
  return { min, max }
}

/** Une graduation par gain entier de `min` a `max`, avec son libelle dans la langue (le signe moins est U+2212). */
export function axisTicks(min: number, max: number, lang: string): { value: number; label: string }[] {
  const ticks: { value: number; label: string }[] = []
  for (let v = Math.ceil(min); v <= Math.floor(max); v++) ticks.push({ value: v, label: tickLabel(v, lang) })
  return ticks
}
