import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { aggregate, createAverageRun, quantile7, studentQuantile, type AvgBase, type AvgResult } from '../src/core/agents/average'
import { AGENT_IDS, AVG_MAX_HANDS } from '../src/core/agents/constants'
import { legalA2 } from '../src/core/kuhn/network'
import { stageTwoScripts } from '../src/core/posterior/session'
import {
  agents,
  agentsReady,
  averageReady,
  avgStale,
  cancelAverage,
  resetAgents,
  runAverage,
  setAvgMetric,
  setHorizon,
  type AgentStepFn,
} from '../src/state/agents.svelte'
import type { BatchIo } from '../src/state/batches'
import { live, livePlayer, requestPosition, resetLive, setLivePrior, unlockLive } from '../src/state/live.svelte'
import { decide, nextHand, play, resetLivePlay, restartGame } from '../src/state/liveplay.svelte'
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

// ---- Tache 2 : Student, centiles de type 7, arret partiel, perimee et plafond ----

describe('studentQuantile : le quantile a 97,5 % de la loi de Student (valeurs de table)', () => {
  it.each([
    [29, 2.04523],
    [19, 2.093024],
    [9, 2.262157],
    [99, 1.984217],
    [1, 12.706205],
    [2, 4.302653],
    [3, 3.182446],
    [4, 2.776445],
  ])('%i degres de liberte : %f', (df, expected) => {
    expect(Math.abs(studentQuantile(df, 0.975) - expected)).toBeLessThanOrEqual(5e-7)
  })

  it('est symetrique, croissant en p, et refuse un domaine invalide', () => {
    expect(studentQuantile(9, 0.5)).toBe(0)
    expect(Math.abs(studentQuantile(9, 0.025) + studentQuantile(9, 0.975))).toBeLessThanOrEqual(1e-9)
    expect(studentQuantile(9, 0.9)).toBeLessThan(studentQuantile(9, 0.975))
    expect(() => studentQuantile(0, 0.975)).toThrow(RangeError)
    expect(() => studentQuantile(2.5, 0.975)).toThrow(RangeError)
    expect(() => studentQuantile(9, 1)).toThrow(RangeError)
    expect(() => studentQuantile(9, 0)).toThrow(RangeError)
  })
})

describe('quantile7 et aggregate', () => {
  it('quantile7 : interpolation lineaire de type 7 sur les valeurs triees', () => {
    expect(quantile7([1, 2, 3, 4], 0.05)).toBeCloseTo(1.15, 12)
    expect(quantile7([1, 2, 3, 4], 0.95)).toBeCloseTo(3.85, 12)
    expect(quantile7([1, 2, 3, 4], 0)).toBe(1)
    expect(quantile7([1, 2, 3, 4], 1)).toBe(4)
    expect(quantile7([5], 0.95)).toBe(5)
    expect(() => quantile7([], 0.5)).toThrow(RangeError)
    expect(() => quantile7([1, 2], 1.5)).toThrow(RangeError)
  })

  it('aggregate : un seul J1 -> n 1, la moyenne, et aucun intervalle ni centile (null, jamais 0)', () => {
    const p = aggregate([3.5], 7)
    expect(p).toEqual({ k: 7, n: 1, mean: 3.5, lo: null, hi: null, p05: null, p95: null })
  })

  it("aggregate : deux valeurs -> intervalle fini, centiles dans l'etendue, lo < mean < hi", () => {
    const p = aggregate([1, 3], 2)
    expect(p.n).toBe(2)
    expect(p.mean).toBe(2)
    expect(p.lo!).toBeLessThan(2)
    expect(p.hi!).toBeGreaterThan(2)
    expect(Number.isFinite(p.lo!)).toBe(true)
    expect(p.p05!).toBeGreaterThanOrEqual(1)
    expect(p.p95!).toBeLessThanOrEqual(3)
    // Student a 1 degre de liberte : 12,706 fois l'erreur type (sd = sqrt(2), se = 1).
    expect(Math.abs(p.hi! - 2 - 12.706205)).toBeLessThanOrEqual(5e-6)
  })

  it('aggregate([]) leve RangeError (comme statistics.mean([]) leve ValueError)', () => {
    expect(() => aggregate([], 1)).toThrow(RangeError)
  })

  it("les deux bandes sont distinctes : la dispersion entre J1 ne retrecit pas avec n, l'incertitude sur la moyenne oui", () => {
    const few = aggregate([0, 10, 0, 10], 1)
    const many = aggregate(Array.from({ length: 400 }, (_, i) => (i % 2 === 0 ? 0 : 10)), 1)
    expect(Math.abs(many.p95! - few.p95!)).toBeLessThanOrEqual(1e-9)
    expect(many.hi! - many.lo!).toBeLessThan((few.hi! - few.lo!) / 5)
  })
})

