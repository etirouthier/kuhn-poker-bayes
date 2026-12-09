import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import type { CtTrace } from '../src/core/bn/trace'
import { cliqueTrace } from '../src/core/kuhn/cliques'
import { NASH_P2, kuhnNetwork, nashP1, type P1Cpd } from '../src/core/kuhn/network'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { setLocale, t } from '../src/state/locale.svelte'
import { cliqueFrameAt } from '../src/ui/anim/cliqueFrame'
import { renderMsg } from '../src/ui/anim/frame'

// Trace de l'arbre de cliques pour la situation par defaut du calculateur : Nash, alpha = 1/6, Dame, mise.
// Etapes : depart, message 1 -> 2, absorption par 2, message 2 -> 1, absorption par 1 (coherence), lecture, normalisation.
const nashNet = kuhnNetwork(RationalField, nashP1(Rational.of(1, 6)), NASH_P2)
const trace = cliqueTrace(nashNet, 'D', 'mise')

// J1 ne mise jamais avec V ni D : une mise face au Roi de J2 est impossible.
const impossibleP1: P1Cpd<Rational> = {
  bet: { V: Rational.ZERO, D: Rational.ZERO, R: Rational.of(1, 4) },
  call: { V: Rational.ZERO, D: Rational.of(1, 2), R: Rational.ONE },
}
const impossible = cliqueTrace(kuhnNetwork(RationalField, impossibleP1, NASH_P2), 'R', 'mise')

/** Meme trace avec le drapeau de coherence faux partout : un moteur qui n'aurait pas pu l'etablir. */
const uncalibrated: CtTrace = {
  ...trace,
  calibrated: false,
  steps: trace.steps.map((s) => ({ ...s, calibrated: false })),
}

const lastBox = trace.cliques[trace.cliques.length - 1]!.id
const firstBox = trace.cliques[0]!.id
const sendTo = (from: number, to: number) => trace.steps.findIndex((s) => s.kind === 'send' && s.from === from && s.to === to)
const absorbTo = (to: number) => trace.steps.findIndex((s) => s.kind === 'absorb' && s.to === to)

afterEach(() => setLocale('fr'))

