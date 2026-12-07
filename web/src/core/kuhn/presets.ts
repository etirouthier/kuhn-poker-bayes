/** Squelette RED : les signatures existent pour que les tests echouent sur leurs assertions. */
import type { Card, P1Cpd } from './network'
import type { Rational } from '../num/rational'

export type ProfileName = 'nash' | 'bluffeur' | 'passif' | 'trop_prudent' | 'collant' | 'libre'
export type Cursors = { bet: Record<Card, number>; call: Record<Card, number> }

export const CURSOR_DEN = 0
export const ALPHA_MAX_K = 0

const EMPTY: Cursors = { bet: { V: -1, D: -1, R: -1 }, call: { V: -1, D: -1, R: -1 } }
export const PRESETS: Record<'bluffeur' | 'passif' | 'trop_prudent' | 'collant', Cursors> = {
  bluffeur: EMPTY,
  passif: EMPTY,
  trop_prudent: EMPTY,
  collant: EMPTY,
}

export function nashCursors(_alphaK: number): Cursors {
  return EMPTY
}

export function toP1Cpd(_c: Cursors): P1Cpd<Rational> {
  throw new Error('non implemente')
}
