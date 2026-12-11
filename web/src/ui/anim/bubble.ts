/**
 * Regle de fermeture de la bulle d'un facteur (INF-04, T-02-32) : fonction pure de (trace, etape, facteur ouvert),
 * et portee mise en evidence pour le facteur survole (`hoverScope`).
 * Une bulle reste ouverte tant que son facteur est vivant a l'etape courante ; sinon elle se ferme et l'appelant
 * l'annonce (`gone`). Aucun store, aucun DOM, aucune horloge, aucun nombre : seuls les ids de la trace comptent.
 */
import type { ShelfTrace } from '../../core/bn/trace'

export type BubbleState = { open: string | null; gone: boolean }

export function bubbleAfterStep(trace: ShelfTrace, step: number, open: string | null): BubbleState {
  if (open === null) return { open: null, gone: false }
  // Meme bornage que l'etagere : une etape hors de la trace est ramenee a l'etape la plus proche.
  const current = trace.steps[Math.min(Math.max(step, 0), trace.steps.length - 1)]
  if (current !== undefined && current.alive.includes(open)) return { open, gone: false }
  return { open: null, gone: true }
}

/**
 * Portee a mettre en evidence pour le facteur survole ou focalise : celle du facteur `hovered` s'il est vivant a
 * l'etape courante, rien sinon. Un facteur consomme sous le pointeur ne declenche aucun `mouseleave` : l'ecart
 * est donc comble ici, la mise en evidence ne survit jamais a son facteur (B1-WR-01).
 */
export function hoverScope(trace: ShelfTrace, step: number, hovered: string | null): string[] {
  if (hovered === null) return []
  const current = trace.steps[Math.min(Math.max(step, 0), trace.steps.length - 1)]
  const factor = current !== undefined && current.alive.includes(hovered) ? trace.factors[hovered] : undefined
  return factor === undefined ? [] : factor.vars.map((v) => v.name)
}
