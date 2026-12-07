import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { a3FromNullable, type Card } from '../src/core/kuhn/network'
import { leafPaths } from '../src/core/kuhn/payoff'
import { leafSummaries } from '../src/core/kuhn/tree'

type Leaf = { c1: Card; c2: Card; a1: string; a2: string; a3: string | null; j1: number; j2: number }
const fixture = JSON.parse(readFileSync(new URL('./fixtures/payoffs.json', import.meta.url), 'utf-8')) as {
  leaves: Leaf[]
}

const key = (path: readonly string[]) => path.join('-')

describe('leafSummaries : resume des cinq feuilles, derive des gains du moteur (D-01, WEB-04)', () => {
  it('a 5 elements, dans l ordre de leafPaths()', () => {
    const summaries = leafSummaries()
    expect(summaries).toHaveLength(5)
    expect(summaries.map((s) => s.path)).toEqual(leafPaths())
  })

  it('donne les gains de J2 de chaque feuille (D-11)', () => {
    const gains = Object.fromEntries(leafSummaries().map((s) => [key(s.path), s.gains]))
    expect(gains).toEqual({
      'mise-suit': [-2, 2],
      'mise-couche': [-1],
      'check-check': [-1, 1],
      'check-mise-suit': [-2, 2],
      'check-mise-couche': [1],
    })
  })

  it('donne le joueur qui se couche : 2 pour mise-couche, 1 pour check-mise-couche, 0 ailleurs', () => {
    const folders = Object.fromEntries(leafSummaries().map((s) => [key(s.path), s.folder]))
    expect(folders).toEqual({
      'mise-suit': 0,
      'mise-couche': 2,
      'check-check': 0,
      'check-mise-suit': 0,
      'check-mise-couche': 1,
    })
  })

  it('egale, pour chaque chemin, l ensemble des j2 des lignes de payoffs.json', () => {
    const byPath = new Map<string, Set<number>>()
    for (const leaf of fixture.leaves) {
      const a3 = a3FromNullable(leaf.a3)
      const path = a3 === 'aucun' ? [leaf.a1, leaf.a2] : [leaf.a1, leaf.a2, a3]
      const set = byPath.get(key(path)) ?? new Set<number>()
      set.add(leaf.j2)
      byPath.set(key(path), set)
    }
    expect(byPath.size).toBe(5)
    for (const s of leafSummaries()) {
      const expected = [...(byPath.get(key(s.path)) ?? [])].sort((a, b) => a - b)
      expect(s.gains, key(s.path)).toEqual(expected)
    }
  })
})