describe('cliqueFrameAt, Nash alpha = 1/6, (D, mise)', () => {
  it('la trace a sept etapes : depart, deux envois, deux absorptions, lecture, normalisation', () => {
    expect(trace.steps.map((s) => s.kind)).toEqual(['start', 'send', 'absorb', 'send', 'absorb', 'read', 'normalise'])
  })

  it('etape start : titre et phrase de depart nommant la carte et l action, boites et messages au repos', () => {
    const f = cliqueFrameAt(trace, 0)
    expect(f.kind).toBe('start')
    expect(f.title).toEqual({ key: 'ct.s.start.t', params: {} })
    expect(f.caption).toEqual({ key: 'ct.s.start.c', params: { c2: { card: 'D' }, a1: { action: 'mise' } } })
    expect(f.extra).toBeNull()
    expect(f.boxes).toEqual({ '1': 'idle', '2': 'idle' })
    expect(f.messages).toEqual({ '1-2': 'idle', '2-1': 'idle' })
  })

  it('etape send 1 vers 2 : la clique 1 envoie, le message 1-2 circule, la somme porte sur les variables hors du separateur', () => {
    const k = sendTo(firstBox, lastBox)
    const f = cliqueFrameAt(trace, k)
    const step = trace.steps[k]!
    expect(f.kind).toBe('send')
    expect(f.title).toEqual({ key: 'ct.s.send.t', params: { from: '1', to: '2' } })
    expect(f.caption).toEqual({
      key: 'ct.s.send.c',
      params: { from: '1', to: '2', drop: step.drop.join(', ') },
    })
    expect(step.drop.length).toBeGreaterThan(0)
    expect(f.boxes).toEqual({ '1': 'send', '2': 'idle' })
    expect(f.messages).toEqual({ '1-2': 'flow', '2-1': 'idle' })
    expect(f.extra).toBeNull()
  })

  it('etape absorb 2 : la clique 2 absorbe, le message 1-2 est arrive', () => {
    const f = cliqueFrameAt(trace, absorbTo(lastBox))
    expect(f.kind).toBe('absorb')
    expect(f.title).toEqual({ key: 'ct.s.absorb.t', params: { to: '2' } })
    expect(f.caption).toEqual({ key: 'ct.s.absorb.c', params: { to: '2' } })
    expect(f.boxes).toEqual({ '1': 'idle', '2': 'absorb' })
    expect(f.messages).toEqual({ '1-2': 'done', '2-1': 'idle' })
    expect(f.extra).toBeNull()
  })

  it('etape send 2 vers 1 : la clique 2 envoie, le message 2-1 circule, le message 1-2 reste arrive', () => {
    const f = cliqueFrameAt(trace, sendTo(lastBox, firstBox))
    expect(f.boxes).toEqual({ '1': 'idle', '2': 'send' })
    expect(f.messages).toEqual({ '1-2': 'done', '2-1': 'flow' })
  })

  it('etape absorb 1 (coherence) : ct.s.calibrated s ajoute et les deux boites sont coherentes', () => {
    const f = cliqueFrameAt(trace, absorbTo(firstBox))
    expect(trace.calibrated).toBe(true)
    expect(f.kind).toBe('absorb')
    expect(f.title).toEqual({ key: 'ct.s.absorb.t', params: { to: '1' } })
    expect(f.extra).toEqual({ key: 'ct.s.calibrated', params: {} })
    expect(f.boxes).toEqual({ '1': 'calibrated', '2': 'calibrated' })
    expect(f.messages).toEqual({ '1-2': 'done', '2-1': 'done' })
  })

  it('aux etapes suivantes (lecture, normalisation), les boites restent coherentes, les messages arrives', () => {
    const from = absorbTo(firstBox)
    for (let k = from + 1; k < trace.steps.length; k += 1) {
      const f = cliqueFrameAt(trace, k)
      expect(f.boxes, `etape ${k}`).toEqual({ '1': 'calibrated', '2': 'calibrated' })
      expect(f.messages, `etape ${k}`).toEqual({ '1-2': 'done', '2-1': 'done' })
    }
    const read = cliqueFrameAt(trace, trace.steps.findIndex((s) => s.kind === 'read'))
    expect(read.title).toEqual({ key: 'ct.s.read.t', params: {} })
    expect(read.caption).toEqual({ key: 'ct.s.read.c', params: {} })
    const last = cliqueFrameAt(trace, trace.steps.length - 1)
    expect(last.kind).toBe('normalise')
    expect(last.title).toEqual({ key: 'ct.s.normalise.t', params: {} })
    expect(last.caption).toEqual({ key: 'ct.s.normalise.c', params: {} })
  })

  it('avant la coherence, aucune boite n est coherente et extra est nul', () => {
    for (let k = 0; k < absorbTo(firstBox); k += 1) {
      const f = cliqueFrameAt(trace, k)
      expect(f.extra, `etape ${k}`).toBeNull()
      expect(Object.values(f.boxes), `etape ${k}`).not.toContain('calibrated')
    }
  })

  it('recopie alive et created de la trace sans les recalculer', () => {
    for (let k = 0; k < trace.steps.length; k += 1) {
      const f = cliqueFrameAt(trace, k)
      expect(f.alive).toEqual(trace.steps[k]!.alive)
      expect(f.created).toEqual(trace.steps[k]!.created)
      expect(f.alive).not.toBe(trace.steps[k]!.alive)
    }
  })
})

