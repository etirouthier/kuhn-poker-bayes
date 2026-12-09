import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { NASH_P2, PARENTS, kuhnNetwork, nashP1, type Card, type P1Cpd } from '../src/core/kuhn/network'
import type { A1 } from '../src/core/kuhn/calculator'
import { eliminationTrace } from '../src/core/kuhn/elimination'
import { en } from '../src/i18n/en'
import { fr, type MessageKey } from '../src/i18n/fr'
import { setLocale, t } from '../src/state/locale.svelte'
import { frameAt, renderMsg, type Translate } from '../src/ui/anim/frame'

const nashNet = kuhnNetwork(RationalField, nashP1(Rational.of(1, 6)), NASH_P2)
const ORDER_TOPO = ['A2', 'A3']
const ORDER_REVERSE = ['A3', 'A2']

// J1 ne mise jamais avec V ni D : une mise face au Roi de J2 est impossible.
const impossibleP1: P1Cpd<Rational> = {
  bet: { V: Rational.ZERO, D: Rational.ZERO, R: Rational.of(1, 4) },
  call: { V: Rational.ZERO, D: Rational.of(1, 2), R: Rational.ONE },
}

const topo = eliminationTrace(nashNet, 'D', 'mise', ORDER_TOPO)
const reverse = eliminationTrace(nashNet, 'D', 'mise', ORDER_REVERSE)
const impossible = eliminationTrace(kuhnNetwork(RationalField, impossibleP1, NASH_P2), 'R', 'mise', ORDER_TOPO)

afterEach(() => setLocale('fr'))

describe('frameAt, Nash alpha = 1/6, (D, mise), ordre A2 puis A3', () => {
  it('etape start : C1 est la requete, les autres variables au repos, rien d observe', () => {
    const f = frameAt(topo, 0)
    expect(f.kind).toBe('start')
    expect(f.nodes).toEqual({ C1: 'query', C2: 'idle', A1: 'idle', A2: 'idle', A3: 'idle' })
    expect(f.observed).toEqual({})
    expect(f.title).toEqual({ key: 've.s.start.t', params: {} })
    expect(f.caption.key).toBe('ve.s.start.c')
  })

  it('etape evidence : C2 et A1 observes avec leur valeur, phrase nommant la carte et l action', () => {
    const f = frameAt(topo, 1)
    expect(f.kind).toBe('evidence')
    expect(f.nodes).toEqual({ C1: 'query', C2: 'observed', A1: 'observed', A2: 'idle', A3: 'idle' })
    expect(f.observed).toEqual({ C2: 'D', A1: 'mise' })
    expect(f.title.key).toBe('ve.s.evidence.t')
    expect(f.caption).toEqual({ key: 've.s.evidence.c', params: { c2: { card: 'D' }, a1: { action: 'mise' } } })
  })

  it('gather de A2 : A2 en cours, plusieurs facteurs reunis, produit nomme avec sa portee', () => {
    const f = frameAt(topo, 2)
    expect(f.kind).toBe('gather')
    expect(f.nodes.A2).toBe('active')
    expect(f.nodes.A3).toBe('idle')
    expect(f.title).toEqual({ key: 've.s.gather.t', params: { v: 'A2' } })
    expect(f.caption.key).toBe('ve.s.gather.c')
    expect(f.caption.params).toEqual({
      v: 'A2',
      count: String(topo.steps[2]!.involved.length),
      name: 'π_1',
      scope: 'C1, A2, A3',
    })
    expect(topo.steps[2]!.involved.length).toBeGreaterThan(1)
  })

  it('sum de A2 : A2 encore en cours, facteur cree nomme avec sa portee sans A2', () => {
    const f = frameAt(topo, 3)
    expect(f.kind).toBe('sum')
    expect(f.nodes.A2).toBe('active')
    expect(f.title).toEqual({ key: 've.s.sum.t', params: { v: 'A2' } })
    expect(f.caption).toEqual({ key: 've.s.sum.c', params: { v: 'A2', name: 'τ_1', scope: 'C1, A3' } })
  })

  it('gather de A3 (un seul facteur) : A2 eliminee, A3 en cours, phrase « un seul facteur » sans nombre de facteurs', () => {
    const f = frameAt(topo, 4)
    expect(topo.steps[4]!.single).toBe(true)
    expect(f.nodes.A2).toBe('eliminated')
    expect(f.nodes.A3).toBe('active')
    expect(f.caption.key).toBe('ve.s.gather.one')
    expect(f.caption.params).toEqual({ v: 'A3', name: 'τ_1', scope: 'C1, A3' })
    expect('count' in f.caption.params).toBe(false)
  })

  it('A3 reste en cours a son sum puis passe a eliminee ; la derniere etape garde tout fige', () => {
    expect(frameAt(topo, 5).nodes.A3).toBe('active')
    const combine = frameAt(topo, 6)
    expect(combine.kind).toBe('combine')
    expect(combine.nodes).toEqual({ C1: 'query', C2: 'observed', A1: 'observed', A2: 'eliminated', A3: 'eliminated' })
    expect(combine.title.key).toBe('ve.s.combine.t')
    expect(combine.caption.key).toBe('ve.s.combine.c')
    const last = frameAt(topo, topo.steps.length - 1)
    expect(last.kind).toBe('normalise')
    expect(last.nodes).toEqual(combine.nodes)
    expect(last.title.key).toBe('ve.s.normalise.t')
    expect(last.caption.key).toBe('ve.s.normalise.c')
  })

  it('recopie alive, involved et created de la trace sans les recalculer', () => {
    for (let k = 0; k < topo.steps.length; k += 1) {
      const f = frameAt(topo, k)
      const s = topo.steps[k]!
      expect(f.alive).toEqual(s.alive)
      expect(f.involved).toEqual(s.involved)
      expect(f.created).toEqual(s.created)
    }
  })
})

