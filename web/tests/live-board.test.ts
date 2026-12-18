import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { CREDIBLE_LEVEL, DIAG_MAX, EXACT_BUDGET, HIST_BINS } from '../src/core/posterior/constants'
import { posteriorAt, type PosteriorResult } from '../src/core/posterior/posterior'
import { PARAM_IDS } from '../src/core/posterior/priors'
import { DEFAULT_SEED } from '../src/core/rng'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import type { BatchIo } from '../src/state/batches'
import {
  announceLive,
  bandSeries,
  livePlayer,
  liveStatus,
  noteShownPosition,
  posteriorAtPosition,
  requestPosition,
  resetLive,
  setLivePrior,
  switchPosition,
  type PosteriorEngine,
} from '../src/state/live.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { UNIT_TICKS, integerTicks, tickLabel } from '../src/ui/charts/scale'
import { formatCount, formatLevel } from '../src/ui/format'
import Live from '../src/ui/Live.svelte'
import ParamCard from '../src/ui/ParamCard.svelte'
import { unmarkedFloats } from './live-marks'

// Rendu serveur du tableau de bord de l'etape 1 : panneau de methode, six cartes, densites. Les effets ne tournent pas cote
// serveur ; le moteur injecte par resetLive donne une methode approchee a partir d'une main choisie sans attendre Gibbs.

const html = (): string => render(Live).body

const total = (counts: readonly number[]): number => counts.reduce((a, b) => a + b, 0)

/** Executeur de test : horloge a pas fixe, cession immediate. */
function testIo() {
  return (isCancelled: () => boolean, onProgress: (done: number, total: number) => void): BatchIo => {
    let ticks = 0
    return { now: () => (ticks += 1), yieldToUi: () => Promise.resolve(), isCancelled, onProgress }
  }
}

/** Un resultat de forme « Gibbs » : escalier de HIST_BINS cases, diagnostic, composantes absentes. Pour le dessin seulement. */
function gibbsLike(base: PosteriorResult, hands: number, diag: number): PosteriorResult {
  const xs = Float64Array.from({ length: HIST_BINS + 1 }, (_, i) => i / HIST_BINS)
  const ys = Float64Array.from({ length: HIST_BINS }, (_, i) => 0.4 + (i % 6) * 0.3)
  const params = Object.fromEntries(
    PARAM_IDS.map((p) => [p, { ...base.params[p], density: { xs, ys, steps: true } }]),
  ) as PosteriorResult['params']
  const rhat = Object.fromEntries(PARAM_IDS.map((p) => [p, diag])) as Record<(typeof PARAM_IDS)[number], number>
  return { ...base, method: 'gibbs', hands, components: null, chains: 4, iters: 1200, burn: 200, diag: rhat, params }
}

/** Moteur sans calcul : exact avant la main `switchAt`, « Gibbs » a partir d'elle. */
function switchingEngine(switchAt: number, diag = 1.01): PosteriorEngine {
  const template = posteriorAt(new Array<number>(60).fill(0), 'spec', DEFAULT_SEED)
  return (counts): PosteriorResult => {
    const hands = total(counts)
    return hands >= switchAt ? gibbsLike(template, hands, diag) : { ...template, hands, components: hands + 1 }
  }
}

beforeEach(() => {
  resetLive()
  setLocale('fr')
})
afterEach(() => {
  resetLive()
  setLocale('fr')
})

/** Premiere balise ouvrante portant ce data-testid. */
function tagOf(markup: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  return found[0]
}

const LEVEL = formatLevel(CREDIBLE_LEVEL, 'fr')

const attr = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null

/** Texte visible d'un fragment : commentaires de rendu et balises retires, espaces ASCII fusionnees (les insecables restent). */
function textOf(fragment: string): string {
  return fragment
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[ \t\r\n]+/g, ' ')
    .trim()
}

