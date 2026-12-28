import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'svelte/server'
import { AGENT_EPS, AGENT_IDS, type AgentId } from '../src/core/agents/constants'
import type { AgentDecision } from '../src/core/agents/step'
import { legalA2 } from '../src/core/kuhn/network'
import { stageTwoScripts } from '../src/core/posterior/session'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { agentRecords, agentsReady, exploreCount, resetAgents, setCursor, type AgentHandRecord } from '../src/state/agents.svelte'
import type { BatchIo } from '../src/state/batches'
import { live, resetLive, revealLive } from '../src/state/live.svelte'
import { decide, learnerContexts, nextHand, play, resetLivePlay } from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'
import AgentCard from '../src/ui/AgentCard.svelte'
import Agents from '../src/ui/Agents.svelte'
import { formatFloat } from '../src/ui/format'
import { unmarkedFloats } from './live-marks'

// Rendu serveur du panneau « pourquoi cette action » (plan 05-09, LIVE-08, D-05) : la table des valeurs de chaque agent, la phrase de
// sa raison, la marque de chaque nombre (methode de l'agent pour un posterior, ticket pour un tirage), jamais rien avant la
// revelation. Le store est alimente par des scripts explicites (parties entierement determinees par la graine).

// Des parties de dizaines de mains, cinq agents par main : delai explicite, la machine peut etre chargee par d'autres executions.
vi.setConfig({ testTimeout: 60_000 })

const html = (): string => render(Agents).body

type IoFactory = (isCancelled: () => boolean, onProgress: (done: number, total: number) => void) => BatchIo

/** Executeur de test : horloge a pas fixe, cession immediate. */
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

