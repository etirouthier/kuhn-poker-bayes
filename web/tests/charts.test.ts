import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { fr } from '../src/i18n/fr'
import { PARAM_IDS, estimation, resetEstimation } from '../src/state/estimation.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { createPlayer } from '../src/state/player.svelte'
import { integerTicks, linearScale, markerPoints, niceTicks, spreadLabels, tickLabel, UNIT_TICKS } from '../src/ui/charts/scale'
import { formatCount } from '../src/ui/format'
import EmCurve from '../src/ui/EmCurve.svelte'

// Vocabulaire des graphiques du module 2 (EST-03, EST-04) : echelles pures, marqueurs, illustration de la table de
// comparaison, et garde « aucun nombre de donnee dans un SVG » (T-03-22). Marker et EstimatePlot sont charges a la
// demande dans leurs tests, pour qu'un composant absent ne fasse echouer que ses propres tests.

const SRC = fileURLToPath(new URL('../src', import.meta.url))
const source = (path: string): string => readFileSync(`${SRC}/${path}`, 'utf8')

beforeEach(() => {
  resetEstimation()
  setLocale('fr')
})
afterEach(() => {
  resetEstimation()
  setLocale('fr')
})

/** Texte visible d'un fragment : commentaires de rendu et balises retires, blancs reduits. */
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

const has = (markup: string, testid: string): boolean => markup.includes(`data-testid="${testid}"`)

describe('charts/scale.ts : echelles et graduations pures', () => {
  it('linearScale : affine, domaine sans largeur sur le debut de l\'etendue', () => {
    expect(linearScale([0, 1], [48, 344])(0.5)).toBe(196)
    expect(linearScale([0, 1], [48, 344])(0)).toBe(48)
    expect(linearScale([0, 10], [212, 28])(10)).toBe(28)
    expect(linearScale([3, 3], [48, 344])(7)).toBe(48)
  })

  it('UNIT_TICKS : 0, 0,25, 0,5, 0,75, 1', () => {
    expect([...UNIT_TICKS]).toEqual([0, 0.25, 0.5, 0.75, 1])
  })

  it('tickLabel : entier par formatCount, sinon la decimale minimale (2 chiffres au plus), sans « ≈ »', () => {
    expect(tickLabel(0.25, 'fr')).toBe('0,25')
    expect(tickLabel(0.25, 'en')).toBe('0.25')
    expect(tickLabel(0.5, 'fr')).toBe('0,5')
    expect(tickLabel(0, 'fr')).toBe('0')
    expect(tickLabel(1, 'fr')).toBe('1')
    expect(tickLabel(1000, 'fr')).toBe(formatCount(1000, 'fr'))
    expect(tickLabel(-1000.5, 'en')).toBe('−1000.5')
    expect(tickLabel(-140, 'en')).toBe('−140')
    expect(tickLabel(0.25, 'fr')).not.toContain('≈')
    expect(() => tickLabel(Number.NaN, 'fr')).toThrow(RangeError)
  })

  it('niceTicks : pas de 1, 2 ou 5 fois 10^k, bornes par l\'intervalle', () => {
    const ticks = niceTicks(-140.3, -120.7)
    expect(ticks).toEqual([-140, -135, -130, -125])
    for (const x of ticks) {
      expect(x).toBeGreaterThanOrEqual(-140.3)
      expect(x).toBeLessThanOrEqual(-120.7)
    }
    expect(niceTicks(0, 1)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1])
    expect(niceTicks(5, 5)).toEqual([5])
  })

  it('integerTicks : que des entiers, de 0 a max au plus', () => {
    const ticks = integerTicks(37)
    expect(ticks.every((x) => Number.isInteger(x) && x >= 0 && x <= 37)).toBe(true)
    expect(ticks[0]).toBe(0)
    expect(integerTicks(0)).toEqual([0])
    expect(integerTicks(3)).toEqual([0, 1, 2, 3])
    expect(integerTicks(200).every((x) => Number.isInteger(x) && x <= 200)).toBe(true)
  })

  it('spreadLabels : ordonnees croissantes espacees d\'au moins l\'ecart, dans les bornes', () => {
    const out = spreadLabels([100, 102, 104], 16, [0, 240])
    expect(out).toHaveLength(3)
    for (let i = 1; i < out.length; i++) expect(out[i]! - out[i - 1]!).toBeGreaterThanOrEqual(16 - 1e-9)
    for (const y of out) {
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(240)
    }
  })

  it('spreadLabels : conserve l\'ordre, rend a l\'indice d\'entree et reste dans les bornes au bord', () => {
    const out = spreadLabels([238, 10, 239], 16, [0, 240])
    expect(out[1]!).toBeLessThan(out[0]!)
    expect(out[0]!).toBeLessThan(out[2]!)
    expect(Math.max(...out)).toBeLessThanOrEqual(240)
    expect(out[2]! - out[0]!).toBeGreaterThanOrEqual(16 - 1e-9)
    expect(spreadLabels([], 16, [0, 240])).toEqual([])
  })

  it('markerPoints : les multiples du pas et la derniere iteration', () => {
    expect(markerPoints(5, 1)).toEqual([0, 1, 2, 3, 4, 5])
    expect(markerPoints(37, 10)).toEqual([0, 10, 20, 30, 37])
    expect(markerPoints(40, 10)).toEqual([0, 10, 20, 30, 40])
    expect(markerPoints(0, 10)).toEqual([0])
  })
})

