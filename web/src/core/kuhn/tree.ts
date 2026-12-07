/**
 * Summary of the leaves of the game tree (D-01, WEB-04).
 *
 * Everything shown by the tree figure is derived here from the engine: the 5 paths come from the
 * rules of the network (leafPaths), the gains from payoffs() over every pair of distinct cards, and
 * the folding player from folder(). No gain is written by hand.
 */
import type { A1 } from './calculator'
import { CARDS, folder, type Card } from './network'
import { leafPaths, payoffs, type A2, type A3 } from './payoff'

/** `gains`: J2's distinct net gains over the 6 card pairs, sorted ascending. */
export type LeafSummary = { path: string[]; folder: 0 | 1 | 2; gains: number[] }

export function leafSummaries(): LeafSummary[] {
  return leafPaths().map((path) => {
    const [a1, a2, third] = path
    const a3: A3 = (third ?? 'aucun') as A3
    const gains = new Set<number>()
    for (const c1 of CARDS) {
      for (const c2 of CARDS) {
        if (c1 === c2) continue
        gains.add(payoffs(c1 as Card, c2 as Card, a1 as A1, a2 as A2, a3).j2)
      }
    }
    return { path, folder: folder(a1!, a2!, a3), gains: [...gains].sort((x, y) => x - y) }
  })
}