/** Partie a scripts explicites, store des agents a executeur synchrone. */
function freshGame(scripts = 24): void {
  resetLive()
  resetLivePlay({ scripts: stageTwoScripts(live.seed, scripts), schedule: (task) => task() })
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

/** Texte d'un fragment : commentaires de rendu et balises retires, espaces fusionnees. */
function textOf(fragment: string): string {
  return fragment.replace(/<!--.*?-->/g, '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
}

/** Texte sans aucun espace : les composants inseres dans une phrase y changent les espaces, jamais les mots. */
const flat = (text: string): string => text.replace(/\s+/g, '')

/** Balisage de la carte d'un agent (de son `<article>` ouvrant a sa fermeture). */
function cardOf(markup: string, agent: string): string {
  const start = markup.indexOf(`data-testid="ag-card-${agent}"`)
  if (start === -1) throw new Error(`carte ${agent} absente`)
  const open = markup.lastIndexOf('<article', start)
  return markup.slice(open, markup.indexOf('</article>', start) + '</article>'.length)
}

/** Balisage de la table des valeurs d'un agent. */
function tableOf(markup: string, agent: string): string {
  const start = markup.indexOf(`data-testid="ag-vals-${agent}"`)
  if (start === -1) throw new Error(`table ag-vals-${agent} absente`)
  return markup.slice(start, markup.indexOf('</table>', start))
}

/** Texte du paragraphe `ag-why-{agent}` d'une carte (sa phrase). */
function whyOf(markup: string, agent: string): string {
  const start = markup.indexOf(`data-testid="ag-why-${agent}"`)
  if (start === -1) throw new Error(`phrase ag-why-${agent} absente`)
  return textOf(markup.slice(markup.indexOf('>', start) + 1, markup.indexOf('</p>', start)))
}

/** Ordre des actions des lignes de la table d'un agent. */
const rowOrder = (markup: string, agent: string): string[] =>
  [...tableOf(markup, agent).matchAll(new RegExp(`data-testid="ag-vrow-${agent}-(\\w+)"`, 'g'))].map((m) => m[1]!)

/** Fenetre qui ouvre ce `data-testid` (jusqu'a la balise fermante suivante de meme nom). */
const attr = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null

describe('le panneau « pourquoi » n\'existe qu\'apres la revelation (LIVE-08 empty, T-05-22)', () => {
  it('avant « Reveler J1 », aucun ag-vals-* ni phrase, meme avec des mains jouees', async () => {
    freshGame()
    await playAndFlush(3)
    expect(live.revealed).toBe(false)
    const out = html()
    expect(out).not.toContain('ag-vals-')
    expect(out).not.toContain('ag-why-')
    expect(out).not.toContain('ag-explore-')
    expect(out).not.toContain(fr['agents.explore.def'])
    // Aucune valeur d'agent dans le DOM : ni `data-value`, ni `data-source`.
    expect(out).not.toContain('data-value')
    expect(out).not.toContain('data-source')
  })

  it('sans main jouee, apres la revelation, aucun ag-vals-*', () => {
    freshGame()
    revealLive()
    expect(html()).not.toContain('ag-vals-')
  })
})

describe('les valeurs de chaque agent, dans l\'ordre legal, marquees de leur methode (LIVE-08, D-05, T-05-21)', () => {
  it('apres la revelation : cinq tables ag-vals-* dans l\'ordre fixe des agents', async () => {
    freshGame()
    await playAndFlush(4)
    revealLive()
    const out = html()
    const at = AGENT_IDS.map((a) => out.indexOf(`data-testid="ag-vals-${a}"`))
    expect(at.every((p) => p > -1), JSON.stringify(at)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    for (const agent of AGENT_IDS) expect(out.split(`data-testid="ag-vals-${agent}"`).length - 1).toBe(1)
  })

  it('les lignes suivent l\'ordre de legalA2 (suit, couche apres une mise ; check, mise apres un check), jamais triees', async () => {
    freshGame(30)
    await playAndFlush(12)
    revealLive()
    const contexts = learnerContexts()
    const afterBet = contexts.find((c) => c.a1 === 'mise')
    const afterCheck = contexts.find((c) => c.a1 === 'check')
    expect(afterBet, 'une main apres une mise').toBeDefined()
    expect(afterCheck, 'une main apres un check').toBeDefined()
    for (const context of [afterBet!, afterCheck!]) {
      setCursor(context.k + 1)
      const out = html()
      for (const agent of AGENT_IDS) expect(rowOrder(out, agent), `${agent} apres ${context.a1}`).toEqual([...legalA2(context.a1)])
    }
  })

  it('chaque nombre du posterior porte data-method egal a la methode de l\'agent a cette main ; la colonne de Thompson n\'en a aucun', async () => {
    freshGame()
    await playAndFlush(4)
    revealLive()
    for (let k = 1; k <= 4; k++) {
      setCursor(k)
      const out = html()
      const row = agentRecords(k)!
      for (const agent of AGENT_IDS) {
        const table = tableOf(out, agent)
        const tags = [...table.matchAll(/<[^>]*data-source="posterior"[^>]*>/g)].map((m) => m[0])
        if (agent === 'ts') {
          expect(tags, 'Thompson : aucun PosteriorNumber').toEqual([])
          continue
        }
        // Un nombre par action legale (VOI : trois colonnes).
        expect(tags.length, `${agent} main ${k}`).toBe(2 * (agent === 'voi' ? 3 : 1))
        for (const tag of tags) expect(attr(tag, 'data-method'), `${agent} main ${k}`).toBe(row[agent]!.method)
      }
      // Tout flottant de la page est marque (posterior avec methode, ou tirage).
      expect(unmarkedFloats(out)).toEqual([])
    }
  })

  it('la valeur de chaque cellule est celle du moteur pour cette action, dans l\'ordre de ses entrees', async () => {
    freshGame()
    await playAndFlush(3)
    revealLive()
    setCursor(3)
    const out = html()
    const row = agentRecords(3)!
    for (const agent of AGENT_IDS) {
      const table = tableOf(out, agent)
      for (const entry of row[agent]!.entries) {
        const cols = agent === 'voi' ? (['now', 'bonus', 'total'] as const) : (['value'] as const)
        for (const col of cols) {
          const expected = col === 'bonus' ? entry.bonus : col === 'total' ? entry.total : entry.value
          const found = new RegExp(`<[^>]*data-testid="ag-val-${agent}-${entry.action}-${col}"[^>]*>`).exec(table)
          expect(found, `${agent} ${entry.action} ${col}`).not.toBeNull()
          expect(attr(found![0], 'data-value'), `${agent} ${entry.action} ${col}`).toBe(String(expected))
        }
      }
    }
  })

  it('la ligne jouee porte agents.played et data-played ; aucune classe de mise en avant, aucun style, ni gras ni mark (D-05)', async () => {
    freshGame()
    await playAndFlush(3)
    revealLive()
    const out = html()
    const row = agentRecords(3)!
    for (const agent of AGENT_IDS) {
      const table = tableOf(out, agent)
      const rows = [...table.matchAll(/<tr\b[^>]*data-testid="ag-vrow-[^"]*"[^>]*>/g)].map((m) => m[0])
      const playedRows = rows.filter((tag) => tag.includes('data-played="true"'))
      expect(playedRows, agent).toHaveLength(1)
      expect(playedRows[0]!, agent).toContain(`ag-vrow-${agent}-${row[agent]!.played}"`)
      // Aucune classe autre que celle du scope CSS de Svelte, aucun attribut de style.
      for (const tag of rows) {
        expect(tag, agent).not.toContain('style=')
        const classes = (attr(tag, 'class') ?? '').split(/\s+/).filter((c) => c !== '' && !/^svelte-/.test(c))
        expect(classes, agent).toEqual([])
      }
      expect(table.split(fr['agents.played']).length - 1, agent).toBe(1)
      expect(table, agent).not.toMatch(/<(b|strong|mark|em)\b|font-weight|background|color:/)
    }
  })

  it('en anglais : le mot, la legende et les colonnes sont ceux de la langue', async () => {
    freshGame()
    await playAndFlush(2)
    revealLive()
    setLocale('en')
    const out = html()
    expect(tableOf(out, 'plugin')).toContain(en['agents.col.action'])
    expect(tableOf(out, 'plugin')).toContain(en['agents.val.plugin'])
    expect(tableOf(out, 'bayes')).toContain(en['agents.val.bayes'])
    expect(tableOf(out, 'voi')).toContain(en['agents.val.voi.bonus'])
    expect(tableOf(out, 'plugin')).toContain(en['agents.played'])
    expect(tableOf(out, 'plugin')).not.toContain(fr['agents.played'])
  })
})

describe('la phrase de chaque agent, celle de la raison du moteur (LIVE-08, D-05)', () => {
  it('chaque carte a sa phrase, qui contient le nom de l\'action jouee', async () => {
    freshGame()
    await playAndFlush(4)
    revealLive()
    for (let k = 1; k <= 4; k++) {
      setCursor(k)
      const out = html()
      const row = agentRecords(k)!
      for (const agent of AGENT_IDS) {
        const r = row[agent]!
        const text = whyOf(cardOf(out, agent), agent)
        expect(flat(text), `${agent} main ${k}`).toContain(flat(`« ${fr[`action.${r.played}`]} »`))
        expect(cardOf(out, agent), agent).toContain(`data-reason="${r.reason}"`)
      }
    }
  })

  it('une egalite dit agents.why.tie : prior spec, aucune main d\'etape 1, contexte (D, mise), pour le plug-in et le bayesien', async () => {
    resetLive()
    // Une donne ou J2 a la Dame et J1 mise (uA1 = 0 : J1 mise quelle que soit sa CPD).
    resetLivePlay({ scripts: [{ c1: 'V', c2: 'D', uA1: 0, uTie: 0.3, uA3: 0.5 }], schedule: (task) => task() })
    resetAgents({ io: syncIo })
    expect(live.prior).toBe('spec')
    expect(live.position).toBe(0)
    expect(play.current).toMatchObject({ c2: 'D', a1: 'mise' })
    decide('suit')
    await agentsReady()
    revealLive()
    const out = html()
    for (const agent of ['plugin', 'bayes'] as const) {
      const r = agentRecords(1)![agent]!
      expect(r.tie, agent).toBe(true)
      expect(r.reason, agent).toBe('tie')
      const card = cardOf(out, agent)
      expect(flat(whyOf(card, agent))).toBe(flat(fr['agents.why.tie'].replace('{action}', fr[`action.${r.played}`])))
      expect(card).toContain('data-reason="tie"')
    }
  })
})

/** Decision d'epsilon-glouton ecrite a la main (sans moteur) : la carte la rend directement. */
function epsRecord(patch: Partial<AgentDecision> & { uEps: number; uAct: number }): AgentHandRecord {
  const { uEps, uAct, ...rest } = patch
  return {
    agent: 'eps',
    k: 4,
    c2: 'D',
    a1: 'check',
    method: 'exact',
    entries: [
      { action: 'check', value: 0.426, bonus: null, total: null },
      { action: 'mise', value: 0.427, bonus: null, total: null },
    ],
    played: 'mise',
    tie: false,
    explore: false,
    reason: 'eps.exploit',
    draw: { kind: 'eps', uEps, uAct },
    observed: { c2: 'D', a1: 'check', a2: 'mise', a3: 'couche', shown: false },
    gain: 1,
    ...rest,
  } as AgentHandRecord
}

describe('phrase et decompte de l\'epsilon-glouton (D-05, D-12, T-05-37)', () => {
  const card = (record: AgentHandRecord, count = 0): string => render(AgentCard, { props: { agent: 'eps', horizon: 50, record, exploreCount: count } }).body
  const eps = formatFloat(AGENT_EPS, 1, 'fr')

  it('un coup d\'exploration (explore: true) dit « il explore » (agents.why.eps.explore)', () => {
    const out = card(epsRecord({ uEps: 0.034, uAct: 0.7, explore: true, reason: 'eps.explore', played: 'check' }))
    const text = whyOf(out, 'eps')
    expect(flat(text).startsWith(flat('Il explore'))).toBe(true)
    expect(flat(text)).toContain(flat('« check »'))
    expect(flat(text)).toContain(flat(`ε = ${eps}`))
    expect(out).toContain('data-reason="eps.explore"')
  })

  it('un tirage declenche sans coup d\'exploration dit agents.why.eps.drawn et jamais « il explore »', () => {
    const out = card(epsRecord({ uEps: 0.062, uAct: 0.9, explore: false, reason: 'eps.drawn', played: 'mise' }))
    const text = whyOf(out, 'eps')
    expect(flat(text)).toContain(flat('Ce n’est donc pas un coup d’exploration'))
    expect(flat(text).startsWith(flat('Il explore'))).toBe(false)
    expect(flat(textOf(out))).not.toContain(flat(fr['agents.why.eps.explore'].split('{u}')[0]!))
    expect(out).toContain('data-reason="eps.drawn"')
  })

  it('un tirage au-dessus de epsilon dit « il exploite » (agents.why.eps.exploit)', () => {
    const out = card(epsRecord({ uEps: 0.512, uAct: 0.2, explore: false, reason: 'eps.exploit', played: 'mise' }))
    const text = whyOf(out, 'eps')
    expect(flat(text).startsWith(flat('Il exploite'))).toBe(true)
    expect(flat(text)).toContain(flat('« mise »'))
    expect(out).toContain('data-reason="eps.exploit"')
  })

  it('le tirage u de la phrase est un DrawNumber de la valeur tiree, marque d\'un ticket (jamais une estimation)', () => {
    const out = card(epsRecord({ uEps: 0.034, uAct: 0.7, explore: true, reason: 'eps.explore', played: 'check' }))
    const tag = /<[^>]*data-testid="ag-why-eps-u"[^>]*>/.exec(out)?.[0]
    expect(tag).toBeDefined()
    expect(tag!).toContain('data-source="draw"')
    expect(attr(tag!, 'data-value')).toBe('0.034')
    expect(out).toContain(fr['agents.draw.tag'])
    // La phrase de l'epsilon-glouton ne contient aucun nombre du posterior : seulement le tirage.
    const sentence = out.slice(out.indexOf('data-testid="ag-why-eps"'), out.indexOf('</p>', out.indexOf('data-testid="ag-why-eps"')))
    expect(sentence).not.toContain('data-source="posterior"')
  })

  it('le decompte dit « — » pour les gloutons et le nombre donne pour les autres', () => {
    const record = epsRecord({ uEps: 0.5, uAct: 0.2 })
    const eps3 = render(AgentCard, { props: { agent: 'eps', horizon: 50, record, exploreCount: 3 } }).body
    expect(flat(textOf(eps3.slice(eps3.indexOf('data-testid="ag-explore-eps"'))))).toContain(flat(fr['agents.explore.count'].replace('{k}', '5').replace('{count}', '3')))
    const greedy = render(AgentCard, { props: { agent: 'plugin', horizon: 50, record: { ...record, agent: 'plugin', draw: null, explore: null, reason: 'plugin' }, exploreCount: null } }).body
    expect(flat(textOf(greedy.slice(greedy.indexOf('data-testid="ag-explore-plugin"'))))).toContain(flat(fr['agents.explore.count'].replace('{k}', '5').replace('{count}', '—')))
  })

  it('sur 60 mains reveles, le nombre de cartes « il explore » est exploreCount(\'eps\', 60) ; une main non comptee ne le dit pas', async () => {
    freshGame(64)
    await playAndFlush(60)
    revealLive()
    const counted = exploreCount('eps', 60)
    expect(counted).not.toBeNull()
    let sentences = 0
    for (let k = 1; k <= 60; k++) {
      const r = agentRecords(k)!.eps!
      const out = render(AgentCard, { props: { agent: 'eps', horizon: 50, record: r, exploreCount: exploreCount('eps', k) } }).body
      const says = flat(whyOf(out, 'eps')).startsWith(flat('Il explore'))
      if (says) sentences += 1
      // La phrase et le drapeau decrivent le meme evenement.
      expect(says, `main ${k}`).toBe(r.explore === true)
    }
    expect(sentences).toBe(counted)
    expect(counted!, 'la partie scriptee contient au moins un coup d\'exploration').toBeGreaterThan(0)
  })

  it('la definition de l\'exploration est affichee une seule fois dans #agents-why, apres la revelation', async () => {
    freshGame()
    await playAndFlush(3)
    revealLive()
    const out = html()
    expect(out.split(fr['agents.explore.def']).length - 1).toBe(1)
  })
})

describe('decompte d\'exploration par agent (LIVE-07)', () => {
  it('le decompte de chaque carte est exploreCount(agent, k) ; « — » pour les deux gloutons', async () => {
    freshGame(40)
    await playAndFlush(30)
    revealLive()
    setCursor(30)
    const out = html()
    for (const agent of AGENT_IDS) {
      const text = textOf(out.slice(out.indexOf(`data-testid="ag-explore-${agent}"`), out.indexOf('</p>', out.indexOf(`data-testid="ag-explore-${agent}"`))))
      const n = exploreCount(agent as AgentId, 30)
      if (agent === 'plugin' || agent === 'bayes') {
        expect(n, agent).toBeNull()
        expect(text, agent).toContain('—')
      } else {
        expect(flat(text), agent).toContain(flat(fr['agents.explore.count'].replace('{k}', '30').replace('{count}', String(n))))
      }
    }
  })
})
