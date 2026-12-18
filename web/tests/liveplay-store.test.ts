import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { NASH_P2, legalA2 } from '../src/core/kuhn/network'
import { countPatterns } from '../src/core/learn/patterns'
import { playScript, toNumberCpd } from '../src/core/match/script'
import { isConstantAction } from '../src/core/posterior/actionValue'
import { EXACT_BUDGET } from '../src/core/posterior/constants'
import { exactStateCount } from '../src/core/posterior/mixture'
import { posteriorAt } from '../src/core/posterior/posterior'
import type { PriorId } from '../src/core/posterior/priors'
import { openStageTwo, resolveStageTwo, stageTwoScripts } from '../src/core/posterior/session'
import { addCounts, sufficientStats, toEstHand } from '../src/core/posterior/stats'
import {
  countsAt,
  live,
  livePlayer,
  liveStatus,
  liveTrueJ1,
  requestPosition,
  resetLive,
  setLivePrior,
  setLiveSeed,
} from '../src/state/live.svelte'
import {
  currentPosterior,
  currentValues,
  posteriorFailed,
  cumulativeGains,
  decide,
  gainSeries,
  nextHand,
  play,
  playCounts,
  playReady,
  postHands,
  resetLivePlay,
  restartGame,
  syncPlay,
} from '../src/state/liveplay.svelte'
import { fr } from '../src/i18n/fr'
import { setLocale } from '../src/state/locale.svelte'

// Store de la partie de l'etape 2 : posterior de depart, mains jouees, Nash sur les memes donnes, verrou, partie sans plafond,
// redemarrage. Le moteur est le vrai moteur ; le planificateur est celui du navigateur (minuteur), attendu par `playReady`.

beforeEach(() => {
  resetLive()
  resetLivePlay()
  setLocale('fr')
})
afterEach(() => {
  resetLive()
  resetLivePlay()
  setLocale('fr')
})

const NASH_NUM = toNumberCpd(NASH_P2)
const total = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0)
/** Gains d'une main, retrouves par differences du cumul de `gainSeries` (le store n'expose plus de gain d'une main de Nash, WR-B02). */
const perHand = (cum: readonly number[]): number[] => cum.map((v, i) => v - (cum[i - 1] ?? 0))
const learnerGains = (): number[] => perHand(gainSeries().you)
const nashGains = (): number[] => perHand(gainSeries().nash)

/** Joue `n` mains avec la premiere action legale (ou la seconde si `second`), sans attendre les valeurs. */
function playHands(n: number, second = false): void {
  for (let i = 0; i < n; i++) {
    decide(play.current!.legal[second ? 1 : 0]!)
    nextHand()
  }
}

/** Avance de main en main jusqu'a une situation dont une action au moins depend de la CPD de J1. */
function advanceToNonConstant(): void {
  for (let guard = 0; guard < 60; guard++) {
    const { c2, a1, legal } = play.current!
    if (legal.some((a2) => !isConstantAction(c2, a1, a2))) return
    decide(legal[0]!)
    nextHand()
  }
  throw new Error('aucune situation non constante en 60 mains')
}

describe('posterior de depart et nombre de mains (LIVE-05 boundary, D-12)', () => {
  it('position 0 : postHands vaut 0 avant la premiere main, puis 1, 2, 3 apres chaque main jouee', () => {
    expect(live.position).toBe(0)
    expect(postHands()).toBe(0)
    for (const expected of [1, 2, 3]) {
      decide(play.current!.legal[0]!)
      expect(postHands()).toBe(expected)
      nextHand()
      expect(postHands()).toBe(expected)
    }
  })

  it('position 20 : postHands vaut 20, puis 21 apres une main ; les valeurs nomment 20 mains', async () => {
    await requestPosition(20)
    livePlayer.goto(20)
    expect(postHands()).toBe(20)
    await playReady()
    expect(play.valuesHands).toBe(20)
    decide(play.current!.legal[0]!)
    expect(postHands()).toBe(21)
  })

  it('apres k mains jouees, currentPosterior egale posteriorAt sur les comptes de l\'etape 1 plus ceux des mains jouees', async () => {
    await requestPosition(12)
    livePlayer.goto(12)
    const scripts = stageTwoScripts(live.seed, 5)
    const j1 = liveTrueJ1()
    const observed = []
    for (let i = 0; i < 5; i++) {
      await playReady()
      const choice = openStageTwo(j1, scripts[i]!).legal[i % 2]!
      decide(choice)
      observed.push(toEstHand(resolveStageTwo(j1, scripts[i]!, choice).observed))
      nextHand()
    }
    await playReady()
    const direct = posteriorAt(addCounts(countsAt(12), countPatterns(observed)), live.prior, live.seed)
    expect(currentPosterior()).toEqual(direct)
    expect(playCounts()).toEqual(countPatterns(observed))
    expect(postHands()).toBe(12 + 5)
  })

  it('currentPosterior n\'est jamais celui d\'une autre situation : nul tant qu\'une main vient d\'etre jouee', async () => {
    await playReady()
    expect(currentPosterior()).not.toBeNull()
    decide(play.current!.legal[0]!)
    expect(currentPosterior()).toBeNull()
    await playReady()
    expect(currentPosterior()).toEqual(posteriorAt(playCounts(), live.prior, live.seed))
  })
})

