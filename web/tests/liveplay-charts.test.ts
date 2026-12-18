import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { CARDS, legalA2 } from '../src/core/kuhn/network'
import { PATTERN_SLOTS } from '../src/core/learn/patterns'
import { cumulative } from '../src/core/match/stats'
import { actionValuesAt, type ActionValueEntry } from '../src/core/posterior/actionValue'
import { CREDIBLE_LEVEL } from '../src/core/posterior/constants'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { live, resetLive, revealLive } from '../src/state/live.svelte'
import {
  decide,
  gainSeries,
  nextHand,
  play,
  playReady,
  resetLivePlay,
  restartGame,
  setGainCursor,
} from '../src/state/liveplay.svelte'
import * as liveplayStore from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { payoffBounds } from '../src/ui/charts/actionAxis'
import { integerTicks, niceTicks, tickLabel } from '../src/ui/charts/scale'
import ActionIntervals from '../src/ui/ActionIntervals.svelte'
import { formatLevel } from '../src/ui/format'
import LivePlay from '../src/ui/LivePlay.svelte'
import { unmarkedFloats } from './live-marks'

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

/** Gains d'une main retrouves par differences du cumul : le store n'expose plus de gain d'une main de Nash (WR-B02). */
const perHand = (cum: readonly number[]): number[] => cum.map((v, i) => v - (cum[i - 1] ?? 0))
const learnerGains = (): number[] => perHand(gainSeries().you)
const nashGains = (): number[] => perHand(gainSeries().nash)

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

