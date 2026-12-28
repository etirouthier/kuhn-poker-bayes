import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { AGENT_IDS } from '../src/core/agents/constants'
import { stageTwoScripts } from '../src/core/posterior/session'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { agentGainSeries, agents, agentsReady, exploreCount, learnerRegretSeries, regretSeries, resetAgents, setCursor } from '../src/state/agents.svelte'
import type { BatchIo } from '../src/state/batches'
import { live, resetLive, revealLive } from '../src/state/live.svelte'
import { decide, gainSeries, nextHand, play, resetLivePlay } from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'
import Agents from '../src/ui/Agents.svelte'
import { formatCount } from '../src/ui/format'
import { unmarkedFloats } from './live-marks'

// Rendu serveur de #agents-gain (plan 05-11, LIVE-09, D-06 amende, D-07) : la table gain et regret a la main du curseur, votre regret
// cumule, puis (taches 2 et 3) les deux courbes et leurs series cochables. Rien de ce qui depend du vrai J1 n'existe avant la
// revelation. La partie est a scripts explicites et le store des agents a executeur synchrone : tout est determine par la graine.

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
