import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import type { CtTrace } from '../src/core/bn/trace'
import { cliqueTrace } from '../src/core/kuhn/cliques'
import { NASH_P2, kuhnNetwork, nashP1 } from '../src/core/kuhn/network'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { setLocale } from '../src/state/locale.svelte'
import { cliqueFrameAt, type CliqueFrame } from '../src/ui/anim/cliqueFrame'
import CliqueFigure from '../src/ui/CliqueFigure.svelte'
import { withSubscripts } from '../src/ui/notation'

// Rendu serveur de la figure de l'arbre de cliques (INF-06, WEB-08) pour la situation par defaut du calculateur.
const nashNet = kuhnNetwork(RationalField, nashP1(Rational.of(1, 6)), NASH_P2)
const trace = cliqueTrace(nashNet, 'D', 'mise')
const uncalibrated: CtTrace = { ...trace, calibrated: false, steps: trace.steps.map((s) => ({ ...s, calibrated: false })) }

afterEach(() => setLocale('fr'))

/** Rendu sans les commentaires de rendu de Svelte ni la classe de portee du CSS (artefacts de compilation). */
function clean(markup: string): string {
  return markup
    .replace(/<!--.*?-->/gs, '')
    .replace(/ class="svelte-[a-z0-9]+"/g, '')
    .replace(/ svelte-[a-z0-9]+(?=")/g, '')
}

function figure(frame: CliqueFrame, extra: Record<string, unknown> = {}, source: CtTrace = trace): string {
  const out = clean(
    render(CliqueFigure, { props: { trace: source, frame, motion: 'full', playing: false, labelledby: 'ct-caption-title', ...extra } }).body,
  )
  const start = out.indexOf('<svg')
  expect(start).toBeGreaterThanOrEqual(0)
  return out.slice(start, out.indexOf('</svg>', start) + '</svg>'.length)
}

const frames = (source: CtTrace = trace): CliqueFrame[] => source.steps.map((_, k) => cliqueFrameAt(source, k))

/** Premiere balise ouvrante portant ce data-testid. */
function tagOf(svg: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(svg)
  if (found === null) throw new Error(`data-testid="${testid}" absent du SVG`)
  return found[0]
}

/** Morceau de SVG d'un groupe : de sa balise ouvrante a la suivante de meme famille (`<g data-testid=`). */
function segment(svg: string, testid: string): string {
  const start = svg.indexOf(`<g data-testid="${testid}"`)
  expect(start, testid).toBeGreaterThanOrEqual(0)
  const next = svg.indexOf('<g data-testid="', start + 1)
  return svg.slice(start, next < 0 ? svg.length : next)
}

const fill = (text: string, params: Record<string, string>): string =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => params[name] ?? whole)

/** Texte visible du SVG : le contenu de chaque element text, tspan et title, balises retirees. */
function visibleText(svg: string): string[] {
  return [...svg.matchAll(/<(text|title)[^>]*>(.*?)<\/\1>/gs)].map((m) => m[2]!.replace(/<[^>]*>/g, ''))
}

/** Les mots que la trace permet d'ecrire dans le SVG : noms de variables et de facteurs, numeros de clique, tailles. */
function allowedWords(locale: 'fr' | 'en'): string[] {
  const dict = locale === 'fr' ? fr : en
  const words: string[] = []
  for (const c of trace.cliques) {
    words.push(fill(dict['ct.clique'], { k: String(c.id) }))
    words.push(fill(dict['ve.sizes.cells'], { size: String(c.size) }))
    words.push(...c.vars)
  }
  words.push(...trace.separator.vars)
  for (const factor of Object.values(trace.factors)) {
    words.push(factor.name, withSubscripts(factor.name).map((p) => p.text).join(''))
  }
  for (const a of trace.cliques) {
    for (const b of trace.cliques) {
      if (a.id !== b.id) words.push(fill(dict['ct.msg.aria'], { from: String(a.id), to: String(b.id) }))
    }
  }
  return words.sort((a, b) => b.length - a.length)
}

describe('CliqueFigure : structure (INF-06)', () => {
  it('rend une fois chaque element nomme, avec le data-state du frame', () => {
    for (const [k, frame] of frames().entries()) {
      const svg = figure(frame)
      for (const id of ['ct-figure', 'ct-clique-1', 'ct-clique-2', 'ct-separator', 'ct-msg-1-2', 'ct-msg-2-1']) {
        expect((svg.match(new RegExp(`data-testid="${id}"`, 'g')) ?? []).length, `${id} etape ${k}`).toBe(1)
      }
      expect(tagOf(svg, 'ct-clique-1')).toContain(`data-state="${frame.boxes['1']}"`)
      expect(tagOf(svg, 'ct-clique-2')).toContain(`data-state="${frame.boxes['2']}"`)
      expect(tagOf(svg, 'ct-msg-1-2')).toContain(`data-state="${frame.messages['1-2']}"`)
      expect(tagOf(svg, 'ct-msg-2-1')).toContain(`data-state="${frame.messages['2-1']}"`)
    }
  })

  it('a le viewBox de la specification, role img et un nom accessible venu de la legende d etape', () => {
    const svg = figure(frames()[0]!)
    expect(svg).toContain('viewBox="0 0 360 296"')
    expect(svg).toContain('role="img"')
    expect(svg).toContain('aria-labelledby="ct-caption-title"')
    expect(tagOf(svg, 'ct-figure')).not.toContain('aria-label=')
  })

  it('sans labelledby, le nom de repli est ct.figure.alt avec l etape et le titre', () => {
    const svg = figure(frames()[2]!, { labelledby: undefined, step: 2, total: 7, title: 'Un titre' })
    const expected = fr['ct.figure.alt'].replace('{k}', '3').replace('{n}', '7').replace('{title}', 'Un titre')
    expect(svg).toContain(`aria-label="${expected}"`)
    expect(svg).not.toContain('aria-labelledby')
  })

  it('les noms de clique, les variables et le separateur viennent de la trace', () => {
    const svg = figure(frames()[0]!)
    const texts = visibleText(svg).join('\n')
    for (const c of trace.cliques) {
      expect(texts).toContain(fill(fr['ct.clique'], { k: String(c.id) }))
      expect(texts).toContain(c.vars.join(' · '))
      expect(texts).toContain(fill(fr['ve.sizes.cells'], { size: String(c.size) }))
    }
    expect(texts).toContain(fr['ct.separator'])
    expect(texts).toContain(trace.separator.vars.join(' · '))
  })

  it('les ids de marqueur sont uniques et prefixes ct ; un message en flux porte la pointe de flux, les autres la pointe de repos', () => {
    const flowing = frames().find((f) => Object.values(f.messages).includes('flow'))!
    const svg = figure(flowing)
    expect((svg.match(/id="ct-arrow"/g) ?? []).length).toBe(1)
    expect((svg.match(/id="ct-arrow-flow"/g) ?? []).length).toBe(1)
    expect(svg).not.toMatch(/id="(?:ve|net)-arrow/)
    for (const key of ['1-2', '2-1'] as const) {
      const seg = segment(svg, `ct-msg-${key}`)
      const expected = flowing.messages[key] === 'flow' ? 'ct-arrow-flow' : 'ct-arrow'
      expect(seg).toContain(`marker-end="url(#${expected})"`)
    }
  })
})

describe('CliqueFigure : messages non normalises (INF-06, aucune version normalisee a cote)', () => {
  it('la puce de chaque message porte la marque non normalise : bordure tiretee et Sigma, a chaque etape', () => {
    for (const frame of frames()) {
      const svg = figure(frame)
      for (const key of ['1-2', '2-1']) {
        const seg = segment(svg, `ct-msg-${key}`)
        expect(seg).toMatch(/<rect class="chip"[^>]*stroke-dasharray="[^"]+"/)
        expect(seg).toContain('Σ')
      }
    }
  })

  it('la puce nomme le message avec ses indices (mu, 1 vers 2), et porte aria-label ct.msg.aria', () => {
    const svg = figure(frames()[0]!)
    for (const [key, from, to] of [['1-2', '1', '2'], ['2-1', '2', '1']] as const) {
      const seg = segment(svg, `ct-msg-${key}`)
      expect(seg).toContain('μ')
      expect(seg).toContain(`>${from}→${to}<`)
      expect(seg).toContain(`aria-label="${fill(fr['ct.msg.aria'], { from, to })}"`)
    }
  })

  it('le SVG ne contient aucun mot de loi de probabilite ni aucune colonne normalisee : seulement des tables brutes', () => {
    for (const frame of frames()) {
      const svg = figure(frame)
      expect(svg).not.toContain(fr['fac.kind.dist'])
      expect(svg).not.toMatch(/<(?:table|tr|td)\b/)
      expect(svg).not.toContain('NaN')
    }
  })
})

describe('CliqueFigure : aucun nombre dans le SVG (Core Value, 02-UI-SPEC media)', () => {
  it('textes et titres, une fois retires noms de variables, de facteurs, numeros de clique et tailles de la trace, sans chiffre', () => {
    for (const locale of ['fr', 'en'] as const) {
      setLocale(locale)
      const words = allowedWords(locale)
      for (const frame of frames()) {
        const svg = figure(frame)
        for (const text of visibleText(svg)) {
          let rest = text
          for (const w of words) rest = rest.split(w).join('')
          expect(rest, `${locale} : « ${text} »`).not.toMatch(/\d/)
        }
      }
    }
  })

  it('ne contient aucune fraction, aucun pourcentage ni aucune table de probabilites', () => {
    const svg = figure(cliqueFrameAt(trace, trace.steps.length - 1))
    expect(svg).not.toMatch(/\d\s*\/\s*\d/)
    expect(svg).not.toContain('%')
  })
})

describe('CliqueFigure : etats lus avec un mot ou une icone, jamais la couleur seule (WEB-08)', () => {
  const sendFrame = cliqueFrameAt(trace, trace.steps.findIndex((s) => s.kind === 'send'))
  const absorbFrame = cliqueFrameAt(trace, trace.steps.findIndex((s) => s.kind === 'absorb'))
  const calibratedFrame = cliqueFrameAt(trace, trace.steps.findIndex((s) => s.calibrated))
  const idleFrame = cliqueFrameAt(trace, 0)

  it('une boite qui envoie dit « envoie », une boite qui absorbe dit « absorbe », une boite coherente dit « coherente »', () => {
    expect(segment(figure(sendFrame), 'ct-clique-1')).toContain(fr['ct.box.send'])
    expect(segment(figure(absorbFrame), 'ct-clique-2')).toContain(fr['ct.box.absorb'])
    const calibrated = figure(calibratedFrame)
    expect(segment(calibrated, 'ct-clique-1')).toContain(fr['ct.box.calibrated'])
    expect(segment(calibrated, 'ct-clique-2')).toContain(fr['ct.box.calibrated'])
  })

  it('une boite au repos n affiche aucun des trois mots d etat', () => {
    const svg = figure(idleFrame)
    for (const key of ['ct.box.send', 'ct.box.absorb', 'ct.box.calibrated'] as const) expect(svg).not.toContain(fr[key])
  })

  it('les mots d etat suivent la langue', () => {
    setLocale('en')
    expect(segment(figure(sendFrame), 'ct-clique-1')).toContain(en['ct.box.send'])
    expect(figure(sendFrame)).not.toContain(fr['ct.box.send'])
  })

  it('« coherente » n apparait jamais quand le moteur n a pas etabli la coherence', () => {
    for (const frame of frames(uncalibrated)) {
      const svg = figure(frame, {}, uncalibrated)
      expect(svg).not.toContain(fr['ct.box.calibrated'])
      expect(svg).not.toContain('data-state="calibrated"')
    }
  })

  it('le separateur n est coherent que lorsque les deux cliques le sont', () => {
    expect(tagOf(figure(calibratedFrame), 'ct-separator')).toContain('data-state="calibrated"')
    expect(tagOf(figure(absorbFrame), 'ct-separator')).toContain('data-state="idle"')
    expect(tagOf(figure(idleFrame), 'ct-separator')).toContain('data-state="idle"')
  })
})

describe('CliqueFigure : mouvement (WEB-08)', () => {
  const flowing = frames().find((f) => Object.values(f.messages).includes('flow'))!

  it('pose data-motion et data-playing sur le SVG', () => {
    expect(tagOf(figure(flowing, { motion: 'reduced' }), 'ct-figure')).toContain('data-motion="reduced"')
    expect(tagOf(figure(flowing, { motion: 'full' }), 'ct-figure')).toContain('data-motion="full"')
    expect(tagOf(figure(flowing, { playing: true }), 'ct-figure')).toContain('data-playing="true"')
    expect(tagOf(figure(flowing, { playing: false }), 'ct-figure')).toContain('data-playing="false"')
  })

  it('l animation des tirets n est ecrite que dans la feuille de style, jamais en attribut (la regle de mouvement reduit la coupe)', () => {
    const svg = figure(flowing, { motion: 'reduced', playing: true })
    expect(svg).not.toMatch(/<animate/)
    expect(svg).not.toMatch(/animation/)
  })
})

describe('CliqueFigure : texte SVG sur les jetons de taille (B1-WR-04)', () => {
  const source = readFileSync(new URL('../src/ui/CliqueFigure.svelte', import.meta.url), 'utf8')

  it('aucune taille de police ecrite en dur : tout passe par les jetons (plancher de 14 px)', () => {
    const sizes = [...source.matchAll(/font-size:\s*([^;]+);/g)].map((m) => m[1]!.trim())
    expect(sizes.length).toBeGreaterThan(0)
    for (const size of sizes) expect(size, 'font-size').toMatch(/^var\(--size-(body|label|heading|display)\)$/)
  })

  it('l\'indice de μ garde un decalage vertical, mais la meme taille que l\'etiquette', () => {
    expect(source).toMatch(/\.sub\s*\{\s*(?:\/\*[\s\S]*?\*\/\s*)?font-size:\s*var\(--size-label\);/)
    expect(figure(frames()[0]!)).toContain('class="sub"')
  })
})