/** Texte du premier element portant ce data-testid, jusqu'a la fermeture de meme nom (sans imbrication du meme nom). */
function textOfTestid(markup: string, testid: string): string {
  const found = new RegExp(`<([a-z0-9]+)\\b[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  const start = found.index + found[0].length
  const close = markup.indexOf(`</${found[1]!}>`, start)
  return textOf(markup.slice(start, close < 0 ? undefined : close))
}

/** Balisage du <svg> d'un graphique du tableau de bord (jamais imbrique : les marques sont des <g>). */
function svgOf(markup: string, testid: string): string {
  const found = new RegExp(`<svg\\b[^>]*data-testid="${testid}"[^>]*>[\\s\\S]*?</svg>`).exec(markup)
  if (found === null) throw new Error(`<svg data-testid="${testid}"> absent du rendu`)
  return found[0]
}

const svgTexts = (svg: string): string[] => [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) => textOf(m[1]!))

describe('panneau de methode a la main 0 : exact, une composante, aucune bascule (D-07, D-10)', () => {
  it('rend le panneau, la pastille pleine « exact » de la main affichee et la ligne exacte avec {m} = 1', () => {
    const out = html()
    expect(out).toContain('data-testid="lv-method-panel"')
    expect(out).toContain(fr['live.method.group'])
    const panel = out.slice(out.indexOf('data-testid="lv-method-panel"'), out.indexOf('data-testid="lv-board"'))
    expect(attr(tagOf(panel, 'lv-method-badge'), 'data-method')).toBe('exact')
    const line = fr['live.method.exact.line']
      .replace('{k}', '0')
      .replace('{m}', '1')
      .replace('{budget}', formatCount(EXACT_BUDGET, 'fr'))
    expect(textOfTestid(out, 'lv-method-line')).toBe(line)
    expect(out).not.toContain('data-testid="lv-method-diag"')
  })

  it('lv-switch-line dit que le calcul est reste exact jusqu\'a la derniere main calculee', () => {
    const out = html()
    expect(textOfTestid(out, 'lv-switch-line')).toBe(fr['live.switch.none'].replace('{k}', '0'))
    expect(attr(tagOf(out, 'lv-switch-line'), 'data-switch')).toBe('')
  })

  it('la legende des formes de badge et la note de type sont dans le panneau, une seule fois', () => {
    const out = html()
    expect(out).toContain(fr['live.method.exact.long'])
    expect(out).toContain(fr['live.method.gibbs.long'])
    expect(out.split(fr['live.kind.note']).length - 1).toBe(1)
  })

  it('anglais : memes lignes, textes de l\'autre dictionnaire', () => {
    setLocale('en')
    const out = html()
    expect(out).toContain(en['live.method.group'])
    expect(textOfTestid(out, 'lv-method-line')).toBe(
      en['live.method.exact.line'].replace('{k}', '0').replace('{m}', '1').replace('{budget}', formatCount(EXACT_BUDGET, 'en')),
    )
    expect(textOfTestid(out, 'lv-switch-line')).toBe(en['live.switch.none'].replace('{k}', '0'))
  })
})

describe('six cartes avec leur densite (D-08, LIVE-04)', () => {
  it('six lv-card-*, dans l\'ordre du DOM theta_V ... phi_R, chacune un <article aria-labelledby>', () => {
    const out = html()
    const positions = PARAM_IDS.map((id) => out.indexOf(`data-testid="lv-card-${id}"`))
    expect(positions.every((p) => p > 0)).toBe(true)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
    for (const id of PARAM_IDS) {
      const tag = tagOf(out, `lv-card-${id}`)
      expect(tag.startsWith('<article')).toBe(true)
      const labelled = attr(tag, 'aria-labelledby')!
      expect(out).toContain(`id="${labelled}"`)
    }
    expect(textOfTestid(out, 'lv-board')).toContain(fr['live.board.title'])
    expect(attr(tagOf(out, 'lv-board'), 'aria-busy')).toBe('false')
  })

  it('chaque densite est un <svg role="img"> avec un titre et une alternative qui existent dans la page', () => {
    const out = html()
    for (const id of PARAM_IDS) {
      const svg = svgOf(out, `lv-density-${id}`)
      expect(svg.startsWith('<svg')).toBe(true)
      expect(svg).toContain('role="img"')
      expect(svg).toContain('viewBox="0 0 360 176"')
      const ids = attr(svg.slice(0, svg.indexOf('>') + 1), 'aria-labelledby')!.split(' ')
      expect(ids).toHaveLength(2)
      for (const labelled of ids) expect(out, `${id}: ${labelled}`).toContain(`id="${labelled}"`)
    }
    const alt = textOfTestid(out, 'lv-card-theta_V')
    expect(alt).toContain(fr['live.density.title'].replace('{k}', '0'))
    expect(alt).toContain(
      fr['live.density.alt'].replace('{param}', 'θV').replace('{k}', '0').replace('{level}', LEVEL),
    )
  })

  it('aucun nombre de donnee dans les SVG : seules les graduations de l\'axe, jamais « ≈ »', () => {
    const out = html()
    const ticks = new Set(UNIT_TICKS.map((v) => tickLabel(v, 'fr')))
    for (const id of PARAM_IDS) {
      const svg = svgOf(out, `lv-density-${id}`)
      const texts = svgTexts(svg)
      expect(texts.length).toBeGreaterThan(0)
      for (const text of texts) {
        expect(ticks.has(text), `${id} : « ${text} » n'est pas une graduation`).toBe(true)
        expect(text).not.toContain('≈')
      }
      expect(svg).not.toContain('NaN')
    }
  })

  it('la densite exacte a un prior pointille et un posterior en courbe (pas d\'escalier), sans mark de verite', () => {
    const out = html()
    for (const id of PARAM_IDS) {
      expect(out).toContain(`data-testid="lv-density-${id}-prior"`)
      const post = tagOf(out, `lv-density-${id}-post`)
      expect(attr(post, 'data-steps')).toBe('false')
      expect(attr(post, 'd')).toMatch(/^M[\d.,]+(L[\d.,]+){102}$/)
      expect(attr(tagOf(out, `lv-density-${id}`), 'data-method')).toBe('exact')
    }
    expect(out).not.toContain('data-source="truth"')
  })

  it('chaque carte a sa pastille de methode pleine et sa legende HTML', () => {
    const out = html()
    expect(out).toContain(fr['live.legend.prior'])
    expect(out).toContain(fr['live.legend.post.exact'])
    expect(out).toContain(fr['live.legend.mean'])
    expect(out).toContain(fr['live.legend.interval'].replace('{level}', LEVEL))
    expect(out).not.toContain(fr['live.legend.post.gibbs'])
  })

  it('aucun flottant sans marque, aucun NaN', () => {
    const out = html()
    expect(unmarkedFloats(out)).toEqual([])
    expect(out).not.toContain('NaN')
  })

  it('anglais : titres et legendes de l\'autre dictionnaire', () => {
    setLocale('en')
    const out = html()
    expect(out).toContain(en['live.board.title'])
    expect(out).toContain(en['live.legend.post.exact'])
    expect(unmarkedFloats(out)).toEqual([])
  })
})