describe('frameAt, ordre A3 puis A2', () => {
  it('le gather de A3 n a qu un facteur : phrase « un seul facteur », la trace fait foi', () => {
    expect(reverse.steps[2]!.single).toBe(true)
    const f = frameAt(reverse, 2)
    expect(f.nodes.A3).toBe('active')
    expect(f.caption.key).toBe('ve.s.gather.one')
    expect(f.caption.params.v).toBe('A3')
  })
})

describe('frameAt, observation impossible (J1 ne mise jamais avec V ni D, J2 a le Roi)', () => {
  it('la derniere etape est « Normalisation refusee », sans posterior', () => {
    const last = frameAt(impossible, impossible.steps.length - 1)
    expect(impossible.posterior).toBeNull()
    expect(last.kind).toBe('impossible')
    expect(last.title).toEqual({ key: 've.s.impossible.t', params: {} })
    expect(last.caption).toEqual({ key: 've.s.impossible.c', params: {} })
    expect(last.nodes).toEqual({ C1: 'query', C2: 'observed', A1: 'observed', A2: 'eliminated', A3: 'eliminated' })
  })
})

describe('frameAt, bornes', () => {
  it('leve RangeError pour -1 et pour steps.length, accepte les deux bornes', () => {
    expect(() => frameAt(topo, -1)).toThrow(RangeError)
    expect(() => frameAt(topo, topo.steps.length)).toThrow(RangeError)
    expect(() => frameAt(topo, 0)).not.toThrow()
    expect(() => frameAt(topo, topo.steps.length - 1)).not.toThrow()
  })
  it('refuse une etape non entiere', () => {
    expect(() => frameAt(topo, 1.5)).toThrow(RangeError)
  })
})

describe('renderMsg', () => {
  const calls: string[] = []
  const fake: Translate = (key, params) => {
    calls.push(key)
    return params === undefined
      ? key
      : `${key}(${Object.entries(params)
          .map(([k, v]) => `${k}=${v}`)
          .join(',')})`
  }

  it('passe une carte par card.X.name, une action par action.X, laisse une chaine telle quelle', () => {
    calls.length = 0
    const out = renderMsg(
      { key: 've.s.evidence.c', params: { c2: { card: 'D' }, a1: { action: 'mise' }, v: 'A2' } },
      fake,
    )
    expect(out).toBe('ve.s.evidence.c(c2=card.D.name,a1=action.mise,v=A2)')
    expect(calls).toContain('card.D.name' as MessageKey)
    expect(calls).toContain('action.mise' as MessageKey)
    expect(calls[calls.length - 1]).toBe('ve.s.evidence.c')
  })

  it('sans parametre, la traduction recoit un objet de parametres vide', () => {
    expect(renderMsg({ key: 've.s.start.t', params: {} }, fake)).toBe('ve.s.start.t()')
  })

  it('traduit dans la langue du store, sans que frame.ts en depende', () => {
    setLocale('fr')
    expect(renderMsg(frameAt(topo, 1).caption, t)).toBe(fr['ve.s.evidence.c'].replace('{c2}', 'Dame').replace('{a1}', 'mise'))
    setLocale('en')
    expect(renderMsg(frameAt(topo, 1).caption, t)).toBe(en['ve.s.evidence.c'].replace('{c2}', 'Queen').replace('{a1}', 'bet'))
    expect(renderMsg(frameAt(topo, 0).title, t)).toBe(en['ve.s.start.t'])
  })
})

// ---- Arcs et flux (INF-04, T-02-07) -------------------------------------------------------------------------

const EDGES = (Object.keys(PARENTS) as (keyof typeof PARENTS)[]).flatMap((child) =>
  (PARENTS[child] as readonly string[]).map((parent) => `${parent}-${child}`),
)

/** Arcs de l'etape k dans l'etat demande, tries. */
const arcsIn = (trace: typeof topo, k: number, state: 'idle' | 'involved' | 'flow'): string[] =>
  Object.entries(frameAt(trace, k).arcs)
    .filter(([, s]) => s === state)
    .map(([edge]) => edge)
    .sort()

