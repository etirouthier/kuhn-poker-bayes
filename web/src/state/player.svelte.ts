/**
 * Lecteur d'animation : l'etape courante d'une trace, bornee a [0, total - 1] (WEB-06).
 * Meme forme que scenario.svelte.ts : de l'etat de module, aucune dependance a la langue ni au DOM ; un lecteur
 * cree au niveau d'un module n'est jamais recree par la bascule de langue.
 * Ici : etape, precedent, suivant, remise a zero, saut. La lecture automatique (minuterie, vitesse) vient au
 * plan 02-04, dans ce meme module.
 */
import type { Speed } from '../ui/anim/timing'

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
  readonly lastEvent: PlayerEvent | null
  readonly eventSeq: number
  next(): void
  prev(): void
  reset(): void
  goto(k: number): void
  play(): void
  pause(): void
  toggle(): void
  setSpeed(s: Speed): void
  syncSituation(key: string): boolean
}

/** `total` donne le nombre d'etapes de la trace courante ; il est relu a chaque acces. */
export function createPlayer(total: () => number, timers?: Timers): Player {
  void timers
  let raw = $state(0)
  const last = (): number => Math.max(total() - 1, 0)
  const clamp = (k: number): number => Math.min(Math.max(k, 0), last())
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
      return false
    },
    get speed(): Speed {
      return 'normal'
    },
    get lastEvent(): PlayerEvent | null {
      return null
    },
    get eventSeq() {
      return 0
    },
    next() {
      raw = clamp(clamp(raw) + 1)
    },
    prev() {
      raw = clamp(clamp(raw) - 1)
    },
    reset() {
      raw = 0
    },
    goto(k: number) {
      if (!Number.isFinite(k)) return
      raw = clamp(Math.trunc(k))
    },
    play() {},
    pause() {},
    toggle() {},
    setSpeed() {},
    syncSituation() {
      return false
    },
  }
}
