import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'svelte/server'
import { AGENT_IDS } from '../src/core/agents/constants'
import { handAxisMax } from '../src/core/posterior/constants'
import { stageTwoScripts } from '../src/core/posterior/session'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { agentGainSeries, agents, agentsReady, exploreCount, learnerRegretSeries, regretSeries, resetAgents, setCursor, toggleSeries } from '../src/state/agents.svelte'
import type { BatchIo } from '../src/state/batches'
import { live, resetLive, revealLive } from '../src/state/live.svelte'
import { decide, gainSeries, nextHand, play, resetLivePlay } from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { integerTicks, niceTicks, tickLabel } from '../src/ui/charts/scale'
import Agents from '../src/ui/Agents.svelte'
import { formatCount } from '../src/ui/format'
import { unmarkedFloats } from './live-marks'

// Rendu serveur de #agents-gain (plan 05-11, LIVE-09, D-06 amende, D-07) : la table gain et regret a la main du curseur, votre regret
// cumule, puis (taches 2 et 3) les deux courbes et leurs series cochables. Rien de ce qui depend du vrai J1 n'existe avant la
// revelation. La partie est a scripts explicites et le store des agents a executeur synchrone : tout est determine par la graine.

// Les cinq agents (VOI compris) jouent de vraies mains : sous la charge des autres fichiers de test, 5 s ne suffisent pas (lecon de 05-07).
vi.setConfig({ testTimeout: 60_000 })

const html = (): string => render(Agents).body

type IoFactory = (isCancelled: () => boolean, onProgress: (done: number, total: number) => void) => BatchIo
const syncIo: IoFactory = (isCancelled, onProgress) => {
  let ticks = 0
  return { now: () => (ticks += 1), yieldToUi: () => Promise.resolve(), isCancelled, onProgress }
}

beforeEach(() => {
  resetLive()
  resetLivePlay()
  resetAgents()
  setLocale('fr')
})
afterEach(() => {
  resetLive()
  resetLivePlay()
  resetAgents()
  setLocale('fr')
})

function freshGame(): void {
  resetLive()
  resetLivePlay({ scripts: stageTwoScripts(live.seed, 40), schedule: (task) => task() })
  resetAgents({ io: syncIo })
}

/** L'apprenant joue `n` mains (premiere action legale, puis seconde, en alternance) et les agents les rattrapent. */
async function playAndFlush(n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    decide(play.current!.legal[i % 2]!)
    nextHand()
  }
  await agentsReady()
}

/** Balisage de #agents-gain (de sa balise ouvrante a la sous-section suivante). */
function gainSection(markup: string): string {
  const start = markup.indexOf('id="agents-gain"')
  return markup.slice(start, markup.indexOf('id="agents-moyenne"', start))
}

/** Balisage de la table `ag-table` (de `<table` a `</table>`). */
function tableOf(markup: string): string {
  const start = markup.indexOf('data-testid="ag-table"')
  if (start === -1) throw new Error('ag-table absente')
  return markup.slice(markup.lastIndexOf('<table', start), markup.indexOf('</table>', start) + '</table>'.length)
}

/** Balisage de la ligne `ag-row-{id}`. */
function rowOf(markup: string, id: string): string {
  const start = markup.indexOf(`data-testid="ag-row-${id}"`)
  if (start === -1) throw new Error(`ligne ${id} absente`)
  return markup.slice(markup.lastIndexOf('<tr', start), markup.indexOf('</tr>', start) + '</tr>'.length)
}

const attrOf = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null

/** Ouverture de la balise portant ce `data-testid`. */
function tagOf(markup: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  return found[0]
}

const valueOf = (markup: string, testid: string): number => Number(attrOf(tagOf(markup, testid), 'data-value'))

describe('#agents-gain avant « Reveler J1 » : seulement la revelation et son indication (D-06 amende, T-05-27)', () => {
  it('aucun data-source="oracle", aucune table, aucune valeur focale ni courbe, sur toute la page', async () => {
    freshGame()
    await playAndFlush(5)
    expect(live.revealed).toBe(false)
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const out = html()
      expect(out, lang).not.toContain('data-source="oracle"')
      for (const hook of ['ag-table', 'ag-regret-you', 'ag-scrub-gain', 'ag-row-', 'ag-cell-', 'ag-curve-', 'ag-series']) {
        expect(out, `${lang} ${hook}`).not.toContain(hook)
      }
      const gain = gainSection(out)
      expect(gain).toContain((lang === 'fr' ? fr : en)['agents.reveal.hint'])
      expect(gain).not.toContain('data-value')
    }
  })
})

