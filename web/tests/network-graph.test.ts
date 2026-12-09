import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { PARENTS } from '../src/core/kuhn/network'
import { nashCursors } from '../src/core/kuhn/presets'
import { en as enDict } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { veTrace } from '../src/state/inference.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { scenario } from '../src/state/scenario.svelte'
import { frameAt, type Frame } from '../src/ui/anim/frame'
import Inference from '../src/ui/Inference.svelte'
import NetworkFigure from '../src/ui/NetworkFigure.svelte'
import NetworkGraph from '../src/ui/NetworkGraph.svelte'

/**
 * Rendu serveur sans les commentaires de rendu de Svelte ni la classe de portee du CSS (`svelte-<hash>`, derivee du
 * nom du fichier du composant : un artefact de compilation, pas la figure).
 */
function clean(markup: string): string {
  return markup
    .replace(/<!--.*?-->/gs, '')
    .replace(/ class="svelte-[a-z0-9]+"/g, '')
    .replace(/ svelte-[a-z0-9]+(?=")/g, '')
}

/** Premier SVG du rendu. */
function svgOf(markup: string): string {
  const start = markup.indexOf('<svg')
  expect(start).toBeGreaterThanOrEqual(0)
  const end = markup.indexOf('</svg>', start)
  expect(end).toBeGreaterThan(start)
  return markup.slice(start, end + '</svg>'.length)
}

/** Le SVG de la figure #reseau. */
function networkSvg(): string {
  return svgOf(clean(render(NetworkFigure).body))
}

function resetScenario() {
  scenario.c2 = 'D'
  scenario.a1 = 'mise'
  scenario.profile = 'nash'
  scenario.alphaK = 2
  scenario.cursors = nashCursors(2)
  setLocale('fr')
}

beforeEach(resetScenario)
afterEach(resetScenario)

describe('NetworkFigure : le SVG de la phase 1 est preserve (T-02-08)', () => {
  it('sans frame, le SVG est identique a l instantane ecrit avant la refactorisation', async () => {
    await expect(networkSvg()).toMatchFileSnapshot('./__snapshots__/network-figure.svg.txt')
  })

  it('remplace net.soon par un lien vers #inference, hors du SVG', () => {
    const out = clean(render(NetworkFigure).body)
    expect(out).toContain(`<a href="#inference">${fr['net.more']}</a>`)
    expect(out).not.toContain('net.soon')
    expect(networkSvg()).not.toContain('#inference')
  })
})

// ---- Figure animee (INF-04, WEB-08) -------------------------------------------------------------------------

const VARIABLES = Object.keys(PARENTS)
const EDGES = VARIABLES.flatMap((child) =>
  (PARENTS[child as keyof typeof PARENTS] as readonly string[]).map((parent) => `${parent}-${child}`),
)
const STATES = ['observed', 'query', 'active', 'eliminated', 'idle'] as const

function graphMarkup(frame: Frame, extra: Record<string, unknown> = {}): string {
  return clean(render(NetworkGraph, { props: { frame, prefix: 've', labelledby: 've-caption-title', ...extra } }).body)
}

/** Textes des elements text, tspan et title du SVG (aucun contenu HTML). */
function svgTexts(svg: string): string[] {
  return [...svg.matchAll(/<(text|tspan|title)[^>]*>(.*?)<\/\1>/gs)].map((m) => m[2]!)
}

/** Un morceau de SVG par noeud, indexe par le nom de la variable. */
function nodeSegments(svg: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const part of svg.split('<g data-testid="ve-node-').slice(1)) out[/^(\w+)"/.exec(part)![1]!] = part
  return out
}

describe('NetworkGraph avec frame : figure animee de l elimination (INF-04)', () => {
  const trace = () => veTrace()
  const frames = () => trace().steps.map((_, i) => frameAt(trace(), i))

  it('rend ve-figure avec role img, nomme par la legende d etape, cinq noeuds ve-node-* du frame', () => {
    expect(frames().length).toBeGreaterThan(1)
    for (const frame of frames()) {
      const svg = svgOf(graphMarkup(frame))
      expect(svg).toContain('data-testid="ve-figure"')
      expect(svg).toContain('role="img"')
      expect(svg).toContain('aria-labelledby="ve-caption-title"')
      expect(svg).not.toContain('aria-label="')
      expect(svg).not.toContain('data-testid="network-figure"')
      expect(svg).not.toMatch(/data-testid="node-/)
      const nodes = nodeSegments(svg)
      expect(Object.keys(nodes).sort()).toEqual([...VARIABLES].sort())
      for (const v of VARIABLES) expect(nodes[v]).toMatch(new RegExp(`^${v}" data-state="${frame.nodes[v]}"`))
    }
  })

  it('l id ve-arrow est unique et chaque arc le reference ; aucun id net-arrow dans la figure animee', () => {
    const svg = svgOf(graphMarkup(frameAt(trace(), 0)))
    expect((svg.match(/id="ve-arrow"/g) ?? []).length).toBe(1)
    expect(svg).not.toContain('net-arrow')
    expect((svg.match(/marker-end="url\(#ve-arrow\)"/g) ?? []).length).toBe(EDGES.length)
  })

  it('sans labelledby, le nom de repli est ve.figure.alt avec l etape et le titre', () => {
    const frame = frameAt(trace(), 2)
    const out = clean(render(NetworkGraph, { props: { frame, prefix: 've', step: 2, total: 8, title: 'Un titre' } }).body)
    const expected = fr['ve.figure.alt'].replace('{k}', '3').replace('{n}', '8').replace('{title}', 'Un titre')
    expect(svgOf(out)).toContain(`aria-label="${expected}"`)
    expect(svgOf(out)).not.toContain('aria-labelledby')
  })

  it('le SVG ne dessine que les arcs de PARENTS : data-edge exactement, aucun autre trace hors pictogrammes', () => {
    for (const frame of frames()) {
      const svg = svgOf(graphMarkup(frame))
      const edges = [...svg.matchAll(/<path class="arc" d="[^"]*" marker-end="[^"]*" data-edge="([^"]+)"/g)].map((m) => m[1]!)
      expect([...edges].sort()).toEqual([...EDGES].sort())
      const classes = [...svg.matchAll(/<path class="([^"]*)"/g)].map((m) => m[1]!).filter((c) => c !== 'arc')
      expect(classes.every((c) => c === 'head' || c === 'icon')).toBe(true)
    }
  })

  it('aucun nombre dans le SVG : textes et titres, noms de variables, de facteurs et de joueurs retires, sans chiffre', () => {
    const names = [...VARIABLES, ...Object.values(trace().factors).map((f) => f.name), 'J1', 'J2', 'P1', 'P2']
    for (const locale of ['fr', 'en'] as const) {
      setLocale(locale)
      for (const frame of frames()) {
        const texts = svgTexts(svgOf(graphMarkup(frame)))
        expect(texts.length).toBeGreaterThan(0)
        for (const text of texts) {
          let rest = text
          for (const name of names) rest = rest.split(name).join('')
          expect(rest, `texte « ${text} »`).not.toMatch(/\d/)
        }
      }
    }
  })

  it('chaque etat porte un pictogramme (sauf le repos) et une ligne de texte, pas la couleur seule', () => {
    const seen = new Set<string>()
    for (const frame of frames()) {
      const nodes = nodeSegments(svgOf(graphMarkup(frame)))
      for (const v of VARIABLES) {
        const state = frame.nodes[v]!
        const line = /<text class="step"[^>]*>([^<]*)<\/text>/.exec(nodes[v]!)![1]!
        expect(line.trim(), `${v} ${state}`).not.toBe('')
        if (state === 'idle') expect(nodes[v]).not.toContain('class="icon"')
        else expect(nodes[v], `${v} ${state}`).toContain('class="icon"')
        seen.add(state)
      }
    }
    expect([...seen].sort()).toEqual([...STATES].sort())
  })

  it('l etat observe affiche la valeur traduite, les etats requete et en cours leur mot (fr et en)', () => {
    const atSum = frameAt(trace(), 3) // somme de A2 : C2 et A1 observes, C1 requete, A2 en cours
    const out = graphMarkup(atSum)
    expect(out).toContain(`= ${fr['card.D.name']}`)
    expect(out).toContain(`= ${fr['action.mise']}`)
    expect(out).toContain(`>${fr['fig.node.query']}<`)
    expect(out).toContain(`>${fr['fig.node.active']}<`)
    setLocale('en')
    const english = graphMarkup(atSum)
    expect(english).toContain(`= ${enDict['card.D.name']}`)
    expect(english).toContain(`>${enDict['fig.node.active']}<`)
  })

  it('le titre de chaque noeud est fig.node.aria avec le nom de l etat', () => {
    const svg = svgOf(graphMarkup(frameAt(trace(), 4))) // somme de A2 faite : A2 elimine, A3 en cours
    const title = (v: string, state: string) => fr['fig.node.aria'].replace('{v}', v).replace('{state}', state)
    expect(svg).toContain(`<title>${title('A2', fr['fig.state.eliminated'])}</title>`)
    expect(svg).toContain(`<title>${title('A3', fr['fig.state.active'])}</title>`)
  })

  it('la legende HTML nomme exactement les etats presents dans le frame', () => {
    for (const frame of frames()) {
      const out = graphMarkup(frame)
      const legend = out.slice(out.indexOf('data-testid="ve-legend"'))
      expect(legend).toContain(fr['fig.legend.title'])
      const present = new Set(Object.values(frame.nodes))
      for (const state of STATES) {
        expect(legend.includes(`data-testid="ve-legend-${state}"`), state).toBe(present.has(state))
        if (present.has(state)) expect(legend).toContain(fr[`fig.state.${state}`])
      }
    }
  })

  it('data-motion et data-playing viennent des props ; highlight ajoute un halo sans changer les etats', () => {
    const frame = frameAt(trace(), 3)
    const svg = svgOf(graphMarkup(frame, { motion: 'reduced', playing: true, highlight: ['A2', 'A3'] }))
    expect(svg).toContain('data-motion="reduced"')
    expect(svg).toContain('data-playing="true"')
    expect((svg.match(/data-highlight="true"/g) ?? []).length).toBe(2)
    expect(svgOf(graphMarkup(frame))).not.toContain('data-highlight')
  })

  it('cohabite avec la figure #reseau : ids et data-testid uniques dans la page', () => {
    const page = clean(render(NetworkFigure).body) + clean(render(Inference).body)
    const ids = [...page.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!)
    expect(new Set(ids).size).toBe(ids.length)
    const testids = [...page.matchAll(/data-testid="([^"]+)"/g)].map((m) => m[1]!)
    expect(new Set(testids).size).toBe(testids.length)
    expect(ids).toContain('net-arrow')
    expect(ids).toContain('ve-arrow')
    expect(testids).toContain('network-figure')
    expect(testids).toContain('ve-figure')
  })
})