describe('frameAt, arcs et flux, ordre A2 puis A3', () => {
  it('start et evidence : tous les arcs au repos, aucun flux', () => {
    for (const k of [0, 1]) {
      const f = frameAt(topo, k)
      expect(Object.keys(f.arcs).sort()).toEqual([...EDGES].sort())
      expect(arcsIn(topo, k, 'idle')).toEqual([...EDGES].sort())
      expect(f.flows).toEqual({})
    }
  })

  it('gather de A2 : A2-A3 impliques, les autres au repos, aucun flux', () => {
    expect(arcsIn(topo, 2, 'involved')).toEqual(['A2-A3'])
    expect(frameAt(topo, 2).flows).toEqual({})
  })

  it('sum de A2 : A2-A3 en flux forward (A2 est le parent), jamais un arc de A2 vers une variable observee', () => {
    expect(arcsIn(topo, 3, 'flow')).toEqual(['A2-A3'])
    expect(arcsIn(topo, 3, 'involved')).toEqual([])
    expect(frameAt(topo, 3).flows).toEqual({ 'A2-A3': 'forward' })
  })

  it('gather de A3 (un seul facteur) : C1-A3 impliques', () => {
    expect(arcsIn(topo, 4, 'involved')).toEqual(['C1-A3'])
    expect(frameAt(topo, 4).flows).toEqual({})
  })

  it('sum de A3 : C1-A3 en flux backward (A3 est l enfant)', () => {
    expect(arcsIn(topo, 5, 'flow')).toEqual(['C1-A3'])
    expect(frameAt(topo, 5).flows).toEqual({ 'C1-A3': 'backward' })
  })

  it('combine et normalise : tous les arcs au repos, flows vide', () => {
    for (const k of [6, topo.steps.length - 1]) {
      expect(arcsIn(topo, k, 'idle')).toEqual([...EDGES].sort())
      expect(frameAt(topo, k).flows).toEqual({})
    }
  })
})

describe('frameAt, arcs et flux, ordre A3 puis A2', () => {
  it('gather de A3 : C1-A3 et A2-A3 impliques', () => {
    expect(arcsIn(reverse, 2, 'involved')).toEqual(['A2-A3', 'C1-A3'])
  })

  it('sum de A3 : C1-A3 et A2-A3 en flux backward', () => {
    expect(arcsIn(reverse, 3, 'flow')).toEqual(['A2-A3', 'C1-A3'])
    expect(frameAt(reverse, 3).flows).toEqual({ 'A2-A3': 'backward', 'C1-A3': 'backward' })
  })

  it('gather et sum de A2 : aucun arc impliqué ni en flux (aucun arc ne relie A2 à la portée de C1)', () => {
    for (const k of [4, 5]) {
      expect(reverse.steps[k]!.focus).toBe('A2')
      expect(arcsIn(reverse, k, 'involved')).toEqual([])
      expect(arcsIn(reverse, k, 'flow')).toEqual([])
      expect(frameAt(reverse, k).flows).toEqual({})
    }
  })
})

describe('frameAt, arcs et flux sur les 66 situations de elimination.json et les deux ordres', () => {
  type Cpd = Record<Card, string>
  const fixture = JSON.parse(readFileSync(new URL('./fixtures/elimination.json', import.meta.url), 'utf-8')) as {
    p2: { call: Cpd; bet: Cpd }
    profiles: { name: string; p1: { bet: Cpd; call: Cpd } }[]
    situations: { profile: string; c2: Card; a1: A1 }[]
  }
  const parse = (c: Cpd) => ({ V: Rational.parse(c.V), D: Rational.parse(c.D), R: Rational.parse(c.R) })
  const p2 = { call: parse(fixture.p2.call), bet: parse(fixture.p2.bet) }

  it('lit 66 situations (une fixture tronquee ne passe pas)', () => {
    expect(fixture.situations).toHaveLength(66)
  })

  it('une cle par arc de PARENTS a chaque etape ; flows = arcs en flux ; sens coherent avec le focus', () => {
    let steps = 0
    for (const profile of fixture.profiles) {
      const net = kuhnNetwork(RationalField, { bet: parse(profile.p1.bet), call: parse(profile.p1.call) }, p2)
      for (const cas of fixture.situations.filter((s) => s.profile === profile.name)) {
        for (const order of [ORDER_TOPO, ORDER_REVERSE]) {
          const trace = eliminationTrace(net, cas.c2, cas.a1, order)
          trace.steps.forEach((step, k) => {
            steps += 1
            const f = frameAt(trace, k)
            expect(Object.keys(f.arcs).sort()).toEqual([...EDGES].sort())
            const flowing = Object.entries(f.arcs).filter(([, s]) => s === 'flow').map(([e]) => e).sort()
            expect(Object.keys(f.flows).sort()).toEqual(flowing)
            const involved = Object.entries(f.arcs).filter(([, s]) => s === 'involved').map(([e]) => e)
            if (step.kind !== 'sum') expect(flowing).toEqual([])
            if (step.kind !== 'gather') expect(involved).toEqual([])
            for (const [edge, dir] of Object.entries(f.flows)) {
              const [parent, child] = edge.split('-')
              expect([parent, child]).toContain(step.focus)
              expect(dir).toBe(parent === step.focus ? 'forward' : 'backward')
            }
            for (const edge of involved) expect(edge.split('-')).toContain(step.focus)
          })
        }
      }
    }
    expect(steps).toBeGreaterThan(66 * 2)
  })
})
