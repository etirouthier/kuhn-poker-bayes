import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { STRATEGY_IDS } from '../src/core/match/script'
import { cumulative } from '../src/core/match/stats'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { est, resetEstimation, setEstSeed } from '../src/state/estimation.svelte'
import { setLocale } from '../src/state/locale.svelte'
import {
  chosenDeal,
  matchResult,
  mt,
  resetMatch,
  setDeal,
  setMatchSize,
  syncMatchKey,
} from '../src/state/match.svelte'
import { envelope, integerTicks, niceTicks, tickLabel } from '../src/ui/charts/scale'
import GainCurve from '../src/ui/GainCurve.svelte'
import Match from '../src/ui/Match.svelte'

// Courbe du gain cumule (EST-08, D-10) : `envelope` (sous-echantillonnage qui garde les extremes), le curseur de donne du
// store, et le rendu (quatre series, etiquettes directes, table equivalente, aucun gain dans le SVG).

const SRC = fileURLToPath(new URL('../src', import.meta.url))
const source = (path: string): string => readFileSync(`${SRC}/${path}`, 'utf8')
const html = (): string => render(GainCurve).body

beforeEach(() => {
  resetEstimation()
  resetMatch()
  setLocale('fr')
})
afterEach(() => {
  resetEstimation()
  resetMatch()
  setLocale('fr')
})

