import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'svelte/server'
import { AGENT_IDS } from '../src/core/agents/constants'
import { stageTwoScripts } from '../src/core/posterior/session'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { CREDIBLE_LEVEL } from '../src/core/posterior/constants'
import { agents, averageReady, cancelAverage, learnerRegretSeries, resetAgents, runAverage, setAvgMetric, type AgentStepFn } from '../src/state/agents.svelte'
import type { BatchIo } from '../src/state/batches'
import { live, resetLive, revealLive } from '../src/state/live.svelte'
import { decide, nextHand, play, resetLivePlay } from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'
import Agents from '../src/ui/Agents.svelte'
import { integerTicks, niceTicks, tickLabel } from '../src/ui/charts/scale'
import { formatLevel } from '../src/ui/format'
import { unmarkedFloats } from './live-marks'

// Rendu serveur de #agents-moyenne (plan 05-12, LIVE-09, D-08 a D-10, D-09 amende) : le panneau de lancement, la table de la moyenne et
// (taches suivantes) les petits multiples a deux bandes, la provenance et la peremption. La moyenne est une simulation sur des J1 tires de
// la loi de generation : elle ne depend pas du J1 de l'apprenant et se montre avant comme apres « Reveler J1 ». Un run reduit (2 J1,
// quelques mains) et un executeur synchrone : chaque main coute cinq posteriors Gibbs, la machine peut etre chargee.
vi.setConfig({ testTimeout: 120_000 })

type IoFactory = (isCancelled: () => boolean, onProgress: (done: number, total: number) => void) => BatchIo
const syncIo: IoFactory = (isCancelled, onProgress) => {
  let ticks = 0
  return { now: () => (ticks += 1), yieldToUi: () => Promise.resolve(), isCancelled, onProgress }
}

function fresh(avgJ1Count = 2): void {
  resetLive()
  resetLivePlay({ scripts: stageTwoScripts(live.seed, 40), schedule: (task) => task() })
  resetAgents({ io: syncIo, avgJ1Count })
  setLocale('fr')
}

beforeEach(() => fresh())
afterEach(() => {
  resetLive()
  resetLivePlay()
  resetAgents()
  setLocale('fr')
})

/** Joue `n` mains : la premiere action legale, puis la seconde, en alternance. */
function playHands(n: number): void {
  for (let i = 0; i < n; i++) {
    decide(play.current!.legal[i % 2]!)
    nextHand()
  }
}

/** Balisage de la page des agents. */
const html = (): string => render(Agents).body

/** Balisage de #agents-moyenne (de sa balise ouvrante a la fin de la section des agents). */
function avgSection(markup: string): string {
  const start = markup.indexOf('id="agents-moyenne"')
  if (start === -1) throw new Error('#agents-moyenne absente')
  const end = markup.indexOf('data-testid="ag-status"', start)
  return markup.slice(start, end === -1 ? undefined : end)
}

/** Premiere balise ouvrante portant ce `data-testid` ; `null` si absente. */
function tagOf(markup: string, testid: string): string | null {
  const at = markup.indexOf(`data-testid="${testid}"`)
  if (at === -1) return null
  return markup.slice(markup.lastIndexOf('<', at), markup.indexOf('>', at) + 1)
}

/** Balisage de la ligne `ag-avg-row-{id}`. */
function rowOf(markup: string, id: string): string {
  const start = markup.indexOf(`data-testid="ag-avg-row-${id}"`)
  if (start === -1) throw new Error(`ligne ${id} absente`)
  return markup.slice(markup.lastIndexOf('<tr', start), markup.indexOf('</tr>', start) + '</tr>'.length)
}

