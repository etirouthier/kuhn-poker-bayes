import { describe, expect, it } from 'vitest'
import { streamRng } from '../src/core/rng'
import { NASH_P2 } from '../src/core/kuhn/network'
import { PRESETS, toP1Cpd } from '../src/core/kuhn/presets'
import { createRepetitionRunner, type RepetitionRecord } from '../src/core/learn/repetitions'
import { BATCH_BUDGET_MS, browserBatchIo, runBatches, type BatchIo } from '../src/state/batches'
import type { Timers } from '../src/state/player.svelte'

// L'executeur par lots rend la main a l'interface entre deux lots, n'execute jamais deux etapes en parallele
// et s'annule entre deux lots en gardant exactement les etapes terminees (T-03-15). Horloge et rendu de la
// main sont factices : ni vrai minuteur, ni horloge reelle. Le resultat ne depend pas du decoupage.

type Probe = {
  io: BatchIo
  /** Faux temps : chaque etape l'avance de `stepMs`. */
  advance(): void
  steps: number[]
  yields: number
  progress: [number, number][]
  isCancelledCalls: number
  overlap: boolean
}

function probe(opts: {
  stepMs: number
  cancelOnIsCancelledCall?: number
  cancelDuringYield?: number
}): { p: Probe; step: (i: number) => void } {
  let t = 0
  let running = false
  let yielding = false
  let cancelled = false
  const p: Probe = {
    steps: [],
    yields: 0,
    progress: [],
    isCancelledCalls: 0,
    overlap: false,
    advance: () => {
      t += opts.stepMs
    },
    io: {
      now: () => t,
      yieldToUi: async () => {
        p.yields += 1
        if (opts.cancelDuringYield === p.yields) cancelled = true
        yielding = true
        await Promise.resolve()
        yielding = false
      },
      isCancelled: () => {
        p.isCancelledCalls += 1
        if (opts.cancelOnIsCancelledCall !== undefined && p.isCancelledCalls >= opts.cancelOnIsCancelledCall) cancelled = true
        return cancelled
      },
      onProgress: (done, total) => {
        p.progress.push([done, total])
      },
    },
  }
  const step = (i: number): void => {
    // jamais deux etapes en meme temps, jamais une etape pendant que la main est rendue a l'interface
    if (running || yielding) p.overlap = true
    running = true
    p.steps.push(i)
    p.advance()
    running = false
  }
  return { p, step }
}

