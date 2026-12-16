/**
 * Geometrie des graphiques du posterior (module 3) : fonctions pures, sans DOM ni horloge. La densite et la bande sont des
 * illustrations des nombres de la table (moyenne, bornes, largeur) : rien ici n'est un nombre affiche, et aucun trace ne
 * sert a calculer un nombre (Pitfall 7). Une valeur non finie est un bug de l'appelant : elle leve une RangeError, jamais
 * un trace avec NaN.
 *
 * Densite : en exact, 103 points (0, i/102, 1) relies par une courbe ; en Gibbs, 41 bords de cases pour 40 hauteurs, dessines
 * en escalier ferme, sans lissage (l'escalier est le signe visuel de l'approximation, UI-SPEC « Graphiques »).
 * Bande : une serie de points (main, methode, moyenne, bornes) decoupee en segments contigus de meme methode.
 */
import type { Method } from '../../core/posterior/constants'

/** Cadre de trace de la densite dans le viewBox 360 x 176 : `base` est l'ordonnee de l'axe, `top` celle du maximum commun. */
export type DensityBox = { left: number; right: number; top: number; base: number }

export const DENSITY_BOX: DensityBox = { left: 24, right: 344, top: 14, base: 116 }

/** Un point de la serie d'une bande : tout vient du moteur, rien n'est calcule ici. */
export type BandLike = { k: number; method: Method; mean: number; lo: number; hi: number }

export type BandSegment<P extends BandLike = BandLike> = { method: Method; points: P[] }

function assertFinite(value: number, label: string): void {
  if (!Number.isFinite(value)) throw new RangeError(`${label} : valeur finie attendue, recu ${String(value)}`)
}

/** Arrondi a deux decimales : un trace n'a pas besoin de plus, et la chaine reste courte. */
const px = (v: number): number => Math.round(v * 100) / 100

/**
 * Maximum commun fini des deux densites d'une carte : la hauteur n'est pas graduee, mais le prior et le posterior se lisent
 * sur la meme echelle verticale. Une valeur non finie ou negative leve une RangeError ; deux densites nulles donnent 1
 * (aucune division par zero).
 */
export function densityScale(prior: ArrayLike<number>, post: ArrayLike<number>): number {
  let max = 0
  for (const values of [prior, post]) {
    for (let i = 0; i < values.length; i++) {
      const v = values[i]!
      assertFinite(v, 'densityScale')
      if (v < 0) throw new RangeError(`densityScale : densite negative ${v}`)
      if (v > max) max = v
    }
  }
  return max > 0 ? max : 1
}

/** Ordonnee d'une densite `v` a l'echelle commune `scale` : 0 sur l'axe (`base`), 1 en haut du cadre (`top`). */
export function densityY(v: number, scale: number, box: DensityBox = DENSITY_BOX): number {
  assertFinite(v, 'densityY')
  if (v < 0) throw new RangeError(`densityY : densite negative ${v}`)
  return px(box.base - Math.min(v / scale, 1) * (box.base - box.top))
}

/** Abscisse d'une valeur de [0 ; 1] dans le cadre. */
export function densityX(x: number, box: DensityBox = DENSITY_BOX): number {
  assertFinite(x, 'densityX')
  return px(box.left + Math.min(Math.max(x, 0), 1) * (box.right - box.left))
}

/**
 * Trace d'une densite sur [0 ; 1] a l'echelle commune `scale` (celle de `densityScale`).
 * Sans `steps` : une courbe `M ... L ...` par point ; `xs` et `ys` ont la meme longueur.
 * Avec `steps` : un escalier ferme `M x0,base V y0 H x1 V y1 ... H xn V base Z` ; `xs` donne les bords des cases (n + 1) et
 * `ys` leur hauteur (n), donc n marches `H`.
 */
