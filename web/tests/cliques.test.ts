import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { CARDS, NASH_P2, PARENTS, kuhnNetwork, nashP1, type Card, type P1Cpd } from '../src/core/kuhn/network'
import type { A1 } from '../src/core/kuhn/calculator'
import { eliminationTrace } from '../src/core/kuhn/elimination'
import { CLIQUES, assertJunctionTree, cliqueTrace, type CliqueTree } from '../src/core/kuhn/cliques'
import type { CtTrace, ShelfTrace, VeTrace } from '../src/core/bn/trace'

const nashNet = kuhnNetwork(RationalField, nashP1(Rational.of(1, 6)), NASH_P2)
const masses = (t: { masses: Record<string, Rational> }) => Object.fromEntries(CARDS.map((c) => [c, t.masses[c].toString()]))
const total = (t: CtTrace, id: string) => t.factors[id].total

// J1 ne mise jamais avec V ni D : une mise face au Roi de J2 est impossible.
const impossibleP1: P1Cpd<Rational> = {
  bet: { V: Rational.ZERO, D: Rational.ZERO, R: Rational.of(1, 4) },
  call: { V: Rational.ZERO, D: Rational.of(1, 2), R: Rational.ONE },
}

describe('cliqueTrace, Nash alpha = 1/6, (D, mise)', () => {
  let t: CtTrace
  beforeAll(() => {
    t = cliqueTrace(nashNet, 'D', 'mise')
  })

  it('decrit deux cliques et un separateur', () => {
    expect(t.cliques).toEqual([
      { id: 1, vars: ['C1', 'C2', 'A1', 'A2'], size: 72 },
      { id: 2, vars: ['C1', 'A1', 'A2', 'A3'], size: 72 },
    ])
    expect(t.separator).toEqual({ vars: ['C1', 'A1', 'A2'], size: 24 })
  })

  it('potentiels et messages ont les tailles attendues', () => {
    const scope = (id: string) => t.factors[id].vars.map((v) => v.name)
    expect(t.factors['psi_1'].size).toBe(72)
    expect(t.factors['psi_2'].size).toBe(72)
    expect(t.factors['mu_1_2'].size).toBe(24)
    expect(t.factors['mu_2_1'].size).toBe(24)
    expect(scope('mu_1_2')).toEqual(['C1', 'A1', 'A2'])
    expect(scope('mu_2_1')).toEqual(['C1', 'A1', 'A2'])
    expect(t.factors['beta_1'].size).toBe(72)
    expect(t.factors['beta_2'].size).toBe(72)
  })

  it('mu_2_1 vaut 1 partout : une CPD somme a 1 (table vide de contenu, masse 24)', () => {
    const mu = t.factors['mu_2_1']
    expect(mu.cells.every((x) => x.eq(Rational.ONE))).toBe(true)
    expect(mu.total.toString()).toBe('24')
    expect(mu.constant).toBe(true)
  })

  it('la masse de mu_1_2 est le Z de l elimination', () => {
    expect(total(t, 'mu_1_2').toString()).toBe('1/9')
    expect(t.z.toString()).toBe('1/9')
    expect(total(t, 'mu_1_2').eq(eliminationTrace(nashNet, 'D', 'mise', ['A2', 'A3']).z)).toBe(true)
  })

  it('les croyances s accordent sur le separateur : le drapeau est calcule', () => {
    expect(t.calibrated).toBe(true)
    const s1 = t.factors['sep_1']
    const s2 = t.factors['sep_2']
    expect(s1.name).toBe('Σ_{C2} β_1')
    expect(s2.name).toBe('Σ_{A3} β_2')
    expect(s1.cells.map((x) => x.toString())).toEqual(s2.cells.map((x) => x.toString()))
  })

  it('masses et posterior sont ceux de la reference', () => {
    expect(masses(t)).toEqual({ V: '1/36', D: '0', R: '1/12' })
    expect(Object.fromEntries(CARDS.map((c) => [c, t.posterior?.[c].toString()]))).toEqual({ V: '1/4', D: '0', R: '3/4' })
    expect(t.factors['post'].kind).toBe('posterior')
    expect(t.factors['post'].name).toBe('P(C1 | C2, A1)')
  })

  it('sept etapes dans l ordre, avec leurs cliques et leurs variables sommees', () => {
    expect(t.steps.map((s) => s.kind)).toEqual(['start', 'send', 'absorb', 'send', 'absorb', 'read', 'normalise'])
    const [, send1, absorb2, send2, absorb1, read] = t.steps
    expect([send1.from, send1.to, send1.drop]).toEqual([1, 2, ['C2']])
    expect(absorb2.to).toBe(2)
    expect([send2.from, send2.to, send2.drop]).toEqual([2, 1, ['A3']])
    expect(absorb1.to).toBe(1)
    expect(absorb1.calibrated).toBe(true)
    expect(read.involved).toEqual(['beta_1'])
  })

  it('la calibration n est posee qu a l absorption qui l atteint, puis gardee', () => {
    expect(t.steps.map((s) => s.calibrated)).toEqual([false, false, false, false, true, true, true])
  })

  it('l etagere : ce qui est vivant a chaque etape', () => {
    expect(t.steps.map((s) => s.alive)).toEqual([
      ['psi_1', 'psi_2'],
      ['psi_1', 'psi_2', 'mu_1_2'],
      ['psi_1', 'psi_2', 'mu_1_2', 'beta_2'],
      ['psi_1', 'psi_2', 'mu_1_2', 'beta_2', 'mu_2_1'],
      ['psi_1', 'psi_2', 'mu_1_2', 'beta_2', 'mu_2_1', 'beta_1', 'sep_1', 'sep_2'],
      ['beta_1', 'mass'],
      ['mass', 'post'],
    ])
    // tout ce qui est cree ou vivant existe dans la table des facteurs
    for (const s of t.steps) for (const id of [...s.alive, ...s.created, ...s.involved]) expect(t.factors[id], id).toBeDefined()
  })

  it('les evidences sont des indicatrices : la taille des cliques ne change pas (Pitfall 4)', () => {
    const psi1 = t.factors['psi_1']
    expect(psi1.size).toBe(72)
    // seules les cases C2 = D et A1 = mise peuvent etre non nulles
    expect(psi1.nonZero).toBeGreaterThan(0)
    expect(psi1.nonZero).toBeLessThan(72)
  })
})

