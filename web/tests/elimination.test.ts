import { afterEach, describe, expect, it, vi } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { Factor } from '../src/core/bn/factor'
import { CARDS, NASH_P2, kuhnNetwork, nashP1, type Card, type P1Cpd, type P2Cpd } from '../src/core/kuhn/network'
import { bayesTable, type A1 } from '../src/core/kuhn/calculator'
import { QUERY, VARIABLE_ORDER, eliminableVariables, eliminationTrace } from '../src/core/kuhn/elimination'

const nashNet = kuhnNetwork(RationalField, nashP1(Rational.of(1, 6)), NASH_P2)
const ORDER_TOPO = ['A2', 'A3']
const ORDER_REVERSE = ['A3', 'A2']

// J1 ne mise jamais avec V ni D : une mise face au Roi de J2 est impossible.
const impossibleP1: P1Cpd<Rational> = {
  bet: { V: Rational.ZERO, D: Rational.ZERO, R: Rational.of(1, 4) },
  call: { V: Rational.ZERO, D: Rational.of(1, 2), R: Rational.ONE },
}

const kinds = (order: readonly string[]) => eliminationTrace(nashNet, 'D', 'mise', order).steps.map((s) => s.kind)
const scope = (f: { vars: { name: string }[] }) => f.vars.map((v) => v.name)

describe('eliminableVariables', () => {
  it('retire les variables observees et la requete, dans l ordre canonique', () => {
    expect(VARIABLE_ORDER).toEqual(['C1', 'C2', 'A1', 'A2', 'A3'])
    expect(QUERY).toBe('C1')
    expect(eliminableVariables({ C2: 'D', A1: 'mise' }, QUERY)).toEqual(['A2', 'A3'])
  })
})

describe('eliminationTrace, Nash alpha = 1/6, (D, mise)', () => {
  it('donne les masses, Z et le posterior de la reference', () => {
    const t = eliminationTrace(nashNet, 'D', 'mise', ORDER_TOPO)
    expect(t.eliminable).toEqual(['A2', 'A3'])
    expect(t.z.toString()).toBe('1/9')
    expect(Object.fromEntries(CARDS.map((c) => [c, t.masses[c].toString()]))).toEqual({ V: '1/36', D: '0', R: '1/12' })
    expect(Object.fromEntries(CARDS.map((c) => [c, t.posterior?.[c].toString()]))).toEqual({ V: '1/4', D: '0', R: '3/4' })
  })

  it('ordre A2 puis A3 : etapes et tailles', () => {
    expect(kinds(ORDER_TOPO)).toEqual(['start', 'evidence', 'gather', 'sum', 'gather', 'sum', 'combine', 'normalise'])
    const t = eliminationTrace(nashNet, 'D', 'mise', ORDER_TOPO)
    const f = t.factors
    expect(f['f_A3|e'].size).toBe(36)
    expect(scope(f['f_A3|e'])).toEqual(['C1', 'A2', 'A3'])
    expect(f['pi_1'].size).toBe(36)
    expect(scope(f['pi_1'])).toEqual(['C1', 'A2', 'A3'])
    expect(f['tau_1'].size).toBe(9)
    expect(scope(f['tau_1'])).toEqual(['C1', 'A3'])
    expect(f['tau_1'].constant).toBe(false)
    const gatherA3 = t.steps[4]
    expect(gatherA3.focus).toBe('A3')
    expect(gatherA3.single).toBe(true)
    expect(gatherA3.created).toEqual([])
    expect(f['pi_2']).toBeUndefined()
    expect(f['tau_2'].size).toBe(3)
    expect(f['tau_2'].constant).toBe(true)
  })

  it('ordre A3 puis A2 : etapes et tailles', () => {
    expect(kinds(ORDER_REVERSE)).toEqual(['start', 'evidence', 'gather', 'sum', 'gather', 'sum', 'combine', 'normalise'])
    const t = eliminationTrace(nashNet, 'D', 'mise', ORDER_REVERSE)
    const f = t.factors
    expect(t.steps[2].focus).toBe('A3')
    expect(t.steps[2].single).toBe(true)
    expect(f['tau_1'].size).toBe(12)
    expect(scope(f['tau_1'])).toEqual(['C1', 'A2'])
    expect(f['tau_1'].cells.every((x) => x.eq(Rational.ONE))).toBe(true)
    expect(f['tau_1'].constant).toBe(true)
    expect(f['pi_2'].size).toBe(12)
    expect(f['tau_2'].size).toBe(3)
    expect(f['tau_2'].constant).toBe(true)
  })

  it('fillIn est calcule et vide a chaque etape des deux ordres', () => {
    for (const order of [ORDER_TOPO, ORDER_REVERSE]) {
      for (const step of eliminationTrace(nashNet, 'D', 'mise', order).steps) expect(step.fillIn).toEqual([])
    }
  })

  it('f_C1 est une CPD constante ; les facteurs restreints sont bruts', () => {
    const t = eliminationTrace(nashNet, 'D', 'mise', ORDER_TOPO)
    expect(t.factors['f_C1'].kind).toBe('cpd')
    expect(t.factors['f_C1'].constant).toBe(true)
    expect(t.factors['f_A3|e'].kind).toBe('raw')
    expect(t.factors['post'].kind).toBe('posterior')
  })

  it('deux appels identiques donnent des traces egales', () => {
    const a = eliminationTrace(nashNet, 'D', 'mise', ORDER_TOPO)
    const b = eliminationTrace(nashNet, 'D', 'mise', ORDER_TOPO)
    expect(JSON.stringify(a, (_k, v: unknown) => (v instanceof Rational ? v.toString() : v))).toBe(
      JSON.stringify(b, (_k, v: unknown) => (v instanceof Rational ? v.toString() : v)),
    )
  })
})

