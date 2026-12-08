/**
 * Mise en page du reseau (squelette du cycle RED : constantes deplacees, fonctions encore vides).
 */
import type { PARENTS } from '../core/kuhn/network'

export type Variable = keyof typeof PARENTS
export type Point = { x: number; y: number }
export type Box = { x: number; y: number; width: number; height: number }

export const W = 128
export const H = 48
export const ROW_GAP = 88
export const BYPASS = 20

export const POS: Record<Variable, Point> = {
  C1: { x: 100, y: 48 },
  A1: { x: 100, y: 48 + ROW_GAP },
  A3: { x: 100, y: 48 + 2 * ROW_GAP },
  C2: { x: 260, y: 48 },
  A2: { x: 260, y: 48 + ROW_GAP },
}

export const VIEWBOX = { width: 360, height: 272 }

export function arcPoints(_parent: Variable, _child: Variable): Point[] {
  return []
}

export function pathFrom(_points: Point[]): string {
  return ''
}

export function compactPath(_points: Point[]): string {
  return ''
}

export function nodeBox(_v: Variable): Box {
  return { x: 0, y: 0, width: 0, height: 0 }
}

export function arrivalPoint(_parent: Variable, _child: Variable): Point {
  return { x: 0, y: 0 }
}
