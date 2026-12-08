import { afterEach, describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { NASH_P2, kuhnNetwork, nashP1, type P1Cpd } from '../src/core/kuhn/network'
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