describe('#agents-moyenne : lancement', () => {
  it('sans main d\'etape 2 : ag-avg-run est aria-disabled, agents.avg.need le dit, ni table ni curseur', () => {
    const section = avgSection(html())
    const run = tagOf(section, 'ag-avg-run')!
    expect(run).toContain('aria-disabled="true"')
    expect(section).toContain(fr['agents.avg.need'])
    expect(section).not.toContain('data-testid="ag-avg-table"')
    expect(section).not.toContain('data-testid="ag-scrub-avg"')
    expect(section).not.toContain('data-testid="ag-avg-cancel"')
    // Le panneau est la, avec ses deux grandeurs ; la moyenne ne se lance pas seule.
    expect(tagOf(section, 'ag-avg-panel')).not.toBeNull()
    expect(tagOf(section, 'ag-avg-metric-gain')).not.toBeNull()
    expect(tagOf(section, 'ag-avg-metric-regret')).not.toBeNull()
    expect(agents.avg.status).toBe('idle')
  })

  it('avec des mains jouees, le bouton est actif (jamais disabled) et la moyenne ne part pas seule', () => {
    playHands(3)
    const section = avgSection(html())
    const run = tagOf(section, 'ag-avg-run')!
    expect(run).not.toContain('aria-disabled')
    expect(run).not.toMatch(/\sdisabled\b/)
    expect(section).not.toContain(fr['agents.avg.need'])
    expect(agents.avg.status).toBe('idle')
    expect(agents.avg.result).toBeNull()
  })

  it('en cours de calcul : aria-busy sur le panneau, progress determinee, bouton d\'arret, lancement desactive', () => {
    playHands(3)
    agents.avg = { ...agents.avg, status: 'running', done: 2, total: 6, setting: { n: 2, hands: 3, prior: 'spec', horizon: 50, position: live.position, played: 3 } }
    const section = avgSection(html())
    expect(tagOf(section, 'ag-avg-panel')).toContain('aria-busy="true"')
    const progress = tagOf(section, 'ag-avg-progress')!
    expect(progress).toContain('value="2"')
    expect(progress).toContain('max="6"')
    expect(tagOf(section, 'ag-avg-cancel')).not.toBeNull()
    expect(section).toContain(fr['est.rep.cancel'])
    expect(tagOf(section, 'ag-avg-run')).toContain('aria-disabled="true"')
    // J1 {k} sur {n} : les etapes se jouent J1 par J1, 3 mains chacun, donc 2 etapes faites = J1 1 sur 2.
    expect(section).toContain(fr['agents.avg.running'].replace('{k}', '1').replace('{n}', '2'))
    expect(section).not.toContain('data-testid="ag-avg-table"')
  })

  it('sans calcul, aucun aria-busy', () => {
    playHands(3)
    expect(tagOf(avgSection(html()), 'ag-avg-panel')).not.toContain('aria-busy')
  })
})

