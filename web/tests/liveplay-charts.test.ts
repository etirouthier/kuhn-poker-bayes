import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { cumulative } from '../src/core/match/stats'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { resetLive } from '../src/state/live.svelte'
import {
  decide,
  gainSeries,
  learnerGains,
  nashGains,
  nextHand,
  play,
  playReady,
  resetLivePlay,
  restartGame,
  setGainCursor,
} from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { integerTicks, niceTicks, tickLabel } from '../src/ui/charts/scale'
import LivePlay from '../src/ui/LivePlay.svelte'

// Graphiques de l'etape 2 (plan 04-12) : courbe du gain cumule de l'apprenant contre Nash (D-15) et graphique des valeurs d'action
// (D-13, D-20). Rendu serveur de la section #jouer-j2 : le module lit son propre store.

const SRC = join(import.meta.dirname, '../src')
const html = (): string => render(LivePlay).body

beforeEach(() => {
  resetLive()
  resetLivePlay()
  setLocale('fr')
})
afterEach(() => {
  resetLive()
  resetLivePlay()
  setLocale('fr')
})

function textOf(fragment: string): string {
  return fragment
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Balisage du premier <svg> portant ce data-testid, de son ouverture a sa fermeture. */
function svgOf(markup: string, testid: string): string {
  const start = markup.search(new RegExp(`<svg\\b[^>]*data-testid="${testid}"`))
  if (start < 0) throw new Error(`svg data-testid="${testid}" absent du rendu`)
  return markup.slice(start, markup.indexOf('</svg>', start) + '</svg>'.length)
}

/** Contenu textuel de chaque balise <text> du <svg> de ce data-testid. */
const svgTexts = (markup: string, testid: string): string[] =>
  [...svgOf(markup, testid).matchAll(/<text\b[^>]*>(.*?)<\/text>/gs)].map((m) => textOf(m[1]!))

function tagOf(markup: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  return found[0]
}

const attr = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null

/** Le sous-bloc #live-gain du rendu (c'est le dernier de la section). */
const gainBlock = (markup: string): string => markup.slice(markup.indexOf('id="live-gain"'))

/** Joue `n` mains, en prenant la premiere action legale ou la seconde selon la parite : les deux cas se rencontrent. */
function playHands(n: number): void {
  for (let i = 0; i < n; i++) {
    const legal = play.current!.legal
    decide(legal[(play.hand + i) % 2]!)
    nextHand()
  }
}

/** Joue `n` mains et la derniere reste terminee (sans `nextHand`) : le nombre de mains terminees est alors `n`. */
function finishHands(n: number): void {
  playHands(n - 1)
  decide(play.current!.legal[0]!)
}

describe('gainSeries et curseur du gain : cumuls entiers de l\'apprenant et de Nash (D-15, T-04-27)', () => {
  it('sans main terminee : series vides, curseur a 0', () => {
    expect(gainSeries()).toEqual({ you: [], nash: [] })
    expect(play.gainCursor).toBe(0)
    expect(() => setGainCursor(1)).toThrow(RangeError)
  })

  it('une valeur par main terminee : le cumul apres la main k, calcule a part', async () => {
    await playReady()
    finishHands(25)
    const series = gainSeries()
    expect(series.you).toHaveLength(25)
    expect(series.nash).toHaveLength(25)
    expect(series.you).toEqual(cumulative(learnerGains()).slice(1))
    expect(series.nash).toEqual(cumulative(nashGains()).slice(1))
    let sum = 0
    learnerGains().forEach((g, i) => {
      sum += g
      expect(Number.isInteger(g)).toBe(true)
      expect(series.you[i]).toBe(sum)
    })
  })

  it('le curseur est remis sur la derniere main terminee a chaque main, et a 0 au redemarrage', () => {
    finishHands(4)
    expect(play.gainCursor).toBe(4)
    setGainCursor(2)
    expect(play.gainCursor).toBe(2)
    nextHand()
    decide(play.current!.legal[0]!)
    expect(play.gainCursor).toBe(5)
    restartGame()
    expect(play.gainCursor).toBe(0)
    expect(gainSeries()).toEqual({ you: [], nash: [] })
  })

  it('setGainCursor refuse hors de 1..N et un non-entier, sans changer l\'etat', () => {
    finishHands(3)
    for (const bad of [0, 4, -1, 1.5, Number.NaN]) {
      expect(() => setGainCursor(bad), String(bad)).toThrow(RangeError)
      expect(play.gainCursor).toBe(3)
    }
  })
})

describe('LiveGainCurve dans #live-gain (D-15, LIVE-05)', () => {
  it('sans main terminee : le bloc vide est rendu et aucun <svg> n\'est dessine dans #live-gain', () => {
    const out = gainBlock(html())
    expect(out).toContain(fr['live.gain.empty.title'])
    expect(out).toContain(fr['live.gain.empty.body'])
    expect(out).not.toContain('<svg')
    expect(out).not.toContain('data-testid="lv-gain-curve"')
    expect(out).not.toContain('data-testid="lv-gain-scrub"')
    expect(out).not.toContain('data-testid="lv-gain-table"')
  })

  it('une seule main terminee : un marqueur par serie et aucun trait ; le curseur est sur la main 1', () => {
    finishHands(1)
    const out = html()
    const svg = svgOf(out, 'lv-gain-curve')
    expect((svg.match(/data-shape="disc"/g) ?? []).length).toBe(1)
    expect((svg.match(/data-shape="triangle"/g) ?? []).length).toBe(1)
    expect(attr(tagOf(out, 'lv-gain-line-you'), 'points')).toBe('')
    expect(attr(tagOf(out, 'lv-gain-line-nash'), 'points')).toBe('')
    const scrub = tagOf(out, 'lv-gain-scrub')
    expect(attr(scrub, 'min')).toBe('1')
    expect(attr(scrub, 'max')).toBe('1')
    expect(attr(scrub, 'value')).toBe('1')
    expect(out).not.toContain(fr['live.gain.empty.title'])
  })

  it('30 mains : lv-gap = vous moins Nash a la main choisie, et il suit le curseur', async () => {
    await playReady()
    finishHands(30)
    const you = cumulative(learnerGains())
    const nash = cumulative(nashGains())
    const out = html()
    expect(attr(tagOf(out, 'lv-gap'), 'data-value')).toBe(String(you[30]! - nash[30]!))
    expect(attr(tagOf(out, 'lv-gain-cum-you'), 'data-value')).toBe(String(you[30]))
    expect(attr(tagOf(out, 'lv-gain-cum-nash'), 'data-value')).toBe(String(nash[30]))
    expect(tagOf(out, 'lv-gap')).toContain('role="status"')
    for (const k of [1, 7, 18, 30]) {
      setGainCursor(k)
      const at = html()
      expect(attr(tagOf(at, 'lv-gap'), 'data-value'), `main ${k}`).toBe(String(you[k]! - nash[k]!))
      expect(attr(tagOf(at, 'lv-gain-cum-you'), 'data-value'), `main ${k}`).toBe(String(you[k]))
      expect(attr(tagOf(at, 'lv-gain-cum-nash'), 'data-value'), `main ${k}`).toBe(String(nash[k]))
      expect(attr(tagOf(at, 'lv-gain-scrub'), 'value')).toBe(String(k))
      expect(attr(tagOf(at, 'lv-gain-curve'), 'data-hand')).toBe(String(k))
    }
  })

  it('le curseur va de 1 a N par pas de 1, sans lecture automatique, avec aria-label et aria-valuetext', () => {
    finishHands(12)
    const out = html()
    const tag = /<input\b[^>]*data-testid="lv-gain-scrub"[^>]*>/.exec(out)![0]
    expect(tag).toContain('type="range"')
    expect(attr(tag, 'min')).toBe('1')
    expect(attr(tag, 'max')).toBe('12')
    expect(attr(tag, 'step')).toBe('1')
    expect(attr(tag, 'aria-label')).toBe(fr['mt.curve.scrub'])
    expect(attr(tag, 'aria-valuetext')).toBe(fr['mt.curve.at'].replace('{k}', '12').replace('{n}', '12'))
    expect(gainBlock(out)).not.toContain('data-testid="ctl-play"')
  })

  it('graphique role="img" avec alternative, table equivalente, legende, ligne de zero et trait du curseur', () => {
    finishHands(8)
    const out = html()
    const tag = /<svg\b[^>]*data-testid="lv-gain-curve"[^>]*>/.exec(out)![0]
    expect(tag).toContain('role="img"')
    expect(tag).toContain('viewBox="0 0 360 264"')
    expect(attr(tag, 'aria-labelledby')).toBe('live-gain-title lv-gain-alt')
    expect(out).toContain(fr['live.gain.curve.alt'].replace('{n}', '8'))
    expect(out).toContain(fr['live.gain.table.caption'])
    expect(out).toContain('data-testid="lv-gain-zero"')
    expect(out).toContain('data-testid="lv-gain-cursor"')
    const legend = out.slice(out.indexOf('data-testid="lv-gain-legend"'))
    expect(textOf(legend)).toContain(fr['live.style.you'])
    expect(textOf(legend)).toContain(fr['mt.style.nash'])
    expect(legend).toContain('data-shape="disc"')
    expect(legend).toContain('data-shape="triangle"')
  })

  it('aucun nombre de lv-gain-* ni lv-gap en flottant : des entiers exacts, signes par Frac', () => {
    finishHands(30)
    const out = gainBlock(html())
    expect(out).not.toContain('data-kind="float"')
    for (const id of ['lv-gain-cum-you', 'lv-gain-cum-nash', 'lv-gap']) {
      const tag = tagOf(out, id)
      expect(attr(tag, 'data-kind'), id).toBe('exact')
      expect(Number.isInteger(Number(attr(tag, 'data-value'))), id).toBe(true)
    }
    expect(out).not.toContain('NaN')
  })

  it('l\'ecart n\'est jamais colore et le source ne nomme aucune couleur de signe (D-15)', () => {
    const code = readFileSync(join(SRC, 'ui/LiveGainCurve.svelte'), 'utf8')
    expect(code).not.toMatch(/green|red|vert|rouge|--success|--danger/i)
    expect(code).not.toContain('--destructive')
  })

  it('aucun <text> du SVG n\'ecrit un gain : un nom de serie, le mot du curseur ou une graduation de scale.ts', () => {
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      for (const n of [1, 9, 40]) {
        resetLivePlay()
        finishHands(n)
        const texts = svgTexts(html(), 'lv-gain-curve')
        const { you, nash } = gainSeries()
        let lo = 0
        let hi = 0
        for (const v of [...you, ...nash]) {
          lo = Math.min(lo, v)
          hi = Math.max(hi, v)
        }
        const dict = lang === 'fr' ? fr : en
        const norm = (s: string): string => s.replace(/\s+/g, ' ')
        const allowed = new Set<string>([norm(dict['mt.curve.cursor']), norm(dict['live.gain.you']), norm(dict['mt.s.nash'])])
        for (const v of integerTicks(n, 4)) allowed.add(norm(tickLabel(v, lang)))
        for (const v of niceTicks(hi > lo ? lo : -1, hi > lo ? hi : 1)) allowed.add(norm(tickLabel(v, lang)))
        expect(texts.length).toBeGreaterThan(0)
        for (const text of texts) expect(allowed.has(text), `<text> « ${text} » hors de l'ensemble autorise (${lang}, ${n})`).toBe(true)
      }
    }
  })

  it('une longue partie reste bornee : au plus 2 points par colonne au-dela de 2 000 mains', () => {
    // Les donnes du flux sont tirees par blocs de 100 : 2 100 mains jouees d'une traite, sans calcul de valeurs.
    resetLivePlay({ schedule: () => {} })
    for (let i = 0; i < 2100; i++) {
      decide(play.current!.legal[i % 2]!)
      if (i < 2099) nextHand()
    }
    const out = html()
    for (const id of ['you', 'nash']) {
      expect(attr(tagOf(out, `lv-gain-line-${id}`), 'points')!.split(' ').length, id).toBeLessThanOrEqual(2 * 360 + 2)
    }
    expect(attr(tagOf(out, 'lv-gain-scrub'), 'max')).toBe('2100')
  })
})