describe('runBatches', () => {
  it('BATCH_BUDGET_MS vaut 25', () => {
    expect(BATCH_BUDGET_MS).toBe(25)
  })

  it('faux temps de 10 ms par etape, budget 25 : lots de 3 etapes, une cession par lot, progression croissante jusqu\'au total', async () => {
    for (const total of [9, 10, 11, 1, 3]) {
      const { p, step } = probe({ stepMs: 10 })
      const result = await runBatches(total, step, p.io, 25)
      expect(result).toEqual({ done: total, cancelled: false })
      expect(p.steps).toEqual(Array.from({ length: total }, (_, i) => i))
      expect(p.yields).toBe(Math.ceil(total / 3))
      expect(p.progress.map(([d]) => d)).toEqual(
        Array.from({ length: Math.ceil(total / 3) }, (_, k) => Math.min(3 * (k + 1), total)),
      )
      expect(p.progress.every(([, tot]) => tot === total)).toBe(true)
      expect(p.progress[p.progress.length - 1]![0]).toBe(total)
      expect(p.overlap).toBe(false)
    }
  })

  it('utilise BATCH_BUDGET_MS quand le budget est omis', async () => {
    const { p, step } = probe({ stepMs: 10 })
    await runBatches(9, step, p.io)
    expect(p.yields).toBe(3)
  })

  it('annulation lue au 3e appel de isCancelled : deux lots termines, done = 6, aucune etape d\'indice >= 6', async () => {
    const { p, step } = probe({ stepMs: 10, cancelOnIsCancelledCall: 3 })
    const result = await runBatches(30, step, p.io, 25)
    expect(result).toEqual({ done: 6, cancelled: true })
    expect(p.steps).toEqual([0, 1, 2, 3, 4, 5])
    expect(Math.max(...p.steps)).toBeLessThan(result.done)
    expect(p.yields).toBe(2)
    expect(p.progress).toEqual([
      [3, 30],
      [6, 30],
    ])
    expect(p.overlap).toBe(false)
  })

  it('annulation demandee pendant la 2e cession : le lot en cours finit, le suivant ne demarre pas', async () => {
    const { p, step } = probe({ stepMs: 10, cancelDuringYield: 2 })
    const result = await runBatches(30, step, p.io, 25)
    expect(result).toEqual({ done: 6, cancelled: true })
    expect(Math.max(...p.steps)).toBe(5)
  })

  it('annulation avant le premier lot : rien n\'est calcule', async () => {
    const { p, step } = probe({ stepMs: 10, cancelOnIsCancelledCall: 1 })
    const result = await runBatches(30, step, p.io, 25)
    expect(result).toEqual({ done: 0, cancelled: true })
    expect(p.steps).toEqual([])
    expect(p.yields).toBe(0)
  })

  it('une annulation demandee apres la derniere etape n\'annule rien : tout est termine', async () => {
    const { p, step } = probe({ stepMs: 10, cancelDuringYield: 3 })
    const result = await runBatches(9, step, p.io, 25)
    expect(result).toEqual({ done: 9, cancelled: false })
  })

  it('budget nul ou etape plus longue que le budget : au moins une etape par lot, la boucle termine', async () => {
    for (const budget of [0, -5, 1]) {
      const { p, step } = probe({ stepMs: 100 })
      const result = await runBatches(7, step, p.io, budget)
      expect(result).toEqual({ done: 7, cancelled: false })
      expect(p.yields).toBe(7)
      expect(p.steps).toEqual([0, 1, 2, 3, 4, 5, 6])
    }
  })

  it('aucune etape a faire : ni etape ni cession', async () => {
    const { p, step } = probe({ stepMs: 10 })
    expect(await runBatches(0, step, p.io)).toEqual({ done: 0, cancelled: false })
    expect(p.steps).toEqual([])
    expect(p.yields).toBe(0)
    expect(p.progress).toEqual([])
  })

  it('refuse un total qui n\'est pas un entier >= 0', async () => {
    const { p, step } = probe({ stepMs: 10 })
    for (const total of [-1, 2.5, Number.NaN]) {
      await expect(runBatches(total, step, p.io)).rejects.toThrow(RangeError)
    }
  })

  it('le resultat des repetitions ne depend pas du decoupage en lots', async () => {
    const p1 = toP1Cpd(PRESETS.trop_prudent)
    const collect = async (budgetMs: number): Promise<RepetitionRecord[]> => {
      const runner = createRepetitionRunner(p1, NASH_P2, streamRng(4, 'reps'))
      const records: RepetitionRecord[] = []
      // faux temps de 2 ms par etape : budget 1 ms = un enregistrement par lot, 1 000 ms = un seul lot
      const { p, step } = probe({ stepMs: 2 })
      const result = await runBatches(
        12,
        () => {
          step(records.length)
          records.push(runner.next())
        },
        p.io,
        budgetMs,
      )
      expect(result).toEqual({ done: 12, cancelled: false })
      expect(p.yields).toBe(budgetMs === 1 ? 12 : 1)
      expect(p.overlap).toBe(false)
      return records
    }
    const fine = await collect(1)
    const coarse = await collect(1000)
    expect(fine).toHaveLength(12)
    expect(coarse).toEqual(fine)
    expect(fine.map((r) => r.index)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1))
  }, 60_000)

  it('une annulation garde exactement les k repetitions terminees, les memes que celles d\'une serie complete', async () => {
    const p1 = toP1Cpd(PRESETS.trop_prudent)
    const full = createRepetitionRunner(p1, NASH_P2, streamRng(9, 'reps'))
    const all = Array.from({ length: 8 }, () => full.next())
    const runner = createRepetitionRunner(p1, NASH_P2, streamRng(9, 'reps'))
    const kept: RepetitionRecord[] = []
    const { p } = probe({ stepMs: 10, cancelOnIsCancelledCall: 3 })
    const result = await runBatches(
      8,
      () => {
        kept.push(runner.next())
        p.advance()
      },
      p.io,
      25,
    )
    expect(result).toEqual({ done: 6, cancelled: true })
    expect(kept).toHaveLength(result.done)
    expect(kept).toEqual(all.slice(0, 6))
  }, 60_000)
})

describe('browserBatchIo', () => {
  function fakeTimers() {
    const pending: { fn: () => void; ms: number }[] = []
    const timers: Timers = {
      set: (fn, ms) => {
        pending.push({ fn, ms })
        return pending.length
      },
      clear: () => {},
    }
    return { timers, pending }
  }

  it('yieldToUi attend un minuteur a delai nul puis se resout', async () => {
    const { timers, pending } = fakeTimers()
    let t = 5
    const progress: [number, number][] = []
    const io = browserBatchIo(() => false, (d, n) => progress.push([d, n]), timers, () => t)
    expect(io.now()).toBe(5)
    t = 17
    expect(io.now()).toBe(17)
    let resolved = false
    const waiting = io.yieldToUi().then(() => {
      resolved = true
    })
    await Promise.resolve()
    expect(pending).toHaveLength(1)
    expect(pending[0]!.ms).toBe(0)
    expect(resolved).toBe(false)
    pending[0]!.fn()
    await waiting
    expect(resolved).toBe(true)
    io.onProgress(2, 4)
    expect(progress).toEqual([[2, 4]])
  })

  it('isCancelled relit la source a chaque appel', () => {
    const { timers } = fakeTimers()
    let flag = false
    const io = browserBatchIo(() => flag, () => {}, timers, () => 0)
    expect(io.isCancelled()).toBe(false)
    flag = true
    expect(io.isCancelled()).toBe(true)
  })

  it('s\'enchaine avec runBatches : une cession par lot passe par le minuteur', async () => {
    const { timers, pending } = fakeTimers()
    let t = 0
    const io = browserBatchIo(() => false, () => {}, timers, () => t)
    const steps: number[] = []
    const running = runBatches(6, (i) => { steps.push(i); t += 10 }, io, 25)
    for (let k = 0; k < 2; k++) {
      await Promise.resolve()
      await Promise.resolve()
      pending[k]!.fn()
    }
    await expect(running).resolves.toEqual({ done: 6, cancelled: false })
    expect(pending).toHaveLength(2)
    expect(steps).toEqual([0, 1, 2, 3, 4, 5])
  })
})