describe('#agents-gain apres « Reveler J1 » : la table a la main du curseur (LIVE-09, LIVE-08)', () => {
  it('six lignes dans l\'ordre fixe, « Vous » en premier, sans tri', async () => {
    freshGame()
    await playAndFlush(8)
    revealLive()
    const out = html()
    const ids = [...tableOf(out).matchAll(/data-testid="ag-row-([a-z]+)"/g)].map((m) => m[1])
    expect(ids).toEqual(['you', ...AGENT_IDS])
    expect(out).toContain(fr['agents.col.agent'])
    for (const key of ['agents.col.gain', 'agents.col.regret', 'agents.col.explore'] as const) expect(tableOf(out)).toContain(fr[key])
  })

  it('l\'ordre ne depend ni du gain ni du regret : meme ordre sur plusieurs mains du curseur', async () => {
    freshGame()
    await playAndFlush(12)
    revealLive()
    for (const k of [1, 4, 8, 12]) {
      setCursor(k)
      const ids = [...tableOf(html()).matchAll(/data-testid="ag-row-([a-z]+)"/g)].map((m) => m[1])
      expect(ids, `main ${k}`).toEqual(['you', ...AGENT_IDS])
    }
  })

  it('en-tetes de colonne scope="col", noms de ligne scope="row", la table dans une region defilante focalisable', async () => {
    freshGame()
    await playAndFlush(3)
    revealLive()
    const out = html()
    const table = tableOf(out)
    expect(table.match(/<th scope="col"/g)).toHaveLength(4)
    expect(table.match(/<th scope="row"/g)).toHaveLength(6)
    const region = out.slice(out.lastIndexOf('<div', out.indexOf('data-testid="ag-table"')), out.indexOf('data-testid="ag-table"'))
    expect(region).toMatch(/role="region"/)
    expect(region).toMatch(/tabindex="0"/)
    expect(table).toContain(fr['agents.table.caption'].replace('{k}', '3'))
  })

  it('le gain de chaque ligne est le cumul entier a la main du curseur, lu dans les series du store', async () => {
    freshGame()
    await playAndFlush(10)
    revealLive()
    for (const k of [1, 5, 10]) {
      setCursor(k)
      const table = tableOf(html())
      expect(valueOf(rowOf(table, 'you'), 'ag-cell-you-gain'), `vous ${k}`).toBe(gainSeries().you[k - 1])
      for (const agent of AGENT_IDS) {
        const gain = valueOf(rowOf(table, agent), `ag-cell-${agent}-gain`)
        expect(Number.isInteger(gain), `${agent} ${k}`).toBe(true)
        expect(gain, `${agent} ${k}`).toBe(agentGainSeries(agent)![k - 1])
      }
    }
  })

  it('les regrets sont >= 0, croissants au sens large d\'une main a l\'autre, et egaux a ceux du store', async () => {
    freshGame()
    await playAndFlush(15)
    revealLive()
    const previous: Record<string, number> = {}
    for (let k = 1; k <= 15; k++) {
      setCursor(k)
      const table = tableOf(html())
      for (const id of ['you', ...AGENT_IDS]) {
        const regret = valueOf(rowOf(table, id), `ag-cell-${id}-regret`)
        expect(regret, `${id} ${k}`).toBeGreaterThanOrEqual(0)
        expect(regret, `${id} ${k}`).toBeGreaterThanOrEqual(previous[id] ?? 0)
        const series = id === 'you' ? learnerRegretSeries()! : regretSeries(id as (typeof AGENT_IDS)[number])!
        expect(regret, `${id} ${k}`).toBe(series[k - 1])
        previous[id] = regret
      }
    }
  })

  it('chaque regret est un OracleNumber : data-source="oracle" et le badge agents.regret.kind, jamais une methode', async () => {
    freshGame()
    await playAndFlush(6)
    revealLive()
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const out = html()
      // Six lignes de la table et la valeur focale : sept nombres, chacun suivi de son badge avant le nombre suivant.
      const parts = out.split('data-source="oracle"')
      expect(parts.length - 1, lang).toBe(7)
      for (const after of parts.slice(1)) {
        const own = after.slice(0, after.indexOf('class="kind'))
        expect(own, lang).not.toContain('data-method')
        const badge = after.slice(after.indexOf('class="kind'), after.indexOf('</span>', after.indexOf('class="kind')))
        expect(badge, lang).toContain((lang === 'fr' ? fr : en)['agents.regret.kind'])
      }
      expect(out, lang).not.toContain('NaN')
    }
  })

  it('les coups d\'exploration : un effectif pour epsilon, Thompson et VOI, « — » pour vous et les deux gloutons', async () => {
    freshGame()
    await playAndFlush(20)
    revealLive()
    setCursor(20)
    const table = tableOf(html())
    for (const id of ['you', 'plugin', 'bayes']) {
      const cell = /<td[^>]*data-testid="ag-cell-[a-z]+-explore"[^>]*>([\s\S]*?)<\/td>/.exec(rowOf(table, id))![1]!
      expect(cell.replace(/<!--.*?-->/g, '').trim(), id).toBe('—')
      expect(rowOf(table, id), id).not.toMatch(/ag-cell-[a-z]+-explore"[^>]*data-value/)
    }
    for (const id of ['eps', 'ts', 'voi'] as const) {
      expect(valueOf(rowOf(table, id), `ag-cell-${id}-explore`), id).toBe(exploreCount(id, 20))
    }
  })

  it('le nom du VOI porte son horizon', async () => {
    freshGame()
    await playAndFlush(2)
    revealLive()
    const row = rowOf(tableOf(html()), 'voi')
    expect(row).toContain(fr['agents.a.voi.short.h'].replace('{h}', formatCount(agents.horizon, 'fr')))
  })

  it('la note du regret et la nature du nombre sont dites sous la table', async () => {
    freshGame()
    await playAndFlush(2)
    revealLive()
    const out = html()
    expect(out).toContain(fr['agents.regret.def'])
    expect(out).toContain(fr['agents.regret.kind.note'])
  })

  it('aucun flottant sans marque : les regrets portent data-source="oracle"', async () => {
    freshGame()
    await playAndFlush(4)
    revealLive()
    expect(unmarkedFloats(gainSection(html()))).toEqual([])
  })
})