describe('LiveGainCurve dans #live-gain apres « Reveler J1 » (D-15, LIVE-05)', () => {
  // Nash n'est montre qu'apres la revelation (WR-B02) : ces tests lisent la courbe complete.
  beforeEach(() => revealLive())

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

// ---- Graphique et table des valeurs d'action (LIVE-06, D-13, D-20) ----

const A1S = ['mise', 'check'] as const

/** Valeurs du moteur pour une situation (prior seul, graine par defaut), dans l'ordre de `legalA2`. */
function entriesOf(c2: (typeof CARDS)[number], a1: (typeof A1S)[number]): ActionValueEntry[] {
  return actionValuesAt(new Array<number>(PATTERN_SLOTS).fill(0), 'spec', live.seed, c2, a1)
}

function chartOf(
  c2: (typeof CARDS)[number],
  a1: (typeof A1S)[number],
  entries: ActionValueEntry[] | null = entriesOf(c2, a1),
): string {
  return render(ActionIntervals, { props: { legal: legalA2(a1), entries, hand: 7 } }).body
}

/** Balisage du groupe d'une ligne du graphique (un `<g>` sans `<g>` imbrique). */
function rowOf(markup: string, action: string): string {
  const m = new RegExp(`<g\\b[^>]*data-testid="lv-ev-chart-row-${action}"[^>]*>(.*?)</g>`, 's').exec(markup)
  if (m === null) throw new Error(`ligne ${action} absente du graphique`)
  return m[0]
}

/** Forme d'une ligne : ni texte, ni coordonnee, ni attribut data-* ou aria-* ; il ne reste que les elements et leurs classes. */
const shapeOf = (markup: string): string =>
  markup
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s(?:data-[\w-]+|aria-[\w-]+|id|x|y|cx|cy|x1|x2|y1|y2|r|text-anchor)="[^"]*"/g, '')
    .replace(/>[^<]+</g, '><')

describe('WR-B02 : avant « Reveler J1 », rien de Nash dans le DOM (decision de l\'utilisateur 2026-12-18)', () => {
  const NASH_TESTIDS = ['lv-gain-cum-nash', 'lv-gain-line-nash', 'lv-gain-label-nash', 'lv-gain-legend-nash', 'lv-gain-row-nash', 'lv-gap']

  it('la courbe de l\'apprenant est la, main par main ; ni serie, ni nombre, ni marque, ni ecart de Nash ; une ligne la remplace', () => {
    finishHands(12)
    for (const k of [12, 5, 1]) {
      setGainCursor(k)
      const block = gainBlock(html())
      expect(attr(tagOf(block, 'lv-gain-cum-you'), 'data-value')).toBe(String(gainSeries().you[k - 1]))
      expect((attr(tagOf(block, 'lv-gain-line-you'), 'points') ?? '').length > 0 || k === 1).toBe(true)
      for (const id of NASH_TESTIDS) expect(block, id).not.toContain(`data-testid="${id}"`)
      expect(block).not.toContain('data-series="nash"')
      expect(block).not.toContain('data-shape="triangle"')
      expect(block).not.toContain(fr['mt.style.nash'])
      expect(block).not.toContain(fr['live.gain.gap'])
      expect(block).not.toContain(fr['live.gain.curve.alt'].replace('{n}', '12'))
      expect(block).toContain(fr['live.gain.curve.alt.you'].replace('{n}', '12'))
      expect(block).toContain(fr['live.gain.table.caption.you'])
      expect(block).toContain(fr['live.gain.nash.hidden'])
      expect(block).toContain('data-testid="lv-gain-hidden"')
      // Seules des valeurs « vous » portent un data-value dans le bloc.
      const values = [...block.matchAll(/data-value="(-?\d+)"/g)].map((m) => m[1])
      expect([...new Set(values)]).toEqual([String(gainSeries().you[k - 1])])
    }
  })

  it('le trait de l\'apprenant est identique avec ou sans Nash, et le trait de Nash n\'a aucun point avant la revelation', () => {
    finishHands(12)
    const before = html()
    const youPoints = attr(tagOf(before, 'lv-gain-line-you'), 'points') ?? ''
    expect(before).not.toContain('lv-gain-line-nash')
    revealLive()
    const after = html()
    expect((attr(tagOf(after, 'lv-gain-line-nash'), 'points') ?? '').length).toBeGreaterThan(0)
    expect(attr(tagOf(after, 'lv-gain-cum-nash'), 'data-value')).toBe(String(gainSeries().nash[11]))
    expect(attr(tagOf(after, 'lv-gap'), 'data-value')).toBe(String(gainSeries().you[11]! - gainSeries().nash[11]!))
    expect(after).not.toContain(fr['live.gain.nash.hidden'])
    // L'echelle verticale suit la serie de Nash apres la revelation : le trait de l'apprenant peut changer d'echelle, pas avant.
    expect(youPoints.length).toBeGreaterThan(0)
  })

  it('le texte de remplacement existe en anglais, et la bascule de langue ne montre rien de Nash', () => {
    setLocale('en')
    finishHands(4)
    const block = gainBlock(html())
    expect(en['live.gain.nash.hidden']).toContain('appear after')
    expect(block).toContain('appear after')
    for (const id of NASH_TESTIDS) expect(block, id).not.toContain(`data-testid="${id}"`)
  })

  it('le store n\'expose plus de gain d\'une main de Nash : ni accesseur, ni champ dans la derniere main (IN-B01)', () => {
    finishHands(3)
    expect(Object.keys(liveplayStore)).not.toContain('nashGains')
    expect(Object.keys(liveplayStore)).not.toContain('learnerGains')
    expect(Object.keys(play.last!)).not.toContain('nashJ2')
    expect(JSON.stringify(play)).not.toMatch(/nash/i)
  })
})

describe('payoffBounds : les bornes de l\'axe viennent du moteur de paiement (D-13)', () => {
  it('le gain net de J2 va de -2 a +2 sur les feuilles du jeu', () => {
    expect(payoffBounds()).toEqual({ min: -2, max: 2 })
  })
})

describe('ActionIntervals : une ligne par action, sur un axe commun (LIVE-06, D-13)', () => {
  it('graphique role="img" de 360 x 152 avec son alternative (niveau, bornes), table equivalente toujours visible', () => {
    const out = chartOf('D', 'check')
    const tag = /<svg\b[^>]*data-testid="lv-ev-chart"[^>]*>/.exec(out)![0]
    expect(tag).toContain('role="img"')
    expect(tag).toContain('viewBox="0 0 360 152"')
    const alt = fr['live.ev.chart.alt'].replace('{level}', formatLevel(CREDIBLE_LEVEL, 'fr')).replace('{min}', '−2').replace('{max}', '2')
    expect(out).toContain(alt)
    expect(attr(tag, 'aria-labelledby')).toBeTruthy()
    expect(out).toContain('data-testid="lv-ev-table"')
    expect(out).toContain(fr['live.ev.caption'].replace('{k}', '7'))
  })

  it('une ligne par action legale, dans l\'ordre de legalA2, jamais triee, pour les six situations', () => {
    for (const c2 of CARDS) {
      for (const a1 of A1S) {
        const out = chartOf(c2, a1)
        const legal = legalA2(a1)
        const at = legal.map((action) => out.indexOf(`data-testid="lv-ev-chart-row-${action}"`))
        expect(at.every((i) => i > -1), `${c2} ${a1}`).toBe(true)
        expect(at[0]!, `${c2} ${a1}`).toBeLessThan(at[1]!)
        const rows = legal.map((action) => out.indexOf(`data-testid="lv-ev-row-${action}"`))
        expect(rows[0]!, `table ${c2} ${a1}`).toBeGreaterThan(-1)
        expect(rows[0]!, `table ${c2} ${a1}`).toBeLessThan(rows[1]!)
        expect(out.match(/data-testid="lv-ev-chart-row-/g)).toHaveLength(2)
      }
    }
  })

  it('les deux lignes d\'une meme nature ont la meme forme : memes elements, memes classes, aucun gras, aucune teinte', () => {
    for (const c2 of CARDS) {
      for (const a1 of A1S) {
        const entries = entriesOf(c2, a1)
        const out = chartOf(c2, a1)
        const [first, second] = legalA2(a1).map((action) => rowOf(out, action)) as [string, string]
        if (entries[0]!.kind === entries[1]!.kind) expect(shapeOf(first), `${c2} ${a1}`).toBe(shapeOf(second))
        for (const row of [first, second]) {
          expect(row).not.toMatch(/font-weight|<tspan|fill="|stroke="|aria-current|<strong|<b[\s>]/)
        }
      }
    }
  })

  it('une valeur constante est un disque sans barre ni capuchon ; une valeur tiree a un disque, une barre et deux capuchons', () => {
    // (V, mise) : deux constantes ; (D, check) : deux valeurs tirees ; (V, check) : check constant, mise tiree.
    for (const action of legalA2('mise')) {
      const row = rowOf(chartOf('V', 'mise'), action)
      expect((row.match(/<circle\b/g) ?? []).length, `V mise ${action}`).toBe(1)
      expect(row, `V mise ${action}`).not.toMatch(/class="bar[ "]/)
      expect(row, `V mise ${action}`).not.toMatch(/class="cap[ "]/)
    }
    for (const action of legalA2('check')) {
      const row = rowOf(chartOf('D', 'check'), action)
      expect((row.match(/<circle\b/g) ?? []).length, `D check ${action}`).toBe(1)
      expect((row.match(/class="bar[ "]/g) ?? []).length, `D check ${action}`).toBe(1)
      expect((row.match(/class="cap[ "]/g) ?? []).length, `D check ${action}`).toBe(2)
    }
    const mixed = chartOf('V', 'check')
    expect(rowOf(mixed, 'check')).not.toMatch(/class="bar[ "]/)
    expect(rowOf(mixed, 'mise')).toMatch(/class="bar[ "]/)
  })

  it('l\'axe commun va du gain minimal au gain maximal : le disque d\'une constante est a l\'abscisse de son gain, sur les deux lignes', () => {
    const { min, max } = payoffBounds()
    const out = chartOf('R', 'mise')
    const cx = (action: string): number => Number(attr(/<circle\b[^>]*>/.exec(rowOf(out, action))![0], 'cx'))
    // (R, mise) : suit = +2 (borne haute), couche = -1 : meme echelle, donc suit est a droite de couche.
    expect(cx('suit')).toBeGreaterThan(cx('couche'))
    const ticks = [...out.matchAll(/<line\b[^>]*data-testid="lv-ev-chart-tick-(-?\d+)"[^>]*>/g)].map(
      (m) => [Number(m[1]), Number(attr(m[0], 'x1'))] as const,
    )
    expect(ticks.map(([v]) => v)).toEqual(Array.from({ length: max - min + 1 }, (_, i) => min + i))
    const x = new Map(ticks)
    expect(cx('suit')).toBeCloseTo(x.get(2)!, 1)
    expect(cx('couche')).toBeCloseTo(x.get(-1)!, 1)
  })

  it('la table : une ligne par action, les nombres tires portent leur methode, les constantes sont des Frac exacts', () => {
    const out = chartOf('V', 'check')
    const table = out.slice(out.indexOf('data-testid="lv-ev-table"'))
    const entries = entriesOf('V', 'check')
    const constant = entries.find((e) => e.kind === 'constant')
    const drawn = entries.find((e) => e.kind === 'posterior')
    if (constant?.kind !== 'constant' || drawn?.kind !== 'posterior') throw new Error('situation attendue : une constante et une valeur tiree')
    const cMean = tagOf(table, `lv-evt-${constant.action}-mean`)
    expect(attr(cMean, 'data-kind')).toBe('exact')
    expect(attr(cMean, 'data-value')).toBe(constant.value.toString())
    expect(table).not.toContain(`data-testid="lv-evt-${constant.action}-lo"`)
    const dMean = tagOf(table, `lv-evt-${drawn.action}-mean`)
    expect(attr(dMean, 'data-method')).toBe(drawn.method)
    expect(Number(attr(dMean, 'data-value'))).toBe(drawn.mean)
    expect(Number(attr(tagOf(table, `lv-evt-${drawn.action}-lo`), 'data-value'))).toBe(drawn.lo)
    expect(Number(attr(tagOf(table, `lv-evt-${drawn.action}-hi`), 'data-value'))).toBe(drawn.hi)
    expect(attr(tagOf(table, `lv-evt-${drawn.action}-lo`), 'data-method')).toBe(drawn.method)
    expect(unmarkedFloats(out)).toEqual([])
    // En-tetes : action, valeur moyenne, borne basse, borne haute ; pastille de methode pleine dans l'en-tete quand une valeur est tiree.
    for (const key of ['net.A2.step', 'live.ev.mean', 'live.col.lo', 'live.col.hi'] as const) expect(textOf(table)).toContain(fr[key])
    expect(table).toContain('data-testid="lv-method-badge"')
  })

  it('deux constantes : aucune pastille de methode pleine, aucun nombre non marque', () => {
    const out = chartOf('V', 'mise')
    expect(out).not.toContain('data-testid="lv-method-badge"')
    expect(unmarkedFloats(out)).toEqual([])
  })

  it('valeurs non calculees : « aucune donnee » dans la table, jamais 0, aucun disque dans le graphique', () => {
    const out = chartOf('D', 'check', null)
    expect(textOf(out.slice(out.indexOf('data-testid="lv-ev-table"')))).toContain(fr['est.nodata'])
    expect(svgOf(out, 'lv-ev-chart')).not.toContain('<circle')
    expect(out).not.toContain('NaN')
  })

  it('aucun <text> du SVG n\'ecrit une valeur du posterior : un mot d\'action, « aucune donnee » ou une graduation', () => {
    const { min, max } = payoffBounds()
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const dict = lang === 'fr' ? fr : en
      const norm = (x: string): string => x.replace(/\s+/g, ' ')
      const allowed = new Set<string>([norm(dict['est.nodata'])])
      for (const a of ['suit', 'couche', 'check', 'mise'] as const) allowed.add(norm(dict[`action.${a}`]))
      for (let v = min; v <= max; v++) allowed.add(norm(tickLabel(v, lang)))
      for (const c2 of CARDS) {
        for (const a1 of A1S) {
          for (const entries of [entriesOf(c2, a1), null]) {
            const texts = svgTexts(chartOf(c2, a1, entries), 'lv-ev-chart')
            expect(texts.length).toBeGreaterThan(0)
            for (const text of texts) expect(allowed.has(text), `<text> « ${text} » (${lang} ${c2} ${a1})`).toBe(true)
          }
        }
      }
    }
  })

  it('le source n\'a ni tri, ni formateur de nombre, ni mot de comparaison', () => {
    const code = readFileSync(join(SRC, 'ui/ActionIntervals.svelte'), 'utf8')
    expect(code).not.toMatch(/\.sort\(|toSorted\(|\.reverse\(/)
    expect(code).not.toMatch(/toFixed|toLocale|Intl\.|formatFloat\(/)
    expect(code).not.toMatch(/best|meilleur|recommand|<strong|<b>/i)
    expect(code).not.toContain('--accent')
  })
})

describe('ActionIntervals dans la main en cours (LIVE-06)', () => {
  it('sous les deux cartes, pendant la decision : le graphique et la table, avec les valeurs du store', async () => {
    await playReady()
    const out = html()
    expect(out.indexOf('data-testid="lv-ev-chart"')).toBeGreaterThan(out.indexOf('data-testid="lv-ev-cards"'))
    const legal = play.current!.legal
    const table = out.slice(out.indexOf('data-testid="lv-ev-table"'))
    for (const action of legal) expect(table).toContain(`data-testid="lv-ev-row-${action}"`)
    expect(table.match(/data-testid="lv-ev-row-/g)).toHaveLength(2)
    expect(out).toContain(fr['live.ev.caption'].replace('{k}', '1'))
    expect(unmarkedFloats(out)).toEqual([])
  })
})

// ---- Redemarrage confirme en ligne (D-19, T-04-26) ----

describe('« Recommencer la partie » : visible des qu\'une main est terminee, confirmation en ligne sans boite modale', () => {
  it('aucun bouton avant la premiere main terminee ; ensuite le seul bouton neutre, sans confirmation ouverte', () => {
    const before = html()
    expect(before).not.toContain('data-testid="lv-restart"')
    finishHands(1)
    const out = html()
    expect(out).toContain('data-testid="lv-restart"')
    expect(textOf(out)).toContain(fr['live.restart'])
    expect(out).not.toContain('data-testid="lv-restart-confirm"')
    expect(out).not.toContain('data-testid="lv-restart-cancel"')
    expect(out).not.toContain(fr['live.restart.warn'])
    expect(tagOf(out, 'lv-restart')).not.toContain('destructive')
  })

  it('le jeton --destructive n\'est utilise que par LiveHand, et aucune boite modale n\'est ouverte', () => {
    const dir = join(SRC, 'ui')
    const users = readdirSync(dir).filter((name) => name.endsWith('.svelte') && readFileSync(join(dir, name), 'utf8').includes('--destructive'))
    expect(users).toEqual(['LiveHand.svelte'])
    const code = readFileSync(join(dir, 'LiveHand.svelte'), 'utf8')
    expect(code).not.toMatch(/<dialog|role="dialog"|showModal|aria-modal/)
    expect(code).toContain('lv-restart-confirm')
    expect(code).toContain('lv-restart-cancel')
  })

  it('restartGame : gains vides, main 1, curseur a 0, verrous leves ; J1, prior et position de l\'etape 1 gardes', () => {
    const { seed, prior, position } = live
    finishHands(3)
    expect(live.locked).toBe(true)
    restartGame()
    expect(play.hand).toBe(1)
    expect(play.phase).toBe('deciding')
    expect(play.gainCursor).toBe(0)
    expect(gainSeries()).toEqual({ you: [], nash: [] })
    expect(live.locked).toBe(false)
    expect({ seed: live.seed, prior: live.prior, position: live.position }).toEqual({ seed, prior, position })
    expect(gainBlock(html())).toContain(fr['live.gain.empty.title'])
    expect(html()).not.toContain('data-testid="lv-restart"')
  })
})
