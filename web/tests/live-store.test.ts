import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LIVE_OBS_MAX } from '../src/core/posterior/constants'
import { PosteriorError } from '../src/core/posterior/error'
import { posteriorAt, type PosteriorResult } from '../src/core/posterior/posterior'
import type { PriorId } from '../src/core/posterior/priors'
import { DEFAULT_SEED } from '../src/core/rng'
import { fr } from '../src/i18n/fr'
import type { BatchIo } from '../src/state/batches'
import {
  cancelLiveCompute,
  countsAt,
  learningAt,
  live,
  livePlayer,
  liveStatus,
  liveTrueJ1,
  lockLive,
  observedAt,
  posteriorAtPosition,
  requestPosition,
  resetLive,
  setLivePrior,
  setLiveSeed,
  unlockLive,
  type PosteriorEngine,
} from '../src/state/live.svelte'
import { setLocale } from '../src/state/locale.svelte'

// Store du module 3 : calcul par lots, porte du lecteur, annulation, erreurs, verrou. Le moteur et l'executeur par lots sont
// injectes par resetLive : le test commande l'ordre des positions, l'annulation et les erreurs sans attente reelle.

type IoFactory = (isCancelled: () => boolean, onProgress: (done: number, total: number) => void) => BatchIo

/** Executeur de test : horloge a pas fixe (un lot fait une trentaine d'etapes), cession immediate. */
function testIo(hook?: (batch: number) => void): IoFactory {
  return (isCancelled, onProgress) => {
    let ticks = 0
    let batch = 0
    return {
      now: () => (ticks += 1),
      yieldToUi: () => Promise.resolve(),
      isCancelled,
      onProgress: (done, total) => {
        batch += 1
        onProgress(done, total)
        hook?.(batch)
      },
    }
  }
}

const total = (counts: readonly number[]): number => counts.reduce((a, b) => a + b, 0)

/** Moteur espion : note (mains, prior) a chaque appel, puis calcule le vrai posterior. */
function spyEngine(calls: { hands: number; prior: PriorId }[]): PosteriorEngine {
  return (counts, prior, seed) => {
    calls.push({ hands: total(counts), prior })
    return posteriorAt(counts, prior, seed)
  }
}

/** Moteur sans calcul : le posterior du prior seul, avec le nombre de mains. Pour parcourir 500 positions sans attendre. */
function fastEngine(): PosteriorEngine {
  const template = posteriorAt(new Array<number>(60).fill(0), 'spec', DEFAULT_SEED)
  return (counts): PosteriorResult => ({ ...template, hands: total(counts) })
}

const means = (r: PosteriorResult | null): number[] => {
  if (r === null) throw new Error('posterior absent')
  return Object.values(r.params).flatMap((p) => [p.mean, p.lo, p.hi, p.width])
}

beforeEach(() => {
  resetLive()
  setLocale('fr')
})
afterEach(() => {
  resetLive()
  setLocale('fr')
})

