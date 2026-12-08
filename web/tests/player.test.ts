import { describe, expect, it } from 'vitest'
import { createPlayer, type Timers } from '../src/state/player.svelte'
import { SPEEDS, STEP_DELAY_MS } from '../src/ui/anim/timing'

// Lecteur d'animation : minuterie injectee, declenchee a la main par le test. Aucune attente reelle.

type Pending = { id: number; fn: () => void; ms: number }

function fakeTimers() {
  let nextId = 1
  let pending: Pending[] = []
  const delays: number[] = []
  const cleared: number[] = []
  const timers: Timers = {
    set(fn, ms) {
      const id = nextId++
      pending.push({ id, fn, ms })
      delays.push(ms)
      return id
    },
    clear(handle) {
      cleared.push(handle as number)
      pending = pending.filter((p) => p.id !== handle)
    },
  }
  return {
    timers,
    delays,
    cleared,
    pendingCount: () => pending.length,
    pendingDelay: () => pending[0]?.ms,
    /** Declenche le rappel en attente, comme le ferait l'horloge. */
    fire() {
      const next = pending.shift()
      if (next === undefined) throw new Error('aucun rappel en attente')
      next.fn()
    },
  }
}

function make(total = 8) {
  const clock = fakeTimers()
  const size = { total }
  const player = createPlayer(() => size.total, clock.timers)
  return { player, clock, size }
}

describe('constantes de vitesse', () => {
  it('trois vitesses nommees, de la plus lente a la plus rapide', () => {
    expect([...SPEEDS]).toEqual(['slow', 'normal', 'fast'])
    expect(STEP_DELAY_MS.slow).toBeGreaterThan(STEP_DELAY_MS.normal)
    expect(STEP_DELAY_MS.normal).toBeGreaterThan(STEP_DELAY_MS.fast)
  })
})

describe('lecteur : aucune lecture automatique', () => {
  it('a la creation, rien n\'est programme et le lecteur attend a l\'etape 0, vitesse normale', () => {
    const { player, clock } = make()
    expect(clock.pendingCount()).toBe(0)
    expect(player.step).toBe(0)
    expect(player.playing).toBe(false)
    expect(player.speed).toBe('normal')
    expect(player.lastEvent).toBeNull()
  })

  it('apres reset(), rien n\'est programme', () => {
    const { player, clock } = make()
    player.goto(3)
    player.reset()
    expect(clock.pendingCount()).toBe(0)
    expect(player.playing).toBe(false)
  })

  it('apres un syncSituation qui change la cle, rien n\'est programme', () => {
    const { player, clock } = make()
    player.syncSituation('a')
    player.goto(2)
    expect(player.syncSituation('b')).toBe(true)
    expect(clock.pendingCount()).toBe(0)
    expect(player.playing).toBe(false)
  })
})

describe('lecteur : lecture', () => {
  it('play() puis sept ticks menent a l\'etape 7 ; la lecture s\'arrete d\'elle-meme et annonce la fin', () => {
    const { player, clock } = make(8)
    player.play()
    expect(player.playing).toBe(true)
    expect(player.lastEvent).toBe('play')
    for (let i = 0; i < 7; i += 1) clock.fire()
    expect(player.step).toBe(7)
    expect(player.playing).toBe(false)
    expect(player.lastEvent).toBe('end')
    expect(clock.pendingCount()).toBe(0)
  })

  it('un tick avance d\'une seule etape', () => {
    const { player, clock } = make(8)
    player.play()
    clock.fire()
    expect(player.step).toBe(1)
    expect(player.playing).toBe(true)
    expect(clock.pendingCount()).toBe(1)
  })

  it('le delai du tick est celui de la vitesse courante', () => {
    const { player, clock } = make()
    player.play()
    expect(clock.pendingDelay()).toBe(STEP_DELAY_MS.normal)
  })

  it('toggle() en lecture met en pause et annule le rappel en attente', () => {
    const { player, clock } = make()
    player.play()
    expect(clock.pendingCount()).toBe(1)
    player.toggle()
    expect(player.playing).toBe(false)
    expect(player.lastEvent).toBe('pause')
    expect(clock.cleared.length).toBe(1)
    expect(clock.pendingCount()).toBe(0)
  })

  it('toggle() hors lecture lance la lecture', () => {
    const { player, clock } = make()
    player.toggle()
    expect(player.playing).toBe(true)
    expect(clock.pendingCount()).toBe(1)
  })

  it('toggle() a la derniere etape rejoue : etape 0 puis lecture', () => {
    const { player, clock } = make(4)
    player.goto(3)
    expect(player.atEnd).toBe(true)
    player.toggle()
    expect(player.step).toBe(0)
    expect(player.playing).toBe(true)
    expect(clock.pendingCount()).toBe(1)
  })

  it('setSpeed(\'fast\') en lecture reprogramme le tick avec le delai rapide', () => {
    const { player, clock } = make()
    player.play()
    player.setSpeed('fast')
    expect(player.speed).toBe('fast')
    expect(clock.cleared.length).toBe(1)
    expect(clock.pendingCount()).toBe(1)
    expect(clock.pendingDelay()).toBe(STEP_DELAY_MS.fast)
  })

  it('setSpeed() hors lecture change la vitesse sans rien programmer', () => {
    const { player, clock } = make()
    player.setSpeed('slow')
    expect(player.speed).toBe('slow')
    expect(clock.pendingCount()).toBe(0)
  })
})

