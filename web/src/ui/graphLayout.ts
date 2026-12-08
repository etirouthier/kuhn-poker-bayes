/**
 * Mise en page du reseau bayesien du Kuhn poker, extraite de la figure de la phase 1 : positions des cinq noeuds,
 * trace des arcs, boites. C'est de la geometrie, pas une donnee du jeu : seuls les couples (parent, enfant) viennent de
 * PARENTS. Un arc est une liste de points dans le sens parent -> enfant ; le meme arc peut donc etre trace a l'envers
 * (flux `backward`, plan 02-10) sans refaire la geometrie.
 */
import type { PARENTS } from '../core/kuhn/network'

export type Variable = keyof typeof PARENTS
export type Point = { x: number; y: number }
/** Boite d'un noeud : coin haut gauche, largeur, hauteur. */
export type Box = { x: number; y: number; width: number; height: number }

export const W = 128
export const H = 48
export const ROW_GAP = 88
/** Marge entre l'arc de contournement et le bord gauche des noeuds. */
export const BYPASS = 20

// Colonne gauche : C1, A1, A3 ; colonne droite : C2, A2 (mise en page, pas une donnee du jeu).
export const POS: Record<Variable, Point> = {
  C1: { x: 100, y: 48 },
  A1: { x: 100, y: 48 + ROW_GAP },
  A3: { x: 100, y: 48 + 2 * ROW_GAP },
  C2: { x: 260, y: 48 },
  A2: { x: 260, y: 48 + ROW_GAP },
}

export const VIEWBOX = { width: 360, height: 272 }

/**
 * Points du trace d'un arc, du bord du parent au bord de l'enfant. Trois cas, comme en phase 1 : meme ligne ;
 * meme colonne (voisin direct, ou contournement par la gauche quand l'arc saute un noeud) ; colonnes differentes
 * (descente puis arrivee horizontale).
 */
export function arcPoints(parent: Variable, child: Variable): Point[] {
  const a = POS[parent]
  const b = POS[child]
  if (a.y === b.y) {
    return a.x < b.x
      ? [
          { x: a.x + W / 2, y: a.y },
          { x: b.x - W / 2, y: b.y },
        ]
      : [
          { x: a.x - W / 2, y: a.y },
          { x: b.x + W / 2, y: b.y },
        ]
  }
  if (a.x === b.x) {
    if (b.y - a.y === ROW_GAP) {
      return [
        { x: a.x, y: a.y + H / 2 },
        { x: b.x, y: b.y - H / 2 },
      ]
    }
    const left = a.x - W / 2 - BYPASS
    return [
      { x: a.x - W / 2, y: a.y },
      { x: left, y: a.y },
      { x: left, y: b.y },
      { x: b.x - W / 2, y: b.y },
    ]
  }
  const side = b.x < a.x ? -1 : 1
  return [
    { x: a.x, y: a.y + H / 2 },
    { x: a.x, y: b.y },
    { x: b.x - (side * W) / 2, y: b.y },
  ]
}

/** Attribut `d` d'un trace : M sur le premier point, puis L sur chacun des suivants. Reversible. */
export function pathFrom(points: Point[]): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')
}

/**
 * Meme trace, ecrit comme en phase 1 (M puis H ou V pour un segment horizontal ou vertical) : c'est cette ecriture
 * que garde l'instantane du SVG de la phase 1.
 */
export function compactPath(points: Point[]): string {
  return points
    .map((p, i) => {
      if (i === 0) return `M${p.x},${p.y}`
      const prev = points[i - 1]!
      if (p.y === prev.y) return `H${p.x}`
      if (p.x === prev.x) return `V${p.y}`
      return `L${p.x},${p.y}`
    })
    .join(' ')
}

export function nodeBox(v: Variable): Box {
  const { x, y } = POS[v]
  return { x: x - W / 2, y: y - H / 2, width: W, height: H }
}

/** Point d'arrivee de l'arc (parent -> enfant) : la ou la pointe de la fleche se pose. */
export function arrivalPoint(parent: Variable, child: Variable): Point {
  const points = arcPoints(parent, child)
  return points[points.length - 1]!
}