describe('votre regret cumule : valeur focale ag-regret-you (D-06 amende)', () => {
  it('apres la revelation, role="status", aria-live="polite", egale au regret cumule du store a la main du curseur', async () => {
    freshGame()
    await playAndFlush(9)
    revealLive()
    for (const k of [1, 4, 9]) {
      setCursor(k)
      const out = html()
      const focal = tagOf(out, 'ag-regret-you')
      expect(focal).toContain('role="status"')
      expect(focal).toContain('aria-live="polite"')
      expect(out).toContain(fr['agents.regret.you'])
      expect(valueOf(out, 'ag-regret-you-value'), `main ${k}`).toBe(learnerRegretSeries()![k - 1])
    }
  })

  it('la valeur focale est la meme que la cellule « Vous » de la table', async () => {
    freshGame()
    await playAndFlush(7)
    revealLive()
    setCursor(5)
    const out = html()
    expect(valueOf(out, 'ag-regret-you-value')).toBe(valueOf(rowOf(tableOf(out), 'you'), 'ag-cell-you-regret'))
  })

  it('sans carte coloree : aucune couleur de signe dans la section', async () => {
    freshGame()
    await playAndFlush(3)
    revealLive()
    expect(gainSection(html())).not.toMatch(/green|red\b|vert|rouge|--success|--danger/i)
  })
})

describe('le curseur de la table est celui du reste de la section (LIVE-09)', () => {
  it('ag-scrub-gain apres la revelation et avec une main calculee, jamais avant', async () => {
    freshGame()
    await playAndFlush(4)
    expect(html()).not.toContain('ag-scrub-gain')
    revealLive()
    const out = html()
    expect(out).toContain('data-testid="ag-scrub-gain"')
    expect(out.split('data-testid="ag-scrub-gain"').length - 1).toBe(1)
    expect(attrOf(tagOf(out, 'ag-scrub-gain'), 'max')).toBe(String(agents.computed))
  })

  it('la table suit le curseur : data-hand = la main montree, titre de la table avec {k}', async () => {
    freshGame()
    await playAndFlush(6)
    revealLive()
    setCursor(3)
    const out = html()
    expect(attrOf(tagOf(out, 'ag-table'), 'data-hand')).toBe('3')
    expect(tableOf(out)).toContain(fr['agents.table.caption'].replace('{k}', '3'))
  })

  it('sans main jouee apres la revelation : agents.cursor.none et ni table ni valeur focale', () => {
    freshGame()
    revealLive()
    const out = html()
    expect(out).toContain('data-testid="ag-gain-none"')
    expect(out).not.toContain('data-testid="ag-table"')
    expect(out).not.toContain('data-testid="ag-regret-you"')
  })
})

