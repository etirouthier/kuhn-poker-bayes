import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { NASH_P2, kuhnNetwork, nashP1, type Card } from '../src/core/kuhn/network'
import type { A1 } from '../src/core/kuhn/calculator'
import { QUERY, eliminableVariables, eliminationTrace } from '../src/core/kuhn/elimination'
import {
  compareOrders,
  comparisonEntries,
  moveInOrder,
  namedOrders,
  orderCost,
  type OrderCost,
} from '../src/core/kuhn/orders'
import { nashCursors } from '../src/core/kuhn/presets'
import {
  moveFree,
  setOrderMode,
  veFreeOrder,
  veOrder,
  veOrderCosts,
  veOrderMode,
  veSituationKey,
  veTrace,
} from '../src/state/inference.svelte'
import { scenario } from '../src/state/scenario.svelte'

// Les tailles attendues (36, 9, 3, 12 ; 48 et 27) ne sont ecrites que dans ce test : l'interface les lit dans le
// moteur. Elles ne dependent que des domaines et de l'evidence, donc sont les memes pour les 66 situations.

const nashNet = kuhnNetwork(RationalField, nashP1(Rational.of(1, 6)), NASH_P2)
const ELIMINABLE = eliminableVariables({ C2: 'D', A1: 'mise' }, QUERY)
const TOPO = ['A2', 'A3']
const INVERSE = ['A3', 'A2']

const cost = (maxSize: number, createdTotal: number): OrderCost => ({ rows: [], maxSize, createdTotal })
const pair = (c: OrderCost) => ({ max: c.maxSize, total: c.createdTotal })
const costOf = (net: typeof nashNet, c2: Card, a1: A1, order: readonly string[]) =>
  orderCost(eliminationTrace(net, c2, a1, order))

describe('namedOrders', () => {
  it('donne le topologique (parents d abord) et son inverse pour A2, A3', () => {
    expect(ELIMINABLE).toEqual(['A2', 'A3'])
    expect(namedOrders(ELIMINABLE)).toEqual({ topo: TOPO, inverse: INVERSE })
  })

  it('avec trois variables dans l ordre canonique, l inverse est le renversement', () => {
    expect(namedOrders(['C1', 'A2', 'A3'])).toEqual({ topo: ['C1', 'A2', 'A3'], inverse: ['A3', 'A2', 'C1'] })
  })

  it('remet les variables dans l ordre canonique et ne modifie pas son argument', () => {
    const given = ['A3', 'A2']
    expect(namedOrders(given).topo).toEqual(TOPO)
    expect(given).toEqual(['A3', 'A2'])
  })
})

describe('orderCost, Nash alpha = 1/6, (D, mise)', () => {
  it('ordre A2 puis A3 : lignes, plus grand facteur 36, total 48', () => {
    const c = costOf(nashNet, 'D', 'mise', TOPO)
    expect(c.rows).toEqual([
      {
        variable: 'A2',
        product: { id: 'pi_1', size: 36 },
        summed: { id: 'pi_1', size: 36 },
        result: { id: 'tau_1', size: 9 },
      },
      {
        variable: 'A3',
        product: null,
        summed: { id: 'tau_1', size: 9 },
        result: { id: 'tau_2', size: 3 },
      },
    ])
    expect(c.maxSize).toBe(36)
    expect(c.createdTotal).toBe(48)
  })

  it('ordre A3 puis A2 : le facteur unique f_A3|e (36 cases) compte pour le plus grand facteur, total 27', () => {
    const c = costOf(nashNet, 'D', 'mise', INVERSE)
    expect(c.rows).toEqual([
      {
        variable: 'A3',
        product: null,
        summed: { id: 'f_A3|e', size: 36 },
        result: { id: 'tau_1', size: 12 },
      },
      {
        variable: 'A2',
        product: { id: 'pi_2', size: 12 },
        summed: { id: 'pi_2', size: 12 },
        result: { id: 'tau_2', size: 3 },
      },
    ])
    expect(c.maxSize).toBe(36)
    expect(c.createdTotal).toBe(27)
  })

  it('lit les tailles dans la trace : chaque taille est celle du facteur de meme id', () => {
    for (const order of [TOPO, INVERSE]) {
      const trace = eliminationTrace(nashNet, 'D', 'mise', order)
      for (const row of orderCost(trace).rows) {
        expect(row.summed.size).toBe(trace.factors[row.summed.id]!.size)
        expect(row.result.size).toBe(trace.factors[row.result.id]!.size)
        if (row.product !== null) expect(row.product.size).toBe(trace.factors[row.product.id]!.size)
      }
    }
  })
})

type Cpd = Record<Card, string>
const fixture = JSON.parse(readFileSync(new URL('./fixtures/elimination.json', import.meta.url), 'utf-8')) as {
  p2: { call: Cpd; bet: Cpd }
  profiles: { name: string; p1: { bet: Cpd; call: Cpd } }[]
  situations: { profile: string; c2: Card; a1: A1 }[]
}
const parseCpd = (c: Cpd) => ({ V: Rational.parse(c.V), D: Rational.parse(c.D), R: Rational.parse(c.R) })

