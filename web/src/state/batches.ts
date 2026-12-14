/**
 * Exécuteur par lots des répétitions (EST-06) : le calcul reste sur le fil principal, sans Web Worker, mais
 * rend la main à l'interface entre deux lots pour que la page ne gèle pas (T-03-15).
 *
 * Seul endroit qui lit l'horloge et le minuteur pour les répétitions : le moteur (`core/learn/repetitions.ts`)
 * reste pur. Tout passe par `BatchIo`, injectable pour le test. Une étape est une répétition entière : elle
 * est faite ou pas faite, jamais à moitié comptée. Les étapes s'exécutent l'une après l'autre ; l'annulation
 * n'est lue qu'entre deux lots, donc `done` est exactement le nombre d'étapes terminées.
 */
import type { Timers } from './player.svelte'

/** Durée visée d'un lot, en ms : assez court pour que l'interface reste vivante. */
export const BATCH_BUDGET_MS = 25

export type BatchIo = {
  /** Horloge en ms (monotone). */
  now(): number
  /** Rend la main à l'interface (rendu, saisie) avant le lot suivant. */
  yieldToUi(): Promise<void>
  /** Annulation demandée par l'apprenant. */
  isCancelled(): boolean
  /** Appelé après chaque lot, avec le nombre d'étapes faites. */
  onProgress(done: number, total: number): void
}

/**
 * Exécute `step(0)` à `step(total - 1)` par lots d'au plus `budgetMs` ms (au moins une étape par lot, même si
 * le budget est nul ou dépassé par une seule étape). Entre deux lots : `onProgress`, puis `yieldToUi`, puis
 * lecture de l'annulation. Annulé : rend `{ done, cancelled: true }` avec les `done` étapes terminées.
 */
export async function runBatches(
  total: number,
  step: (i: number) => void,
  io: BatchIo,
  budgetMs: number = BATCH_BUDGET_MS,
): Promise<{ done: number; cancelled: boolean }> {
  if (!Number.isInteger(total) || total < 0) throw new RangeError(`total doit etre un entier >= 0, recu ${total}`)
  let done = 0
  while (done < total) {
    if (io.isCancelled()) return { done, cancelled: true }
    const t0 = io.now()
    do {
      step(done)
      done += 1
    } while (done < total && io.now() - t0 < budgetMs)
    io.onProgress(done, total)
    await io.yieldToUi()
  }
  return { done: total, cancelled: false }
}

const defaultTimers: Timers = {
  set: (fn, ms) => globalThis.setTimeout(fn, ms),
  clear: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
}

/**
 * `BatchIo` du navigateur : horloge haute résolution, et un minuteur à délai nul enveloppé dans une promesse
 * pour rendre la main (la file des tâches passe par le rendu et la saisie avant de reprendre).
 */
export function browserBatchIo(
  isCancelled: () => boolean,
  onProgress: (done: number, total: number) => void,
  timers: Timers = defaultTimers,
  now: () => number = () => globalThis.performance.now(),
): BatchIo {
  return {
    now,
    yieldToUi: () => new Promise<void>((resolve) => void timers.set(resolve, 0)),
    isCancelled,
    onProgress,
  }
}