describe('calcul par lots : les positions manquantes, dans l\'ordre (LIVE-03, D-05)', () => {
  it('a l\'ouverture : graine par defaut, prior de generation, main 0 calculee, aucun calcul, rien de revele', () => {
    expect(live.seed).toBe(DEFAULT_SEED)
    expect(live.prior).toBe('spec')
    expect(live.position).toBe(0)
    expect(live.computed).toBe(0)
    expect(live.busy).toBe(false)
    expect(live.locked).toBe(false)
    expect(live.revealed).toBe(false)
    expect(live.error).toBeNull()
    expect(livePlayer.playing).toBe(false)
    expect(posteriorAtPosition(0)?.method).toBe('exact')
    expect(posteriorAtPosition(1)).toBeNull()
  })

  it('requestPosition(110) calcule les positions 1 a 110 dans l\'ordre et progresse jusqu\'a 110 sur 110', async () => {
    const calls: { hands: number; prior: PriorId }[] = []
    resetLive({ engine: spyEngine(calls), io: testIo() })
    expect(calls.map((c) => c.hands)).toEqual([0])
    await requestPosition(110)
    expect(calls.map((c) => c.hands)).toEqual(Array.from({ length: 111 }, (_, i) => i))
    expect(live.computed).toBe(110)
    expect(live.progress).toEqual({ done: 110, total: 110 })
    expect(live.busy).toBe(false)
    expect(posteriorAtPosition(110)?.hands).toBe(110)
  }, 60_000)

  it('le posterior a 110 est le meme (nombres identiques) par un saut et en avancant de 1 en 1', async () => {
    resetLive({ io: testIo() })
    await requestPosition(110)
    const jumped = means(posteriorAtPosition(110))
    resetLive({ io: testIo() })
    for (let k = 1; k <= 110; k++) await requestPosition(k)
    expect(means(posteriorAtPosition(110))).toEqual(jumped)
  }, 60_000)

  it('la progression est monotone et bornee pendant le calcul', async () => {
    const seen: { done: number; total: number }[] = []
    resetLive({
      io: (isCancelled, onProgress) => testIo(() => seen.push({ ...live.progress }))(isCancelled, onProgress),
    })
    await requestPosition(80)
    expect(seen.length).toBeGreaterThan(1)
    for (let i = 1; i < seen.length; i++) expect(seen[i]!.done).toBeGreaterThan(seen[i - 1]!.done)
    expect(seen.at(-1)).toEqual({ done: 80, total: 80 })
  }, 60_000)

  it('une cible plus loin prolonge le calcul en cours : un seul calcul, la meme promesse', async () => {
    const calls: { hands: number; prior: PriorId }[] = []
    resetLive({ engine: spyEngine(calls), io: testIo() })
    const first = requestPosition(40)
    const second = requestPosition(60)
    await Promise.all([first, second])
    expect(live.computed).toBe(60)
    expect(calls.map((c) => c.hands)).toEqual(Array.from({ length: 61 }, (_, i) => i))
  }, 60_000)

  it('les mains, les comptes et l\'indicateur viennent de la graine, numerotes a partir de 1', () => {
    expect(observedAt(0)).toBeNull()
    expect(observedAt(1)).not.toBeNull()
    expect(observedAt(LIVE_OBS_MAX + 0)).not.toBeNull()
    expect(total(countsAt(37))).toBe(37)
    expect(learningAt(37).theta_V.state).toBe('always')
    expect(() => observedAt(LIVE_OBS_MAX + 1)).toThrow(RangeError)
    expect(() => countsAt(-1)).toThrow(RangeError)
  })

  it('bornes : la position 501 est refusee (RangeError), la 500 est acceptee', async () => {
    resetLive({ engine: fastEngine(), io: testIo() })
    expect(() => requestPosition(LIVE_OBS_MAX + 1)).toThrow(RangeError)
    expect(() => requestPosition(-1)).toThrow(RangeError)
    expect(() => requestPosition(2.5)).toThrow(RangeError)
    await requestPosition(LIVE_OBS_MAX)
    expect(live.computed).toBe(LIVE_OBS_MAX)
  }, 60_000)
})

describe('porte du lecteur : il n\'avance jamais plus vite que le calcul', () => {
  it('suivant demande la main 1, garde la main 0 pendant le calcul, puis s\'y place', async () => {
    resetLive({ io: testIo() })
    livePlayer.next()
    expect(livePlayer.step).toBe(0)
    expect(livePlayer.waiting).toBe(true)
    await requestPosition(1)
    expect(livePlayer.step).toBe(1)
    expect(livePlayer.waiting).toBe(false)
    expect(posteriorAtPosition(livePlayer.step)).not.toBeNull()
  })

  it('un saut de 100 : la position ne bouge qu\'a la fin du calcul, et ce posterior est le sien', async () => {
    resetLive({ io: testIo() })
    livePlayer.goto(100)
    expect(livePlayer.step).toBe(0)
    await requestPosition(100)
    expect(livePlayer.step).toBe(100)
    expect(posteriorAtPosition(100)?.hands).toBe(100)
    expect(live.busy).toBe(false)
  }, 60_000)
})

