import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AGENT_IDS, type AgentId } from '../src/core/agents/constants'
import { agentStep } from '../src/core/agents/step'
import { PosteriorError } from '../src/core/posterior/error'
import { stageTwoScripts } from '../src/core/posterior/session'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import {
  agentGainSeries,
  agentRecords,
  agentStartCounts,
  agents,
  agentsReady,
  agentsStatus,
  exploreCount,
  learnerRegretSeries,
  oracleGainSeries,
  recordListenerFailure,
  regretSeries,
  resetAgents,
  setCursor,
  setHorizon,
  shownHand,
  toggleSeries,
} from '../src/state/agents.svelte'
import type { BatchIo } from '../src/state/batches'
import { countsAt, live, livePlayer, requestPosition, resetLive, revealLive, revealedJ1 } from '../src/state/live.svelte'
import { decide, learnerContexts, nextHand, onStageTwo, play, resetLivePlay, restartGame, stageTwoDeals } from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'

// Store des agents : chaque main terminee par l'apprenant est rejouee par les cinq agents sur la meme donne, a partir du posterior
// de l'etape 1 gele par la partie. Scripts explicites (prise `scripts` de `resetLivePlay`) : la partie est entierement determinee.

// Des parties de dizaines de mains, cinq agents par main : delai explicite, la machine peut etre chargee par d'autres executions.
vi.setConfig({ testTimeout: 30_000 })

const SCRIPTS = 60
/** Longueur des parties du bloc « donne commune ». */
const LONG = 40

type IoFactory = (isCancelled: () => boolean, onProgress: (done: number, total: number) => void) => BatchIo

/** Executeur de test : horloge a pas fixe, cession immediate. Un lot fait une trentaine d'etapes. */
const syncIo: IoFactory = (isCancelled, onProgress) => {
  let ticks = 0
  return { now: () => (ticks += 1), yieldToUi: () => Promise.resolve(), isCancelled, onProgress }
}

/** Executeur differe : la cession n'aboutit qu'apres `release()`, comme un navigateur qui n'a pas encore rendu la main. */
function deferredIo(): { io: IoFactory; release(): void } {
  let open = false
  const waiting: (() => void)[] = []
  const io: IoFactory = (isCancelled, onProgress) => {
    let ticks = 0
    return {
      now: () => (ticks += 1),
      yieldToUi: () => (open ? Promise.resolve() : new Promise<void>((resolve) => void waiting.push(resolve))),
      isCancelled,
      onProgress,
    }
  }
  return {
    io,
    release: () => {
      open = true
      for (const w of waiting.splice(0)) w()
    },
  }
}

