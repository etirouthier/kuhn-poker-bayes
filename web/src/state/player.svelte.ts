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
 *
 * Porte « pret » (module 3) : le lecteur n'avance jamais plus vite que le calcul. Avec une porte, une position que le calcul
 * n'a pas encore produite n'est jamais affichee : `tick`, `next` et `goto` la demandent (`request`), gardent la position,
 * passent `waiting` a vrai et memorisent la cible ; `settle()`, appele par le calcul quand il s'arrete (termine, annule ou
 * en erreur), place le lecteur sur la plus grande position prete avant la cible. En lecture, `tick` reessaie au delai
 * suivant. Une nouvelle commande (precedent, remise a zero, lecture, changement de situation) abandonne la cible. La porte
 * peut aussi figer le lecteur (`frozen`) : suivant, precedent, goto, remise a zero et lecture sont alors refuses.
 * Sans porte, rien de tout cela n'existe : `waiting` reste faux et `settle` ne fait rien.
 */
import { STEP_DELAY_MS, type Speed } from '../ui/anim/timing'

/** Minuterie injectable : le test la pilote a la main, l'application prend setTimeout. */
export type Timers = {
  set(fn: () => void, ms: number): unknown
  clear(handle: unknown): void
}

/** Evenement annonce dans la zone de statut ; `null` (lastEvent) = rien a annoncer. */
export type PlayerEvent = 'play' | 'pause' | 'end' | 'reset' | 'auto-reset' | 'at-start' | 'at-end'

/** Porte « pret » : les positions pretes forment un prefixe 0 a n (le calcul va toujours dans l'ordre). */
export type PlayerGate = {
  ready(k: number): boolean
  request(k: number): void
  /** Vrai : le lecteur est fige (partie en cours), les commandes de deplacement sont refusees. */
  frozen?(): boolean
}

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
  /** Vrai tant qu'une position demandee a la porte n'est pas prete (la position affichee est restee en arriere). */
  readonly waiting: boolean
  /** Position demandee a la porte et pas encore prete (`null` hors attente). */
  readonly pendingTarget: number | null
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
  /** Va a la plus grande position prete avant la cible en attente et cesse d'attendre. Sans cible : ne fait rien ; fige : abandonne la cible. */
  settle(): void
  /** Oublie la cible en attente sans bouger : la position affichee reste celle d'avant la demande (le verrou de la partie s'en sert). */
  abandonTarget(): void
}

const defaultTimers: Timers = {
  set: (fn, ms) => globalThis.setTimeout(fn, ms),
  clear: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
}

/** `total` donne le nombre d'etapes de la trace courante ; il est relu a chaque acces. */
export function createPlayer(total: () => number, timers: Timers = defaultTimers, gate?: PlayerGate): Player {
  let raw = $state(0)
  let playing = $state(false)
  let speed = $state<Speed>('normal')
  let lastEvent = $state<PlayerEvent | null>(null)
  let eventSeq = $state(0)
  let waiting = $state(false)

  // Non reactifs : la poignee de la minuterie en attente et la derniere cle de situation vue.
  let handle: unknown = null
  let scheduled = false
  let situationKey: string | null = null
  let target: number | null = null

  const last = (): number => Math.max(total() - 1, 0)
  const clamp = (k: number): number => Math.min(Math.max(k, 0), last())

  const isFrozen = (): boolean => gate?.frozen?.() ?? false

  function abandonTarget(): void {
    target = null
    waiting = false
  }

  /** Va a la position `k` si elle est prete (ou sans porte) ; sinon la demande, garde la position et attend. */
  function moveTo(k: number): void {
    if (gate === undefined || gate.ready(k)) {
      raw = k
      abandonTarget()
      return
    }
    target = k
    waiting = true
    gate.request(k)
  }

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
    const next = clamp(clamp(raw) + 1)
    if (gate !== undefined && !gate.ready(next)) {
      // Le calcul n'a pas rattrape le lecteur : on garde la position, on redemande, on reessaie au delai suivant.
      target = next
      waiting = true
      gate.request(next)
      schedule()
      return
    }
    raw = next
    abandonTarget()
    if (raw >= last()) {
      playing = false
      emit('end')
      return
    }
    schedule()
  }

  function play(): void {
    if (isFrozen()) return
    cancel()
    abandonTarget()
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
    get waiting() {
      return waiting
    },
    get pendingTarget() {
      return waiting ? target : null
    },
    next() {
      if (isFrozen()) return
      const was = stop()
      if (clamp(raw) === last()) {
        emit('at-end')
        return
      }
      moveTo(clamp(clamp(raw) + 1))
      emit(was ? 'pause' : null)
    },
    prev() {
      if (isFrozen()) return
      const was = stop()
      abandonTarget()
      if (clamp(raw) === 0) {
        emit('at-start')
        return
      }
      raw = clamp(clamp(raw) - 1)
      emit(was ? 'pause' : null)
    },
    reset() {
      if (isFrozen()) return
      stop()
      abandonTarget()
      raw = 0
      emit('reset')
    },
    goto(k: number) {
      if (!Number.isFinite(k) || isFrozen()) return
      const was = stop()
      moveTo(clamp(Math.trunc(k)))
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
      abandonTarget()
      raw = 0
      emit('auto-reset')
      return true
    },
    abandonTarget,
    settle() {
      if (gate === undefined || target === null) return
      // Une partie commencee fige la position : le calcul qui s'acheve ne deplace plus le lecteur (D-12, D-19).
      if (isFrozen()) {
        abandonTarget()
        return
      }
      // Les positions pretes forment un prefixe : recherche dichotomique de la plus grande avant la cible.
      let low = clamp(raw)
      let high = clamp(target)
      while (low < high) {
        const mid = Math.ceil((low + high) / 2)
        if (gate.ready(mid)) low = mid
        else high = mid - 1
      }
      raw = low
      abandonTarget()
    },
  }
}