export function densityPath(
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  scale: number,
  steps: boolean,
  box: DensityBox = DENSITY_BOX,
): string {
  assertFinite(scale, 'densityPath')
  if (!(scale > 0)) throw new RangeError(`densityPath : echelle strictement positive attendue, recu ${scale}`)
  if (steps) {
    if (ys.length === 0 || xs.length !== ys.length + 1) {
      throw new RangeError(`densityPath : ${ys.length} cases demandent ${ys.length + 1} bords, recu ${xs.length}`)
    }
    let d = `M${densityX(xs[0]!, box)},${box.base}`
    for (let i = 0; i < ys.length; i++) d += `V${densityY(ys[i]!, scale, box)}H${densityX(xs[i + 1]!, box)}`
    return `${d}V${box.base}Z`
  }
  if (xs.length !== ys.length || xs.length < 2) {
    throw new RangeError(`densityPath : au moins deux points, autant d'abscisses que d'ordonnees (${xs.length}, ${ys.length})`)
  }
  let d = ''
  for (let i = 0; i < xs.length; i++) d += `${i === 0 ? 'M' : 'L'}${densityX(xs[i]!, box)},${densityY(ys[i]!, scale, box)}`
  return d
}

/**
 * Hauteur du trace au-dessus de `x` : interpolation lineaire sur la courbe exacte, hauteur de la case sur l'escalier.
 * Ne sert qu'a poser le disque de moyenne sur la courbe : jamais a afficher ou calculer un nombre.
 */
export function densityHeightAt(xs: ArrayLike<number>, ys: ArrayLike<number>, x: number, steps: boolean): number {
  assertFinite(x, 'densityHeightAt')
  if (steps) {
    for (let i = 0; i < ys.length; i++) if (x < xs[i + 1]! || i === ys.length - 1) return ys[i]!
    return 0
  }
  for (let i = 1; i < xs.length; i++) {
    if (x <= xs[i]! || i === xs.length - 1) {
      const span = xs[i]! - xs[i - 1]!
      const t = span > 0 ? (x - xs[i - 1]!) / span : 0
      return ys[i - 1]! + (ys[i]! - ys[i - 1]!) * Math.min(Math.max(t, 0), 1)
    }
  }
  return 0
}

/**
 * Decoupe une serie de bande en segments contigus de meme methode, jusqu'a la main `axisMax` incluse (jamais au-dela de
 * l'axe). Deux segments voisins se touchent : le premier point d'un segment est le dernier du precedent, de sorte que
 * l'aire et la ligne de moyenne ne laissent aucun trou a la bascule. Les mains vont en croissant strictement ; une valeur
 * non finie leve une RangeError.
 */
export function bandSegments<P extends BandLike>(series: readonly P[], axisMax: number): BandSegment<P>[] {
  assertFinite(axisMax, 'bandSegments')
  const segments: BandSegment<P>[] = []
  let previous: P | null = null
  for (const point of series) {
    for (const [label, v] of [['k', point.k], ['mean', point.mean], ['lo', point.lo], ['hi', point.hi]] as const) {
      assertFinite(v, `bandSegments ${label}`)
    }
    if (previous !== null && point.k <= previous.k) {
      throw new RangeError(`bandSegments : mains strictement croissantes attendues, ${point.k} apres ${previous.k}`)
    }
    if (point.k > axisMax) break
    const current = segments.at(-1)
    if (current === undefined) segments.push({ method: point.method, points: [point] })
    else if (current.method === point.method) current.points.push(point)
    else segments.push({ method: point.method, points: [previous!, point] })
    previous = point
  }
  return segments
}

/** Main de la premiere position calculee en Gibbs, ou `null` si la serie est restee exacte (le trait de bascule de la bande). */
export function switchX(series: readonly BandLike[]): number | null {
  for (const point of series) if (point.method === 'gibbs') return point.k
  return null
}

type Scale = (v: number) => number

/** Ligne `M ... L ...` d'un champ de la serie (`mean`, `lo`, `hi`) ; au moins deux points. */
export function bandLinePath(points: readonly BandLike[], sx: Scale, sy: Scale, field: 'mean' | 'lo' | 'hi'): string {
  if (points.length < 2) throw new RangeError(`bandLinePath : au moins deux points, recu ${points.length}`)
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${px(sx(p.k))},${px(sy(p[field]))}`).join('')
}

/** Aire fermee entre la borne haute (de gauche a droite) et la borne basse (de droite a gauche) ; au moins deux points. */
export function bandAreaPath(points: readonly BandLike[], sx: Scale, sy: Scale): string {
  if (points.length < 2) throw new RangeError(`bandAreaPath : au moins deux points, recu ${points.length}`)
  const upper = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${px(sx(p.k))},${px(sy(p.hi))}`).join('')
  const lower = [...points].reverse().map((p) => `L${px(sx(p.k))},${px(sy(p.lo))}`).join('')
  return `${upper}${lower}Z`
}