describe('cliqueFrameAt, drapeau de coherence faux (T-02-15)', () => {
  it('sans coherence etablie par le moteur, extra est nul et aucune boite n est coherente, a aucune etape', () => {
    for (let k = 0; k < uncalibrated.steps.length; k += 1) {
      const f = cliqueFrameAt(uncalibrated, k)
      expect(f.extra, `etape ${k}`).toBeNull()
      expect(Object.values(f.boxes), `etape ${k}`).not.toContain('calibrated')
    }
  })

  it('l absorption par la clique 1 reste une absorption : la boite 1 absorbe, la boite 2 est au repos', () => {
    const f = cliqueFrameAt(uncalibrated, absorbTo(firstBox))
    expect(f.boxes).toEqual({ '1': 'absorb', '2': 'idle' })
  })
})

describe('cliqueFrameAt, observation impossible (J1 ne mise jamais avec V ni D, J2 a le Roi)', () => {
  it('la derniere etape est « Normalisation refusee » : titre de l elimination, phrase propre a l arbre, pas de posterior', () => {
    const last = cliqueFrameAt(impossible, impossible.steps.length - 1)
    expect(impossible.posterior).toBeNull()
    expect(last.kind).toBe('impossible')
    expect(last.title).toEqual({ key: 've.s.impossible.t', params: {} })
    expect(last.caption).toEqual({ key: 'ct.s.impossible.c', params: {} })
  })

  it('le depart nomme la carte et l action de la situation impossible', () => {
    expect(cliqueFrameAt(impossible, 0).caption.params).toEqual({ c2: { card: 'R' }, a1: { action: 'mise' } })
  })
})

describe('cliqueFrameAt, bornes et traduction', () => {
  it('leve RangeError pour -1, pour steps.length et pour une etape non entiere ; accepte les deux bornes', () => {
    expect(() => cliqueFrameAt(trace, -1)).toThrow(RangeError)
    expect(() => cliqueFrameAt(trace, trace.steps.length)).toThrow(RangeError)
    expect(() => cliqueFrameAt(trace, 1.5)).toThrow(RangeError)
    expect(() => cliqueFrameAt(trace, 0)).not.toThrow()
    expect(() => cliqueFrameAt(trace, trace.steps.length - 1)).not.toThrow()
  })

  it('chaque titre, phrase et mention se traduit sans parametre oublie, en francais comme en anglais', () => {
    for (const locale of ['fr', 'en'] as const) {
      setLocale(locale)
      for (const tr of [trace, impossible]) {
        for (let k = 0; k < tr.steps.length; k += 1) {
          const f = cliqueFrameAt(tr, k)
          const texts = [renderMsg(f.title, t), renderMsg(f.caption, t), ...(f.extra === null ? [] : [renderMsg(f.extra, t)])]
          for (const text of texts) {
            expect(text, `${locale} etape ${k}`).not.toMatch(/\{\w+\}/)
            expect(text.trim()).not.toBe('')
          }
        }
      }
    }
  })

  it('la phrase de depart donne la carte et l action traduites, la mention de coherence est celle du dictionnaire', () => {
    setLocale('fr')
    expect(renderMsg(cliqueFrameAt(trace, 0).caption, t)).toBe(fr['ct.s.start.c'].replace('{c2}', 'Dame').replace('{a1}', 'mise'))
    setLocale('en')
    expect(renderMsg(cliqueFrameAt(trace, 0).caption, t)).toBe(en['ct.s.start.c'].replace('{c2}', 'Queen').replace('{a1}', 'bet'))
    const extra = cliqueFrameAt(trace, absorbTo(firstBox)).extra!
    expect(renderMsg(extra, t)).toBe(en['ct.s.calibrated'])
  })
})

describe('cliqueFrame.ts : module pur, sans nombre ni nom de variable ecrit a la main (anim-static)', () => {
  const source = readFileSync(new URL('../src/ui/anim/cliqueFrame.ts', import.meta.url), 'utf-8')
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')

  it('n ecrit aucun nom de variable du reseau', () => {
    expect(code).not.toMatch(/\b(?:C1|C2|A1|A2|A3)\b/)
  })

  it('ne lit ni le store, ni le DOM, ni la langue, ni l horloge', () => {
    expect(code).not.toMatch(/state\/|document|window|Date\.|Math\.random|setTimeout/)
  })
})