describe('orderCost, les 66 situations de elimination.json', () => {
  let compared = 0
  const p2 = { call: parseCpd(fixture.p2.call), bet: parseCpd(fixture.p2.bet) }

  it('lit 66 situations (une fixture tronquee ne passe pas)', () => {
    expect(fixture.situations).toHaveLength(66)
  })

  for (const profile of fixture.profiles) {
    const net = kuhnNetwork(RationalField, { bet: parseCpd(profile.p1.bet), call: parseCpd(profile.p1.call) }, p2)
    for (const s of fixture.situations.filter((x) => x.profile === profile.name)) {
      it(`${profile.name} / ${s.c2} / ${s.a1} : memes tailles que pour Nash, (36, 48) et (36, 27)`, () => {
        compared += 1
        expect(pair(costOf(net, s.c2, s.a1, TOPO))).toEqual({ max: 36, total: 48 })
        expect(pair(costOf(net, s.c2, s.a1, INVERSE))).toEqual({ max: 36, total: 27 })
      })
    }
  }

  it('a compare les 66 situations', () => {
    expect(compared).toBe(66)
  })
})

describe('compareOrders', () => {
  it('Nash (D, mise) : le plus grand facteur est egal, le total departage : l ordre inverse', () => {
    const entries = [
      { id: 'topo', cost: costOf(nashNet, 'D', 'mise', TOPO) },
      { id: 'inverse', cost: costOf(nashNet, 'D', 'mise', INVERSE) },
    ]
    expect(compareOrders(entries)).toBe('inverse')
  })

  it('deux couts egaux : null, aucun ordre n est declare plus econome', () => {
    expect(compareOrders([{ id: 'topo', cost: cost(36, 27) }, { id: 'inverse', cost: cost(36, 27) }])).toBeNull()
  })

  it('le plus grand facteur prime sur le total : (36, 27) contre (12, 99) donne l ordre de maximum 12', () => {
    expect(compareOrders([{ id: 'topo', cost: cost(36, 27) }, { id: 'inverse', cost: cost(12, 99) }])).toBe('inverse')
    expect(compareOrders([{ id: 'topo', cost: cost(12, 99) }, { id: 'inverse', cost: cost(36, 27) }])).toBe('topo')
  })

  it('a maximum egal, le plus petit total gagne', () => {
    expect(compareOrders([{ id: 'topo', cost: cost(36, 48) }, { id: 'inverse', cost: cost(36, 27) }])).toBe('inverse')
  })

  it('une egalite au minimum donne null meme si un troisieme ordre est plus cher', () => {
    expect(
      compareOrders([
        { id: 'topo', cost: cost(12, 20) },
        { id: 'inverse', cost: cost(12, 20) },
        { id: 'libre', cost: cost(36, 48) },
      ]),
    ).toBeNull()
  })

  it('moins de deux ordres : rien a comparer, null', () => {
    expect(compareOrders([])).toBeNull()
    expect(compareOrders([{ id: 'topo', cost: cost(12, 20) }])).toBeNull()
  })
})

describe('comparisonEntries', () => {
  const named = namedOrders(['A1', 'A2', 'A3'])

  it('sans ordre libre : les deux ordres nommes', () => {
    expect(comparisonEntries(named, null)).toEqual([
      { id: 'topo', order: ['A1', 'A2', 'A3'] },
      { id: 'inverse', order: ['A3', 'A2', 'A1'] },
    ])
  })

  it('un ordre libre egal a topo ou a inverse n ajoute rien', () => {
    expect(comparisonEntries(named, ['A1', 'A2', 'A3'])).toHaveLength(2)
    expect(comparisonEntries(named, ['A3', 'A2', 'A1'])).toHaveLength(2)
  })

  it('un ordre libre different (cas synthetique a trois variables) est ajoute', () => {
    const entries = comparisonEntries(named, ['A2', 'A1', 'A3'])
    expect(entries.map((e) => e.id)).toEqual(['topo', 'inverse', 'libre'])
    expect(entries[2]!.order).toEqual(['A2', 'A1', 'A3'])
  })

  it('ne modifie pas ses arguments', () => {
    const free = ['A2', 'A1', 'A3']
    comparisonEntries(named, free)
    expect(free).toEqual(['A2', 'A1', 'A3'])
    expect(named.topo).toEqual(['A1', 'A2', 'A3'])
  })
})

