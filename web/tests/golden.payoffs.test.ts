import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { NASH_P2, a3FromNullable, kuhnNetwork, nashP1, type Card } from '../src/core/kuhn/network'
import { ACTION_COST, gameValue, leafPaths, payoffs } from '../src/core/kuhn/payoff'
import type { A1 } from '../src/core/kuhn/calculator'

type Leaf = { c1: Card; c2: Card; a1: A1; a2: 'suit' | 'couche' | 'check' | 'mise'; a3: string | null; j1: number; j2: number }

const fixture = JSON.parse(readFileSync(new URL('./fixtures/payoffs.json', import.meta.url), 'utf-8')) as {
  schema: number
  leaves: Leaf[]
  values: { alpha: string; j1: string; j2: string }[]
}

describe('golden payoffs : gains nets de J2 (ante comprise) contre la reference Python', () => {
  it('lit 30 feuilles et 5 valeurs (une fixture tronquee ne passe pas)', () => {
    expect(fixture.schema).toBe(1)
    expect(fixture.leaves).toHaveLength(30)
    expect(fixture.values).toHaveLength(5)
  })

  let compared = 0
  it('egale j1 et j2 de payoffs.json sur les 30 feuilles, et j1 + j2 = 0', () => {
    for (const leaf of fixture.leaves) {
      const g = payoffs(leaf.c1, leaf.c2, leaf.a1, leaf.a2, a3FromNullable(leaf.a3))
      compared += 1
      expect(g.j1, `${leaf.c1}/${leaf.c2}/${leaf.a1}/${leaf.a2}/${leaf.a3}`).toBe(leaf.j1)
      expect(g.j2, `${leaf.c1}/${leaf.c2}/${leaf.a1}/${leaf.a2}/${leaf.a3}`).toBe(leaf.j2)
      expect(g.j1 + g.j2).toBe(0)
    }
    expect(compared).toBe(30)
  })

  it('coute 1 pour mise et suit, 0 pour check et couche', () => {
    expect(ACTION_COST).toEqual({ mise: 1, suit: 1, check: 0, couche: 0 })
  })

  it('derive les 5 chemins des regles du reseau, dans l ordre de l arbre Python', () => {
    expect(leafPaths()).toEqual([
      ['mise', 'suit'],
      ['mise', 'couche'],
      ['check', 'check'],
      ['check', 'mise', 'suit'],
      ['check', 'mise', 'couche'],
    ])
  })

  it('cas de reference', () => {
    expect(payoffs('D', 'V', 'mise', 'couche', 'aucun')).toEqual({ j1: 1, j2: -1 })
    expect(payoffs('V', 'R', 'check', 'check', 'aucun')).toEqual({ j1: -1, j2: 1 })
    expect(payoffs('D', 'R', 'mise', 'suit', 'aucun')).toEqual({ j1: -2, j2: 2 })
  })

  it('la valeur de J2 Nash contre J1 Nash vaut 1/18 (J1 : -1/18) pour alpha = k/12, k = 0..4', () => {
    for (const v of fixture.values) {
      const net = kuhnNetwork(RationalField, nashP1(Rational.parse(v.alpha)), NASH_P2)
      const value = gameValue(RationalField, net)
      expect(value.toString()).toBe('1/18')
      expect(v.j2).toBe('1/18')
      expect(value.neg().toString()).toBe(v.j1)
      expect(v.j1).toBe('-1/18')
    }
  })
})