describe('cliqueTrace, observation impossible (R, mise)', () => {
  const net = kuhnNetwork(RationalField, impossibleP1, NASH_P2)
  let t: CtTrace
  beforeAll(() => {
    t = cliqueTrace(net, 'R', 'mise')
  })

  it('se termine par impossible, sans posterior ni division', () => {
    expect(t.steps).toHaveLength(7)
    expect(t.steps[t.steps.length - 1].kind).toBe('impossible')
    expect(t.posterior).toBeNull()
    expect(t.factors['post']).toBeUndefined()
    expect(t.z.isZero()).toBe(true)
    expect(masses(t)).toEqual({ V: '0', D: '0', R: '0' })
    expect(t.steps[t.steps.length - 1].alive).toEqual(['mass'])
  })

  it('les croyances nulles s accordent quand meme', () => {
    expect(t.calibrated).toBe(true)
    expect(total(t, 'mu_1_2').isZero()).toBe(true)
  })
})

describe('cliqueTrace contre l elimination, 66 situations', () => {
  const fixture = JSON.parse(readFileSync(new URL('./fixtures/elimination.json', import.meta.url), 'utf-8')) as {
    p2: { call: Record<Card, string>; bet: Record<Card, string> }
    profiles: { name: string; p1: { bet: Record<Card, string>; call: Record<Card, string> } }[]
    situations: { profile: string; c2: Card; a1: A1; z: string; masses: Record<Card, string>; posterior: Record<Card, string> | null }[]
  }
  const parseCpd = (c: Record<Card, string>) => ({ V: Rational.parse(c.V), D: Rational.parse(c.D), R: Rational.parse(c.R) })
  const p2 = { call: parseCpd(fixture.p2.call), bet: parseCpd(fixture.p2.bet) }
  let compared = 0

  for (const s of fixture.situations) {
    const profile = fixture.profiles.find((p) => p.name === s.profile)
    it(`${s.profile} / ${s.c2} / ${s.a1}`, () => {
      if (profile === undefined) throw new Error(`profil inconnu : ${s.profile}`)
      const net = kuhnNetwork(RationalField, { bet: parseCpd(profile.p1.bet), call: parseCpd(profile.p1.call) }, p2)
      const ct = cliqueTrace(net, s.c2, s.a1)
      const ve = eliminationTrace(net, s.c2, s.a1, ['A2', 'A3'])
      compared += 1
      expect(ct.z.eq(ve.z)).toBe(true)
      expect(ct.z.toString()).toBe(s.z)
      for (const c of CARDS) expect(ct.masses[c].eq(ve.masses[c]), `masse de ${c}`).toBe(true)
      expect(masses(ct)).toEqual(s.masses)
      if (ve.posterior === null) {
        expect(ct.posterior).toBeNull()
      } else {
        for (const c of CARDS) expect(ct.posterior?.[c].eq(ve.posterior[c]), `posterior de ${c}`).toBe(true)
      }
      // [sonde INF-06 egalite] la masse de mu_1_2 est le Z de l elimination
      expect(total(ct, 'mu_1_2').eq(ve.z)).toBe(true)
      expect(ct.calibrated).toBe(true)
    })
  }

  it('a compare 66 situations', () => {
    expect(fixture.situations).toHaveLength(66)
    expect(compared).toBe(66)
  })
})

