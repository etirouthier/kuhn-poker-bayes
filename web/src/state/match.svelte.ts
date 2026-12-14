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
import { NASH_P2, kuhnNetwork, type P2Cpd } from '../core/kuhn/network'
import { oracleStrategy, preparedStrategy, strategyValue, type Prepared } from '../core/match/prepared'
import {
  DEFAULT_MATCH_SIZE,
  MATCH_SIZES,
  STRATEGY_IDS,
  drawScripts,
  playMatch,
  type MatchPlay,
  type StrategyId,
} from '../core/match/script'
import { pairedSummary, summarize, type Summary } from '../core/match/stats'
import { RationalField } from '../core/num/field'
import type { Rational } from '../core/num/rational'
import { streamRng } from '../core/rng'
import { estSituationKey, estimation, est } from './estimation.svelte'

const defaults = () => ({
  /** Nombre de donnes du match. */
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

/** Taille du match : une valeur de `MATCH_SIZES`. Autre valeur : RangeError, la taille precedente reste. */
export function setMatchSize(n: number): void {
  if (!(MATCH_SIZES as readonly number[]).includes(n)) {
    throw new RangeError(`setMatchSize : taille ${n} absente de MATCH_SIZES (${MATCH_SIZES.join(', ')})`)
  }
  mt.size = n
}

/** Strategies dont l'ecart a Nash est affiche (Nash est la reference, son ecart est nul par construction). */
export type GapId = Exclude<StrategyId, 'nash'>

/**
 * Le match joue : les donnes du flux du match de la graine (jamais celui de l'historique, D-09, D-13), les quatre J2
 * jouees sur les memes donnes, l'esperance exacte de chacun, la moyenne observee et son IC, l'ecart apparie a Nash.
 * `focal` = esperance exacte de l'EM moins celle de Nash ; `nothing` = l'oracle ne fait pas mieux que Nash (egalite exacte).
 */
export type MatchResult = {
  key: string
  play: MatchPlay
  exact: Record<StrategyId, Rational>
  summaries: Record<StrategyId, Summary>
  gaps: Record<GapId, Summary>
  focal: Rational
  nothing: boolean
}

/** Cle de situation du match : tout ce qui change l'historique, plus la taille du match. */
export function matchKey(): string {
  return `${estSituationKey()}|${mt.size}`
}

let matchCache: MatchResult | null = null

/**
 * Match de la situation courante, memoise par `matchKey()` : deux lectures sans changement de reglage renvoient le meme
 * objet. Les scripts viennent du flux `match` de la graine : le match de 100 donnes est le debut de celui de 1 000, et
 * changer la taille ne touche ni l'historique ni l'estimation.
 */
export function matchResult(): MatchResult {
  const key = matchKey()
  if (matchCache !== null && matchCache.key === key) return matchCache
  const { trueP1 } = estimation()
  const set = prepared()
  const net = kuhnNetwork(RationalField, trueP1, NASH_P2)
  const scripts = drawScripts(net, streamRng(est.seed, 'match'), mt.size)
  const strategies: Record<StrategyId, P2Cpd<Rational>> = {
    em: set.em.cpd,
    naive: set.naive.cpd,
    nash: NASH_P2,
    oracle: set.oracle.cpd,
  }
  const play = playMatch(trueP1, strategies, scripts)
  const exact = {} as Record<StrategyId, Rational>
  const summaries = {} as Record<StrategyId, Summary>
  for (const id of STRATEGY_IDS) {
    exact[id] = strategyValue(trueP1, strategies[id])
    summaries[id] = summarize(play.gains[id])
  }
  const gaps = {
    em: pairedSummary(play.gains.em, play.gains.nash),
    naive: pairedSummary(play.gains.naive, play.gains.nash),
    oracle: pairedSummary(play.gains.oracle, play.gains.nash),
  }
  matchCache = {
    key,
    play,
    exact,
    summaries,
    gaps,
    focal: exact.em.sub(exact.nash),
    nothing: exact.oracle.eq(exact.nash),
  }
  return matchCache
}

/** Remet le match a son etat d'ouverture (tests). Ne touche pas l'estimation. */
export function resetMatch(): void {
  Object.assign(mt, defaults())
  cache = null
  matchCache = null
}