describe('apres la bascule : histogramme en escalier, Gibbs, diagnostic (D-07, D-08, T-04-21)', () => {
  const SWITCH = 3

  async function atGibbs(diag = 1.01, to = 5): Promise<string> {
    resetLive({ engine: switchingEngine(SWITCH, diag), io: testIo() })
    await requestPosition(to)
    livePlayer.goto(to)
    return html()
  }

  it('le posterior approche est un escalier ferme de HIST_BINS marches, jamais une courbe, avec la pastille « approche »', async () => {
    const out = await atGibbs()
    for (const id of PARAM_IDS) {
      const post = tagOf(out, `lv-density-${id}-post`)
      expect(attr(post, 'data-steps')).toBe('true')
      const d = attr(post, 'd')!
      expect(d.match(/H/g)).toHaveLength(HIST_BINS)
      expect(d.endsWith('Z')).toBe(true)
      expect(d).not.toMatch(/[LCQS]/)
      expect(attr(tagOf(out, `lv-density-${id}`), 'data-method')).toBe('gibbs')
    }
    expect(out).toContain(fr['live.legend.post.gibbs'])
    expect(out).not.toContain(fr['live.legend.post.exact'])
  })

  it('le panneau montre « approche », la ligne de Gibbs puis le diagnostic avec son R-hat maximal et son seuil', async () => {
    const out = await atGibbs(1.01)
    const panel = out.slice(out.indexOf('data-testid="lv-method-panel"'), out.indexOf('data-testid="lv-board"'))
    expect(attr(tagOf(panel, 'lv-method-badge'), 'data-method')).toBe('gibbs')
    expect(textOfTestid(out, 'lv-method-line')).toBe(
      fr['live.method.gibbs.line'].replace('{k}', '5').replace('{chains}', '4').replace('{iters}', formatCount(1200, 'fr')).replace('{burn}', '200'),
    )
    const diag = textOfTestid(out, 'lv-method-diag')
    expect(diag).toContain('R̂')
    expect(diag).toContain('seuil 1,05')
    const value = tagOf(out, 'lv-method-diag-value')
    expect(attr(value, 'data-method')).toBe('gibbs')
    expect(attr(value, 'data-source')).toBe('posterior')
    expect(Number(attr(value, 'data-value'))).toBe(1.01)
    expect(out).not.toContain('data-testid="lv-method-diag-high"')
    expect(unmarkedFloats(out)).toEqual([])
  })

  it('au-dessus du seuil : l\'avertissement neutre est la, les nombres restent affiches avec leur marque', async () => {
    const out = await atGibbs(DIAG_MAX + 0.1)
    expect(textOfTestid(out, 'lv-method-diag-high')).toBe(fr['live.method.diag.high'])
    expect(attr(tagOf(out, 'lv-method-diag'), 'data-high')).toBe('true')
    expect(attr(tagOf(out, 'lv-post-theta_V-mean'), 'data-method')).toBe('gibbs')
    expect(unmarkedFloats(out)).toEqual([])
  })

  it('la ligne de bascule nomme la derniere main exacte et la premiere main approchee', async () => {
    const out = await atGibbs()
    expect(textOfTestid(out, 'lv-switch-line')).toBe(
      fr['live.switch.line']
        .replace('{last}', String(SWITCH - 1))
        .replace('{first}', String(SWITCH))
        .replace('{budget}', formatCount(EXACT_BUDGET, 'fr')),
    )
    expect(attr(tagOf(out, 'lv-switch-line'), 'data-switch')).toBe(String(SWITCH))
  })

  it('revenir avant la bascule remet la pastille, la ligne et la courbe a « exact » ; la ligne de bascule reste', async () => {
    await atGibbs()
    livePlayer.goto(1)
    const out = html()
    const panel = out.slice(out.indexOf('data-testid="lv-method-panel"'), out.indexOf('data-testid="lv-board"'))
    expect(attr(tagOf(panel, 'lv-method-badge'), 'data-method')).toBe('exact')
    expect(textOfTestid(out, 'lv-method-line')).toContain(fr['live.method.exact.line'].split('{k}')[0]!)
    expect(out).not.toContain('data-testid="lv-method-diag"')
    expect(attr(tagOf(out, 'lv-density-theta_V-post'), 'data-steps')).toBe('false')
    expect(attr(tagOf(out, 'lv-switch-line'), 'data-switch')).toBe(String(SWITCH))
  })
})