// ---- Tache 2 : courbes de gain et de regret cumules, sept series distinguables sans couleur ----

/** Balisage du <svg> de ce data-testid (de son ouverture a sa fermeture). */
function svgOf(markup: string, testid: string): string {
  const start = markup.search(new RegExp(`<svg\\b[^>]*data-testid="${testid}"`))
  if (start < 0) throw new Error(`svg data-testid="${testid}" absent du rendu`)
  return markup.slice(start, markup.indexOf('</svg>', start) + '</svg>'.length)
}

const textOf = (fragment: string): string =>
  fragment
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim()

const svgTexts = (markup: string, testid: string): string[] => [...svgOf(markup, testid).matchAll(/<text\b[^>]*>(.*?)<\/text>/gs)].map((m) => textOf(m[1]!))

/** Nombre de points du trait de ce data-testid. */
function pointsOf(markup: string, testid: string): number {
  const points = attrOf(tagOf(markup, testid), 'points') ?? ''
  return points === '' ? 0 : points.trim().split(/\s+/).length
}

const SHAPE_OF = { you: 'disc', plugin: 'square', bayes: 'triangle', eps: 'cross', ts: 'plus', voi: 'ring', oracle: 'diamond' } as const

describe('charts/Marker.svelte : trois formes de plus, les quatre existantes inchangees (plan 05-11)', () => {
  it('rend cross, plus et ring, masquees aux technologies d\'assistance, faites de traits et d\'un cercle creux', async () => {
    const Marker = (await import('../src/ui/charts/Marker.svelte')).default
    const out = (shape: 'cross' | 'plus' | 'ring'): string => render(Marker, { props: { shape, x: 10, y: 20 } }).body
    for (const shape of ['cross', 'plus', 'ring'] as const) {
      expect(out(shape), shape).toContain(`data-shape="${shape}"`)
      expect(out(shape), shape).toContain('aria-hidden="true"')
    }
    expect((out('cross').match(/<line\b/g) ?? []).length).toBe(2)
    expect((out('plus').match(/<line\b/g) ?? []).length).toBe(2)
    expect(out('ring')).toMatch(/<circle\b/)
  })

  it('les quatre formes existantes gardent leur geometrie', async () => {
    const Marker = (await import('../src/ui/charts/Marker.svelte')).default
    const out = (shape: 'diamond' | 'square' | 'disc' | 'triangle'): string => render(Marker, { props: { shape, x: 10, y: 20 } }).body
    expect(out('diamond')).toMatch(/<polygon\b/)
    expect(out('triangle')).toMatch(/<polygon\b/)
    expect(out('square')).toMatch(/<rect\b/)
    expect(out('disc')).toContain('r="4"')
  })
})

