/**
 * Lecteur d'animation : l'etape courante d'une trace, la lecture automatique et la vitesse (WEB-06).
 * Meme forme que scenario.svelte.ts : de l'etat de module, aucune dependance a la langue ni au DOM ; un lecteur
 * cree au niveau d'un module n'est jamais recree par la bascule de langue.
 *
 * La lecture est une chaine de `timers.set`, demarree par `play()` et coupee par `pause()`, `reset()`, `goto()`,
 * `next()`, `prev()` et `syncSituation()` : une seule poignee de minuterie vit a la fois, et rien n'est jamais
 * programme a la creation (pas de lecture automatique a l'ouverture). La minuterie est injectable pour le test.
 * La poignee et la cle de situation sont des variables simples (non reactives) : `syncSituation`, appelee depuis
 * un `$effect`, ne cree ainsi aucune boucle.
 */
import { STEP_DELAY_MS, type Speed } from '../ui/anim/timing'

/** Minuterie injectable : le test la pilote a la main, l'application prend setTimeout. */
export type Timers = {
  set(fn: () => void, ms: number): unknown
  clear(handle: unknown): void
}

/** Evenement annonce dans la zone de statut ; `null` (lastEvent) = rien a annoncer. */
export type PlayerEvent = 'play' | 'pause' | 'end' | 'reset' | 'auto-reset' | 'at-start' | 'at-end'

export type Player = {
  /** Etape courante, toujours dans [0, total - 1] meme si la trace a change depuis la derniere ecriture. */
  readonly step: number
  readonly atStart: boolean
  readonly atEnd: boolean
  readonly playing: boolean
  readonly speed: Speed
  /** Dernier evenement a annoncer, `null` apres un pas manuel ordinaire. Relu a chaque `eventSeq`. */
  readonly lastEvent: PlayerEvent | null
  /** Augmente a chaque evenement, meme repete : permet de reannoncer deux appuis identiques aux bornes. */
  readonly eventSeq: number
  next(): void
  prev(): void
  reset(): void
  goto(k: number): void
  play(): void
  pause(): void
  /** Lecture <-> pause ; a la derniere etape, rejoue depuis l'etape 0. */
  toggle(): void
  setSpeed(s: Speed): void
  /**
   * Compare la cle de la situation a celle de l'appel precedent. Si elle a change : etape 0, pause, 'auto-reset',
   * et renvoie true. Le premier appel memorise la cle sans rien toucher.
   */
  syncSituation(key: string): boolean
}

const defaultTimers: Timers = {
  set: (fn, ms) => globalThis.setTimeout(fn, ms),
  clear: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
}

/** `total` donne le nombre d'etapes de la trace courante ; il est relu a chaque acces. */
export function createPlayer(total: () => number, timers: Timers = defaultTimers): Player {
  let raw = $state(0)
  let playing = $state(false)
  let speed = $state<Speed>('normal')
  let lastEvent = $state<PlayerEvent | null>(null)
  let eventSeq = $state(0)

  // Non reactifs : la poignee de la minuterie en attente et la derniere cle de situation vue.
  let handle: unknown = null
  let scheduled = false
  let situationKey: string | null = null

  const last = (): number => Math.max(total() - 1, 0)
  const clamp = (k: number): number => Math.min(Math.max(k, 0), last())

  function emit(event: PlayerEvent | null): void {
    lastEvent = event
    eventSeq += 1
  }

  function cancel(): void {
    if (!scheduled) return
    timers.clear(handle)
    handle = null
    scheduled = false
  }

  /** Coupe la lecture et la minuterie ; renvoie true si une lecture etait en cours. */
  function stop(): boolean {
    const was = playing
    cancel()
    playing = false
    return was
  }

  function schedule(): void {
    handle = timers.set(tick, STEP_DELAY_MS[speed])
    scheduled = true
  }

  function tick(): void {
    scheduled = false
    handle = null
    if (!playing) return
    raw = clamp(clamp(raw) + 1)
    if (raw >= last()) {
      playing = false
      emit('end')
      return
    }
    schedule()
  }

  function play(): void {
    cancel()
    if (clamp(raw) === last()) raw = 0
    playing = true
    emit('play')
    schedule()
  }

  function pause(): void {
    if (!stop()) return
    emit('pause')
  }

  return {
    get step() {
      return clamp(raw)
    },
    get atStart() {
      return clamp(raw) === 0
    },
    get atEnd() {
      return clamp(raw) === last()
    },
    get playing() {
      return playing
    },
    get speed() {
      return speed
    },
    get lastEvent() {
      return lastEvent
    },
    get eventSeq() {
      return eventSeq
    },
    next() {
      const was = stop()
      if (clamp(raw) === last()) {
        emit('at-end')
        return
      }
      raw = clamp(clamp(raw) + 1)
      emit(was ? 'pause' : null)
    },
    prev() {
      const was = stop()
      if (clamp(raw) === 0) {
        emit('at-start')
        return
      }
      raw = clamp(clamp(raw) - 1)
      emit(was ? 'pause' : null)
    },
    reset() {
      stop()
      raw = 0
      emit('reset')
    },
    goto(k: number) {
      if (!Number.isFinite(k)) return
      const was = stop()
      raw = clamp(Math.trunc(k))
      emit(was ? 'pause' : null)
    },
    play,
    pause,
    toggle() {
      if (playing) pause()
      else play()
    },
    setSpeed(s: Speed) {
      speed = s
      if (playing) {
        cancel()
        schedule()
      }
    },
    syncSituation(key: string): boolean {
      const previous = situationKey
      situationKey = key
      if (previous === null || previous === key) return false
      stop()
      raw = 0
      emit('auto-reset')
      return true
    },
  }
}