function textOf(fragment: string): string {
  return fragment
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Contenu textuel de chaque balise <text> de la premiere balise <svg> portant ce data-testid. */
function svgTexts(markup: string, testid: string): string[] {
  const start = markup.search(new RegExp(`<svg\\b[^>]*data-testid="${testid}"`))
  if (start < 0) throw new Error(`svg data-testid="${testid}" absent du rendu`)
  const end = markup.indexOf('</svg>', start)
  return [...markup.slice(start, end).matchAll(/<text\b[^>]*>(.*?)<\/text>/gs)].map((m) => textOf(m[1]!))
}

const attr = (markup: string, testid: string, name: string): string | null => {
  const tag = new RegExp(`<[a-z]+\\b[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (tag === null) return null
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag[0])
  return m === null ? null : m[1]!
}

describe('envelope : sous-echantillonnage qui garde les extremes (T-03-31, T-03-32)', () => {
  it('une serie d\'au plus 2 x colonnes points est rendue telle quelle', () => {
    const values = [3, -1, 4, 1, -5]
    expect(envelope(values, 3)).toEqual(values.map((v, i) => ({ i, v })))
    expect(envelope([], 4)).toEqual([])
  })

  it('garde le minimum et le maximum d\'une colonne, meme isoles au milieu de milliers de points', () => {
    const values = new Array<number>(1000).fill(0)
    values[437] = 50
    values[612] = -40
    const points = envelope(values, 10)
    expect(points.find((p) => p.i === 437)?.v).toBe(50)
    expect(points.find((p) => p.i === 612)?.v).toBe(-40)
    // Les extremes globaux de la serie sont dans le resultat.
    expect(Math.max(...points.map((p) => p.v))).toBe(50)
    expect(Math.min(...points.map((p) => p.v))).toBe(-40)
  })

  it('garde le premier et le dernier point, indices strictement croissants, au plus 2 points par colonne', () => {
    const values = Array.from({ length: 5001 }, (_, i) => Math.round(100 * Math.sin(i / 37)) + (i % 7))
    const columns = 360
    const points = envelope(values, columns)
    expect(points[0]).toEqual({ i: 0, v: values[0] })
    expect(points[points.length - 1]).toEqual({ i: 5000, v: values[5000] })
    for (let k = 1; k < points.length; k++) expect(points[k]!.i).toBeGreaterThan(points[k - 1]!.i)
    expect(points.length).toBeLessThanOrEqual(2 * columns + 2)
    for (const p of points) expect(values[p.i]).toBe(p.v)
  })

  it('pour chaque colonne, le min et le max de ses donnes sont presents', () => {
    const values = Array.from({ length: 2000 }, (_, i) => ((i * 7919) % 211) - 100)
    const columns = 40
    const points = envelope(values, columns)
    const kept = new Set(points.map((p) => p.i))
    for (let b = 0; b < columns; b++) {
      const start = Math.floor((b * values.length) / columns)
      const end = Math.floor(((b + 1) * values.length) / columns)
      const slice = values.slice(start, end)
      const lo = Math.min(...slice)
      const hi = Math.max(...slice)
      const keptValues = [...kept].filter((i) => i >= start && i < end).map((i) => values[i]!)
      expect(Math.min(...keptValues), `colonne ${b}`).toBe(lo)
      expect(Math.max(...keptValues), `colonne ${b}`).toBe(hi)
    }
  })
})

describe('store : la donne choisie du curseur (D-10)', () => {
  it('setDeal accepte 0..size, et leve une RangeError au-dela sans changer l\'etat', () => {
    expect(() => setDeal(-1)).toThrow(RangeError)
    expect(() => setDeal(mt.size + 1)).toThrow(RangeError)
    expect(() => setDeal(1.5)).toThrow(RangeError)
    expect(mt.deal).toBe(mt.size)
    setDeal(0)
    expect(mt.deal).toBe(0)
    setDeal(mt.size)
    expect(mt.deal).toBe(mt.size)
  })

  it('a l\'ouverture, la donne choisie est la fin du match', () => {
    expect(mt.deal).toBe(mt.size)
    expect(mt.open).toBeNull()
    expect(mt.page).toBe(1)
  })

  it('changer la taille du match remet la donne choisie a la fin du nouveau match', () => {
    setDeal(10)
    setMatchSize(300)
    expect(mt.deal).toBe(300)
    expect(mt.open).toBeNull()
    expect(mt.page).toBe(1)
  })

  it('un autre match (graine) remet la donne choisie a la fin au prochain syncMatchKey', () => {
    syncMatchKey()
    setDeal(10)
    syncMatchKey()
    expect(mt.deal).toBe(10)
    setEstSeed(est.seed + 1)
    syncMatchKey()
    expect(mt.deal).toBe(mt.size)
    expect(mt.open).toBeNull()
    expect(mt.page).toBe(1)
  })

  it('chosenDeal ne sort jamais du match', () => {
    mt.deal = mt.size + 50
    expect(chosenDeal()).toBe(mt.size)
    mt.deal = -3
    expect(chosenDeal()).toBe(0)
  })
})

describe('GainCurve : rendu', () => {
  it('section #match-courbe, graphique role="img", curseur et table equivalente', () => {
    const out = html()
    expect(out).toContain('id="match-courbe"')
    expect(out).toContain(fr['mt.curve.title'])
    expect(out).toMatch(/<svg\b[^>]*role="img"[^>]*data-testid="mt-curve"|<svg\b[^>]*data-testid="mt-curve"[^>]*role="img"/)
    expect(out).toContain('aria-labelledby="mt-curve-title mt-curve-alt"')
    expect(out).toContain(fr['mt.curve.alt'].replace('{n}', '1 000'))
    expect(out).toContain('data-testid="mt-curve-scrub"')
    expect(out).toContain('data-testid="mt-curve-table"')
    expect(out).toContain(fr['mt.curve.table.caption'])
  })

  it('le curseur va de 0 a N par pas de 1, sans lecture automatique, avec aria-label et aria-valuetext', () => {
    const out = html()
    const tag = /<input\b[^>]*data-testid="mt-curve-scrub"[^>]*>/.exec(out)![0]
    expect(tag).toContain('type="range"')
    expect(tag).toContain('min="0"')
    expect(tag).toContain(`max="${mt.size}"`)
    expect(tag).toContain('step="1"')
    expect(tag).toContain(`value="${mt.size}"`)
    expect(tag).toContain(`aria-label="${fr['mt.curve.scrub']}"`)
    expect(tag).toMatch(/aria-valuetext="Donne 1\D000 sur 1\D000"/)
    expect(out).not.toContain('data-testid="ctl-play"')
    expect(out).not.toContain(fr['ctl.play'])
  })

  it('a la donne N, le gain cumule de chaque J2 est la somme exacte de ses gains', () => {
    const out = html()
    const { gains } = matchResult().play
    for (const id of STRATEGY_IDS) {
      let sum = 0
      for (const g of gains[id]) sum += g
      expect(attr(out, `mt-curve-cum-${id}`, 'data-value'), id).toBe(String(sum))
    }
  })

  it('a la donne choisie, la table donne le cumul de cette donne (entier signe)', () => {
    setDeal(37)
    const out = html()
    const { gains } = matchResult().play
    for (const id of STRATEGY_IDS) {
      expect(attr(out, `mt-curve-cum-${id}`, 'data-value'), id).toBe(String(cumulative(gains[id])[37]))
    }
    expect(attr(out, 'mt-curve-at', 'data-deal')).toBe('37')
    expect(out).toContain('value="37"')
    setDeal(0)
    const start = html()
    for (const id of STRATEGY_IDS) expect(attr(start, `mt-curve-cum-${id}`, 'data-value'), id).toBe('0')
  })

  it('quatre series : une polyligne, une etiquette directe et une ligne de legende par J2, dans l\'ordre', () => {
    const out = html()
    for (const id of STRATEGY_IDS) {
      expect(out, id).toContain(`data-testid="mt-curve-line-${id}"`)
      expect(out, id).toContain(`data-testid="mt-curve-label-${id}"`)
      expect(out, id).toContain(`data-testid="mt-curve-legend-${id}"`)
    }
    const labels = svgTexts(out, 'mt-curve')
    for (const id of STRATEGY_IDS) expect(labels).toContain(fr[`mt.s.${id}`])
    const positions = STRATEGY_IDS.map((id) => out.indexOf(`data-testid="mt-curve-row-${id}"`))
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
  })

  it('la legende nomme chaque serie et le mot de son style, avec la meme marque que le graphique', () => {
    const out = html()
    const legend = out.slice(out.indexOf('data-testid="mt-curve-legend"'))
    for (const id of STRATEGY_IDS) {
      expect(textOf(legend)).toContain(fr[`mt.s.${id}`])
      expect(textOf(legend)).toContain(fr[`mt.style.${id}`])
    }
    for (const shape of ['diamond', 'disc', 'square', 'triangle']) expect(legend).toContain(`data-shape="${shape}"`)
  })

  it('trait vertical du curseur et ligne de zero presents', () => {
    const out = html()
    expect(out).toContain('data-testid="mt-curve-cursor"')
    expect(out).toContain('data-testid="mt-curve-zero"')
    expect(svgTexts(out, 'mt-curve')).toContain(fr['mt.curve.cursor'])
  })

  it('aucun « NaN », en francais comme en anglais, a toutes les tailles de match', () => {
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      for (const n of [100, 300, 1000, 3000, 10000]) {
        setMatchSize(n)
        const out = html()
        expect(out, `${lang} ${n}`).not.toContain('NaN')
        expect(out, `${lang} ${n}`).not.toContain('undefined')
      }
    }
    setLocale('en')
    expect(html()).toContain(en['mt.curve.title'])
  })

  it('10 000 donnes : chaque polyligne reste bornee (au plus 2 points par colonne)', () => {
    setMatchSize(10000)
    const out = html()
    for (const id of STRATEGY_IDS) {
      const points = attr(out, `mt-curve-line-${id}`, 'points')!
      expect(points.split(' ').length, id).toBeLessThanOrEqual(2 * 360 + 2)
    }
    // Marques : une toutes les N/10 donnes seulement, soit 11 par serie.
    expect(out.match(/data-shape="diamond"/g)!.length).toBe(11 + 1) // 11 sur la courbe, 1 dans la legende
  })
})

describe('garde : aucun gain ecrit dans le SVG de la courbe (T-03-22)', () => {
  it('chaque <text> est un nom de strategie, le mot du curseur ou une graduation produite par scale.ts', () => {
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      for (const n of [100, 1000, 10000]) {
        setMatchSize(n)
        setDeal(Math.floor(n / 3))
        const texts = svgTexts(html(), 'mt-curve')
        const { play } = matchResult()
        let lo = 0
        let hi = 0
        for (const id of STRATEGY_IDS) {
          for (const v of cumulative(play.gains[id])) {
            lo = Math.min(lo, v)
            hi = Math.max(hi, v)
          }
        }
        const dict = lang === 'fr' ? fr : en
        // `textOf` reduit les blancs (dont l'espace fine insecable des milliers) : l'ensemble autorise subit le meme traitement.
        const norm = (s: string): string => s.replace(/\s+/g, ' ')
        const allowed = new Set<string>([norm(dict['mt.curve.cursor'])])
        for (const id of STRATEGY_IDS) allowed.add(norm(dict[`mt.s.${id}`]))
        for (const v of integerTicks(n, 4)) allowed.add(norm(tickLabel(v, lang)))
        for (const v of niceTicks(hi > lo ? lo : -1, hi > lo ? hi : 1)) allowed.add(norm(tickLabel(v, lang)))
        expect(texts.length).toBeGreaterThan(0)
        for (const text of texts) expect(allowed.has(text), `<text> « ${text} » hors de l'ensemble autorise (${lang}, ${n})`).toBe(true)
      }
    }
  })

  it('le source n\'ecrit aucun <text> avec une expression de donnee, ni formatFloat', () => {
    const code = source('ui/GainCurve.svelte')
    const body = code.replace(/<style[\s\S]*?<\/style>/g, '')
    for (const m of body.matchAll(/<text\b[^>]*>([^<]*(?:<tspan[^>]*>[^<]*<\/tspan>)?[^<]*)<\/text>/g)) {
      for (const expr of m[1]!.matchAll(/\{([^}]*)\}/g)) {
        expect(expr[1], 'expression de <text>').toMatch(/^\s*(?:t\(|tickLabel\()/)
      }
    }
    expect(code).not.toContain('formatFloat(')
  })
})

describe('Match : la courbe est montee et reliee', () => {
  it('Match monte GainCurve apres la table du match, avec le lien #match-courbe', () => {
    const out = render(Match).body
    expect(out).toContain('id="match-courbe"')
    expect(out).toContain('href="#match-courbe"')
    expect(out).toContain(fr['mt.nav.curve'])
    expect(out.indexOf('id="match-courbe"')).toBeGreaterThan(out.indexOf('id="match-partie"'))
  })
})
