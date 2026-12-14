/**
 * Echelles et graduations des graphiques SVG du module 2 : fonctions pures, sans DOM. Aucune valeur de donnee n'est
 * formatee ici, seulement des graduations (positions d'axe fixees par le moteur de dessin, jamais une estimation, une
 * log-vraisemblance ou un gain : ceux-la vivent dans les tables HTML). `tickLabel` est le seul point de formatage des
 * graduations : la garde statique du plan 03-15 interdit `formatFloat(` dans les `.svelte`.
 */
import { formatCount, formatFloat } from '../format'

/** Graduations d'un axe de probabilite, de 0 a 1. */
export const UNIT_TICKS = [0, 0.25, 0.5, 0.75, 1] as const

/** Echelle affine du domaine vers l'etendue ; un domaine sans largeur donne le debut de l'etendue. */
export function linearScale(domain: [number, number], range: [number, number]): (x: number) => number {
  const [d0, d1] = domain
  const [r0, r1] = range
  const span = d1 - d0
  if (span === 0) return () => r0
  return (x) => r0 + ((x - d0) * (r1 - r0)) / span
}

/** Plus petit pas de 1, 2 ou 5 fois une puissance de 10 qui n'est pas inferieur a `raw`. */
function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw))
  for (const m of [1, 2, 5, 10]) if (m * power >= raw * (1 - 1e-12)) return m * power
  return 10 * power
}

/** Nettoie le bruit de virgule flottante d'un multiple de pas (12 chiffres significatifs, jamais -0). */
function clean(x: number): number {
  return Number(x.toPrecision(12)) + 0
}

/**
 * Graduations « rondes » dans [min, max] : environ `count`, par pas de 1, 2 ou 5 fois une puissance de 10, toutes dans
 * l'intervalle. Un intervalle sans largeur donne la seule valeur `min`.
 */
export function niceTicks(min: number, max: number, count: number = 5): number[] {
  if (!(max > min)) return [min]
  const step = niceStep((max - min) / Math.max(count, 1))
  const first = Math.ceil(min / step - 1e-9)
  const last = Math.floor(max / step + 1e-9)
  const ticks: number[] = []
  for (let k = first; k <= last; k++) ticks.push(clean(k * step))
  return ticks.length > 0 ? ticks : [min]
}

/** Graduations entieres de 0 a `max` : environ `count`, pas de 1, 2 ou 5 fois 10^k (au moins 1), jamais au-dela de `max`. */
export function integerTicks(max: number, count: number = 5): number[] {
  const top = Math.max(Math.floor(max), 0)
  const step = top === 0 ? 1 : Math.max(1, niceStep(top / Math.max(count, 1)))
  const ticks: number[] = []
  for (let x = 0; x <= top; x += step) ticks.push(x)
  return ticks
}

/**
 * Etale des etiquettes verticales pour qu'elles ne se chevauchent pas : les ordonnees rendues sont a au moins `minGap`
 * l'une de l'autre, dans `bounds`, et gardent l'ordre des ordonnees d'entree (a egalite, l'ordre des indices). Le
 * resultat est rendu a l'indice de l'entree. Si les bornes sont trop etroites pour `minGap`, l'espacement est reparti.
 */
export function spreadLabels(ys: number[], minGap: number, bounds: [number, number]): number[] {
  const [lo, hi] = bounds
  const n = ys.length
  if (n === 0) return []
  const order = ys.map((_, i) => i).sort((a, b) => ys[a]! - ys[b]! || a - b)
  const gap = n > 1 ? Math.min(minGap, (hi - lo) / (n - 1)) : minGap
  const out = new Array<number>(n).fill(0)
  let previous = Number.NEGATIVE_INFINITY
  for (const i of order) {
    previous = Math.max(Math.min(Math.max(ys[i]!, lo), hi), previous + gap)
    out[i] = previous
  }
  // Un debordement par le bas se resorbe en remontant, du dernier au premier.
  let next = Number.POSITIVE_INFINITY
  for (let j = n - 1; j >= 0; j--) {
    const i = order[j]!
    out[i] = Math.min(out[i]!, hi, next - gap)
    next = out[i]!
  }
  return out
}

/** Iterations de 0 a `n` ou poser un marqueur : les multiples de `every` et la derniere (`n`). */
export function markerPoints(n: number, every: number): number[] {
  const points: number[] = []
  for (let k = 0; k <= n; k += Math.max(every, 1)) points.push(k)
  if (points[points.length - 1] !== n) points.push(n)
  return points
}

/**
 * Reduit une serie de points a au plus deux points par colonne sans perdre ses extremes (T-03-31, T-03-32) : les indices
 * sont repartis en `buckets` colonnes contigues ; chacune garde son minimum et son maximum (premiere occurrence), dans
 * l'ordre d'apparition, et le premier et le dernier point de la serie sont toujours gardes. Une serie d'au plus
 * `2 * buckets` points est rendue telle quelle. Les indices rendus sont strictement croissants.
 */
export function envelope(values: ArrayLike<number>, buckets: number): { i: number; v: number }[] {
  const n = values.length
  const columns = Math.max(Math.floor(buckets), 1)
  if (n <= 2 * columns) return Array.from({ length: n }, (_, i) => ({ i, v: values[i]! }))
  const keep = new Set<number>([0, n - 1])
  for (let b = 0; b < columns; b++) {
    const start = Math.floor((b * n) / columns)
    const end = Math.floor(((b + 1) * n) / columns)
    let lo = start
    let hi = start
    for (let i = start + 1; i < end; i++) {
      if (values[i]! < values[lo]!) lo = i
      if (values[i]! > values[hi]!) hi = i
    }
    keep.add(lo)
    keep.add(hi)
  }
  return [...keep].sort((a, b) => a - b).map((i) => ({ i, v: values[i]! }))
}

/**
 * Libelle d'une graduation : entier par `formatCount`, sinon la decimale minimale a 2 chiffres au plus, dans la langue.
 * Pas de « ≈ » : une graduation est une position fixee, pas une donnee. Le signe moins est U+2212.
 */
export function tickLabel(x: number, lang: string): string {
  if (!Number.isFinite(x)) throw new RangeError(`tickLabel: non-finite value ${String(x)}`)
  if (x < 0) {
    const abs = tickLabel(-x, lang)
    return /[1-9]/.test(abs) ? '−' + abs : abs
  }
  if (Number.isInteger(x)) return formatCount(x, lang)
  const digits = Number(x.toFixed(1)) === x ? 1 : 2
  return formatFloat(x, digits, lang)
}