describe('eliminationTrace, observation impossible', () => {
  it('finit sur l etape impossible, sans posterior', () => {
    const net = kuhnNetwork(RationalField, impossibleP1, NASH_P2)
    const t = eliminationTrace(net, 'R', 'mise', ORDER_TOPO)
    expect(t.steps[t.steps.length - 1].kind).toBe('impossible')
    expect(t.steps).toHaveLength(8)
    expect(t.posterior).toBeNull()
    expect(t.z.toString()).toBe('0')
    expect(t.factors['post']).toBeUndefined()
  })
})

describe('eliminationTrace, ordre invalide', () => {
  it.each([[['A2']], [['A2', 'A2']], [['A2', 'A3', 'C2']], [['A3', 'C1']]])('leve RangeError pour %j', (order) => {
    expect(() => eliminationTrace(nashNet, 'D', 'mise', order)).toThrow(RangeError)
  })
})

describe('independance vis-a-vis de J2 (Pitfall 13)', () => {
  const grid = [0, 6, 12]
  for (const kc of grid) {
    for (const kb of grid) {
      it(`J2 call = ${kc}/12, bet = ${kb}/12 : meme posterior que le calculateur`, () => {
        const flat = (k: number) => ({ V: Rational.of(k, 12), D: Rational.of(k, 12), R: Rational.of(k, 12) })
        const p2: P2Cpd<Rational> = { call: flat(kc), bet: flat(kb) }
        const net = kuhnNetwork(RationalField, nashP1(Rational.of(1, 6)), p2)
        for (const c2 of CARDS as readonly Card[]) {
          for (const a1 of ['mise', 'check'] as const satisfies readonly A1[]) {
            const table = bayesTable(net, c2, a1)
            const trace = eliminationTrace(net, c2, a1, ORDER_TOPO)
            expect(table.ok).toBe(true)
            if (!table.ok) return
            for (const row of table.rows) {
              expect(trace.posterior?.[row.card].toString(), `${c2} ${a1} ${row.card}`).toBe(row.posterior.toString())
            }
          }
        }
      })
    }
  }
})

describe('eliminationTrace, facteur final mal forme', () => {
  afterEach(() => vi.restoreAllMocks())

  it('leve une erreur au lieu de rendre un posterior vide', () => {
    const product = Factor.prototype.product
    const sumOut = Factor.prototype.sumOut
    // Un moteur casse : le produit final efface la requete, donc les masses ne portent plus sur C1.
    vi.spyOn(Factor.prototype, 'product').mockImplementation(function (this: Factor<Rational>, other: Factor<Rational>) {
      const out = product.call(this, other)
      return out.vars.length === 1 && out.vars[0]!.name === QUERY ? sumOut.call(out, QUERY) : out
    })
    expect(() => eliminationTrace(nashNet, 'D', 'mise', ORDER_TOPO)).toThrow(/masses ne portent pas sur C1/)
  })
})