// ---- Bande au fil des mains, table repliable, annonce unique de la bascule ----

/** Moteur sans calcul : le posterior du prior seul avec le nombre de mains, toujours exact. Pour parcourir 26 positions. */
function exactEngine(): PosteriorEngine {
  const template = posteriorAt(new Array<number>(60).fill(0), 'spec', DEFAULT_SEED)
  return (counts): PosteriorResult => ({ ...template, hands: total(counts) })
}

const countOf = (text: string, pattern: RegExp): number => text.match(pattern)?.length ?? 0

describe('bandSeries : la moyenne et l\'intervalle de chaque main calculee (LIVE-04)', () => {
  it('bandSeries(theta_V, 10) rend 11 points dont les moyennes sont celles de posteriorAtPosition(k)', async () => {
    resetLive({ io: testIo() })
    await requestPosition(10)
    const series = bandSeries('theta_V', 10)
    expect(series.map((p) => p.k)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    for (const p of series) {
      const r = posteriorAtPosition(p.k)!.params.theta_V
      expect(p.mean).toBe(r.mean)
      expect(p.lo).toBe(r.lo)
      expect(p.hi).toBe(r.hi)
      expect(p.width).toBe(r.width)
      expect(p.method).toBe('exact')
    }
  }, 60_000)

  it('ne depasse jamais la derniere position calculee', async () => {
    resetLive({ engine: exactEngine(), io: testIo() })
    await requestPosition(5)
    expect(bandSeries('phi_R', 20).map((p) => p.k)).toEqual([0, 1, 2, 3, 4, 5])
    expect(bandSeries('phi_R', 0)).toHaveLength(1)
  })

  it('porte la methode propre a chaque position et la premiere position Gibbs est la bascule', async () => {
    resetLive({ engine: switchingEngine(4), io: testIo() })
    expect(switchPosition()).toBeNull()
    await requestPosition(6)
    expect(bandSeries('theta_D', 6).map((p) => p.method)).toEqual(['exact', 'exact', 'exact', 'exact', 'gibbs', 'gibbs', 'gibbs'])
    expect(switchPosition()).toBe(4)
  })

  it('changer de prior efface la bascule', async () => {
    resetLive({ engine: switchingEngine(2), io: testIo() })
    await requestPosition(4)
    expect(switchPosition()).toBe(2)
    setLivePrior('flat')
    expect(switchPosition()).toBeNull()
    expect(bandSeries('theta_V', 4)).toHaveLength(1)
  })
})

describe('PosteriorBand : de la main 0 a la main affichee, jamais au-dela (D-08, D-09)', () => {
  it('a la main 0, la bande est un disque et une barre : aucune aire, l\'axe va de 0 a 25', () => {
    const out = html()
    for (const id of PARAM_IDS) {
      const svg = svgOf(out, `lv-band-${id}`)
      expect(svg).toContain('role="img"')
      expect(svg).toContain('viewBox="0 0 360 192"')
      expect(attr(tagOf(svg, `lv-band-${id}`), 'data-axis-max')).toBe('25')
      expect(svg).toContain(`data-testid="lv-band-${id}-point-bar"`)
      expect(svg).not.toContain('-area-')
      expect(svg).not.toContain('-mean-exact')
      expect(svg).toContain('<g data-shape="disc"')
      expect(attr(tagOf(svg, `lv-band-${id}-now`), 'data-k')).toBe('0')
    }
  })

  it('l\'axe va de 0 a 25 a la main 25, de 0 a 50 a la main 26', async () => {
    resetLive({ engine: exactEngine(), io: testIo() })
    await requestPosition(26)
    livePlayer.goto(25)
    expect(attr(tagOf(html(), 'lv-band-theta_V'), 'data-axis-max')).toBe('25')
    livePlayer.goto(26)
    const out = html()
    expect(attr(tagOf(out, 'lv-band-theta_V'), 'data-axis-max')).toBe('50')
    expect(textOf(out)).toContain(fr['live.band.alt'].replace('{param}', 'θV').replace('{level}', LEVEL).replace('{max}', '50'))
  })

  it('la bande n\'a aucun point au-dela de la main affichee, meme quand des mains plus loin sont calculees', async () => {
    resetLive({ engine: exactEngine(), io: testIo() })
    await requestPosition(26)
    livePlayer.goto(10)
    const out = html()
    for (const id of PARAM_IDS) {
      const mean = attr(tagOf(out, `lv-band-${id}-mean-exact`), 'd')!
      expect(countOf(mean, /L/g)).toBe(10)
      expect(attr(tagOf(out, `lv-band-${id}-now`), 'data-k')).toBe('10')
    }
  })

  it('aucun nombre dans le SVG : seules les graduations entieres de l\'axe des mains et celles de 0 a 1', async () => {
    resetLive({ engine: switchingEngine(4), io: testIo() })
    await requestPosition(6)
    livePlayer.goto(6)
    const out = html()
    const allowed = new Set([
      ...UNIT_TICKS.map((v) => tickLabel(v, 'fr')),
      ...integerTicks(25).map((v) => tickLabel(v, 'fr')),
      fr['live.switch.mark'],
    ])
    for (const id of PARAM_IDS) {
      const svg = svgOf(out, `lv-band-${id}`)
      for (const text of svgTexts(svg)) {
        expect(allowed.has(text), `${id} : « ${text} » n'est pas une graduation`).toBe(true)
        expect(text).not.toContain('≈')
      }
    }
  })

  it('apres la bascule : segment exact plein, segment approche hachure, trait de bascule et son mot', async () => {
    resetLive({ engine: switchingEngine(4), io: testIo() })
    await requestPosition(6)
    livePlayer.goto(6)
    const out = html()
    const svg = svgOf(out, 'lv-band-phi_V')
    expect(svg).toContain('data-testid="lv-band-phi_V-area-exact"')
    const hatched = tagOf(svg, 'lv-band-phi_V-area-gibbs')
    expect(attr(hatched, 'fill')).toBe('url(#lv-hatch-phi_V)')
    expect(attr(tagOf(svg, 'lv-band-phi_V-area-exact'), 'fill')).toBeNull()
    expect(svg).toContain('<pattern id="lv-hatch-phi_V"')
    expect(svg).toContain('data-testid="lv-band-phi_V-switch"')
    expect(svgTexts(svg)).toContain(fr['live.switch.mark'])
    // Les deux lignes de moyenne se touchent : la seconde commence ou la premiere s'arrete.
    const first = attr(tagOf(svg, 'lv-band-phi_V-mean-exact'), 'd')!
    const second = attr(tagOf(svg, 'lv-band-phi_V-mean-gibbs'), 'd')!
    expect(second.slice(1, second.indexOf('L'))).toBe(first.slice(first.lastIndexOf('L') + 1))
    expect(out).toContain(fr['live.legend.band.exact'])
    expect(out).toContain(fr['live.legend.band.gibbs'])
  })

  it('avant toute bascule, la legende ne parle pas de bande approchee', () => {
    const out = html()
    expect(out).toContain(fr['live.legend.band.exact'])
    expect(out).not.toContain(fr['live.legend.band.gibbs'])
    expect(out).not.toContain('-switch"')
  })

  it('titre et alternative : l\'alternative nomme le parametre, le niveau et la fin de l\'axe', () => {
    const out = html()
    expect(out).toContain(fr['live.band.title'])
    expect(textOf(out)).toContain(fr['live.band.alt'].replace('{param}', 'θV').replace('{level}', LEVEL).replace('{max}', '25'))
    const svg = svgOf(out, 'lv-band-theta_V')
    const ids = attr(svg.slice(0, svg.indexOf('>') + 1), 'aria-labelledby')!.split(' ')
    for (const labelled of ids) expect(out).toContain(`id="${labelled}"`)
  })
})

describe('table repliable de la bande : l\'equivalent accessible, un nombre = un PosteriorNumber (D-10)', () => {
  it('repliee par defaut : le bouton a aria-expanded="false" et la table n\'est pas dans le DOM', () => {
    const out = html()
    for (const id of PARAM_IDS) {
      const toggle = tagOf(out, `lv-band-table-toggle-${id}`)
      expect(attr(toggle, 'aria-expanded')).toBe('false')
      expect(attr(toggle, 'aria-controls')).toBe(`lv-band-table-${id}`)
      expect(out).not.toContain(`data-testid="lv-band-table-${id}"`)
    }
    expect(out).toContain(fr['live.band.table.show'])
    expect(out).not.toContain(fr['live.band.table.hide'])
  })

  async function openCard(upTo: number, engine?: PosteriorEngine): Promise<string> {
    resetLive({ engine, io: testIo() })
    await requestPosition(upTo)
    livePlayer.goto(upTo)
    const series = bandSeries('theta_V', upTo)
    return render(ParamCard, { props: { param: 'theta_V', result: posteriorAtPosition(upTo), series, tableOpen: true } }).body
  }

  it('depliee : une ligne par main de 0 a la position, la main affichee marquee, region defilante avec legende', async () => {
    const out = await openCard(6, switchingEngine(4))
    const toggle = tagOf(out, 'lv-band-table-toggle-theta_V')
    expect(attr(toggle, 'aria-expanded')).toBe('true')
    expect(out).toContain(fr['live.band.table.hide'])
    const table = out.slice(out.indexOf('data-testid="lv-band-table-theta_V"'))
    expect(textOf(table.slice(table.indexOf('<caption'), table.indexOf('</caption>')))).toBe(
      fr['live.band.table.caption'].replace('{param}', 'θV'),
    )
    for (const key of ['live.col.hand', 'live.col.method', 'live.col.mean', 'live.col.lo', 'live.col.hi', 'live.col.width'] as const) {
      expect(table).toContain(`>${fr[key]}</th>`)
    }
    expect(countOf(table, /data-testid="lv-band-row-theta_V-\d+"/g)).toBe(7)
    expect(attr(tagOf(table, 'lv-band-row-theta_V-6'), 'aria-current')).toBe('step')
    expect(attr(tagOf(table, 'lv-band-row-theta_V-5'), 'aria-current')).toBeNull()
  })

  it('chaque nombre porte sa methode : exact avant la bascule, Gibbs apres, et le flottant n\'est jamais sans marque', async () => {
    const out = await openCard(6, switchingEngine(4))
    const rows = out.slice(out.indexOf('<tbody'))
    expect(unmarkedFloats(out)).toEqual([])
    const exact = rows.slice(rows.indexOf('data-testid="lv-band-row-theta_V-3"'), rows.indexOf('data-testid="lv-band-row-theta_V-4"'))
    const approx = rows.slice(rows.indexOf('data-testid="lv-band-row-theta_V-4"'), rows.indexOf('data-testid="lv-band-row-theta_V-5"'))
    expect(countOf(exact, /data-source="posterior" data-method="exact"/g)).toBe(4)
    expect(countOf(approx, /data-source="posterior" data-method="gibbs"/g)).toBe(4)
    // La colonne de methode est la marque compacte (icone + mot masque), pas un mot ecrit en clair.
    expect(countOf(exact, /data-compact="true"/g)).toBe(5)
    expect(approx).toContain('data-method="gibbs" data-compact="true"')
  })

  it('les lignes de la table sont celles de la bande : les memes nombres du moteur', async () => {
    const out = await openCard(5)
    for (const p of bandSeries('theta_V', 5)) {
      const row = out.slice(out.indexOf(`data-testid="lv-band-row-theta_V-${p.k}"`))
      expect(row).toContain(`data-value="${String(p.mean)}"`)
      expect(row).toContain(`data-value="${String(p.width)}"`)
    }
  })
})

describe('annonce de la bascule exact -> Gibbs : une seule fois par graine et prior (LIVE-04)', () => {
  const SWITCH = 7
  const announce = (): string => fr['live.switch.announce'].replace('{k}', String(SWITCH))

  it('avancer de 5 a 9 franchit la bascule : une annonce ; revenir a 5 puis aller a 9 n\'en ajoute pas', async () => {
    resetLive({ engine: switchingEngine(SWITCH), io: testIo() })
    livePlayer.goto(5)
    await requestPosition(5)
    expect(livePlayer.step).toBe(5)
    noteShownPosition(livePlayer.step)
    expect(liveStatus.text).not.toBe(announce())

    livePlayer.goto(9)
    await requestPosition(9)
    expect(livePlayer.step).toBe(9)
    expect(liveStatus.text).toBe(announce())

    // On vide la zone : revenir puis repartir ne la remplit plus.
    announceLive('')
    livePlayer.goto(5)
    noteShownPosition(livePlayer.step)
    livePlayer.goto(9)
    noteShownPosition(livePlayer.step)
    expect(liveStatus.text).toBe('')
  })

  it('un saut qui arrive avant la bascule n\'annonce rien, meme si des mains plus loin sont calculees', async () => {
    resetLive({ engine: switchingEngine(SWITCH), io: testIo() })
    await requestPosition(12)
    livePlayer.goto(5)
    noteShownPosition(livePlayer.step)
    expect(liveStatus.text).not.toBe(announce())
    expect(switchPosition()).toBe(SWITCH)
  })

  it('changer de prior permet une nouvelle annonce ; l\'annonce nomme la premiere main approchee', async () => {
    resetLive({ engine: switchingEngine(SWITCH), io: testIo() })
    livePlayer.goto(9)
    await requestPosition(9)
    expect(liveStatus.text).toBe(announce())
    setLivePrior('flat')
    expect(liveStatus.text).not.toBe(announce())
    livePlayer.goto(9)
    await requestPosition(9)
    expect(liveStatus.text).toBe(announce())
  })

  it('en anglais, le texte de l\'autre dictionnaire', async () => {
    setLocale('en')
    resetLive({ engine: switchingEngine(SWITCH), io: testIo() })
    livePlayer.goto(9)
    await requestPosition(9)
    expect(liveStatus.text).toBe(en['live.switch.announce'].replace('{k}', String(SWITCH)))
  })
})

describe('gardes de source : rien n\'est formate ni calcule dans les composants du tableau de bord', () => {
  const read = (name: string): string => readFileSync(fileURLToPath(new URL(`../src/ui/${name}`, import.meta.url)), 'utf8')

  it('MethodPanel ne formate aucun flottant (le seuil vient du store, le R-hat est un PosteriorNumber)', () => {
    const source = read('MethodPanel.svelte')
    expect(source).not.toContain('formatFloat')
    expect(source).toContain('-method-panel')
    expect(source).toContain("testidPrefix = 'lv'")
    expect(source).toContain('diagThresholdText')
  })

  it('aucun composant du tableau de bord n\'utilise Flt, et la densite ne lit aucun noyau', () => {
    for (const name of ['MethodPanel.svelte', 'PosteriorBoard.svelte', 'ParamCard.svelte', 'PosteriorDensity.svelte']) {
      expect(read(name), name).not.toContain('<Flt')
    }
    expect(read('PosteriorDensity.svelte')).not.toMatch(/kernel|noyau\(|gaussian/i)
  })
})