describe('gains realises : entiers, Nash sur les memes donnes (D-15, Pitfall 8)', () => {
  it('les gains sont des entiers de -2 a 2 et le gain de Nash est celui du script, quelle que soit la decision', () => {
    const scripts = stageTwoScripts(live.seed, 30)
    const j1 = liveTrueJ1()
    const results: number[][] = []
    for (const second of [false, true]) {
      resetLivePlay()
      playHands(30, second)
      expect(learnerGains()).toHaveLength(30)
      for (const g of [...learnerGains(), ...nashGains()]) {
        expect(Number.isInteger(g)).toBe(true)
        expect(Math.abs(g)).toBeLessThanOrEqual(2)
      }
      expect([...nashGains()]).toEqual(scripts.map((s) => playScript(j1, NASH_NUM, s).j2))
      results.push([...learnerGains()])
    }
    // Les deux parties ont les memes donnes, pas les memes gains : seules les decisions de l'apprenant different.
    expect(results[0]).not.toEqual(results[1])
  })

  it('les cumuls sont des entiers et l\'ecart est « vous moins Nash »', () => {
    playHands(10)
    const sum = cumulativeGains()
    expect(sum.hands).toBe(10)
    expect(sum.you).toBe(total(learnerGains()))
    expect(sum.nash).toBe(total(nashGains()))
    expect(Number.isInteger(sum.you - sum.nash)).toBe(true)
  })

  it('une main ne se joue qu\'une fois, et « main suivante » est sans effet avant la decision', () => {
    nextHand()
    expect(play.hand).toBe(1)
    decide(play.current!.legal[0]!)
    decide(play.current!.legal[1]!)
    expect(learnerGains()).toHaveLength(1)
  })

  it('une action illegale apres le premier coup de J1 est refusee', () => {
    const { a1 } = play.current!
    const illegal = legalA2(a1)[0] === 'suit' ? 'check' : 'suit'
    expect(() => decide(illegal)).toThrow(RangeError)
    expect(play.started).toBe(false)
  })
})

describe('verrou et reglages (D-14, D-19)', () => {
  it('avant la premiere decision : deplacer le lecteur de 0 a 30 change les valeurs et le nombre de mains', async () => {
    await playReady()
    const before = currentValues()
    expect(before).not.toBeNull()
    expect(play.valuesHands).toBe(0)
    expect(postHands()).toBe(0)
    await requestPosition(30)
    livePlayer.goto(30)
    expect(currentValues()).toBeNull()
    syncPlay()
    await playReady()
    expect(postHands()).toBe(30)
    expect(play.valuesHands).toBe(30)
    expect(currentValues()).not.toBeNull()
  })

  it('une autre graine avant la premiere decision redistribue la main (un autre J1)', async () => {
    const deals = play.deal
    expect(setLiveSeed(7)).toBe(true)
    syncPlay()
    expect(play.deal).toBeGreaterThan(deals)
    const script = stageTwoScripts(7, 1)[0]!
    expect(play.current!.c2).toBe(script.c2)
    expect(live.seed).toBe(7)
    await playReady()
    expect(currentValues()).not.toBeNull()
  })

  it('la premiere decision verrouille le lecteur, le prior et la graine', () => {
    expect(live.locked).toBe(false)
    decide(play.current!.legal[0]!)
    expect(play.started).toBe(true)
    expect(live.locked).toBe(true)
    expect(setLivePrior('flat')).toBe(false)
    expect(setLiveSeed(9)).toBe(false)
    expect(live.prior).toBe('spec')
    const step = livePlayer.step
    livePlayer.next()
    expect(livePlayer.step).toBe(step)
  })
})