describe('charts/Marker.svelte : formes et jeton --chart-marker', () => {
  it('jeton --chart-marker: 8px dans tokens.css, sans couleur ni duree', () => {
    const css = source('styles/tokens.css')
    expect(css).toMatch(/--chart-marker:\s*8px;/)
  })

  it('rend les quatre formes, masquees aux technologies d\'assistance', async () => {
    const Marker = (await import('../src/ui/charts/Marker.svelte')).default
    for (const shape of ['diamond', 'square', 'disc', 'triangle'] as const) {
      const markup = render(Marker, { props: { shape, x: 10, y: 20 } }).body
      expect(markup, shape).toContain(`data-shape="${shape}"`)
      expect(markup, shape).toContain('aria-hidden="true"')
    }
  })

  it('opacite et taille sont des proprietes de la marque', async () => {
    const Marker = (await import('../src/ui/charts/Marker.svelte')).default
    const markup = render(Marker, { props: { shape: 'disc', x: 10, y: 20, size: 12, opacity: 0.6 } }).body
    expect(markup).toContain('r="6"')
    expect(markup).toContain('opacity="0.6"')
  })
})

describe('EstimatePlot : illustration de la table de comparaison (EST-03)', () => {
  const plot = async (): Promise<string> => {
    const EstimatePlot = (await import('../src/ui/EstimatePlot.svelte')).default
    return render(EstimatePlot).body
  }

  it('six lignes, une par parametre, dans l\'ordre theta_V a phi_R', async () => {
    const markup = await plot()
    const ids = [...markup.matchAll(/data-testid="est-plot-row-([A-Za-z_]+)"/g)].map((m) => m[1])
    expect(ids).toEqual([...PARAM_IDS])
  })

  it('role="img", titre et alternative traduits, axe de 0 a 1', async () => {
    const markup = await plot()
    expect(markup).toMatch(/<svg\b[^>]*data-testid="est-plot"[^>]*role="img"|<svg\b[^>]*role="img"[^>]*data-testid="est-plot"/)
    expect(markup).toMatch(/aria-labelledby="est-plot-title est-plot-alt"/)
    expect(textOf(markup)).toContain(textOf(fr['est.plot.title']))
    expect(textOf(markup)).toContain(textOf(fr['est.plot.alt']))
    expect(svgTexts(markup, 'est-plot')).toEqual(expect.arrayContaining(UNIT_TICKS.map((x) => tickLabel(x, 'fr'))))
  })

  it('vraie valeur : losange ; naif : carre ; EM : disque, une marque par valeur non nulle', async () => {
    const markup = await plot()
    const result = estimation()
    for (const id of PARAM_IDS) {
      const [kind, card] = id.split('_') as ['theta' | 'phi', 'V' | 'D' | 'R']
      expect(markup, `${id} vraie`).toMatch(new RegExp(`data-testid="est-plot-${id}-true"[^]*?data-shape="diamond"`))
      if (result.naive[kind][card] !== null) {
        expect(markup, `${id} naif`).toMatch(new RegExp(`data-testid="est-plot-${id}-naive"[^]*?data-shape="square"`))
      }
      if (result.em[kind][card] !== null) {
        expect(markup, `${id} EM`).toMatch(new RegExp(`data-testid="est-plot-${id}-em"[^]*?data-shape="disc"`))
      }
    }
  })

  it('phi_V naif sans donnee : aucune marque et le texte est.nodata sur la ligne', async () => {
    const result = estimation()
    expect(result.naive.phi.V).toBeNull()
    const markup = await plot()
    expect(has(markup, 'est-plot-phi_V-naive')).toBe(false)
    expect(has(markup, 'est-plot-phi_V-nodata-naive')).toBe(true)
    expect(svgTexts(markup, 'est-plot')).toContain(fr['est.nodata'])
  })

  it('EM interrompu : aucune marque EM (le report n\'est pas une estimation)', async () => {
    const markup = await plot()
    // Sur le defaut l'EM va au bout : la garde inverse est dans em-curve.test.ts ; ici, jamais de marque pour une valeur null.
    for (const id of PARAM_IDS) {
      const [kind, card] = id.split('_') as ['theta' | 'phi', 'V' | 'D' | 'R']
      if (estimation().em[kind][card] === null) expect(has(markup, `est-plot-${id}-em`), id).toBe(false)
    }
  })

  it('legende HTML : vraie valeur, naif, EM, avec les memes pictogrammes', async () => {
    const markup = await plot()
    expect(has(markup, 'est-plot-legend')).toBe(true)
    for (const key of ['est.mark.true', 'est.mark.naive', 'est.mark.em'] as const) {
      expect(textOf(markup)).toContain(textOf(fr[key]))
    }
    const legend = markup.slice(markup.indexOf('data-testid="est-plot-legend"'))
    for (const shape of ['diamond', 'square', 'disc']) expect(legend).toContain(`data-shape="${shape}"`)
  })

  it('les series n\'utilisent jamais --accent', () => {
    expect(source('ui/EstimatePlot.svelte')).not.toContain('var(--accent')
    expect(source('ui/charts/Marker.svelte')).not.toContain('var(--accent')
  })

  it('EstimateTable monte le graphique juste apres la table', () => {
    const markup = source('ui/EstimateTable.svelte')
    expect(markup).toContain('EstimatePlot')
    expect(markup.indexOf('<EstimatePlot')).toBeGreaterThan(markup.indexOf('</table>'))
  })
})