describe('AgentCurve : deux graphiques apres la revelation, jamais avant (LIVE-09, D-07)', () => {
  it('ag-curve-gain et ag-curve-regret : <svg viewBox="0 0 360 264" role="img"> nommes par un titre et un alt', async () => {
    freshGame()
    await playAndFlush(10)
    revealLive()
    const out = html()
    for (const metric of ['gain', 'regret'] as const) {
      const tag = tagOf(out, `ag-curve-${metric}`)
      expect(tag, metric).toMatch(/^<svg\b/)
      expect(attrOf(tag, 'viewBox'), metric).toBe('0 0 360 264')
      expect(attrOf(tag, 'role'), metric).toBe('img')
      const labelled = attrOf(tag, 'aria-labelledby')!.split(' ')
      expect(labelled, metric).toHaveLength(2)
      for (const id of labelled) expect(out, `${metric} ${id}`).toContain(`id="${id}"`)
    }
    expect(out).toContain(fr['agents.regret.title'])
  })

  it('l\'alt dit le nombre de mains et les series tracees (gain et regret)', async () => {
    freshGame()
    await playAndFlush(10)
    revealLive()
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const dict = lang === 'fr' ? fr : en
      const markup = html()
      const alt = (metric: string): string => textOf(new RegExp(`<p class="visually-hidden[^"]*" id="ag-curve-${metric}-alt">([\\s\\S]*?)</p>`).exec(markup)![1]!)
      const norm = (s: string): string => s.replace(/\s+/g, ' ')
      expect(alt('gain'), lang).toContain(norm(dict['agents.gain.alt'].replace('{n}', '10')))
      expect(alt('regret'), lang).toContain(norm(dict['agents.regret.alt'].replace('{n}', '10')))
      for (const name of [dict['live.gain.you'], dict['agents.a.plugin.short'], dict['agents.a.bayes.short'], dict['agents.a.eps.short'], dict['agents.a.ts.short']]) {
        expect(alt('gain'), `${lang} ${name}`).toContain(name)
      }
      expect(alt('gain'), lang).not.toContain(dict['agents.series.oracle'])
      expect(markup, lang).not.toContain('NaN')
    }
  })

  it('le gain trace vous et les cinq agents, jamais l\'oracle (decoche par defaut), un point par main', async () => {
    freshGame()
    await playAndFlush(12)
    revealLive()
    const out = html()
    for (const id of ['you', ...AGENT_IDS]) {
      expect(tagOf(out, `ag-curve-gain-line-${id}`), id).toMatch(/^<polyline\b/)
      expect(pointsOf(out, `ag-curve-gain-line-${id}`), id).toBe(12)
      expect(pointsOf(out, `ag-curve-regret-line-${id}`), id).toBe(12)
    }
    expect(out).not.toContain('ag-curve-gain-line-oracle')
    expect(out).not.toContain('ag-curve-regret-line-oracle')
  })

  it('chaque serie a son trait et sa marque : epaisseur, tirets et forme du tableau de 05-UI-SPEC', async () => {
    freshGame()
    await playAndFlush(12)
    revealLive()
    const out = html()
    const want: Record<string, { width: string; dash: string | null }> = {
      you: { width: '3', dash: null },
      plugin: { width: '2', dash: null },
      bayes: { width: '2', dash: '12 4' },
      eps: { width: '2', dash: '2 4' },
      ts: { width: '2', dash: '10 4 2 4' },
      voi: { width: '2', dash: '20 6' },
    }
    for (const metric of ['gain', 'regret'] as const) {
      const shapes = new Set<string>()
      for (const [id, spec] of Object.entries(want)) {
        const tag = tagOf(out, `ag-curve-${metric}-line-${id}`)
        expect(attrOf(tag, 'stroke-width'), `${metric} ${id}`).toBe(spec.width)
        expect(attrOf(tag, 'stroke-dasharray'), `${metric} ${id}`).toBe(spec.dash)
        const group = out.slice(out.indexOf(`data-testid="ag-curve-${metric}-marks-${id}"`))
        const shape = /data-shape="([a-z]+)"/.exec(group.slice(0, 700))![1]!
        expect(shape, `${metric} ${id}`).toBe(SHAPE_OF[id as keyof typeof SHAPE_OF])
        shapes.add(shape)
      }
      expect(shapes.size, metric).toBe(6)
    }
  })

  it('une marque toutes les N/10 mains et a la derniere', async () => {
    freshGame()
    await playAndFlush(20)
    revealLive()
    const out = html()
    const from = out.indexOf('data-testid="ag-curve-gain-marks-you"')
    // « Vous » est trace en dernier (au-dessus) : son groupe va jusqu'aux etiquettes directes.
    const block = out.slice(from, out.indexOf('data-testid="ag-curve-gain-label-', from))
    // N = 20 : une marque toutes les 2 mains, soit les mains 2, 4, ..., 20 (la main 0 n'est pas une main).
    expect((block.match(/data-shape="disc"/g) ?? []).length).toBe(10)
  })

  it('une etiquette directe par serie tracee, chaque nom une seule fois dans le SVG du gain', async () => {
    freshGame()
    await playAndFlush(12)
    revealLive()
    const texts = svgTexts(html(), 'ag-curve-gain').join('|')
    const names = [fr['live.gain.you'], fr['agents.a.plugin.short'], fr['agents.a.bayes.short'], fr['agents.a.eps.short'], fr['agents.a.ts.short']]
    for (const name of names) expect(texts.split(name).length - 1, name).toBe(1)
    expect(texts).toContain(fr['agents.a.voi.short.h'].replace('{h}', '50'))
  })

  it('le graphique de regret a sa ligne de zero, etiquetee agents.oracle.label, et la note du zero dessous', async () => {
    freshGame()
    await playAndFlush(10)
    revealLive()
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const dict = lang === 'fr' ? fr : en
      const out = html()
      expect(out, lang).toContain('data-testid="ag-curve-regret-zero"')
      expect(svgTexts(out, 'ag-curve-regret'), lang).toContain(dict['agents.oracle.label'])
      expect(out, lang).toContain(dict['agents.oracle.zero'])
      expect(svgTexts(out, 'ag-curve-gain'), lang).not.toContain(dict['agents.oracle.label'])
    }
  })

  it('aucun <text> du SVG n\'ecrit une donnee : un nom, le mot du curseur, le zero de l\'oracle ou une graduation', async () => {
    freshGame()
    await playAndFlush(14)
    revealLive()
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const dict = lang === 'fr' ? fr : en
      const out = html()
      const norm = (s: string): string => s.replace(/\s+/g, ' ')
      const bounds = (values: number[], zeroBased: boolean): [number, number] => {
        let lo = 0
        let hi = 0
        for (const v of values) {
          lo = Math.min(lo, v)
          hi = Math.max(hi, v)
        }
        if (hi > lo) return [lo, hi]
        return zeroBased ? [0, 1] : [-1, 1]
      }
      const gainValues = [...gainSeries().you, ...AGENT_IDS.flatMap((a) => agentGainSeries(a)!)]
      const regretValues = [...learnerRegretSeries()!, ...AGENT_IDS.flatMap((a) => regretSeries(a)!)]
      const names = [dict['live.gain.you'], dict['agents.a.plugin.short'], dict['agents.a.bayes.short'], dict['agents.a.eps.short'], dict['agents.a.ts.short'], dict['agents.a.voi.short.h'].replace('{h}', '50')]
      for (const [metric, values, zeroBased] of [['gain', gainValues, false], ['regret', regretValues, true]] as const) {
        const [lo, hi] = bounds(values, zeroBased)
        const ticks = new Set<string>([...integerTicks(handAxisMax(14), 4), ...niceTicks(lo, hi)].map((v) => norm(tickLabel(v, lang))))
        for (const text of svgTexts(out, `ag-curve-${metric}`).map(norm)) {
          const isName = text.split(', ').every((part) => names.includes(part))
          const ok = isName || ticks.has(text) || text === norm(dict['agents.cursor.label']) || text === norm(dict['agents.oracle.label'])
          expect(ok, `${lang} ${metric} : « ${text} »`).toBe(true)
        }
      }
    }
  })

  it('l\'axe des mains suit handAxisMax et le curseur est a la main montree', async () => {
    freshGame()
    await playAndFlush(30)
    revealLive()
    setCursor(7)
    const out = html()
    for (const metric of ['gain', 'regret'] as const) {
      const tag = tagOf(out, `ag-curve-${metric}`)
      expect(attrOf(tag, 'data-axis-max'), metric).toBe(String(handAxisMax(30)))
      expect(attrOf(tag, 'data-hand'), metric).toBe('7')
      expect(out).toContain(`data-testid="ag-curve-${metric}-cursor"`)
    }
  })

  it('la legende HTML : un pictogramme (la meme marque) et le mot du style par serie tracee', async () => {
    freshGame()
    await playAndFlush(6)
    revealLive()
    const out = html()
    for (const metric of ['gain', 'regret'] as const) {
      for (const id of ['you', ...AGENT_IDS] as const) {
        const item = out.slice(out.indexOf(`data-testid="ag-curve-${metric}-legend-${id}"`))
        const li = item.slice(0, item.indexOf('</li>'))
        expect(li, `${metric} ${id}`).toContain(`data-shape="${SHAPE_OF[id]}"`)
        expect(li, `${metric} ${id}`).toContain(id === 'you' ? fr['live.style.you'] : fr[`agents.style.${id}`])
      }
    }
  })

  it('aucune couleur d\'etat dans le composant, l\'accent n\'y marque que le curseur, le trace est borne par envelope', async () => {
    const { readFileSync } = await import('node:fs')
    const code = readFileSync(new URL('../src/ui/AgentCurve.svelte', import.meta.url), 'utf8')
    expect(code).not.toMatch(/green|\bred\b|vert|rouge|--success|--danger|--destructive/i)
    expect(code).toContain('envelope(')
    expect(code).toContain('var(--accent)')
  })
})

