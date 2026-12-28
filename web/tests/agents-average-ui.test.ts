import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'svelte/server'
import { AGENT_IDS } from '../src/core/agents/constants'
import { stageTwoScripts } from '../src/core/posterior/session'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { agents, averageReady, resetAgents, runAverage } from '../src/state/agents.svelte'
import type { BatchIo } from '../src/state/batches'
import { live, resetLive, revealLive } from '../src/state/live.svelte'
import { decide, nextHand, play, resetLivePlay } from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'
import Agents from '../src/ui/Agents.svelte'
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
    expect((section.match(/data-testid="ag-avg-row-/g) ?? []).length).toBe(AGENT_IDS.length)
    // Chaque nombre de la moyenne porte sa nature et sa methode, jamais « exact ».
    for (const id of AGENT_IDS) {
      for (const cell of ['mean', 'ci', 'spread']) {
        const tag = tagOf(rowOf(section, id), `ag-avg-cell-${id}-${cell}`)!
        expect(tag, `${id} ${cell}`).toContain('data-source="simulation"')
        expect(tag, `${id} ${cell}`).toContain('data-method="sampled"')
      }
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

describe('#agents-moyenne : avant « Reveler J1 »', () => {
  it('la section est rendue avec ses nombres, et aucune donnee de la partie de l\'apprenant n\'y figure', async () => {
    playHands(3)
    runAverage()
    await averageReady()
    expect(live.revealed).toBe(false)
    const section = avgSection(html())
    expect(tagOf(section, 'ag-avg-table')).not.toBeNull()
    for (const forbidden of ['data-source="oracle"', 'data-source="game"', 'ag-regret-you', 'data-testid="ag-table"', 'data-testid="ag-row-', 'data-testid="ag-cell-']) {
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

describe('catalogue : les cles de la moyenne existent dans les deux langues', () => {
  it.each(['agents.avg.run', 'agents.avg.need', 'agents.avg.running', 'agents.avg.done', 'agents.avg.table.caption'] as const)('%s', (key) => {
    expect(fr[key]).toBeTruthy()
    expect(en[key]).toBeTruthy()
  })
})