/** Executeur a la main : une etape par lot, et chaque cession attend `tick()` ; `drain` fait avancer jusqu'a la fin de la moyenne. */
function steppedIo(): { io: IoFactory; tick(): void; drain(): Promise<void> } {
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
  const tick = (): void => {
    for (const w of waiting.splice(0)) w()
  }
  return {
    io,
    tick,
    drain: async () => {
      for (let i = 0; i < 2000 && agents.avg.status === 'running'; i++) {
        tick()
        await settle()
      }
    },
  }
}

const settle = (): Promise<void> => new Promise<void>((resolve) => void setTimeout(resolve, 0))

describe('arret partiel : seuls les J1 termines comptent', () => {
  it("cancelAverage pendant un run : stopped, j1Done = J1 termines, rien d'un J1 inacheve", async () => {
    const driver = steppedIo()
    resetAgents({ io: driver.io, avgJ1Count: 2 })
    playHands(3)
    expect(runAverage()).toBe(true)
    // Un lot = une etape : apres 4 cessions, le J1 0 (3 mains) est termine et le J1 1 en est a sa premiere main.
    for (let i = 0; i < 3; i++) {
      driver.tick()
      await settle()
    }
    expect(agents.avg.status).toBe('running')
    expect(agents.avg.done).toBe(4)
    cancelAverage()
    expect(agents.avg.status).toBe('stopped')
    expect(agents.avg.result!.j1Done).toBe(1)
    for (const a of AGENT_IDS) for (const p of agents.avg.result!.gain[a]) expect(p.n).toBe(1)
    const frozen = JSON.stringify(agents.avg.result)
    // Le calcul abandonne ne bouge plus rien, meme si les executeurs reprennent.
    for (let i = 0; i < 5; i++) {
      driver.tick()
      await settle()
    }
    expect(agents.avg.status).toBe('stopped')
    expect(JSON.stringify(agents.avg.result)).toBe(frozen)
    expect(agents.avg.done).toBe(4)
  })

  it('annuler avant la fin du premier J1 : stopped sans resultat (aucun J1 termine)', async () => {
    const driver = steppedIo()
    resetAgents({ io: driver.io, avgJ1Count: 2 })
    playHands(3)
    runAverage()
    driver.tick()
    await settle()
    cancelAverage()
    expect(agents.avg.status).toBe('stopped')
    expect(agents.avg.result).toBeNull()
  })

  it('cancelAverage sans calcul en cours ne change rien', () => {
    cancelAverage()
    expect(agents.avg.status).toBe('idle')
  })
})