describe('moveInOrder', () => {
  it('rend null aux bornes : monter la tete, descendre la queue', () => {
    expect(moveInOrder(['A2', 'A3'], 0, -1)).toBeNull()
    expect(moveInOrder(['A2', 'A3'], 1, 1)).toBeNull()
  })

  it('echange deux voisins et ne modifie pas son argument', () => {
    const order = ['A2', 'A3']
    expect(moveInOrder(order, 0, 1)).toEqual(['A3', 'A2'])
    expect(moveInOrder(order, 1, -1)).toEqual(['A3', 'A2'])
    expect(order).toEqual(['A2', 'A3'])
  })

  it('rend null pour un indice hors de l ordre', () => {
    expect(moveInOrder(['A2', 'A3'], 2, -1)).toBeNull()
    expect(moveInOrder(['A2', 'A3'], -1, 1)).toBeNull()
    expect(moveInOrder([], 0, 1)).toBeNull()
  })

  it('ne produit que des permutations, toutes acceptees par le moteur (T-02-13)', () => {
    let order: string[] = [...TOPO]
    for (const [index, dir] of [[0, 1], [1, -1], [0, 1], [0, 1]] as const) {
      const next = moveInOrder(order, index, dir)
      if (next === null) continue
      expect([...next].sort()).toEqual([...TOPO].sort())
      expect(() => eliminationTrace(nashNet, 'D', 'mise', next)).not.toThrow()
      order = next
    }
  })
})

function resetScenario() {
  scenario.alphaK = 2
  scenario.display = 'fraction'
  scenario.c2 = 'D'
  scenario.a1 = 'mise'
  scenario.profile = 'nash'
  scenario.cursors = nashCursors(2)
  setOrderMode('topo')
}
afterEach(resetScenario)

describe('etat d ordre du store', () => {
  it('s ouvre sur l ordre topologique, celui de la trace', () => {
    expect(veOrderMode()).toBe('topo')
    expect(veOrder()).toEqual(TOPO)
    expect(veTrace().order).toEqual(TOPO)
  })

  it('veOrder suit le mode et la trace suit veOrder', () => {
    setOrderMode('inverse')
    expect(veOrderMode()).toBe('inverse')
    expect(veOrder()).toEqual(INVERSE)
    expect(veTrace().order).toEqual(INVERSE)
  })

  it('setOrderMode(libre) depuis inverse initialise l ordre libre a [A3, A2]', () => {
    setOrderMode('inverse')
    setOrderMode('libre')
    expect(veOrderMode()).toBe('libre')
    expect(veFreeOrder()).toEqual(INVERSE)
    expect(veOrder()).toEqual(INVERSE)
  })

  it('l ordre libre repart de l ordre nomme actif a chaque entree en mode libre', () => {
    setOrderMode('libre')
    expect(veFreeOrder()).toEqual(TOPO)
    expect(moveFree(0, 1)).toBe(true)
    expect(veOrder()).toEqual(INVERSE)
    setOrderMode('topo')
    setOrderMode('libre')
    expect(veOrder()).toEqual(TOPO)
  })

  it('moveFree echange deux voisins et rend false, sans rien changer, aux bornes et hors du mode libre', () => {
    expect(moveFree(0, 1)).toBe(false)
    expect(veOrder()).toEqual(TOPO)
    setOrderMode('libre')
    expect(moveFree(0, -1)).toBe(false)
    expect(moveFree(1, 1)).toBe(false)
    expect(veOrder()).toEqual(TOPO)
    expect(moveFree(0, 1)).toBe(true)
    expect(veOrder()).toEqual(INVERSE)
    expect(moveFree(0, 1)).toBe(true)
    expect(veOrder()).toEqual(TOPO)
  })

  it('veSituationKey change quand l ordre change, et revient quand l ordre revient', () => {
    const base = veSituationKey()
    setOrderMode('inverse')
    expect(veSituationKey()).not.toBe(base)
    setOrderMode('topo')
    expect(veSituationKey()).toBe(base)
  })

  it('un ordre libre egal a l ordre nomme donne la meme cle (aucune remise a zero inutile)', () => {
    setOrderMode('inverse')
    const key = veSituationKey()
    setOrderMode('libre')
    expect(veSituationKey()).toBe(key)
  })

  it('veOrderCosts : deux entrees topo et inverse, avec les couts du moteur', () => {
    const entries = veOrderCosts()
    expect(entries.map((e) => e.id)).toEqual(['topo', 'inverse'])
    expect(entries.map((e) => e.order)).toEqual([TOPO, INVERSE])
    expect(entries.map((e) => pair(e.cost))).toEqual([
      { max: 36, total: 48 },
      { max: 36, total: 27 },
    ])
    expect(compareOrders(entries)).toBe('inverse')
  })

  it('veOrderCosts garde deux entrees en mode libre tant que l ordre libre egale un ordre nomme', () => {
    setOrderMode('libre')
    expect(veOrderCosts().map((e) => e.id)).toEqual(['topo', 'inverse'])
    moveFree(0, 1)
    expect(veOrderCosts().map((e) => e.id)).toEqual(['topo', 'inverse'])
  })

  it('les couts ne dependent pas de la situation : memes tailles pour une autre carte et une autre action', () => {
    scenario.c2 = 'R'
    scenario.a1 = 'check'
    expect(veOrderCosts().map((e) => pair(e.cost))).toEqual([
      { max: 36, total: 48 },
      { max: 36, total: 27 },
    ])
  })
})