describe('annulation du calcul (T-04-16)', () => {
  it('arrete au milieu : stopped, position = derniere main calculee, annonce live.obs.stopped', async () => {
    resetLive({ engine: fastEngine(), io: testIo((batch) => (batch === 2 ? cancelLiveCompute() : undefined)) })
    livePlayer.goto(200)
    await requestPosition(200)
    expect(live.stopped).toBe(true)
    expect(live.busy).toBe(false)
    expect(live.computed).toBeGreaterThan(0)
    expect(live.computed).toBeLessThan(200)
    expect(livePlayer.step).toBe(live.computed)
    expect(livePlayer.waiting).toBe(false)
    expect(liveStatus.text).toBe(fr['live.obs.stopped'].replace('{k}', String(live.computed)))
    expect(posteriorAtPosition(live.computed)).not.toBeNull()
    expect(posteriorAtPosition(live.computed + 1)).toBeNull()
  }, 60_000)

  it('apres un arret, le pas suivant ne reprend pas le saut interrompu (la cible est consommee)', async () => {
    resetLive({ engine: fastEngine(), io: testIo((batch) => (batch === 2 ? cancelLiveCompute() : undefined)) })
    livePlayer.goto(200)
    await requestPosition(200)
    const stoppedAt = live.computed
    expect(live.stopped).toBe(true)
    livePlayer.next()
    await requestPosition(stoppedAt + 1)
    expect(live.computed).toBe(stoppedAt + 1)
    expect(livePlayer.step).toBe(stoppedAt + 1)
    expect(live.stopped).toBe(false)
  }, 60_000)

  it('WR-B01 : arreter le calcul pendant une lecture automatique met aussi la lecture en pause', async () => {
    resetLive({ engine: fastEngine(), io: testIo() })
    livePlayer.goto(200)
    livePlayer.play()
    expect(livePlayer.playing).toBe(true)
    cancelLiveCompute()
    expect(livePlayer.playing).toBe(false)
    await requestPosition(200)
    expect(live.stopped).toBe(true)
    expect(livePlayer.playing).toBe(false)
  }, 60_000)

  it('rien a arreter : l\'appel est sans effet', () => {
    cancelLiveCompute()
    expect(live.stopped).toBe(false)
  })
})

