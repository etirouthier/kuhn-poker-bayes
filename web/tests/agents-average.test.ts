import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAverageRun, type AvgBase, type AvgResult } from '../src/core/agents/average'
import { AGENT_IDS } from '../src/core/agents/constants'
import { stageTwoScripts } from '../src/core/posterior/session'
import { agents, averageReady, resetAgents, runAverage } from '../src/state/agents.svelte'
import type { BatchIo } from '../src/state/batches'
import { live, resetLive } from '../src/state/live.svelte'
import { decide, nextHand, play, resetLivePlay } from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'

// Moyenne sur de nombreux J1 (LIVE-09, D-09 amende) : le moteur leger joue les cinq agents sur des J1 tires de la loi de generation.
// Des runs reduits (2 J1, quelques mains) : chaque main coute cinq posteriors Gibbs, la machine peut etre chargee par d'autres executions.
vi.setConfig({ testTimeout: 120_000 })

const BASE: AvgBase = { seed: 7, prior: 'spec', position: 5, hands: 4, horizon: 50, j1Count: 2 }

type IoFactory = (isCancelled: () => boolean, onProgress: (done: number, total: number) => void) => BatchIo

/** Executeur de test : horloge a pas fixe, cession immediate. */
const syncIo: IoFactory = (isCancelled, onProgress) => {
  let ticks = 0
  return { now: () => (ticks += 1), yieldToUi: () => Promise.resolve(), isCancelled, onProgress }
}

function runAll(base: AvgBase): AvgResult {
  const run = createAverageRun(base)
  for (let i = 0; i < run.total; i++) run.step(i)
  return run.result()
}

describe('createAverageRun : un J1 joue par les cinq agents avec le moteur leger', () => {
  it('2 J1 de 4 mains : j1Done 2, cinq agents, quatre points par courbe, methode « par tirages »', () => {
    const run = createAverageRun(BASE)
    expect(run.total).toBe(8)
    for (let i = 0; i < run.total; i++) run.step(i)
    const r = run.result()
    expect(r.method).toBe('sampled')
    expect(r.j1Done).toBe(2)
    expect(r.hands).toBe(4)
    expect(Object.keys(r.gain)).toEqual([...AGENT_IDS])
    expect(Object.keys(r.regret)).toEqual([...AGENT_IDS])
    for (const a of AGENT_IDS) {
      expect(r.gain[a]).toHaveLength(4)
      expect(r.regret[a]).toHaveLength(4)
      expect(r.gain[a].map((p) => p.k)).toEqual([1, 2, 3, 4])
      for (const p of [...r.gain[a], ...r.regret[a]]) {
        expect(p.n).toBe(2)
        expect(Number.isFinite(p.mean)).toBe(true)
      }
      // Le regret est un cumul de termes >= 0 : jamais negatif ni decroissant.
      const regrets = r.regret[a].map((p) => p.mean)
      for (let k = 0; k < regrets.length; k++) {
        expect(regrets[k]!).toBeGreaterThanOrEqual(0)
        if (k > 0) expect(regrets[k]!).toBeGreaterThanOrEqual(regrets[k - 1]! - 1e-12)
      }
    }
    // Le compte d'exploration n'existe que pour les trois agents qui explorent.
    expect(r.explore.plugin).toBeNull()
    expect(r.explore.bayes).toBeNull()
    for (const a of ['eps', 'ts', 'voi'] as const) expect(r.explore[a]!.n).toBe(2)
  })

  it('une etape rejouee ou sautee est refusee : le run est lu dans l\'ordre', () => {
    const run = createAverageRun(BASE)
    expect(() => run.step(1)).toThrow(RangeError)
    run.step(0)
    expect(() => run.step(0)).toThrow(RangeError)
    expect(() => createAverageRun({ ...BASE, hands: 0 })).toThrow(RangeError)
  })

  it('un J1 inacheve n\'entre dans aucun agregat', () => {
    const run = createAverageRun(BASE)
    for (let i = 0; i < 6; i++) run.step(i)
    expect(run.result().j1Done).toBe(1)
    for (const a of AGENT_IDS) expect(run.result().gain[a][0]!.n).toBe(1)
  })

  it('meme base, meme resultat ; autre graine, autre resultat', () => {
    const a = runAll(BASE)
    expect(runAll(BASE)).toEqual(a)
    expect(runAll({ ...BASE, seed: BASE.seed + 1 })).not.toEqual(a)
  })
})

function fresh(): void {
  resetLive()
  resetLivePlay({ scripts: stageTwoScripts(live.seed, 40), schedule: (task) => task() })
  resetAgents({ io: syncIo, avgJ1Count: 2 })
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

describe('le store lance la moyenne sur des J1 de simulation', () => {
  it('sans main d\'etape 2, la moyenne ne se lance pas', () => {
    expect(runAverage()).toBe(false)
    expect(agents.avg.status).toBe('idle')
    expect(agents.avg.result).toBeNull()
    expect(agents.avg.setting).toBeNull()
  })

  it('apres trois mains : 2 J1 de 3 mains, methode « par tirages », progression et fin', async () => {
    playHands(3)
    expect(runAverage()).toBe(true)
    expect(agents.avg.status).toBe('running')
    await averageReady()
    expect(agents.avg.status).toBe('done')
    expect(agents.avg.done).toBe(agents.avg.total)
    expect(agents.avg.total).toBe(6)
    expect(agents.avg.result!.method).toBe('sampled')
    expect(agents.avg.result!.j1Done).toBe(2)
    expect(agents.avg.result!.hands).toBe(3)
    for (const a of AGENT_IDS) expect(agents.avg.result!.gain[a]).toHaveLength(3)
    expect(agents.avg.capped).toBe(false)
  })
})
