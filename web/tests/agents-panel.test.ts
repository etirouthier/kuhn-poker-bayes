import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'svelte/server'
import { AGENT_EPS, AGENT_IDS, VOI_HORIZONS, type AgentId } from '../src/core/agents/constants'
import type { AgentDecision } from '../src/core/agents/step'
import { legalA2 } from '../src/core/kuhn/network'
import { DEFAULT_SEED } from '../src/core/rng'
import { posteriorAt, type PosteriorResult } from '../src/core/posterior/posterior'
import { stageTwoScripts } from '../src/core/posterior/session'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { agentRecords, agentsReady, exploreCount, resetAgents, setCursor, setHorizon, type AgentHandRecord } from '../src/state/agents.svelte'
import type { BatchIo } from '../src/state/batches'
import { live, livePlayer, requestPosition, resetLive, revealLive, setLiveSeed, type PosteriorEngine } from '../src/state/live.svelte'
import { decide, learnerContexts, nextHand, play, resetLivePlay } from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'
import AgentCard from '../src/ui/AgentCard.svelte'
import Agents from '../src/ui/Agents.svelte'
import DrawDisclosure from '../src/ui/DrawDisclosure.svelte'
import DrawNumber from '../src/ui/DrawNumber.svelte'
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

/** Contenu du bandeau plug-in contre bayesien (de la fin de sa balise ouvrante a sa fermeture). */
function bannerOf(markup: string): string {
  const start = markup.indexOf('data-testid="ag-diff"')
  if (start === -1) throw new Error('bandeau ag-diff absent')
  return markup.slice(markup.indexOf('>', start) + 1, markup.indexOf('</p>', start))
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
    valueMethod: 'exact',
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

  /** Texte rendu d'un nombre marque, retrouve par son data-testid (la fenetre couvre le nombre, sa marque et sa pastille). */
  const shown = (out: string, id: string): string => flat(textOf(out.slice(out.indexOf(`data-testid="${id}"`), out.indexOf(`data-testid="${id}"`) + 260)))

  it('WR-B01 : deux valeurs differentes ne se lisent jamais egales, dans la phrase et dans la table (decimales communes)', () => {
    const record = epsRecord({
      uEps: 0.512,
      uAct: 0.2,
      entries: [
        { action: 'check', value: 0.42604, bonus: null, total: null },
        { action: 'mise', value: 0.42561, bonus: null, total: null },
      ],
      played: 'check',
    })
    const out = card(record)
    // Trois decimales ne distinguent pas 0,42604 de 0,42561 : la phrase et la table en montrent quatre, les deux nombres different.
    const bayes = render(AgentCard, { props: { agent: 'bayes', horizon: 50, record: { ...record, agent: 'bayes', draw: null, explore: null, reason: 'bayes' }, exploreCount: null } }).body
    expect(shown(bayes, 'ag-why-bayes-v1')).toContain('0,4260')
    expect(shown(bayes, 'ag-why-bayes-v2')).toContain('0,4256')
    expect(shown(out, 'ag-val-eps-check-value')).toContain('0,4260')
    expect(shown(out, 'ag-val-eps-mise-value')).toContain('0,4256')
    // Des valeurs egales gardent les decimales de la methode.
    const equal = card(epsRecord({ uEps: 0.512, uAct: 0.2, entries: [{ action: 'check', value: 0.5, bonus: null, total: null }, { action: 'mise', value: 0.5, bonus: null, total: null }] }))
    expect(shown(equal, 'ag-val-eps-check-value')).toContain('0,500')
    expect(shown(equal, 'ag-val-eps-check-value')).not.toContain('0,5000')
  })

  it('IN-B03 : un tirage tres proche de epsilon montre assez de decimales pour dire de quel cote il tombe', () => {
    const out = card(epsRecord({ uEps: 0.10004, uAct: 0.2, explore: false, reason: 'eps.exploit', played: 'mise' }))
    expect(shown(out, 'ag-why-eps-u')).toContain('0,1000')
    const far = card(epsRecord({ uEps: 0.512, uAct: 0.2, explore: false, reason: 'eps.exploit', played: 'mise' }))
    expect(shown(far, 'ag-why-eps-u')).toContain('0,512')
    expect(shown(far, 'ag-why-eps-u')).not.toContain('0,5120')
  })

  it('WR-B04 : sans tirage et a egalite de valeurs, la phrase dit l\'egalite, jamais « plus grande valeur »', () => {
    const out = card(
      epsRecord({
        uEps: 0.512,
        uAct: 0.2,
        entries: [{ action: 'check', value: 0.5, bonus: null, total: null }, { action: 'mise', value: 0.5, bonus: null, total: null }],
        tie: true,
        reason: 'tie',
      }),
    )
    const text = flat(whyOf(out, 'eps'))
    expect(text).toContain(flat('Les deux valeurs sont égales'))
    expect(text).not.toContain(flat('plus grande valeur'))
    expect(out).toContain('data-reason="tie"')
  })

  it('WR-B03 : le VOI a bonus estime par tirages le dit ; sa valeur immediate porte la methode du posterior, pas celle du bonus', () => {
    const base = {
      agent: 'voi' as const,
      method: 'sampled' as const,
      valueMethod: 'exact' as const,
      entries: [
        { action: 'check' as const, value: 0.4, bonus: 0.1, total: 0.5 },
        { action: 'mise' as const, value: 0.38, bonus: 0.2, total: 0.58 },
      ],
      reason: 'voi.explore' as const,
      draw: null,
      explore: true,
      played: 'mise' as const,
    }
    const out = render(AgentCard, { props: { agent: 'voi', horizon: 50, record: epsRecord({ ...base, uEps: 0, uAct: 0 }), exploreCount: 1 } }).body
    expect(out).toContain('data-testid="ag-why-voi-hedge"')
    expect(flat(textOf(out))).toContain(flat(fr['agents.why.voi.sampled']))
    const now = /<[^>]*data-testid="ag-val-voi-check-now"[^>]*>/.exec(out)?.[0]
    const total = /<[^>]*data-testid="ag-val-voi-check-total"[^>]*>/.exec(out)?.[0]
    expect(now).toContain('data-method="exact"')
    expect(total).toContain('data-method="sampled"')
    const exact = render(AgentCard, { props: { agent: 'voi', horizon: 50, record: epsRecord({ ...base, method: 'exact', uEps: 0, uAct: 0 }), exploreCount: 1 } }).body
    expect(exact).not.toContain('ag-why-voi-hedge')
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

// ---- Tirages de regle et bandeau plug-in contre bayesien (plan 05-09, tache 2) ----

/** Moteur sans calcul : le posterior du prior seul avec le nombre de mains (parcourt trente positions sans attendre Gibbs). */
function stubEngine(): PosteriorEngine {
  const template = posteriorAt(new Array<number>(60).fill(0), 'spec', DEFAULT_SEED)
  return (counts): PosteriorResult => ({ ...template, hands: counts.reduce((a, b) => a + b, 0) })
}

/** Executeur de test de l'etape 1 : horloge a pas fixe, cession immediate. */
const liveIo = (isCancelled: () => boolean, onProgress: (done: number, total: number) => void): BatchIo => {
  let ticks = 0
  return { now: () => (ticks += 1), yieldToUi: () => Promise.resolve(), isCancelled, onProgress }
}

/**
 * L'etat du cas concret de la recherche (05-RESEARCH, « Deux cas concrets ») : prior spec, graine 12, 30 mains d'etape 1, puis une
 * premiere main d'etape 2 ou J2 a la Dame et J1 checke. Le plug-in y joue `check`, le bayesien `mise` (la covariance de theta_D et phi_D).
 * La donne est un script explicite : uA1 proche de 1, donc J1 checke quelle que soit sa CPD.
 */
async function concreteCase(): Promise<void> {
  resetLive({ engine: stubEngine(), io: liveIo })
  setLiveSeed(12)
  await requestPosition(30)
  livePlayer.goto(30)
  expect(live.position).toBe(30)
  expect(live.prior).toBe('spec')
  resetLivePlay({ scripts: [{ c1: 'V', c2: 'D', uA1: 0.9999999, uTie: 0.5, uA3: 0.5 }], schedule: (task) => task() })
  resetAgents({ io: syncIo })
  expect(play.current).toMatchObject({ c2: 'D', a1: 'check' })
  decide('check')
  await agentsReady()
  revealLive()
}

describe('DrawNumber : un tirage de regle, marque d\'un ticket (D-05, D-13, T-05-21)', () => {
  it('rend data-source="draw", data-value, l\'icone ticket et le texte masque agents.draw.tag dans le meme element', () => {
    const out = render(DrawNumber, { props: { value: 0.0734, testid: 'x' } }).body
    const tag = /<[^>]*data-testid="x"[^>]*>/.exec(out)![0]
    expect(tag).toContain('data-source="draw"')
    expect(attr(tag, 'data-value')).toBe('0.0734')
    const inner = out.slice(out.indexOf(tag) + tag.length, out.lastIndexOf('</span>'))
    expect(inner).toContain('<svg')
    expect(inner).toContain(fr['agents.draw.tag'])
    expect(inner).toContain('visually-hidden')
    // Jamais une methode : ni data-method, ni badge de methode.
    expect(out).not.toContain('data-method')
    expect(out).not.toContain('lv-method-badge')
    expect(unmarkedFloats(out)).toEqual([])
  })

  it('les trois decimales d\'un nombre exact, en francais et en anglais', () => {
    expect(textOf(render(DrawNumber, { props: { value: 0.1004 } }).body)).toContain('≈ 0,100')
    setLocale('en')
    expect(textOf(render(DrawNumber, { props: { value: 0.1004 } }).body)).toContain('≈ 0.100')
  })
})

describe('divulgation du tirage : repliee par defaut, epsilon-glouton et Thompson seulement (D-12)', () => {
  it('apres la revelation, ag-draw-toggle-eps et ag-draw-toggle-ts sont repliees (aria-expanded="false", aucun tirage rendu), les trois autres cartes n\'en ont pas', async () => {
    freshGame()
    await playAndFlush(3)
    revealLive()
    const out = html()
    for (const agent of ['eps', 'ts'] as const) {
      const card = cardOf(out, agent)
      const button = new RegExp(`<button\\b[^>]*data-testid="ag-draw-toggle-${agent}"[^>]*>`).exec(card)
      expect(button, agent).not.toBeNull()
      expect(attr(button![0], 'aria-expanded'), agent).toBe('false')
      // Replie, la region n'existe pas : aucun aria-controls ne la designe (IN-B04).
      expect(attr(button![0], 'aria-controls'), agent).toBeNull()
      expect(card, agent).toContain(fr['agents.draw.show'])
      expect(card, agent).not.toContain(fr['agents.draw.hide'])
      // Replie : ni le tirage, ni la table de la CPD tiree, ni la note.
      expect(card, agent).not.toContain(fr['agents.draw.note'])
      expect(card, agent).not.toContain(`data-testid="ag-draw-${agent}"`)
    }
    for (const agent of ['plugin', 'bayes', 'voi'] as const) expect(cardOf(out, agent), agent).not.toContain('ag-draw-toggle-')
    expect(out.split('ag-draw-toggle-').length - 1).toBe(2)
  })

  it('avant la revelation, aucune divulgation de tirage', async () => {
    freshGame()
    await playAndFlush(3)
    expect(html()).not.toContain('ag-draw-toggle-')
  })

  it('depliee, l\'epsilon-glouton montre agents.draw.eps (u par DrawNumber) et l\'action tiree quand le tirage est declenche, puis la note', () => {
    const triggered = epsRecord({ uEps: 0.034, uAct: 0.7, explore: true, reason: 'eps.explore', played: 'check' })
    const out = render(DrawDisclosure, { props: { agent: 'eps', record: triggered, open: true } }).body
    const button = /<button\b[^>]*data-testid="ag-draw-toggle-eps"[^>]*>/.exec(out)![0]
    expect(attr(button, 'aria-expanded')).toBe('true')
    expect(out).toContain(fr['agents.draw.hide'])
    const text = flat(textOf(out))
    expect(text).toContain(flat(fr['agents.draw.eps'].split('{u}')[0]!))
    expect(text).toContain(flat(fr['agents.draw.eps.act'].replace('{action}', 'check')))
    expect(text).toContain(flat(fr['agents.draw.note']))
    expect(/<[^>]*data-testid="ag-draw-eps-u"[^>]*>/.exec(out)![0]).toContain('data-source="draw"')
    // Un tirage au-dessus de epsilon n'a pas tire d'action : pas de ligne « action tiree ».
    const idle = render(DrawDisclosure, { props: { agent: 'eps', record: epsRecord({ uEps: 0.512, uAct: 0.2 }), open: true } }).body
    expect(flat(textOf(idle))).not.toContain(flat(fr['agents.draw.eps.act'].split('{action}')[0]!))
    expect(idle).toContain('data-source="draw"')
  })

  it('IN-B04 : aria-controls ne designe la region que lorsqu\'elle existe (repliee : aucun aria-controls)', () => {
    const record = epsRecord({ uEps: 0.034, uAct: 0.7, explore: true, reason: 'eps.explore', played: 'check' })
    const closed = render(DrawDisclosure, { props: { agent: 'eps', record, open: false } }).body
    const closedButton = /<button\b[^>]*data-testid="ag-draw-toggle-eps"[^>]*>/.exec(closed)![0]
    expect(closedButton).not.toContain('aria-controls')
    expect(closed).not.toContain('id="ag-draw-eps-body"')
    const open = render(DrawDisclosure, { props: { agent: 'eps', record, open: true } }).body
    const openButton = /<button\b[^>]*data-testid="ag-draw-toggle-eps"[^>]*>/.exec(open)![0]
    expect(attr(openButton, 'aria-controls')).toBe('ag-draw-eps-body')
    expect(open).toContain('id="ag-draw-eps-body"')
  })

  it('depliee, Thompson montre la CPD tiree : six lignes theta_V a phi_R en DrawNumber, dans une region defilante, puis la note', async () => {
    freshGame()
    await playAndFlush(2)
    revealLive()
    const record = agentRecords(2)!.ts!
    const out = render(DrawDisclosure, { props: { agent: 'ts', record, open: true } }).body
    expect(out).toContain(fr['agents.draw.ts.caption'].replace('{k}', '2'))
    const rows = [...out.matchAll(/data-testid="ag-draw-ts-(theta|phi)_([VDR])"/g)].map((m) => `${m[1]}_${m[2]}`)
    expect(rows).toEqual(['theta_V', 'theta_D', 'theta_R', 'phi_V', 'phi_D', 'phi_R'])
    const draw = record.draw
    expect(draw !== null && draw.kind === 'ts').toBe(true)
    if (draw !== null && draw.kind === 'ts') {
      for (const c of ['V', 'D', 'R'] as const) {
        const theta = new RegExp(`<[^>]*data-testid="ag-draw-ts-theta_${c}"[^>]*>`).exec(out)![0]
        const phi = new RegExp(`<[^>]*data-testid="ag-draw-ts-phi_${c}"[^>]*>`).exec(out)![0]
        expect(theta).toContain('data-source="draw"')
        expect(attr(theta, 'data-value')).toBe(String(draw.theta[c]))
        expect(attr(phi, 'data-value')).toBe(String(draw.phi[c]))
      }
    }
    expect(out).not.toContain('data-source="posterior"')
    expect(out).toMatch(/<div[^>]*role="region"[^>]*tabindex="0"[^>]*>\s*<table/)
    expect(flat(textOf(out))).toContain(flat(fr['agents.draw.note']))
    expect(unmarkedFloats(out)).toEqual([])
  })

  it('les valeurs de la table de Thompson sont des tirages : DrawNumber, aucun PosteriorNumber dans ag-vals-ts', async () => {
    freshGame()
    await playAndFlush(3)
    revealLive()
    const table = tableOf(html(), 'ts')
    expect(table).not.toContain('data-source="posterior"')
    expect(table.split('data-source="draw"').length - 1).toBe(2)
    expect(table).toContain(fr['agents.draw.tag'])
  })
})

describe('bandeau plug-in contre bayesien (D-14)', () => {
  it('cas concret : spec, graine 12, 30 mains d\'etape 1, premiere main (D, check) -> le bandeau nomme check pour le plug-in et mise pour le bayesien', async () => {
    await concreteCase()
    const out = html()
    const row = agentRecords(1)!
    expect(row.plugin!.played).toBe('check')
    expect(row.bayes!.played).toBe('mise')
    const banner = bannerOf(out)
    expect(flat(textOf(banner))).toBe(flat(fr['agents.diff.banner'].replace('{a1}', 'check').replace('{a2}', 'mise')))
    expect(banner).not.toContain(fr['agents.diff.same'])
    expect(out.split('data-testid="ag-diff"').length - 1).toBe(1)
  })

  it('le bandeau est en tete de #agents-why : apres le curseur, avant les cartes', async () => {
    await concreteCase()
    const out = html()
    const diff = out.indexOf('data-testid="ag-diff"')
    expect(diff).toBeGreaterThan(out.indexOf('data-testid="ag-scrub-why"'))
    expect(diff).toBeLessThan(out.indexOf('data-testid="ag-card-plugin"'))
  })

  it('en anglais, le bandeau est celui de la langue', async () => {
    await concreteCase()
    setLocale('en')
    const out = html()
    const banner = bannerOf(out)
    expect(flat(textOf(banner))).toBe(flat(en['agents.diff.banner'].replace('{a1}', en['action.check']).replace('{a2}', en['action.mise'])))
  })

  it('sur une main ou les deux gloutons jouent la meme action : agents.diff.same', async () => {
    freshGame()
    await playAndFlush(4)
    revealLive()
    for (let k = 1; k <= 4; k++) {
      const row = agentRecords(k)!
      setCursor(k)
      const out = html()
      const banner = bannerOf(out)
      if (row.plugin!.played === row.bayes!.played) {
        expect(flat(textOf(banner)), `main ${k}`).toBe(flat(fr['agents.diff.same']))
      } else {
        expect(flat(textOf(banner)), `main ${k}`).toContain(flat(fr['agents.diff.banner'].split('{a1}')[0]!))
      }
    }
    // Au moins une main de la partie scriptee ou ils s'accordent (le cas courant).
    const agree = [1, 2, 3, 4].filter((k) => agentRecords(k)!.plugin!.played === agentRecords(k)!.bayes!.played)
    expect(agree.length).toBeGreaterThan(0)
  })

  it('avant la revelation, aucun bandeau ; la revelation seule le fait paraitre', async () => {
    freshGame()
    await playAndFlush(3)
    expect(html()).not.toContain('ag-diff')
    revealLive()
    expect(html()).toContain('data-testid="ag-diff"')
  })
})

// ---- Choix de l'horizon VOI dans sa carte, rejeu signale (plan 05-09, tache 3) ----

/** Executeur a portillon : cession immediate, ou en attente tant que `hold` est vrai (un rejeu qu'on peut regarder en cours). */
function gatedIo(): { io: IoFactory; hold(): void; release(): void } {
  let held = false
  const waiting: (() => void)[] = []
  const io: IoFactory = (isCancelled, onProgress) => {
    let ticks = 0
    return {
      now: () => (ticks += 1),
      yieldToUi: () => (held ? new Promise<void>((resolve) => void waiting.push(resolve)) : Promise.resolve()),
      isCancelled,
      onProgress,
    }
  }
  return {
    io,
    hold: () => {
      held = true
    },
    release: () => {
      held = false
      for (const w of waiting.splice(0)) w()
    },
  }
}

/** Les balises `<input>` d'un fragment. */
const inputsOf = (markup: string): string[] => [...markup.matchAll(/<input\b[^>]*>/g)].map((m) => m[0])

describe('HorizonPicker : pastilles fermees sur VOI_HORIZONS, aucune saisie libre (D-11, T-05-23)', () => {
  it('ag-horizon est un fieldset agents.horizon.group a trois radios ag-horizon-10, -50, -200, avec 50 coche par defaut', () => {
    const card = cardOf(html(), 'voi')
    expect(card).toContain('data-testid="ag-horizon"')
    const fieldset = card.slice(card.indexOf('<fieldset'), card.indexOf('</fieldset>'))
    expect(fieldset).toContain(fr['agents.horizon.group'])
    const inputs = inputsOf(fieldset)
    expect(inputs.map((tag) => attr(tag, 'data-testid'))).toEqual(VOI_HORIZONS.map((h) => `ag-horizon-${h}`))
    expect(VOI_HORIZONS).toEqual([10, 50, 200])
    for (const tag of inputs) {
      expect(attr(tag, 'type')).toBe('radio')
      expect(attr(tag, 'name')).toBe('ag-horizon')
    }
    expect(inputs.filter((tag) => /\schecked\b/.test(tag)).map((tag) => attr(tag, 'data-testid'))).toEqual(['ag-horizon-50'])
    // Libelles : agents.horizon.option, et la note sous le groupe.
    for (const h of VOI_HORIZONS) expect(fieldset).toContain(fr['agents.horizon.option'].replace('{h}', String(h)))
    expect(fieldset).toContain(fr['agents.horizon.note'])
  })

  it('aucun champ de saisie libre dans la page des agents : toute entree est une pastille radio, une case des series (plan 05-11) ou le curseur de main natif', async () => {
    freshGame()
    await playAndFlush(2)
    revealLive()
    for (const tag of inputsOf(html())) expect(attr(tag, 'type'), tag).toMatch(/^(radio|range|checkbox)$/)
    // Les seules cases a cocher sont celles des series.
    for (const tag of inputsOf(html()).filter((tag) => attr(tag, 'type') === 'checkbox')) expect(attr(tag, 'data-testid'), tag).toMatch(/^ag-series-/)
    const card = cardOf(html(), 'voi')
    expect(inputsOf(card).every((tag) => attr(tag, 'type') === 'radio')).toBe(true)
    expect(card).not.toMatch(/type="(text|number|search)"/)
  })

  it('chaque pastille est une cible de 44 px (la source la declare) et la carte VOI porte la definition de l\'horizon courant', () => {
    const source = readFileSync(new URL('../src/ui/HorizonPicker.svelte', import.meta.url), 'utf8')
    expect(source).toMatch(/min-height:\s*var\(--touch-min\)/)
    expect(source).toMatch(/min-width:\s*var\(--touch-min\)/)
    const card = cardOf(html(), 'voi')
    expect(flat(textOf(card))).toContain(flat(fr['agents.horizon.def'].replace('{h}', '50')))
  })

  it('l\'horizon repond a setHorizon : la pastille cochee, la regle et la definition citent le nouvel horizon', async () => {
    freshGame()
    await playAndFlush(3)
    setHorizon(200)
    await agentsReady()
    const card = cardOf(html(), 'voi')
    const checked = inputsOf(card).filter((tag) => /\schecked\b/.test(tag))
    expect(checked.map((tag) => attr(tag, 'data-testid'))).toEqual(['ag-horizon-200'])
    expect(flat(textOf(card))).toContain(flat(fr['agents.a.voi.rule'].replaceAll('{h}', '200')))
    expect(flat(textOf(card))).toContain(flat(fr['agents.horizon.def'].replace('{h}', '200')))
    expect(flat(textOf(card))).not.toContain(flat(fr['agents.horizon.def'].replace('{h}', '50')))
  })

  it('le selecteur reste utilisable avant la revelation et n\'ajoute aucune donnee : pas de data-value, pas de data-source', async () => {
    freshGame()
    await playAndFlush(3)
    expect(live.revealed).toBe(false)
    setHorizon(10)
    await agentsReady()
    const out = html()
    expect(out).toContain('data-testid="ag-horizon-10"')
    expect(out).not.toContain('data-value')
    expect(out).not.toContain('data-source')
    expect(out).not.toContain('ag-vals-')
  })

  it('le source appelle setHorizon( au changement d\'une pastille', () => {
    const source = readFileSync(new URL('../src/ui/HorizonPicker.svelte', import.meta.url), 'utf8')
    expect(source).toContain('setHorizon(')
  })
})

describe('rejeu de l\'agent VOI apres un changement d\'horizon (D-11)', () => {
  it('pendant le rejeu, la carte VOI est aria-busy avec une <progress> determinee ; les quatre autres cartes ne le sont pas ; a la fin tout s\'efface', async () => {
    const gate = gatedIo()
    resetLive()
    resetLivePlay({ scripts: stageTwoScripts(live.seed, 24), schedule: (task) => task() })
    resetAgents({ io: gate.io })
    await playAndFlush(5)
    revealLive()
    expect(cardOf(html(), 'voi')).not.toContain('aria-busy')
    gate.hold()
    setHorizon(200)
    const during = html()
    const voi = cardOf(during, 'voi')
    expect(voi).toContain('aria-busy="true"')
    const progress = /<progress\b[^>]*>/.exec(voi)
    expect(progress).not.toBeNull()
    expect(attr(progress![0], 'max')).toBe('5')
    expect(attr(progress![0], 'value')).toBe('0')
    expect(attr(progress![0], 'aria-label')).not.toBeNull()
    for (const agent of ['plugin', 'bayes', 'eps', 'ts'] as const) {
      expect(cardOf(during, agent), agent).not.toContain('aria-busy')
      expect(cardOf(during, agent), agent).not.toContain('<progress')
    }
    // La carte VOI cite deja 200 (regle et pastille), et aucune de ses decisions n'est montree tant qu'elle rejoue.
    expect(flat(textOf(voi))).toContain(flat(fr['agents.a.voi.rule'].replaceAll('{h}', '200')))
    expect(voi).not.toContain('ag-vals-voi')
    gate.release()
    await agentsReady()
    const after = cardOf(html(), 'voi')
    expect(after).not.toContain('aria-busy')
    expect(after).not.toContain('<progress')
    expect(after).toContain('data-testid="ag-vals-voi"')
  })

  it('une seule annonce du rejeu : agents.horizon.changed dans la zone de statut, jamais repetee dans la carte', async () => {
    const gate = gatedIo()
    resetLive()
    resetLivePlay({ scripts: stageTwoScripts(live.seed, 24), schedule: (task) => task() })
    resetAgents({ io: gate.io })
    await playAndFlush(4)
    revealLive()
    gate.hold()
    setHorizon(10)
    const out = html()
    const announced = fr['agents.horizon.changed'].replace('{h}', '10').replace('{k}', '4')
    expect(out.split(announced).length - 1).toBe(1)
    expect(out.slice(out.indexOf('data-testid="ag-status"'))).toContain(announced)
    gate.release()
    await agentsReady()
  })
})

describe('le nom de l\'agent VOI n\'apparait jamais sans son horizon (D-11)', () => {
  it('dans tout #agents, le nom n\'est que dans la carte VOI, a cote de ses pastilles d\'horizon, et sa legende le suit de son horizon', async () => {
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const dict = lang === 'fr' ? fr : en
      freshGame()
      await playAndFlush(3)
      revealLive()
      for (const h of [50, 200] as const) {
        setHorizon(h)
        await agentsReady()
        const out = html()
        const card = cardOf(out, 'voi')
        const name = dict['agents.a.voi.name']
        expect(out.replace(card, ''), `${lang} ${h}`).not.toContain(name)
        const withHorizon = dict['agents.horizon.option'].replace('{h}', String(h))
        expect(card, `${lang} ${h}`).toContain(withHorizon)
        // Chaque autre occurrence du nom (la legende de la table) porte l'horizon dans le meme element.
        const occurrences = [...card.matchAll(new RegExp(`<caption\\b[^>]*>([^<]*)</caption>`, 'g'))].map((m) => m[1]!)
        expect(occurrences.length).toBe(1)
        expect(occurrences[0]!).toContain(name)
        expect(occurrences[0]!).toContain(withHorizon)
      }
    }
  })
})