describe('lecteur : toute action manuelle met la lecture en pause', () => {
  it.each([
    ['next', (p: ReturnType<typeof make>['player']) => p.next(), 4],
    ['prev', (p: ReturnType<typeof make>['player']) => p.prev(), 2],
    ['goto', (p: ReturnType<typeof make>['player']) => p.goto(6), 6],
  ] as const)('%s() pendant la lecture arrete la lecture et annule le rappel', (_name, act, expected) => {
    const { player, clock } = make()
    player.goto(3)
    player.play()
    act(player)
    expect(player.step).toBe(expected)
    expect(player.playing).toBe(false)
    expect(player.lastEvent).toBe('pause')
    expect(clock.pendingCount()).toBe(0)
  })

  it('reset() pendant la lecture arrete la lecture, revient a 0 et emet \'reset\'', () => {
    const { player, clock } = make()
    player.play()
    clock.fire()
    clock.fire()
    player.reset()
    expect(player.step).toBe(0)
    expect(player.playing).toBe(false)
    expect(player.lastEvent).toBe('reset')
    expect(clock.pendingCount()).toBe(0)
  })

  it('un pas manuel hors lecture n\'annonce rien (evenement efface)', () => {
    const { player } = make()
    player.prev()
    expect(player.lastEvent).toBe('at-start')
    player.next()
    expect(player.lastEvent).toBeNull()
    expect(player.step).toBe(1)
  })
})

describe('lecteur : bornes', () => {
  it('prev() a l\'etape 0 ne bouge pas et emet \'at-start\' ; eventSeq augmente a chaque appui', () => {
    const { player } = make()
    const before = player.eventSeq
    player.prev()
    expect(player.step).toBe(0)
    expect(player.lastEvent).toBe('at-start')
    expect(player.eventSeq).toBe(before + 1)
    player.prev()
    expect(player.lastEvent).toBe('at-start')
    expect(player.eventSeq).toBe(before + 2)
  })

  it('next() a la derniere etape ne bouge pas et emet \'at-end\'', () => {
    const { player } = make(5)
    player.goto(4)
    const before = player.eventSeq
    player.next()
    expect(player.step).toBe(4)
    expect(player.lastEvent).toBe('at-end')
    expect(player.eventSeq).toBe(before + 1)
  })

  it('goto(k) borne k a [0, total - 1] et ignore une valeur non finie', () => {
    const { player } = make(8)
    player.goto(99)
    expect(player.step).toBe(7)
    player.goto(-4)
    expect(player.step).toBe(0)
    player.goto(3)
    player.goto(Number.NaN)
    expect(player.step).toBe(3)
  })

  it('un total() qui diminue sous l\'etape courante ramene step a la nouvelle derniere etape', () => {
    const { player, size } = make(8)
    player.goto(7)
    size.total = 5
    expect(player.step).toBe(4)
    expect(player.atEnd).toBe(true)
  })
})

describe('lecteur : trace reduite a deux etapes (depart, impossible)', () => {
  it('tous les controles restent utilisables sans erreur', () => {
    const { player, clock } = make(2)
    expect(player.atStart).toBe(true)
    expect(() => {
      player.prev()
      player.next()
      player.next()
      player.goto(0)
      player.goto(1)
      player.reset()
      player.setSpeed('fast')
      player.play()
      clock.fire()
      player.toggle()
      player.toggle()
      player.pause()
    }).not.toThrow()
    expect(player.step).toBeLessThanOrEqual(1)
  })

  it('la lecture va de l\'etape 0 a l\'etape 1 puis s\'arrete', () => {
    const { player, clock } = make(2)
    player.play()
    clock.fire()
    expect(player.step).toBe(1)
    expect(player.playing).toBe(false)
    expect(player.lastEvent).toBe('end')
    expect(clock.pendingCount()).toBe(0)
  })
})

describe('lecteur : syncSituation', () => {
  it('le premier appel renvoie false et ne touche pas l\'etape', () => {
    const { player } = make()
    player.goto(3)
    expect(player.syncSituation('a')).toBe(false)
    expect(player.step).toBe(3)
  })

  it('une cle inchangee renvoie false et ne touche a rien', () => {
    const { player } = make()
    player.syncSituation('a')
    player.goto(3)
    expect(player.syncSituation('a')).toBe(false)
    expect(player.step).toBe(3)
  })

  it('une cle qui change apres deux pas en lecture : true, etape 0, pause, \'auto-reset\'', () => {
    const { player, clock } = make()
    player.syncSituation('a')
    player.play()
    clock.fire()
    clock.fire()
    expect(player.step).toBe(2)
    expect(player.syncSituation('b')).toBe(true)
    expect(player.step).toBe(0)
    expect(player.playing).toBe(false)
    expect(player.lastEvent).toBe('auto-reset')
    expect(clock.pendingCount()).toBe(0)
  })

  it('conserve la vitesse choisie', () => {
    const { player } = make()
    player.syncSituation('a')
    player.setSpeed('slow')
    player.syncSituation('b')
    expect(player.speed).toBe('slow')
  })
})