describe('garde : aucun nombre de donnee dans un <text> de SVG (T-03-22)', () => {
  it('EstimatePlot : chaque <text> est un nom de parametre, est.nodata ou une graduation de l\'axe', async () => {
    const EstimatePlot = (await import('../src/ui/EstimatePlot.svelte')).default
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const texts = svgTexts(render(EstimatePlot).body, 'est-plot')
      const allowed = new Set<string>(['θV', 'θD', 'θR', 'φV', 'φD', 'φR'])
      allowed.add(lang === 'fr' ? fr['est.nodata'] : 'no data')
      for (const x of UNIT_TICKS) allowed.add(tickLabel(x, lang))
      expect(texts.length).toBeGreaterThan(0)
      for (const text of texts) expect(allowed.has(text), `<text> « ${text} » hors de l'ensemble autorise (${lang})`).toBe(true)
    }
  })

  it('EmCurve : chaque <text> est un mot traduit ou une graduation produite par scale.ts, jamais une valeur de la trace', () => {
    const result = estimation().em
    const player = createPlayer(() => result.trace.length)
    player.goto(2)
    const texts = svgTexts(render(EmCurve, { props: { result, player } }).body, 'est-em-chart')
    const logs = result.trace.map((s) => s.loglik)
    const lo = Math.min(...logs)
    const hi = Math.max(...logs)
    const allowed = new Set<string>([fr['est.em.mark.stop'], fr['est.em.mark.max'], fr['est.em.mark.cur']])
    for (const v of integerTicks(result.stopK)) allowed.add(tickLabel(v, 'fr'))
    for (const v of niceTicks(lo, hi)) allowed.add(tickLabel(v, 'fr'))
    expect(texts.length).toBeGreaterThan(0)
    for (const text of texts) expect(allowed.has(text), `<text> « ${text} » hors de l'ensemble autorise`).toBe(true)
    // Les valeurs de la trace ne sont dans aucun <text> : ni la log-vraisemblance ni le gain de l'iteration affichee.
    const shown = result.trace[2]!
    expect(texts.join(' ')).not.toContain(shown.loglik.toFixed(2).replace('.', ','))
  })

  it('les graphiques ne contiennent aucun <text> ecrit avec une expression de donnee : seulement t(), tickLabel ou un nom', () => {
    for (const file of ['ui/EmCurve.svelte', 'ui/EstimatePlot.svelte']) {
      let code: string
      try {
        code = source(file)
      } catch {
        continue
      }
      const body = code.replace(/<style[\s\S]*?<\/style>/g, '')
      for (const m of body.matchAll(/<text\b[^>]*>([^<]*(?:<tspan[^>]*>[^<]*<\/tspan>)?[^<]*)<\/text>/g)) {
        const inner = m[1]!
        for (const expr of inner.matchAll(/\{([^}]*)\}/g)) {
          expect(expr[1], `${file} : expression de <text>`).toMatch(/^\s*(?:t\(|tickLabel\(|stopLabel|piece\.text|[#:/](?:each|if|else))/)
        }
      }
    }
  })
})