describe('partie sans plafond (D-14, D-19)', () => {
  it('600 mains jouees : aucune erreur, « main suivante » reste possible, postHands = 600, Gibbs au-dela du budget', async () => {
    // La seconde action legale (se coucher, miser apres un check) cache des cartes : le melange exact depasse le budget.
    playHands(600, true)
    expect(play.error).toBeNull()
    expect(play.hand).toBe(601)
    expect(learnerGains()).toHaveLength(600)
    expect(postHands()).toBe(600)
    advanceToNonConstant()
    await playReady()
    expect(play.error).toBeNull()
    const values = currentValues()!
    expect(values).not.toBeNull()
    const gibbs = exactStateCount(sufficientStats(addCounts(countsAt(live.position), playCounts()))) >= EXACT_BUDGET
    for (const entry of values) {
      if (entry.kind === 'posterior') expect(entry.method).toBe(gibbs ? 'gibbs' : 'sampled')
    }
    expect(gibbs).toBe(true)
    // La main suivante se distribue encore : aucune limite.
    decide(play.current!.legal[0]!)
    nextHand()
    expect(play.phase).toBe('deciding')
    expect(postHands()).toBe(play.hand - 1)
  }, 120_000)
})

describe('recommencer la partie', () => {
  it('gains a zero, premiere donne redistribuee, comptes vides, verrous leves ; J1, prior, position et revelation gardes', async () => {
    expect(setLivePrior('flat')).toBe(true)
    await requestPosition(20)
    livePlayer.goto(20)
    live.revealed = true
    const opening = { ...play.current! }
    playHands(4)
    expect(live.locked).toBe(true)
    const j1 = liveTrueJ1()
    restartGame()
    expect(learnerGains()).toHaveLength(0)
    expect(nashGains()).toHaveLength(0)
    expect(total(playCounts())).toBe(0)
    expect(play.hand).toBe(1)
    expect(play.phase).toBe('deciding')
    expect(play.started).toBe(false)
    expect(play.last).toBeNull()
    expect(play.current!.c2).toBe(opening.c2)
    expect(play.current!.a1).toBe(opening.a1)
    expect(live.locked).toBe(false)
    expect(live.position).toBe(20)
    expect(live.prior as PriorId).toBe('flat')
    expect(live.revealed).toBe(true)
    expect(liveTrueJ1()).toEqual(j1)
    expect(postHands()).toBe(20)
    expect(liveStatus.text).toBe(fr['live.restart.done'])
    await playReady()
    expect(play.valuesHands).toBe(20)
    // La premiere main apres un redemarrage fonctionne.
    decide(play.current!.legal[0]!)
    expect(postHands()).toBe(21)
  })
})

describe('erreurs du moteur : rangees, jamais rejetees', () => {
  it('un prior inconnu sur une situation non constante : play.error, annonce live.err.compute, aucun rejet', async () => {
    advanceToNonConstant()
    await playReady()
    const rejections: unknown[] = []
    const listener = (reason: unknown): void => void rejections.push(reason)
    process.on('unhandledRejection', listener)
    try {
      live.prior = 'inconnu' as PriorId
      syncPlay()
      await playReady()
      await new Promise((resolve) => setTimeout(resolve, 20))
    } finally {
      process.off('unhandledRejection', listener)
    }
    expect(rejections).toEqual([])
    expect(play.error).not.toBeNull()
    expect(play.busy).toBe(false)
    expect(currentValues()).toBeNull()
    expect(liveStatus.text).toBe(fr['live.err.compute'].replace('{k}', String(play.hand)))
  })
})

describe('WR-B04 : une erreur du posterior de l\'etape 2 est un etat d\'erreur, pas un calcul sans fin', () => {
  it('un posterior en erreur : posteriorFailed vrai, currentPosterior nul, play.error pose, aucun calcul en cours', async () => {
    await playReady()
    expect(posteriorFailed()).toBe(false)
    live.prior = 'inconnu' as PriorId
    syncPlay()
    await playReady()
    expect(currentPosterior()).toBeNull()
    expect(play.busy).toBe(false)
    expect(play.error).not.toBeNull()
    expect(posteriorFailed()).toBe(true)
  })

  it('une situation nouvelle (prior valide) efface l\'etat d\'erreur : posteriorFailed redevient faux', async () => {
    live.prior = 'inconnu' as PriorId
    syncPlay()
    await playReady()
    expect(posteriorFailed()).toBe(true)
    live.prior = 'spec'
    syncPlay()
    await playReady()
    expect(posteriorFailed()).toBe(false)
    expect(currentPosterior()).not.toBeNull()
    expect(play.error).toBeNull()
  })
})