// ---- Tache 3 : series cochables, oracle en option apres la revelation ----

/** Balisage du fieldset `ag-series`. */
function seriesBlock(markup: string): string {
  const start = markup.indexOf('data-testid="ag-series"')
  if (start === -1) throw new Error('ag-series absent')
  return markup.slice(markup.lastIndexOf('<fieldset', start), markup.indexOf('</fieldset>', start) + '</fieldset>'.length)
}

/** Ouverture de la case `ag-series-{id}` (une balise <input>). */
const checkbox = (markup: string, id: string): string => tagOf(seriesBlock(markup), `ag-series-${id}`)

/** Balisage d'un graphique (son bloc `ag-curve-{metric}-block` jusqu'au suivant ou a la fin de la sous-section). */
function curveBlock(markup: string, metric: 'gain' | 'regret'): string {
  const section = gainSection(markup)
  const start = section.indexOf(`data-testid="ag-curve-${metric}-block"`)
  if (start === -1) throw new Error(`bloc ${metric} absent`)
  const next = metric === 'gain' ? section.indexOf('data-testid="ag-curve-regret-block"', start) : section.indexOf('data-testid="ag-regret-you"', start)
  return section.slice(start, next === -1 ? undefined : next)
}

describe('SeriesToggles : cases des series, oracle en option apres la revelation (LIVE-09)', () => {
  it('ag-series est un fieldset nomme par agents.series.group, une case par serie, toutes cochees sauf l\'oracle', async () => {
    freshGame()
    await playAndFlush(6)
    revealLive()
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const dict = lang === 'fr' ? fr : en
      const out = html()
      const block = seriesBlock(out)
      expect(block, lang).toMatch(/^<fieldset\b/)
      expect(textOf(block.slice(block.indexOf('<legend'), block.indexOf('</legend>'))), lang).toBe(textOf(dict['agents.series.group']))
      for (const id of ['you', ...AGENT_IDS]) {
        const box = checkbox(out, id)
        expect(box, `${lang} ${id}`).toContain('type="checkbox"')
        expect(box, `${lang} ${id}`).toMatch(/\schecked\b/)
      }
      expect(checkbox(out, 'oracle'), lang).toContain('type="checkbox"')
      expect(checkbox(out, 'oracle'), lang).not.toMatch(/\schecked\b/)
    }
  })

  it('chaque case est dans son <label> avec le meme pictogramme que la legende et le mot du style', async () => {
    freshGame()
    await playAndFlush(4)
    revealLive()
    const block = seriesBlock(html())
    for (const id of ['you', ...AGENT_IDS, 'oracle'] as const) {
      const at = block.indexOf(`data-testid="ag-series-${id}"`)
      const label = block.slice(block.lastIndexOf('<label', at), block.indexOf('</label>', at))
      expect(label, id).toContain(`data-shape="${SHAPE_OF[id]}"`)
      expect(label, id).toContain(id === 'you' ? fr['live.style.you'] : fr[`agents.style.${id}`])
    }
    expect(block).toContain(fr['agents.series.oracle'])
  })

  it('les cases font 44 px (--touch-min) et le composant n\'emploie aucune couleur d\'etat', async () => {
    const { readFileSync } = await import('node:fs')
    const code = readFileSync(new URL('../src/ui/SeriesToggles.svelte', import.meta.url), 'utf8')
    expect(code).toContain('--touch-min')
    expect(code).toContain('toggleSeries(')
    expect(code).not.toMatch(/green|\bred\b|vert|rouge|--success|--danger|--destructive/i)
  })

  it('l\'oracle n\'existe pas dans la liste avant la revelation (composant monte seul)', async () => {
    freshGame()
    await playAndFlush(3)
    const SeriesToggles = (await import('../src/ui/SeriesToggles.svelte')).default
    const before = render(SeriesToggles).body
    expect(before).not.toContain('ag-series-oracle')
    expect(before).toContain('data-testid="ag-series-you"')
    revealLive()
    expect(render(SeriesToggles).body).toContain('ag-series-oracle')
  })

  it('les cases sont au-dessus des graphiques, apres le curseur', async () => {
    freshGame()
    await playAndFlush(3)
    revealLive()
    const out = gainSection(html())
    const at = (needle: string): number => out.indexOf(needle)
    expect(at('data-testid="ag-scrub-gain"')).toBeLessThan(at('data-testid="ag-series"'))
    expect(at('data-testid="ag-series"')).toBeLessThan(at('data-testid="ag-curve-gain-block"'))
    expect(at('data-testid="ag-curve-gain-block"')).toBeLessThan(at('data-testid="ag-curve-regret-block"'))
  })

  it('decocher epsilon le retire des deux graphiques, de leurs etiquettes, de leur legende et de leur alt, jamais de la table', async () => {
    freshGame()
    await playAndFlush(10)
    revealLive()
    toggleSeries('eps')
    expect(agents.series.eps).toBe(false)
    const out = html()
    expect(checkbox(out, 'eps')).not.toMatch(/\schecked\b/)
    for (const metric of ['gain', 'regret'] as const) {
      const block = curveBlock(out, metric)
      expect(block, metric).not.toContain(`ag-curve-${metric}-line-eps`)
      expect(block, metric).not.toContain(`ag-curve-${metric}-marks-eps`)
      expect(block, metric).not.toContain(`ag-curve-${metric}-legend-eps`)
      expect(block, metric).not.toContain(fr['agents.a.eps.short'])
      expect(block, metric).toContain(`ag-curve-${metric}-line-plugin`)
    }
    // La table, elle, garde les six lignes.
    expect(tableOf(out)).toContain('data-testid="ag-row-eps"')
    expect(valueOf(rowOf(tableOf(out), 'eps'), 'ag-cell-eps-gain')).toBe(agentGainSeries('eps')![agents.computed - 1])
  })

  it('tout decocher : agents.series.none dans chaque graphique et aucun trace, les cases et la table restent', async () => {
    freshGame()
    await playAndFlush(6)
    revealLive()
    for (const id of ['you', ...AGENT_IDS] as const) toggleSeries(id)
    const out = html()
    for (const metric of ['gain', 'regret'] as const) {
      const block = curveBlock(out, metric)
      expect(block, metric).toContain(fr['agents.series.none'])
      expect(block, metric).not.toContain('<polyline')
      expect(block, metric).not.toContain('<svg')
    }
    expect(out).toContain('data-testid="ag-series"')
    expect(tableOf(out).match(/data-testid="ag-row-/g)).toHaveLength(6)
  })

  it('cocher l\'oracle ajoute son gain espere (losange) au graphique du gain, jamais a celui du regret', async () => {
    freshGame()
    await playAndFlush(8)
    revealLive()
    toggleSeries('oracle')
    const out = html()
    const gain = curveBlock(out, 'gain')
    expect(gain).toContain('data-testid="ag-curve-gain-line-oracle"')
    const marks = gain.slice(gain.indexOf('data-testid="ag-curve-gain-marks-oracle"'))
    expect(marks.slice(0, 600)).toContain('data-shape="diamond"')
    expect(pointsOf(out, 'ag-curve-gain-line-oracle')).toBe(8)
    expect(gain).toContain(fr['agents.series.oracle'])
    const regret = curveBlock(out, 'regret')
    expect(regret).not.toContain('line-oracle')
    expect(regret).not.toContain(fr['agents.series.oracle'])
  })

  it('l\'oracle oublie sa case apres une remise a zero : decoche par defaut', async () => {
    freshGame()
    await playAndFlush(2)
    revealLive()
    toggleSeries('oracle')
    expect(agents.series.oracle).toBe(true)
    resetAgents()
    expect(agents.series.oracle).toBe(false)
  })

  it('ag-scrub-gain et ag-scrub-why sont le meme etat : deplacer l\'un deplace l\'autre', async () => {
    freshGame()
    await playAndFlush(9)
    revealLive()
    setCursor(4)
    const out = html()
    expect(attrOf(tagOf(out, 'ag-scrub-gain'), 'value')).toBe('4')
    expect(attrOf(tagOf(out, 'ag-scrub-why'), 'value')).toBe('4')
    setCursor(7)
    const moved = html()
    expect(attrOf(tagOf(moved, 'ag-scrub-gain'), 'value')).toBe('7')
    expect(attrOf(tagOf(moved, 'ag-scrub-why'), 'value')).toBe('7')
    expect(attrOf(tagOf(moved, 'ag-table'), 'data-hand')).toBe('7')
    expect(attrOf(tagOf(moved, 'ag-curve-gain'), 'data-hand')).toBe('7')
  })
})