function fresh(options: Parameters<typeof resetAgents>[0] = { io: syncIo }): void {
  resetLive()
  resetLivePlay({ scripts: stageTwoScripts(live.seed, SCRIPTS), schedule: (task) => task() })
  resetAgents(options)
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

/** Joue `n` mains puis attend que les agents les aient toutes calculees. */
async function playAndFlush(n: number): Promise<void> {
  playHands(n)
  await agentsReady()
}

describe('les cinq agents jouent la donne de l\'apprenant (D-02)', () => {
  it('apres trois mains, chaque agent a trois enregistrements, sur les memes c2 et a1 que l\'apprenant', async () => {
    await playAndFlush(3)
    revealLive()
    const learner = learnerContexts()
    expect(learner).toHaveLength(3)
    for (let k = 1; k <= 3; k++) {
      const row = agentRecords(k)!
      expect(Object.keys(row)).toEqual([...AGENT_IDS])
      for (const a of AGENT_IDS) {
        expect(row[a]!.c2).toBe(learner[k - 1]!.c2)
        expect(row[a]!.a1).toBe(learner[k - 1]!.a1)
        expect(row[a]!.k).toBe(k - 1)
        expect(row[a]!.agent).toBe(a)
      }
    }
    expect(agentRecords(4)).toBeNull()
  })

  it('stageTwoDeals rend les mains terminees dans l\'ordre, avec les memes c2 et a1 que learnerContexts', async () => {
    await playAndFlush(4)
    const deals = stageTwoDeals()
    const learner = learnerContexts()
    expect(deals.map((d) => d.k)).toEqual([0, 1, 2, 3])
    expect(deals.map((d) => [d.c2, d.a1])).toEqual(learner.map((l) => [l.c2, l.a1]))
    // La donne ne porte ni script ni carte de J1 : seulement k, c2, a1 et resolve.
    expect(Object.keys(deals[0]!).sort()).toEqual(['a1', 'c2', 'k', 'resolve'])
  })

  it('un agent qui se couche (ou dont J1 se couche) n\'observe pas la carte de J1 sur cette main', async () => {
    await playAndFlush(LONG)
    revealLive()
    let folds = 0
    let shown = 0
    for (let k = 1; k <= LONG; k++) {
      const row = agentRecords(k)!
      for (const a of AGENT_IDS) {
        const r = row[a]!
        if (r.a1 === 'mise' && r.played === 'couche') {
          folds += 1
          expect(r.observed.shown, `${a} main ${k}`).toBe(false)
          expect('c1' in r.observed, `${a} main ${k}`).toBe(false)
        }
        if (r.observed.shown) shown += 1
      }
    }
    expect(folds).toBeGreaterThan(0)
    expect(shown).toBeGreaterThan(0)
  }, 60_000)

  it('le plug-in et le predictif gardent les memes observations tant qu\'ils jouent la meme action', async () => {
    await playAndFlush(LONG)
    revealLive()
    let same = 0
    for (let k = 1; k <= LONG; k++) {
      const row = agentRecords(k)!
      if (row.plugin!.played !== row.bayes!.played) break
      expect(row.plugin!.observed).toEqual(row.bayes!.observed)
      expect(row.plugin!.gain).toBe(row.bayes!.gain)
      same += 1
    }
    expect(same).toBeGreaterThan(0)
  }, 60_000)

  it('chaque agent decide depuis ses propres comptes : le gain enregistre est celui de son action sur la donne commune', async () => {
    await playAndFlush(6)
    revealLive()
    for (let k = 1; k <= 6; k++) {
      for (const a of AGENT_IDS) {
        const r = agentRecords(k)![a]!
        expect(Number.isInteger(r.gain)).toBe(true)
        expect(r.gain).toBeGreaterThanOrEqual(-2)
        expect(r.gain).toBeLessThanOrEqual(2)
        // L'action observee est celle que l'agent a jouee.
        expect(r.observed.a2).toBe(r.played)
      }
    }
  })
})

describe('depart des agents et remise a zero (D-01, D-02)', () => {
  it('restartGame vide les cinq historiques', async () => {
    await playAndFlush(3)
    revealLive()
    expect(agentRecords(1)).not.toBeNull()
    restartGame()
    expect(agentRecords(1)).toBeNull()
    expect(agentStartCounts()).toBeNull()
    await playAndFlush(1)
    expect(Object.keys(agentRecords(1)!)).toEqual([...AGENT_IDS])
    expect(agentRecords(2)).toBeNull()
  })

  it('resetLivePlay remet aussi les agents a zero', async () => {
    await playAndFlush(2)
    resetLivePlay({ scripts: stageTwoScripts(live.seed, SCRIPTS), schedule: (task) => task() })
    revealLive()
    expect(agentRecords(1)).toBeNull()
  })

  it('apres la premiere main, requestPosition et le lecteur ne bougent plus : le depart des agents est inchange', async () => {
    await requestPosition(12)
    livePlayer.goto(12)
    expect(live.position).toBe(12)
    decide(play.current!.legal[0]!)
    expect(live.locked).toBe(true)
    const start = agentStartCounts()!
    expect(start).toEqual(countsAt(12))
    nextHand()
    await requestPosition(20)
    livePlayer.goto(20)
    expect(live.position).toBe(12)
    await playAndFlush(2)
    expect(agentStartCounts()).toEqual(start)
    expect(agentStartCounts()).toEqual(countsAt(12))
  })

  it('le depart est une copie : modifier le tableau rendu ne change pas celui des agents', async () => {
    await playAndFlush(1)
    const a = agentStartCounts()!
    ;(a as number[])[0] = 999
    expect(agentStartCounts()![0]).not.toBe(999)
  })
})

describe('file en lots : decide ne attend pas les agents, retard, erreurs, remise a zero (D-02)', () => {
  it('avec une io differee, decide et nextHand reviennent avant les agents ; le retard est annonce une seule fois ; la file se vide ensuite', async () => {
    const gate = deferredIo()
    fresh({ io: gate.io })
    playHands(3)
    expect(play.hand).toBe(4)
    expect(agents.computed).toBeLessThan(3)
    expect(agents.busy).toBe(true)
    expect(agentsStatus.text).toContain('Les agents ont joué')
    const announced = agentsStatus.text
    playHands(1)
    expect(agentsStatus.text).toBe(announced)
    revealLive()
    expect(agentRecords(1)).toBeNull()
    gate.release()
    await agentsReady()
    expect(agents.computed).toBe(4)
    expect(agents.busy).toBe(false)
    expect(agentsStatus.text).toBe('')
    expect(Object.keys(agentRecords(4)!)).toEqual([...AGENT_IDS])
  })

  it('une erreur de posterior de Thompson a la main 2 arrete Thompson seul : les quatre autres finissent', async () => {
    fresh({
      io: syncIo,
      step: (agent, input) => {
        if (agent === 'ts' && input.k === 1) throw new PosteriorError('impossible', 'panne simulee')
        return agentStep(agent, input)
      },
    })
    await playAndFlush(5)
    expect(agents.errors.ts).toEqual({ k: 2, kind: 'impossible' })
    for (const a of AGENT_IDS) if (a !== 'ts') expect(agents.errors[a]).toBeUndefined()
    revealLive()
    expect(agentRecords(1)!.ts).toBeDefined()
    expect(agentRecords(2)!.ts).toBeUndefined()
    for (const a of AGENT_IDS) if (a !== 'ts') expect(agentRecords(5)![a]).toBeDefined()
    expect(agents.computed).toBe(5)
    await playAndFlush(2)
    expect(agents.errors.ts!.k).toBe(2)
    expect(agentRecords(7)!.ts).toBeUndefined()
    expect(agentRecords(7)!.voi).toBeDefined()
  })

  it('WR-A03 : un ecouteur qui leve ne casse ni decide, ni la partie, ni les ecouteurs suivants ; l\'erreur lui est rendue', () => {
    const failures: { error: unknown; k: number | null }[] = []
    let later = 0
    const stop = onStageTwo({
      hand() {
        throw new Error('panne de l\'ecouteur')
      },
      reset() {
        throw new Error('panne de la remise a zero')
      },
      fail(error, deal) {
        failures.push({ error, k: deal === null ? null : deal.k })
      },
    })
    const stopLater = onStageTwo({ hand: () => void (later += 1), reset: () => undefined })
    try {
      expect(() => decide(play.current!.legal[0]!)).not.toThrow()
      // La main de l'apprenant est bien terminee (phase, gain, verrou) et syncPlay a tourne : on peut passer a la suivante.
      expect(play.phase).toBe('done')
      expect(play.started).toBe(true)
      expect(stageTwoDeals().length).toBe(1)
      expect(later).toBe(1)
      expect(failures.map((f) => f.k)).toEqual([0])
      expect((failures[0]!.error as Error).message).toBe('panne de l\'ecouteur')
      expect(() => nextHand()).not.toThrow()
      expect(play.hand).toBe(2)
      expect(() => restartGame()).not.toThrow()
      expect(failures.map((f) => f.k)).toEqual([0, null])
      expect(play.hand).toBe(1)
    } finally {
      stop()
      stopLater()
    }
  })

  it('WR-A03 : recordListenerFailure arrete les agents encore actifs a cette main, avec la nature de l\'erreur (jamais avant la revelation)', () => {
    recordListenerFailure(new PosteriorError('impossible', 'panne simulee'), { k: 3, c2: 'D', a1: 'check', resolve: () => { throw new Error('inutile') } })
    for (const a of AGENT_IDS) expect(agents.errors[a], a).toEqual({ k: 4, kind: 'impossible' })
    recordListenerFailure(new Error('autre'), null)
    for (const a of AGENT_IDS) expect(agents.errors[a], a).toEqual({ k: 4, kind: 'impossible' })
    expect(agentRecords(1)).toBeNull()
  })

  it('restartGame vide aussi la file, le curseur et le retard : rien n\'arrive de l\'ancienne partie', async () => {
    const gate = deferredIo()
    fresh({ io: gate.io })
    playHands(3)
    setCursor(2)
    restartGame()
    expect(agents.cursor).toBeNull()
    expect(agents.computed).toBe(0)
    expect(agents.busy).toBe(false)
    gate.release()
    await agentsReady()
    revealLive()
    expect(agentRecords(1)).toBeNull()
    expect(agents.computed).toBe(0)
  })

  it('la confirmation de « Recommencer la partie » dit que les agents repartent aussi (agents.restart.also)', () => {
    const source = readFileSync(new URL('../src/ui/LiveHand.svelte', import.meta.url), 'utf8')
    const box = source.slice(source.indexOf('data-testid="lv-restart-box"'))
    const end = box.indexOf('lv-restart-confirm')
    expect(box.slice(0, end)).toContain("t('agents.restart.also')")
    expect(fr['agents.restart.also']).toContain('agents')
    expect(en['agents.restart.also']).toContain('agents')
  })
})

describe('rejeu du VOI quand l\'horizon change (D-11)', () => {
  /** Les enregistrements d'un agent, copies en profondeur (le store les republie, ils ne sont jamais mutes apres). */
  const snapshot = (a: AgentId, n: number): unknown[] => {
    revealLive()
    const out: unknown[] = []
    for (let k = 1; k <= n; k++) out.push(structuredClone(agentRecords(k)![a]))
    return out
  }

  it('setHorizon(200) apres dix mains rejoue le seul VOI, a l\'identique d\'une partie jouee des le depart avec 200', async () => {
    await playAndFlush(10)
    const before = Object.fromEntries(AGENT_IDS.map((a) => [a, snapshot(a, 10)])) as Record<AgentId, unknown[]>
    setHorizon(200)
    await agentsReady()
    expect(agents.horizon).toBe(200)
    const after = Object.fromEntries(AGENT_IDS.map((a) => [a, snapshot(a, 10)])) as Record<AgentId, unknown[]>
    for (const a of AGENT_IDS) if (a !== 'voi') expect(after[a], a).toEqual(before[a])
    expect(after.voi).not.toEqual(before.voi)
    expect(agentsStatus.text).toBe(fr['agents.horizon.changed'].replace('{h}', '200').replace('{k}', '10'))

    // Une partie neuve, memes scripts, memes actions de l'apprenant, horizon 200 des la premiere main.
    fresh()
    setHorizon(200)
    await playAndFlush(10)
    expect(snapshot('voi', 10)).toEqual(after.voi)
    for (const a of AGENT_IDS) expect(snapshot(a, 10), a).toEqual(after[a])
  }, 60_000)

  it('mesure du rejeu : 50 mains, seul le VOI recalcule (50 decisions), cout par main consigne', async () => {
    const calls: Record<string, number> = {}
    fresh({
      io: syncIo,
      step: (agent, input) => {
        calls[agent] = (calls[agent] ?? 0) + 1
        return agentStep(agent, input)
      },
    })
    await playAndFlush(50)
    for (const a of AGENT_IDS) expect(calls[a]).toBe(50)
    for (const a of AGENT_IDS) calls[a] = 0
    const t0 = performance.now()
    setHorizon(200)
    await agentsReady()
    const ms = performance.now() - t0
    expect(calls.voi).toBe(50)
    for (const a of AGENT_IDS) if (a !== 'voi') expect(calls[a], a).toBe(0)
    // Aucune borne de temps (la machine varie) : le chiffre est consigne dans le SUMMARY.
    console.log(`[mesure rejeu VOI] 50 mains rejouees en ${ms.toFixed(0)} ms, soit ${(ms / 50).toFixed(1)} ms par main`)
  }, 60_000)

  it('setHorizon : un horizon hors liste est refuse, le meme horizon ne rejoue rien', async () => {
    await playAndFlush(3)
    expect(() => setHorizon(7 as never)).toThrow(RangeError)
    const text = agentsStatus.text
    setHorizon(50)
    expect(agentsStatus.text).toBe(text)
    expect(agents.horizon).toBe(50)
  })
})

describe('curseur, series cochees et acces gardes par la revelation (D-06 amende, T-05-16)', () => {
  it('setCursor(1) fixe la main affichee, setCursor(null) revient a la derniere main calculee ; toggleSeries ne touche que sa serie', async () => {
    await playAndFlush(4)
    setCursor(1)
    expect(shownHand()).toBe(1)
    setCursor(null)
    expect(shownHand()).toBe(4)
    expect(() => setCursor(5)).toThrow(RangeError)
    expect(() => setCursor(0)).toThrow(RangeError)
    const before = { ...agents.series }
    expect(before).toEqual({ you: true, plugin: true, bayes: true, eps: true, ts: true, voi: true, oracle: false })
    toggleSeries('eps')
    expect(agents.series).toEqual({ ...before, eps: false })
    toggleSeries('oracle')
    expect(agents.series.oracle).toBe(true)
  })

  it('avant « Reveler J1 » : aucune donnee d\'agent ni regret ne sort du store ; apres : series de la bonne longueur, regrets >= 0 et croissants', async () => {
    await playAndFlush(12)
    expect(live.revealed).toBe(false)
    expect(revealedJ1()).toBeNull()
    expect(agentRecords(1)).toBeNull()
    expect(learnerRegretSeries()).toBeNull()
    expect(oracleGainSeries()).toBeNull()
    for (const a of AGENT_IDS) {
      expect(agentGainSeries(a), a).toBeNull()
      expect(regretSeries(a), a).toBeNull()
      expect(exploreCount(a, 12), a).toBeNull()
    }
    revealLive()
    for (const a of AGENT_IDS) {
      const gains = agentGainSeries(a)!
      expect(gains).toHaveLength(12)
      const sum = Array.from({ length: 12 }, (_, i) => agentRecords(i + 1)![a]!.gain).reduce((x, y) => x + y, 0)
      expect(gains.at(-1)).toBe(sum)
      const regret = regretSeries(a)!
      expect(regret).toHaveLength(12)
      expect(regret[0]!).toBeGreaterThanOrEqual(0)
      for (let i = 1; i < regret.length; i++) expect(regret[i]!).toBeGreaterThanOrEqual(regret[i - 1]!)
    }
    const learner = learnerRegretSeries()!
    expect(learner).toHaveLength(12)
    expect(learner[0]!).toBeGreaterThanOrEqual(0)
    for (let i = 1; i < learner.length; i++) expect(learner[i]!).toBeGreaterThanOrEqual(learner[i - 1]!)
    expect(oracleGainSeries()).toHaveLength(12)
  }, 60_000)

  it('exploreCount : null pour les gloutons, un entier pour eps, ts et voi', async () => {
    await playAndFlush(12)
    revealLive()
    expect(exploreCount('plugin', 12)).toBeNull()
    expect(exploreCount('bayes', 12)).toBeNull()
    for (const a of ['eps', 'ts', 'voi'] as const) {
      const n = exploreCount(a, 12)!
      expect(Number.isInteger(n), a).toBe(true)
      expect(n).toBeGreaterThanOrEqual(0)
      expect(n).toBeLessThanOrEqual(12)
      expect(exploreCount(a, 6)!).toBeLessThanOrEqual(n)
    }
  }, 60_000)
})
