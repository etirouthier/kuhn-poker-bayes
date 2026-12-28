/**
 * Geometrie des petits multiples de la moyenne sur de nombreux J1 (phase 5, LIVE-09, D-10) : fonctions pures, sans DOM ni horloge. Aucun
 * nombre n'est affiche ici (les valeurs sont dans la table `AverageTable`) ; ce module ne fait que dire quelles bornes tracer et
 * comment, a partir des points du resultat de la moyenne. Une borne `null` (moins de deux J1 : aucun intervalle ni centile) n'est jamais
 * remplacee par 0 : le segment correspondant n'a pas de bande.
 */
import { AGENT_IDS } from '../../core/agents/constants'
import type { AvgPoint, AvgResult } from '../../core/agents/average'

/** Grandeur d'une moyenne : le gain cumule ou le regret cumule. */
export type AverageMetric = 'gain' | 'regret'

/** Les deux bandes : l'incertitude sur la moyenne (intervalle de la moyenne) et la dispersion entre J1 (centiles 5 et 95). */
export type BandKind = 'ci' | 'spread'

/** Un point d'une bande : la main et ses deux bornes, toutes deux finies. */
export type BandBound = { k: number; lo: number; hi: number }

function assertFinite(value: number, label: string): void {
  if (!Number.isFinite(value)) throw new RangeError(`${label} : valeur finie attendue, recu ${String(value)}`)
}

/**
 * Borne basse AFFICHEE de l'intervalle de la moyenne. Le regret cumule d'un J1 n'est jamais negatif, donc sa moyenne non plus ; mais
 * l'intervalle de Student (une approximation normale) peut descendre sous 0. Pour le regret, la borne affichee est ramenee a 0 (table,
 * bande et domaine) et la legende le dit (`agents.avg.ci.floored`). Le calcul (`aggregate`) n'est pas modifie : il reste celui de la
 * reference Python. Le gain n'a pas de plancher. `null` (moins de deux J1) reste `null`, jamais 0.
 */
export function shownLo(p: AvgPoint, metric: AverageMetric): number | null {
  if (p.lo === null) return null
  return metric === 'regret' ? Math.max(0, p.lo) : p.lo
}

/** Vrai quand, pour le regret, la borne basse d'au moins un point de l'un des agents a ete ramenee a 0 (la note de la legende s'affiche). */
export function regretFloored(result: AvgResult, metric: AverageMetric): boolean {
  if (metric !== 'regret') return false
  return AGENT_IDS.some((agent) => result.regret[agent].some((p) => p.lo !== null && p.lo < 0))
}

/**
 * Domaine vertical commun aux cinq graphiques (la comparaison est le but) : le zero, la moyenne et les deux bandes des cinq agents a
 * toutes les mains, et la courbe de l'apprenant quand elle est visible (`you`, `null` sinon). Pour le regret, la borne basse de
 * l'intervalle est celle qui s'affiche (`shownLo`, plancher a 0) : le domaine du regret ne descend donc jamais sous le zero. Un domaine
 * sans largeur donne [0, 1] pour le regret et [-1, 1] pour le gain.
 */
export function averageDomain(result: AvgResult, metric: AverageMetric, you: readonly number[] | null): [number, number] {
  let lo = 0
  let hi = 0
  const take = (v: number | null, label: string): void => {
    if (v === null) return
    assertFinite(v, label)
    if (v < lo) lo = v
    if (v > hi) hi = v
  }
  for (const agent of AGENT_IDS) {
    for (const p of result[metric][agent]) {
      take(p.mean, 'averageDomain mean')
      take(shownLo(p, metric), 'averageDomain lo')
      take(p.hi, 'averageDomain hi')
      take(p.p05, 'averageDomain p05')
      take(p.p95, 'averageDomain p95')
    }
  }
  if (you !== null) for (const v of you.slice(0, result.hands)) take(v, 'averageDomain you')
  if (hi > lo) return [lo, hi]
  return metric === 'regret' ? [0, 1] : [-1, 1]
}

/** Les bornes d'une bande pour un point : `null` quand l'une d'elles n'existe pas (moins de deux J1). */
function bounds(p: AvgPoint, band: BandKind, metric: AverageMetric): { lo: number; hi: number } | null {
  const lo = band === 'ci' ? shownLo(p, metric) : p.p05
  const hi = band === 'ci' ? p.hi : p.p95
  return lo === null || hi === null ? null : { lo, hi }
}

/** Segments contigus de points qui ont leurs deux bornes : une bande ne traverse jamais un trou, et rien n'est trace la ou une borne manque. */
export function bandRuns(points: readonly AvgPoint[], band: BandKind, metric: AverageMetric = 'gain'): BandBound[][] {
  const runs: BandBound[][] = []
  let current: BandBound[] | null = null
  for (const p of points) {
    const b = bounds(p, band, metric)
    if (b === null) {
      current = null
      continue
    }
    assertFinite(b.lo, `bandRuns ${band} lo`)
    assertFinite(b.hi, `bandRuns ${band} hi`)
    if (current === null) {
      current = []
      runs.push(current)
    }
    current.push({ k: p.k, lo: b.lo, hi: b.hi })
  }
  return runs
}

type Scale = (v: number) => number

/** Arrondi a deux decimales : un trace n'a pas besoin de plus, et la chaine reste courte. */
const px = (v: number): number => Math.round(v * 100) / 100

/** Aire fermee entre la borne haute (de gauche a droite) et la borne basse (de droite a gauche) ; au moins deux points. */
export function runAreaPath(run: readonly BandBound[], sx: Scale, sy: Scale): string {
  if (run.length < 2) throw new RangeError(`runAreaPath : au moins deux points, recu ${run.length}`)
  const upper = run.map((p, i) => `${i === 0 ? 'M' : 'L'}${px(sx(p.k))},${px(sy(p.hi))}`).join('')
  const lower = [...run].reverse().map((p) => `L${px(sx(p.k))},${px(sy(p.lo))}`).join('')
  return `${upper}${lower}Z`
}

/** Bord (`lo` ou `hi`) d'un segment ; au moins deux points. */
export function runEdgePath(run: readonly BandBound[], sx: Scale, sy: Scale, edge: 'lo' | 'hi'): string {
  if (run.length < 2) throw new RangeError(`runEdgePath : au moins deux points, recu ${run.length}`)
  return run.map((p, i) => `${i === 0 ? 'M' : 'L'}${px(sx(p.k))},${px(sy(p[edge]))}`).join('')
}
