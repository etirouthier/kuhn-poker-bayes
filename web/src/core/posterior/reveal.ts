/**
 * Revelation de J1 (D-03, D-22, LIVE-01, LIVE-02) : la vraie CPD tiree est comparee a l'intervalle a 95 % du posterior affiche.
 * Module pur : trois fonctions sur les nombres du moteur, aucune ne lit le store ni le navigateur.
 *
 * - `inside` : « la vraie valeur est dans l'intervalle », bornes incluses. C'est le moteur qui decide, jamais la copie.
 * - `insideSince` : depuis quelle main la vraie valeur reste dans l'intervalle jusqu'a la derniere main de la serie.
 * - `revealSummary` : le verdict des six parametres et leur compte, tels que le rapport de revelation les dit.
 *
 * Aucune promesse de couverture ici : un intervalle a 95 % contient la vraie valeur « en moyenne sur les J1 tires de la loi
 * de generation » (mesure par `posterior-calibration.test.ts`), jamais pour un J1 donne.
 */
import type { P1Cpd } from '../kuhn/network'
import type { ParamName } from '../match/prepared'
import type { PosteriorResult } from './posterior'
import { PARAM_IDS } from './priors'

/** Un point de la bande d'un parametre : la main `k` et les bornes de son intervalle. */
export type IntervalPoint = { k: number; lo: number; hi: number }

/** Serie de la bande d'un parametre : `BandPoint` de la main 0 a la main affichee en est une. */
export type SeriesOf = (param: ParamName) => readonly IntervalPoint[]

export type ParamVerdict = { truth: number; lo: number; hi: number; inside: boolean; since: number | null }

export type RevealSummary = { params: Record<ParamName, ParamVerdict>; count: number }

/** Vraie valeur d'un parametre dans la CPD de J1 : `theta_c` = `bet[c]`, `phi_c` = `call[c]`. */
export function truthOf(truth: P1Cpd<number>, param: ParamName): number {
  const [symbol, card] = param.split('_') as ['theta' | 'phi', 'V' | 'D' | 'R']
  return symbol === 'theta' ? truth.bet[card] : truth.call[card]
}

/** `lo <= truth <= hi`, bornes incluses : une vraie valeur posee sur une borne est dans l'intervalle. */
export function inside(lo: number, hi: number, truth: number): boolean {
  return lo <= truth && truth <= hi
}

/**
 * Plus petite main `k` telle que la vraie valeur est dans l'intervalle a chaque main de `k` jusqu'a la derniere de la serie
 * (la serie va en ordre croissant de main) ; `null` si elle est dehors a la derniere main, ou si la serie est vide.
 */
export function insideSince(series: readonly IntervalPoint[], truth: number): number | null {
  let since: number | null = null
  for (let i = series.length - 1; i >= 0; i--) {
    const point = series[i]!
    if (!inside(point.lo, point.hi, truth)) break
    since = point.k
  }
  return since
}

/**
 * Verdict des six parametres pour le posterior `result` (celui de la main affichee) et le nombre de ceux dont la vraie
 * valeur est dans l'intervalle. Sans `series`, `since` vaut `null` partout : on ne dit jamais « depuis la main 0 » par defaut.
 */
export function revealSummary(result: PosteriorResult, truth: P1Cpd<number>, series?: SeriesOf): RevealSummary {
  const params = {} as Record<ParamName, ParamVerdict>
  let count = 0
  for (const id of PARAM_IDS) {
    const value = truthOf(truth, id)
    const { lo, hi } = result.params[id]
    const within = inside(lo, hi, value)
    if (within) count += 1
    params[id] = { truth: value, lo, hi, inside: within, since: series === undefined ? null : insideSince(series(id), value) }
  }
  return { params, count }
}