describe('changer de prior ou de graine pendant un calcul (T-04-18, LIVE-02)', () => {
  it('le prior change : le calcul s\'arrete, le cache est vide, retour a 0, J1 et les mains inchanges', async () => {
    const calls: { hands: number; prior: PriorId }[] = []
    let switched = -1
    resetLive({
      engine: spyEngine(calls),
      io: testIo((batch) => {
        if (batch === 2) {
          switched = calls.length
          setLivePrior('flat')
        }
      }),
    })
    const j1Before = JSON.stringify(liveTrueJ1())
    const handBefore = JSON.stringify(observedAt(5))
    livePlayer.goto(150)
    await requestPosition(150)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(live.prior).toBe('flat')
    expect(live.computed).toBe(0)
    expect(livePlayer.step).toBe(0)
    expect(live.busy).toBe(false)
    expect(live.stopped).toBe(false)
    expect(posteriorAtPosition(1)).toBeNull()
    expect(posteriorAtPosition(0)?.components).toBe(1)
    // Aucun lot de l'ancien prior n'a ete calcule apres le changement (jeton de generation), hors la main 0 du nouveau prior.
    expect(calls.slice(switched).every((c) => c.prior === 'flat')).toBe(true)
    expect(calls.slice(switched).length).toBe(1)
    expect(JSON.stringify(liveTrueJ1())).toBe(j1Before)
    expect(JSON.stringify(observedAt(5))).toBe(handBefore)
    expect(liveStatus.text).toBe(fr['live.prior.changed'].replace('{prior}', fr['live.prior.flat']))
    expect(livePlayer.lastEvent).toBe('auto-reset')
  }, 60_000)

  it('un calcul de l\'ancien prior ne range jamais son resultat sous le nouveau (la main 1 est celle du nouveau prior)', async () => {
    resetLive({ io: testIo() })
    const before = means(posteriorAtPosition(0))
    setLivePrior('wrong')
    expect(means(posteriorAtPosition(0))).not.toEqual(before)
    await requestPosition(3)
    const wrong = means(posteriorAtPosition(3))
    resetLive({ io: testIo() })
    setLivePrior('wrong')
    await requestPosition(3)
    expect(means(posteriorAtPosition(3))).toEqual(wrong)
  })

  it('la graine : RangeError sans rien ecrire si elle est invalide ; valide, elle change J1 et ramene a 0', async () => {
    resetLive({ io: testIo() })
    const j1 = JSON.stringify(liveTrueJ1())
    expect(() => setLiveSeed(-1)).toThrow(RangeError)
    expect(() => setLiveSeed(1.5)).toThrow(RangeError)
    expect(live.seed).toBe(DEFAULT_SEED)
    expect(JSON.stringify(liveTrueJ1())).toBe(j1)
    await requestPosition(10)
    livePlayer.goto(10)
    expect(livePlayer.step).toBe(10)
    expect(setLiveSeed(7)).toBe(true)
    expect(live.seed).toBe(7)
    expect(JSON.stringify(liveTrueJ1())).not.toBe(j1)
    expect(livePlayer.step).toBe(0)
    expect(live.computed).toBe(0)
    expect(posteriorAtPosition(10)).toBeNull()
    expect(liveStatus.text).toBe(fr['live.seed.changed'].replace('{seed}', '7'))
  })

  it('un prior hors liste : RangeError, rien d\'ecrit', () => {
    expect(() => setLivePrior('nope' as PriorId)).toThrow(RangeError)
    expect(live.prior).toBe('spec')
  })
})

describe('erreur du moteur : la main est conservee, aucune promesse rejetee (03-REVIEW IN-07)', () => {
  it('une PosteriorError(bug) a la main 5 : live.error, annonce live.err.compute, position gardee a 4', async () => {
    const rejections: unknown[] = []
    const onRejection = (reason: unknown): void => void rejections.push(reason)
    process.on('unhandledRejection', onRejection)
    try {
      const failing: PosteriorEngine = (counts, prior, seed) => {
        if (total(counts) === 5) throw new PosteriorError('bug', 'panne simulee')
        return posteriorAt(counts, prior, seed)
      }
      resetLive({ engine: failing, io: testIo() })
      livePlayer.goto(10)
      await requestPosition(10)
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(live.error).toEqual({ k: 4, kind: 'bug' })
      expect(livePlayer.step).toBe(4)
      expect(live.computed).toBe(4)
      expect(live.busy).toBe(false)
      expect(liveStatus.text).toBe(fr['live.err.compute'].replace('{k}', '4'))
      expect(rejections).toEqual([])
    } finally {
      process.off('unhandledRejection', onRejection)
    }
  })

  it('WR-B01 : une erreur du moteur pendant une lecture automatique la met en pause : aucune relance en boucle', async () => {
    const failing: PosteriorEngine = (counts, prior, seed) => {
      if (total(counts) === 5) throw new PosteriorError('bug', 'panne simulee')
      return posteriorAt(counts, prior, seed)
    }
    resetLive({ engine: failing, io: testIo() })
    livePlayer.goto(10)
    livePlayer.play()
    expect(livePlayer.playing).toBe(true)
    await requestPosition(10)
    expect(live.error?.kind).toBe('bug')
    expect(live.computed).toBe(4)
    expect(livePlayer.playing).toBe(false)
  })

  it('une observation impossible : kind impossible, jamais de repli, texte de la phase 1 puis live.err.impossible', async () => {
    const failing: PosteriorEngine = (counts, prior, seed) => {
      if (total(counts) === 3) throw new PosteriorError('impossible', 'poids nul')
      return posteriorAt(counts, prior, seed)
    }
    resetLive({ engine: failing, io: testIo() })
    await requestPosition(6)
    expect(live.error?.kind).toBe('impossible')
    expect(posteriorAtPosition(3)).toBeNull()
    expect(liveStatus.text).toContain(fr['bayes.impossible.title'])
    expect(liveStatus.text).toContain(fr['live.err.impossible'])
  })

  it('une autre erreur quelconque est aussi attrapee (kind bug) et un nouvel appel repart', async () => {
    let boom = true
    const flaky: PosteriorEngine = (counts, prior, seed) => {
      if (boom && total(counts) === 2) throw new Error('imprevu')
      return posteriorAt(counts, prior, seed)
    }
    resetLive({ engine: flaky, io: testIo() })
    await requestPosition(4)
    expect(live.error?.kind).toBe('bug')
    boom = false
    await requestPosition(4)
    expect(live.error).toBeNull()
    expect(live.computed).toBe(4)
  })
})