describe('#agents-moyenne : la table « par tirages » a la main du curseur', () => {
  it('apres trois mains et runAverage : cinq lignes dans l\'ordre fixe, sans tri, chaque nombre marque « par tirages »', async () => {
    playHands(3)
    expect(runAverage()).toBe(true)
    await averageReady()
    expect(agents.avg.status).toBe('done')
    const section = avgSection(html())
    expect(section).toContain(fr['agents.avg.done'].replace('{n}', '2'))
    const table = tagOf(section, 'ag-avg-table')!
    expect(table).toContain('data-metric="gain"')
    // Cinq lignes, dans l'ordre de AGENT_IDS.
    const at = AGENT_IDS.map((id) => section.indexOf(`data-testid="ag-avg-row-${id}"`))
    for (const i of at) expect(i).toBeGreaterThan(-1)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    expect((section.match(/data-testid="ag-avg-row-/g) ?? []).length).toBe(AGENT_IDS.length + 1)
    // Chaque nombre de la moyenne porte sa nature et sa methode, jamais « exact ».
    // Les intervalles sont portes par leurs deux bornes (plan 05-13 : seule `SimNumber` emet la nature « simulation »).
    for (const id of AGENT_IDS) {
      for (const cell of ['mean', 'ci-lo', 'ci-hi', 'spread-lo', 'spread-hi']) {
        const tag = tagOf(rowOf(section, id), `ag-avg-cell-${id}-${cell}`)!
        expect(tag, `${id} ${cell}`).toContain('data-source="simulation"')
        expect(tag, `${id} ${cell}`).toContain('data-method="sampled"')
      }
      for (const cell of ['ci', 'spread']) expect(tagOf(rowOf(section, id), `ag-avg-cell-${id}-${cell}`), `${id} ${cell}`).not.toBeNull()
    }
    expect(section).not.toContain('data-method="exact"')
    expect(section).not.toContain('data-method="gibbs"')
    expect(unmarkedFloats(section)).toEqual([])
    // La marque pleine « par tirages » dans l'en-tete de la table.
    expect(section).toContain(fr['live.method.sampled'])
  })

  it('un seul J1 termine : l\'intervalle et la dispersion sont « aucune donnee », jamais 0', async () => {
    fresh(1)
    playHands(3)
    runAverage()
    await averageReady()
    const section = avgSection(html())
    for (const id of AGENT_IDS) {
      const row = rowOf(section, id)
      expect(tagOf(row, `ag-avg-cell-${id}-mean`)).toContain('data-source="simulation"')
      for (const cell of ['ci', 'spread']) {
        const tag = tagOf(row, `ag-avg-cell-${id}-${cell}`)!
        expect(tag).toContain('data-kind="none"')
        expect(tag).not.toContain('data-source')
      }
      expect(row).toContain(fr['est.nodata'])
    }
  })

  it('la grandeur affichee suit agents.avg.metric (regret : valeurs >= 0, jamais d\'oracle ni de J1 de l\'apprenant)', async () => {
    playHands(3)
    runAverage()
    await averageReady()
    agents.avg.metric = 'regret'
    const section = avgSection(html())
    expect(tagOf(section, 'ag-avg-table')).toContain('data-metric="regret"')
    for (const id of AGENT_IDS) {
      const mean = Number(/data-value="([^"]*)"/.exec(tagOf(rowOf(section, id), `ag-avg-cell-${id}-mean`)!)![1])
      expect(mean).toBeGreaterThanOrEqual(0)
    }
    expect(section).not.toContain('data-source="oracle"')
  })

  it('le curseur partage ag-scrub-avg apparait avec le resultat et deplace la table', async () => {
    playHands(3)
    runAverage()
    await averageReady()
    const { setCursor } = await import('../src/state/agents.svelte')
    await vi.waitFor(() => expect(agents.computed).toBe(3))
    const section = avgSection(html())
    expect(tagOf(section, 'ag-scrub-avg')).not.toBeNull()
    setCursor(1)
    expect(tagOf(avgSection(html()), 'ag-avg-table')).toContain('data-hand="1"')
    setCursor(3)
    expect(tagOf(avgSection(html()), 'ag-avg-table')).toContain('data-hand="3"')
  })
})

describe('#agents-moyenne : le curseur de la moyenne suit les mains de la moyenne, pas l\'avance des agents (WR-B06)', () => {
  it('pendant un rejeu des agents (agents.computed = 0), la plage reste celle du resultat de la moyenne', async () => {
    playHands(3)
    runAverage()
    await averageReady()
    await vi.waitFor(() => expect(agents.computed).toBe(3))
    const hands = agents.avg.result!.hands
    expect(hands).toBe(3)
    // Un rejeu complet du VOI (changement d'horizon) remet le compte commun a zero sans toucher a la moyenne.
    agents.computed = 0
    const section = avgSection(html())
    const slider = tagOf(section, 'ag-scrub-avg')!
    expect(slider).toContain(`max="${hands}"`)
    expect(textOf(section.slice(section.indexOf('data-testid="ag-scrub-avg-at"')))).not.toContain(fr['agents.cursor.none'])
    // La table montre la meme main que le curseur (bornee au nombre de mains de la moyenne).
    expect(tagOf(section, 'ag-avg-table')).toContain('data-hand=')
  })
})

describe('#agents-moyenne : avant « Reveler J1 »', () => {
  it('la section est rendue avec ses nombres, et aucune donnee de la partie de l\'apprenant n\'y figure', async () => {
    playHands(3)
    runAverage()
    await averageReady()
    expect(live.revealed).toBe(false)
    const section = avgSection(html())
    expect(tagOf(section, 'ag-avg-table')).not.toBeNull()
    // Votre gain realise (data-source="game", ligne « Votre partie ») n'est pas une donnee d'agent ; rien de ce qui depend du vrai J1 n'y est.
    for (const forbidden of ['data-source="oracle"', 'ag-regret-you', 'data-testid="ag-table"', 'data-testid="ag-row-', 'data-testid="ag-cell-']) {
      expect(section, forbidden).not.toContain(forbidden)
    }
  })

  it('apres la revelation la moyenne reste la meme (elle ne depend pas du J1 de l\'apprenant)', async () => {
    playHands(3)
    runAverage()
    await averageReady()
    const before = JSON.stringify(agents.avg.result)
    revealLive()
    expect(live.revealed).toBe(true)
    expect(JSON.stringify(agents.avg.result)).toBe(before)
    expect(tagOf(avgSection(html()), 'ag-avg-table')).not.toBeNull()
  })
})

// ---- Tache 2 : cinq petits multiples a deux bandes, votre partie, masquee en regret avant la revelation ----

/** Balisage du graphique `ag-avgband-{id}` (de `<svg` a `</svg>`). */
function bandSvg(markup: string, id: string): string {
  const start = markup.indexOf(`data-testid="ag-avgband-${id}"`)
  if (start === -1) throw new Error(`ag-avgband-${id} absent`)
  return markup.slice(markup.lastIndexOf('<svg', start), markup.indexOf('</svg>', start) + '</svg>'.length)
}

/** Premiere balise ouvrante d'un fragment. */
const openOf = (fragment: string): string => fragment.slice(0, fragment.indexOf('>') + 1)

/** Attribut d'une balise (`null` si absent). */
const attr = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null

/** Les balises ouvrantes de ce fragment dont le `data-testid` commence par `testid`. */
const tagsWith = (markup: string, testid: string): string[] =>
  [...markup.matchAll(new RegExp(`<[^>]*data-testid="${testid}[^"]*"[^>]*>`, 'g'))].map((m) => m[0])

/** Texte d'un fragment, balises retirees. */
const textOf = (markup: string): string => markup.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

async function averageDone(): Promise<void> {
  playHands(3)
  runAverage()
  await averageReady()
}

describe('AverageBand : cinq petits multiples, deux bandes distinctes, meme echelle', () => {
  it("cinq ag-avgband-* dans l'ordre fixe, viewBox 0 0 360 192, role img, marque « par tirages » dans chaque cadre", async () => {
    await averageDone()
    const section = avgSection(html())
    const at = AGENT_IDS.map((id) => section.indexOf(`data-testid="ag-avgband-${id}"`))
    for (const i of at) expect(i).toBeGreaterThan(-1)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    for (const id of AGENT_IDS) {
      const open = openOf(bandSvg(section, id))
      expect(open).toContain('viewBox="0 0 360 192"')
      expect(open).toContain('role="img"')
      expect(open).toContain('aria-labelledby')
    }
    // Un badge « par tirages » plein par graphique (le coin de chaque cadre), en plus de celui de la table.
    expect((section.match(/data-testid="lv-method-badge"/g) ?? []).length).toBe(AGENT_IDS.length + 1)
  })

  it('chaque graphique : une moyenne, une bande claire aux bords pointilles 2 4, une bande foncee aux bords pleins', async () => {
    await averageDone()
    const section = avgSection(html())
    for (const id of AGENT_IDS) {
      const svg = bandSvg(section, id)
      expect(tagsWith(svg, `ag-avgband-${id}-mean`)).toHaveLength(1)
      expect(tagsWith(svg, `ag-avgband-${id}-spread-area`)).toHaveLength(1)
      expect(tagsWith(svg, `ag-avgband-${id}-ci-area`)).toHaveLength(1)
      const spreadEdges = tagsWith(svg, `ag-avgband-${id}-spread-edge`)
      const ciEdges = tagsWith(svg, `ag-avgband-${id}-ci-edge`)
      expect(spreadEdges).toHaveLength(2)
      expect(ciEdges).toHaveLength(2)
      for (const tag of spreadEdges) expect(attr(tag, 'stroke-dasharray')).toBe('2 4')
      for (const tag of ciEdges) expect(attr(tag, 'stroke-dasharray')).toBeNull()
      // La moyenne : trait plein de 2 px.
      const mean = tagsWith(svg, `ag-avgband-${id}-mean`)[0]!
      expect(attr(mean, 'stroke-width')).toBe('2')
      expect(attr(mean, 'stroke-dasharray')).toBeNull()
      // Les deux aplats different par l'opacite : la bande foncee est plus opaque.
      expect(Number(attr(tagsWith(svg, `ag-avgband-${id}-spread-area`)[0]!, 'fill-opacity'))).toBe(0.12)
      expect(Number(attr(tagsWith(svg, `ag-avgband-${id}-ci-area`)[0]!, 'fill-opacity'))).toBe(0.35)
    }
  })

  it('les cinq graphiques ont le meme domaine vertical et le meme axe des mains', async () => {
    await averageDone()
    const section = avgSection(html())
    const opens = AGENT_IDS.map((id) => openOf(bandSvg(section, id)))
    const domains = opens.map((o) => `${attr(o, 'data-y-min')}|${attr(o, 'data-y-max')}`)
    expect(domains[0]).not.toContain('null')
    expect(new Set(domains).size).toBe(1)
    expect(new Set(opens.map((o) => attr(o, 'data-axis-max'))).size).toBe(1)
  })

  it("averageDomain : contient toutes les bandes, la moyenne, la courbe de l'apprenant et le zero", async () => {
    await averageDone()
    const { averageDomain } = await import('../src/ui/charts/averageBand')
    const result = agents.avg.result!
    const [lo, hi] = averageDomain(result, 'gain', [100, -100])
    expect(lo).toBeLessThanOrEqual(-100)
    expect(hi).toBeGreaterThanOrEqual(100)
    // Le regret ne descend jamais sous 0, mais le bas de l'intervalle de sa moyenne le peut (Student) : la borne AFFICHEE est ramenee a 0
    // (`shownLo`), donc le domaine du regret ne passe jamais sous 0.
    const { shownLo } = await import('../src/ui/charts/averageBand')
    const [rlo, rhi] = averageDomain(result, 'regret', null)
    expect(rlo).toBe(0)
    for (const a of AGENT_IDS) {
      for (const p of result.regret[a]) {
        expect(rlo).toBeLessThanOrEqual(Math.min(p.mean, shownLo(p, 'regret')!, p.p05!))
        expect(rhi).toBeGreaterThanOrEqual(Math.max(p.mean, p.hi!, p.p95!))
      }
    }
    const [glo, ghi] = averageDomain(result, 'gain', null)
    for (const a of AGENT_IDS) {
      for (const p of result.gain[a]) {
        expect(glo).toBeLessThanOrEqual(Math.min(p.mean, p.lo!, p.p05!))
        expect(ghi).toBeGreaterThanOrEqual(Math.max(p.mean, p.hi!, p.p95!))
      }
    }
    expect(glo).toBeLessThanOrEqual(0)
    expect(ghi).toBeGreaterThanOrEqual(0)
  })

  it('un seul J1 termine : aucune bande ni claire ni foncee (jamais une bande de largeur nulle), la moyenne reste', async () => {
    fresh(1)
    await averageDone()
    const section = avgSection(html())
    for (const id of AGENT_IDS) {
      const svg = bandSvg(section, id)
      expect(tagsWith(svg, `ag-avgband-${id}-ci-`)).toHaveLength(0)
      expect(tagsWith(svg, `ag-avgband-${id}-spread-`)).toHaveLength(0)
      expect(tagsWith(svg, `ag-avgband-${id}-mean`)).toHaveLength(1)
    }
  })

  it('aucun nombre de donnee dans les SVG : seulement des graduations et le mot du curseur', async () => {
    await averageDone()
    const section = avgSection(html())
    for (const id of AGENT_IDS) {
      const svg = bandSvg(section, id)
      const open = openOf(svg)
      const axisMax = Number(attr(open, 'data-axis-max'))
      const lo = Number(attr(open, 'data-y-min'))
      const hi = Number(attr(open, 'data-y-max'))
      const allowed = new Set([...integerTicks(axisMax, 4), ...niceTicks(lo, hi)].map((v) => tickLabel(v, 'fr')))
      allowed.add(fr['agents.cursor.label'])
      const texts = [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map((m) => textOf(m[1]!))
      expect(texts.length).toBeGreaterThan(0)
      for (const text of texts) expect(allowed.has(text), `${id} : « ${text} »`).toBe(true)
    }
  })
})

describe('charts/averageBand : segments de bande', () => {
  const point = (k: number, lo: number | null, hi: number | null) => ({ k, n: 2, mean: 0, lo, hi, p05: lo, p95: hi })

  it('une borne absente coupe la bande : aucun segment ne traverse un trou, aucun 0 n\'est invente', async () => {
    const { bandRuns } = await import('../src/ui/charts/averageBand')
    const points = [point(1, 1, 2), point(2, 1, 3), point(3, null, null), point(4, 0, 4), point(5, null, 3)]
    expect(bandRuns(points, 'ci')).toEqual([
      [{ k: 1, lo: 1, hi: 2 }, { k: 2, lo: 1, hi: 3 }],
      [{ k: 4, lo: 0, hi: 4 }],
    ])
    expect(bandRuns([point(1, null, null)], 'spread')).toEqual([])
    expect(bandRuns([], 'ci')).toEqual([])
  })

  it('les chemins demandent deux points au moins et sont fermes (aire) ou ouverts (bord)', async () => {
    const { runAreaPath, runEdgePath } = await import('../src/ui/charts/averageBand')
    const run = [{ k: 1, lo: 0, hi: 2 }, { k: 2, lo: 1, hi: 3 }]
    const id = (v: number): number => v
    expect(runAreaPath(run, id, id)).toBe('M1,2L2,3L2,1L1,0Z')
    expect(runEdgePath(run, id, id, 'lo')).toBe('M1,0L2,1')
    expect(() => runAreaPath([run[0]!], id, id)).toThrow(RangeError)
    expect(() => runEdgePath([], id, id, 'hi')).toThrow(RangeError)
  })

  it("WR-A01 : pour le regret, la borne basse affichee est ramenee a 0 ; le gain et les valeurs absentes ne changent pas", async () => {
    const { shownLo, regretFloored, bandRuns } = await import('../src/ui/charts/averageBand')
    const p = (lo: number | null) => ({ k: 3, n: 30, mean: 0.4, lo, hi: lo === null ? null : lo + 1.5, p05: 0, p95: 2 })
    expect(shownLo(p(-0.3), 'regret')).toBe(0)
    expect(shownLo(p(0.2), 'regret')).toBe(0.2)
    expect(shownLo(p(-0.3), 'gain')).toBe(-0.3)
    expect(shownLo(p(null), 'regret')).toBeNull()
    expect(bandRuns([p(-0.3), p(0.1)], 'ci', 'regret')[0]!.map((b) => b.lo)).toEqual([0, 0.1])
    expect(bandRuns([p(-0.3), p(0.1)], 'ci')[0]!.map((b) => b.lo)).toEqual([-0.3, 0.1])
    const make = (lo: number | null) => ({ regret: Object.fromEntries(AGENT_IDS.map((a) => [a, [p(lo)]])) }) as never
    expect(regretFloored(make(-0.3), 'regret')).toBe(true)
    expect(regretFloored(make(0.3), 'regret')).toBe(false)
    expect(regretFloored(make(null), 'regret')).toBe(false)
    expect(regretFloored(make(-0.3), 'gain')).toBe(false)
  })

  it('averageDomain refuse une valeur non finie (jamais un trace avec NaN)', async () => {
    await averageDone()
    const { averageDomain } = await import('../src/ui/charts/averageBand')
    expect(() => averageDomain(agents.avg.result!, 'gain', [Number.NaN])).toThrow(RangeError)
  })
})

describe('AverageBand : votre partie', () => {
  it("grandeur gain : la courbe de l'apprenant est dans les cinq graphiques, avant comme apres la revelation", async () => {
    await averageDone()
    expect(live.revealed).toBe(false)
    for (const id of AGENT_IDS) expect(tagsWith(bandSvg(avgSection(html()), id), `ag-avgband-${id}-you`).length).toBeGreaterThan(0)
    revealLive()
    for (const id of AGENT_IDS) expect(tagsWith(bandSvg(avgSection(html()), id), `ag-avgband-${id}-you`).length).toBeGreaterThan(0)
  })

  it("grandeur regret avant la revelation : aucune courbe de l'apprenant, agents.masked.reveal sous le premier graphique, ligne « Votre partie » masquee", async () => {
    await averageDone()
    setAvgMetric('regret')
    expect(live.revealed).toBe(false)
    const section = avgSection(html())
    for (const id of AGENT_IDS) expect(tagsWith(bandSvg(section, id), `ag-avgband-${id}-you`), id).toHaveLength(0)
    // Le texte d'invitation : une seule fois, apres le premier graphique et avant le deuxieme.
    expect(section.split(fr['agents.masked.reveal']).length - 1).toBe(1)
    const reveal = section.indexOf(fr['agents.masked.reveal'])
    expect(reveal).toBeGreaterThan(section.indexOf('data-testid="ag-avgband-plugin"'))
    expect(reveal).toBeLessThan(section.indexOf('data-testid="ag-avgband-bayes"'))
    // La ligne « Votre partie » : un MaskedValue, aucun nombre ni data-value dans la ligne.
    const row = rowOf(section, 'you')
    expect(row).toContain(fr['agents.avg.col.you'])
    expect(row).toContain('data-source="masked"')
    expect(row).toContain(fr['agents.masked.short'])
    expect(row).not.toContain('data-value')
    expect(textOf(row)).not.toMatch(/\d/)
    expect(row).not.toContain('data-source="oracle"')
    // Le reste de la moyenne s'affiche.
    expect(tagOf(section, 'ag-avg-cell-plugin-mean')).toContain('data-source="simulation"')
    expect(learnerRegretSeries()).toBeNull()
  })

  it("grandeur regret apres la revelation : la courbe est la, le regret est un OracleNumber, plus de texte d'invitation", async () => {
    await averageDone()
    setAvgMetric('regret')
    revealLive()
    const section = avgSection(html())
    for (const id of AGENT_IDS) expect(tagsWith(bandSvg(section, id), `ag-avgband-${id}-you`).length, id).toBeGreaterThan(0)
    expect(section).not.toContain(fr['agents.masked.reveal'])
    const row = rowOf(section, 'you')
    expect(row).toContain('data-source="oracle"')
    expect(row).not.toContain('data-source="masked"')
  })

  it('grandeur gain : la ligne « Votre partie » donne un gain entier, jamais masque', async () => {
    await averageDone()
    const row = rowOf(avgSection(html()), 'you')
    expect(row).toContain(fr['agents.avg.col.you'])
    expect(row).not.toContain('data-source="masked"')
    expect(row).toContain('data-source="game"')
  })
})

describe('legende unique et notes de la moyenne', () => {
  it('une seule legende HTML (moyenne, dispersion, incertitude, votre partie), puis par tirages, note des bandes, mise en garde', async () => {
    await averageDone()
    const section = avgSection(html())
    expect((section.match(/data-testid="ag-avg-legend"/g) ?? []).length).toBe(1)
    const level = formatLevel(CREDIBLE_LEVEL, 'fr')
    const parts = [
      fr['agents.legend.mean'],
      fr['agents.legend.spread'].replace('{lo}', '5').replace('{hi}', '95'),
      fr['agents.legend.ci'].replace('{level}', level),
      fr['agents.legend.you'],
      fr['agents.method.sampled.avg'].replace('{n}', '2'),
      fr['agents.avg.band.note'],
      fr['agents.avg.caveat'],
    ]
    let at = -1
    for (const part of parts) {
      const found = section.indexOf(part)
      expect(found, part).toBeGreaterThan(at)
      at = found
    }
    // Chaque texte une seule fois (la legende n'est pas repetee sous chaque graphique).
    for (const part of parts) expect(section.split(part).length - 1, part).toBe(1)
  })

  it('en anglais aussi', async () => {
    await averageDone()
    setLocale('en')
    const section = avgSection(html())
    expect(section).toContain(en['agents.legend.mean'])
    expect(section).toContain(en['agents.avg.caveat'])
  })
})

// ---- Tache 3 : provenance, peremption, plafond, prior, arret partiel ----

/** Executeur a la main : une etape par lot, et chaque cession attend `tick()`. */
function steppedIo(): { io: IoFactory; tick(): void } {
  const waiting: (() => void)[] = []
  const io: IoFactory = (isCancelled, onProgress) => {
    let ticks = 0
    return {
      now: () => (ticks += 100),
      yieldToUi: () => new Promise<void>((resolve) => void waiting.push(resolve)),
      isCancelled,
      onProgress,
    }
  }
  return { io, tick: () => void waiting.splice(0).forEach((w) => w()) }
}
const settle = (): Promise<void> => new Promise<void>((resolve) => void setTimeout(resolve, 0))

/** Le texte d'une cle du catalogue dont on a rempli les parametres. */
const say = (key: keyof typeof fr, params: Record<string, string> = {}): string =>
  Object.entries(params).reduce((text, [name, value]) => text.replace(`{${name}}`, value), fr[key])

describe('AveragePanel : provenance, peremption et plafond', () => {
  it('ag-avg-at nomme le nombre de J1, de mains, le prior et l\'horizon du calcul ; absente sans resultat', async () => {
    expect(tagOf(avgSection(html()), 'ag-avg-at')).toBeNull()
    await averageDone()
    const section = avgSection(html())
    expect(tagOf(section, 'ag-avg-at')).not.toBeNull()
    expect(section).toContain(say('agents.avg.at', { n: '2', k: '3', prior: fr['live.prior.spec'], h: '50' }))
  })

  it('sans changement : aucun ag-avg-stale', async () => {
    await averageDone()
    expect(tagOf(avgSection(html()), 'ag-avg-stale')).toBeNull()
  })

  it('deux mains de plus : stale.hands avec k = 2, les cinq graphiques restent rendus, le resultat n\'est pas efface', async () => {
    await averageDone()
    const kept = JSON.stringify(agents.avg.result)
    playHands(2)
    const section = avgSection(html())
    expect(tagOf(section, 'ag-avg-stale')).not.toBeNull()
    expect(section).toContain(say('agents.avg.stale.hands', { k: '2' }))
    expect(section).not.toContain(fr['agents.avg.stale.horizon'])
    for (const id of AGENT_IDS) expect(section).toContain(`data-testid="ag-avgband-${id}"`)
    expect(JSON.stringify(agents.avg.result)).toBe(kept)
    // La provenance garde le reglage du calcul (3 mains), pas celui de la partie.
    expect(section).toContain(say('agents.avg.at', { n: '2', k: '3', prior: fr['live.prior.spec'], h: '50' }))
  })

  it('l\'horizon change : stale.horizon ; l\'horizon nomme reste celui du calcul', async () => {
    const { setHorizon, agentsReady } = await import('../src/state/agents.svelte')
    await averageDone()
    setHorizon(200)
    await agentsReady()
    const section = avgSection(html())
    expect(section).toContain(fr['agents.avg.stale.horizon'])
    expect(section).not.toContain(fr['agents.avg.stale.start'])
    expect(section).toContain(say('agents.avg.at', { n: '2', k: '3', prior: fr['live.prior.spec'], h: '50' }))
  })

  it('plusieurs drapeaux : une phrase par drapeau, dans l\'ordre mains, horizon', async () => {
    const { setHorizon, agentsReady } = await import('../src/state/agents.svelte')
    await averageDone()
    playHands(1)
    setHorizon(10)
    await agentsReady()
    const section = avgSection(html())
    const hands = section.indexOf(say('agents.avg.stale.hands', { k: '1' }))
    const horizon = section.indexOf(fr['agents.avg.stale.horizon'])
    expect(hands).toBeGreaterThan(-1)
    expect(horizon).toBeGreaterThan(hands)
  })

  it('partie de 230 mains : agents.avg.capped avec m = 200 et n = 230', async () => {
    const { legalA2 } = await import('../src/core/kuhn/network')
    const driver = steppedIo()
    const quick: AgentStepFn = (agent, input) => ({
      agent, k: input.k, c2: input.c2, a1: input.a1, method: 'exact', valueMethod: 'exact', entries: [], played: legalA2(input.a1)[0]!, tie: false, explore: null, reason: 'plugin', draw: null,
    })
    resetLive()
    resetLivePlay({ scripts: stageTwoScripts(live.seed, 240), schedule: (task) => task() })
    resetAgents({ io: driver.io, step: quick, avgJ1Count: 2 })
    playHands(230)
    expect(tagOf(avgSection(html()), 'ag-avg-capped')).toBeNull()
    expect(runAverage()).toBe(true)
    const section = avgSection(html())
    expect(tagOf(section, 'ag-avg-capped')).not.toBeNull()
    expect(section).toContain(say('agents.avg.capped', { m: '200', n: '230' }))
    cancelAverage()
  })

  it('une partie de 3 mains n\'est pas plafonnee', async () => {
    await averageDone()
    expect(tagOf(avgSection(html()), 'ag-avg-capped')).toBeNull()
  })
})

describe('AveragePanel : le prior du calcul, une seule source', () => {
  it('prior spec : agents.avg.prior.spec, jamais agents.avg.prior.other', async () => {
    await averageDone()
    const section = avgSection(html())
    expect(section).toContain(fr['agents.avg.prior.spec'])
    expect(section).not.toContain(fr['agents.avg.prior.other'])
  })

  it('un autre prior des le depart : agents.avg.prior.other, jamais agents.avg.prior.spec, et la provenance le nomme', async () => {
    const { setLivePrior } = await import('../src/state/live.svelte')
    expect(setLivePrior('wrong')).toBe(true)
    await averageDone()
    const section = avgSection(html())
    expect(section).toContain(fr['agents.avg.prior.other'])
    expect(section).not.toContain(fr['agents.avg.prior.spec'])
    expect(section).toContain(say('agents.avg.at', { n: '2', k: '3', prior: fr['live.prior.wrong'], h: '50' }))
  })

  it('le prior change apres le calcul : la provenance et l\'enonce lisent le prior du calcul, la peremption dit stale.start', async () => {
    const { setLivePrior, unlockLive } = await import('../src/state/live.svelte')
    await averageDone()
    unlockLive()
    expect(setLivePrior('wrong')).toBe(true)
    const section = avgSection(html())
    expect(section).toContain(say('agents.avg.at', { n: '2', k: '3', prior: fr['live.prior.spec'], h: '50' }))
    expect(section).toContain(fr['agents.avg.prior.spec'])
    expect(section).not.toContain(fr['agents.avg.prior.other'])
    expect(section).not.toContain(fr['live.prior.wrong'])
    expect(tagOf(section, 'ag-avg-stale')).not.toBeNull()
    expect(section).toContain(fr['agents.avg.stale.start'])
  })

  it('la position de l\'etape 1 change apres le calcul, prior inchange : stale.start', async () => {
    const { livePlayer, requestPosition, unlockLive } = await import('../src/state/live.svelte')
    await requestPosition(5)
    livePlayer.goto(5)
    await averageDone()
    expect(tagOf(avgSection(html()), 'ag-avg-stale')).toBeNull()
    unlockLive()
    await requestPosition(8)
    livePlayer.goto(8)
    expect(live.position).toBe(8)
    const section = avgSection(html())
    expect(section).toContain(fr['agents.avg.stale.start'])
    expect(section).toContain(fr['agents.avg.prior.spec'])
  })
})

describe('AveragePanel : arret partiel', () => {
  it('cancelAverage apres un J1 : stopped avec k = 1 et n = 30, la table montre ce J1, intervalles « aucune donnee »', async () => {
    const driver = steppedIo()
    resetAgents({ io: driver.io })
    playHands(3)
    expect(runAverage()).toBe(true)
    for (let i = 0; i < 3; i++) {
      driver.tick()
      await settle()
    }
    cancelAverage()
    expect(agents.avg.status).toBe('stopped')
    expect(agents.avg.result!.j1Done).toBe(1)
    const section = avgSection(html())
    expect(section).toContain(say('agents.avg.stopped', { k: '1', n: '30' }))
    expect(section).not.toContain(fr['agents.avg.done'].replace('{n}', '1'))
    for (const id of AGENT_IDS) {
      const row = rowOf(section, id)
      expect(tagOf(row, `ag-avg-cell-${id}-mean`)).toContain('data-source="simulation"')
      expect(tagOf(row, `ag-avg-cell-${id}-ci`)).toContain('data-kind="none"')
      expect(tagOf(row, `ag-avg-cell-${id}-spread`)).toContain('data-kind="none"')
    }
    // Aucune bande avec un seul J1 termine.
    for (const id of AGENT_IDS) expect(tagsWith(bandSvg(section, id), `ag-avgband-${id}-ci-`)).toHaveLength(0)
  })

  it('arret avant le premier J1 : stopped avec k = 0, ni table ni graphique, jamais une courbe vide', async () => {
    const driver = steppedIo()
    resetAgents({ io: driver.io })
    playHands(3)
    runAverage()
    driver.tick()
    await settle()
    cancelAverage()
    const section = avgSection(html())
    expect(section).toContain(say('agents.avg.stopped', { k: '0', n: '30' }))
    expect(tagOf(section, 'ag-avg-table')).toBeNull()
    expect(tagOf(section, 'ag-avgband-plugin')).toBeNull()
  })

  it('un calcul en erreur le dit (agents.err.avg) sans rien afficher de faux', async () => {
    playHands(3)
    agents.avg = { ...agents.avg, status: 'stopped', error: 'bug', setting: { n: 2, hands: 3, prior: 'spec', horizon: 50, position: live.position, played: 3 } }
    const section = avgSection(html())
    expect(section).toContain(fr['agents.err.avg'])
    expect(tagOf(section, 'ag-avg-table')).toBeNull()
  })
})

describe('catalogue : les cles de la moyenne existent dans les deux langues', () => {
  it.each(['agents.avg.run', 'agents.avg.need', 'agents.avg.running', 'agents.avg.done', 'agents.avg.table.caption'] as const)('%s', (key) => {
    expect(fr[key]).toBeTruthy()
    expect(en[key]).toBeTruthy()
  })
})