describe('assertJunctionTree', () => {
  it('accepte les cliques du module avec les parents du reseau', () => {
    expect(() => assertJunctionTree(CLIQUES, PARENTS)).not.toThrow()
  })

  it('refuse un arbre ou la famille de A3 n est dans aucune clique et la nomme', () => {
    const wrong: CliqueTree = {
      cliques: [
        { id: 1, vars: ['C1', 'C2', 'A1', 'A2'] },
        { id: 2, vars: ['C1', 'A2', 'A3'] },
      ],
      separator: ['C1', 'A2'],
    }
    expect(() => assertJunctionTree(wrong, PARENTS)).toThrow(/A3/)
  })

  it('refuse un separateur qui n est pas l intersection des cliques', () => {
    const wrong: CliqueTree = { cliques: CLIQUES.cliques, separator: ['C1', 'A1'] }
    expect(() => assertJunctionTree(wrong, PARENTS)).toThrow(/s[eé]parateur/i)
  })

  it('refuse une variable qu aucune clique ne couvre et la nomme', () => {
    const wrong: CliqueTree = {
      cliques: [
        { id: 1, vars: ['C1', 'C2', 'A1', 'A2'] },
        { id: 2, vars: ['C1', 'A1', 'A2'] },
      ],
      separator: ['C1', 'A1', 'A2'],
    }
    expect(() => assertJunctionTree(wrong, PARENTS)).toThrow(/A3/)
  })
})

describe('types et frontieres', () => {
  it('VeTrace et CtTrace sont assignables a ShelfTrace', () => {
    const ve: VeTrace = eliminationTrace(nashNet, 'D', 'mise', ['A2', 'A3'])
    const ct: CtTrace = cliqueTrace(nashNet, 'D', 'mise')
    const shelves: ShelfTrace[] = [ve, ct]
    expect(shelves.map((x) => x.steps.length > 0)).toEqual([true, true])
  })

  it('cliques.ts ne divise jamais : la seule division est celle de normalize() (T-02-14)', () => {
    const source = readFileSync(new URL('../src/core/kuhn/cliques.ts', import.meta.url), 'utf-8')
    expect(source).not.toMatch(/\.div\(|\.inv\(|field\.div|\s\/\s/)
    expect(source.match(/\.normalize\(\)/g)).toHaveLength(1)
  })
})
