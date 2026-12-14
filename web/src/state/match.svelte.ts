/**
 * Store du match (module 2, section #match) : taille du match, donne choisie, page de la liste des donnes, et les
 * strategies preparees de J2. Il lit l'etat d'estimation du module 2 (`estimation()`, `estSituationKey()`, D-12), jamais
 * celui du calculateur : aucun import du scenario, la phase 1 reste sur Nash (D-03). Il n'ecrit jamais dans le store
 * d'estimation non plus : la graine et les reglages se changent dans #est-reglages.
 *
 * Les strategies preparees sont des decisions exactes (meilleure reponse du calculateur appliquee a l'estimation
 * convertie en rationnels, plan 03-03) ; elles sont memoisees par la cle de situation du module, de sorte que deux
 * lectures sans changement de reglage renvoient le meme objet. Variable ordinaire, pas un `$state` : les strategies
 * ne deviennent jamais des proxys reactifs, la reactivite vient de la lecture des reglages dans `estSituationKey()`.
 */
import { oracleStrategy, preparedStrategy, type Prepared } from '../core/match/prepared'
import { DEFAULT_MATCH_SIZE } from '../core/match/script'
import { estSituationKey, estimation } from './estimation.svelte'

const defaults = () => ({
  /** Nombre de donnes du match (utilise a partir du plan 03-10). */
  size: DEFAULT_MATCH_SIZE as number,
  /** Indice (0-based) de la donne choisie sur la courbe. */
  deal: 0,
  /** Donne ouverte dans la liste, `null` si aucune. */
  open: null as number | null,
  /** Page de la liste des donnes, a partir de 1. */
  page: 1,
})

export const mt = $state(defaults())

/** Les trois strategies preparees de J2 (Nash est fixe, il n'a pas de preparation). */
export type PreparedSet = { key: string; em: Prepared; naive: Prepared; oracle: Prepared }

let cache: PreparedSet | null = null

/**
 * Preparation de J2 pour la situation courante : EM et naif (decisions de l'estimation, un parametre sans donnee prend la
 * valeur de depart 1/2 et le dit, D-06) et oracle (meilleure reponse a la vraie CPD). Recalcul synchrone au premier appel
 * apres un changement de reglage de l'estimation.
 */
export function prepared(): PreparedSet {
  const key = estSituationKey()
  if (cache !== null && cache.key === key) return cache
  const est = estimation()
  cache = {
    key,
    em: preparedStrategy(est.em),
    naive: preparedStrategy(est.naive),
    oracle: oracleStrategy(est.trueP1),
  }
  return cache
}

/** Remet le match a son etat d'ouverture (tests). Ne touche pas l'estimation. */
export function resetMatch(): void {
  Object.assign(mt, defaults())
  cache = null
}