describe('provenance et peremption : le resultat est garde, jamais recalcule en silence', () => {
  it('sans changement apres une moyenne, les quatre drapeaux sont faux ; la provenance est gardee', async () => {
    playHands(3)
    runAverage()
    await averageReady()
    expect(avgStale()).toEqual({ hands: false, horizon: false, prior: false, position: false })
    expect(agents.avg.setting).toEqual({ n: 2, hands: 3, prior: 'spec', horizon: 50, position: live.position, played: 3 })
  })

  it("une main de plus -> hands ; l'horizon change -> horizon ; le resultat n'est ni recalcule ni efface", async () => {
    playHands(3)
    runAverage()
    await averageReady()
    const keptJson = JSON.stringify(agents.avg.result)
    playHands(1)
    expect(avgStale()).toEqual({ hands: true, horizon: false, prior: false, position: false })
    setHorizon(200)
    expect(avgStale()).toEqual({ hands: true, horizon: true, prior: false, position: false })
    await agentsReady()
    expect(JSON.stringify(agents.avg.result)).toBe(keptJson)
    expect(agents.avg.status).toBe('done')
    expect(agents.avg.setting!.horizon).toBe(50)
    expect(agents.avg.setting!.played).toBe(3)
  })

  it("le prior change (garde de D-19) -> prior ; setting garde le prior du calcul", async () => {
    playHands(3)
    runAverage()
    await averageReady()
    unlockLive()
    expect(setLivePrior('wrong')).toBe(true)
    expect(avgStale()).toEqual({ hands: false, horizon: false, prior: true, position: false })
    expect(agents.avg.setting!.prior).toBe('spec')
    expect(agents.avg.result!.j1Done).toBe(2)
  })

  it("la position de l'etape 1 change (garde de D-19) -> position", async () => {
    await requestPosition(5)
    livePlayer.goto(5)
    expect(live.position).toBe(5)
    playHands(3)
    runAverage()
    await averageReady()
    expect(agents.avg.setting!.position).toBe(5)
    expect(avgStale().position).toBe(false)
    unlockLive()
    await requestPosition(8)
    livePlayer.goto(8)
    expect(live.position).toBe(8)
    expect(avgStale()).toEqual({ hands: false, horizon: false, prior: false, position: true })
    expect(agents.avg.setting!.position).toBe(5)
  })

  it("sans moyenne, rien n'est perime", () => {
    expect(avgStale()).toEqual({ hands: false, horizon: false, prior: false, position: false })
  })

  it('Recommencer la partie efface la moyenne et ses reglages', async () => {
    playHands(3)
    runAverage()
    await averageReady()
    setAvgMetric('regret')
    restartGame()
    expect(agents.avg.result).toBeNull()
    expect(agents.avg.setting).toBeNull()
    expect(agents.avg.status).toBe('idle')
    expect(agents.avg.done).toBe(0)
    // La grandeur affichee est un choix d'affichage : elle reste.
    expect(agents.avg.metric).toBe('regret')
    expect(avgStale()).toEqual({ hands: false, horizon: false, prior: false, position: false })
  })

  it('Recommencer la partie pendant un calcul le coupe : il ne ressuscite pas', async () => {
    const driver = steppedIo()
    resetAgents({ io: driver.io, avgJ1Count: 2 })
    playHands(3)
    runAverage()
    restartGame()
    for (let i = 0; i < 12; i++) {
      driver.tick()
      await settle()
    }
    expect(agents.avg.status).toBe('idle')
    expect(agents.avg.result).toBeNull()
  })

  it('setAvgMetric change la grandeur affichee et refuse une autre valeur', () => {
    expect(agents.avg.metric).toBe('gain')
    setAvgMetric('regret')
    expect(agents.avg.metric).toBe('regret')
    expect(() => setAvgMetric('autre' as 'gain')).toThrow(RangeError)
  })
})

describe("horizon lu une seule fois, au lancement (D-11)", () => {
  it("setHorizon(200) pendant un calcul a l'horizon 50 : le calcul finit a 50, identique a un calcul sans changement, puis perime", async () => {
    const driver = steppedIo()
    resetAgents({ io: driver.io, avgJ1Count: 2 })
    playHands(3)
    expect(agents.horizon).toBe(50)
    runAverage()
    const seed = live.seed
    const position = live.position
    driver.tick()
    await settle()
    setHorizon(200)
    await driver.drain()
    expect(agents.avg.status).toBe('done')
    expect(agents.avg.setting!.horizon).toBe(50)
    const reference = runAll({ seed, prior: 'spec', position, hands: 3, horizon: 50, j1Count: 2 })
    expect(JSON.parse(JSON.stringify(agents.avg.result))).toEqual(JSON.parse(JSON.stringify(reference)))
    expect(avgStale().horizon).toBe(true)
  })
})

describe('plafond de 200 mains', () => {
  it('partie de 230 mains : hands 200, capped vrai, setting.played 230', () => {
    const driver = steppedIo()
    // Decision d'agent factice : la partie de 230 mains ne doit pas payer cinq posteriors par main.
    const quick: AgentStepFn = (agent, input) => ({
      agent,
      k: input.k,
      c2: input.c2,
      a1: input.a1,
      method: 'exact',
      valueMethod: 'exact',
      entries: [],
      played: legalA2(input.a1)[0]!,
      tie: false,
      explore: null,
      reason: 'plugin',
      draw: null,
    })
    resetLive()
    resetLivePlay({ scripts: stageTwoScripts(live.seed, 240), schedule: (task) => task() })
    resetAgents({ io: driver.io, step: quick, avgJ1Count: 2 })
    playHands(230)
    expect(runAverage()).toBe(true)
    expect(agents.avg.capped).toBe(true)
    expect(agents.avg.setting!.hands).toBe(AVG_MAX_HANDS)
    expect(agents.avg.setting!.played).toBe(230)
    expect(agents.avg.total).toBe(2 * AVG_MAX_HANDS)
    cancelAverage()
  })

  it("une partie de 3 mains n'est pas plafonnee", async () => {
    playHands(3)
    runAverage()
    await averageReady()
    expect(agents.avg.capped).toBe(false)
  })
})