describe('verrou de la partie (D-19)', () => {
  it('verrouille : prior et graine refuses (false, rien ne change), lecteur fige ; deverrouille : tout reprend', async () => {
    resetLive({ io: testIo() })
    await requestPosition(10)
    livePlayer.goto(6)
    lockLive()
    expect(live.locked).toBe(true)
    expect(setLivePrior('flat')).toBe(false)
    expect(setLiveSeed(3)).toBe(false)
    expect(live.prior).toBe('spec')
    expect(live.seed).toBe(DEFAULT_SEED)
    livePlayer.next()
    livePlayer.goto(2)
    livePlayer.prev()
    livePlayer.reset()
    expect(livePlayer.step).toBe(6)
    expect(posteriorAtPosition(10)).not.toBeNull()
    unlockLive()
    expect(live.locked).toBe(false)
    expect(setLivePrior('flat')).toBe(true)
    expect(live.prior).toBe('flat')
    expect(livePlayer.step).toBe(0)
  })

  it('CR-B01 : verrouiller pendant un saut annule le calcul et abandonne la cible, le lecteur ne bouge plus', async () => {
    resetLive({ engine: fastEngine(), io: testIo((batch) => (batch === 2 ? lockLive() : undefined)) })
    await requestPosition(10)
    livePlayer.goto(6)
    expect(livePlayer.step).toBe(6)
    livePlayer.goto(200)
    expect(livePlayer.waiting).toBe(true)
    await requestPosition(200)
    expect(live.locked).toBe(true)
    expect(live.busy).toBe(false)
    expect(live.computed).toBeLessThan(200)
    // Le lecteur reste a la position figee par la premiere decision, et n'attend plus rien.
    expect(livePlayer.step).toBe(6)
    expect(livePlayer.waiting).toBe(false)
    // Un calcul arrete par le verrou n'est pas un « calcul arrete » par l'apprenant.
    expect(live.stopped).toBe(false)
  }, 60_000)

  it('CR-B01 : un verrou pose juste apres la demande d\'un pas efface la cible : le pas demande n\'est jamais affiche', async () => {
    resetLive({ engine: fastEngine(), io: testIo() })
    await requestPosition(3)
    livePlayer.goto(3)
    livePlayer.next()
    expect(livePlayer.waiting).toBe(true)
    lockLive()
    expect(livePlayer.waiting).toBe(false)
    await requestPosition(4)
    expect(livePlayer.step).toBe(3)
    expect(livePlayer.waiting).toBe(false)
  })

  it('verrouiller coupe une lecture en cours', async () => {
    resetLive({ io: testIo() })
    await requestPosition(5)
    livePlayer.play()
    expect(livePlayer.playing).toBe(true)
    lockLive()
    expect(livePlayer.playing).toBe(false)
  })
})
