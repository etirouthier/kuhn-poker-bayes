import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { STREAM_TAGS, streamRng } from '../src/core/rng'
import type { BatchIo } from '../src/state/batches'
import {
  estimation,
  resetEstimation,
  setEstProfile,
  setEstSeed,
  setEstSize,
} from '../src/state/estimation.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { matchResult, prepared, resetMatch, setMatchSize } from '../src/state/match.svelte'
import { repRecords, resetRepetitions, runRepetitions, setRepN } from '../src/state/repetitions.svelte'

// WEB-05 : la graine rejoue la session entiere (historique, estimation naive et EM, meilleure reponse, match, premieres
// repetitions), quel que soit l'ordre dans lequel l'apprenant fixe ses reglages, et les trois flux de la graine
// (history, match, reps) sont independants (D-13). Les stores sont ceux de la page ; seul l'io des repetitions est simule
// (30 ms par lecture de l'horloge : un lot par repetition, la main rendue tout de suite).

beforeEach(() => {
  resetAll()
})
afterEach(() => {
  resetAll()
})

function resetAll(): void {
  resetEstimation()
  resetMatch()
  resetRepetitions()
  setLocale('fr')
}

function fakeIo(): BatchIo {
  let clock = 0
  return {
    now: () => {
      clock += 30
      return clock
    },
    yieldToUi: async () => {
      await Promise.resolve()
    },
    isCancelled: () => false,
    onProgress: () => undefined,
  }
}

/** Delai explicite des tests qui lancent les repetitions : ils doivent tenir quand toute la suite tourne en parallele. */
const HEAVY_MS = 120_000

/** Nombre de premiers enregistrements de repetitions compares d'une session a l'autre. */
const FIRST_RECORDS = 10

/** Les reglages de la session, dans l'ordre A (graine, profil, taille, match) ou l'ordre inverse. */
function configure(order: 'A' | 'B'): void {
  const steps = [
    () => setEstSeed(123),
    () => setEstProfile('bluffeur'),
    () => setEstSize(1000),
    () => setMatchSize(300),
  ]
  for (const step of order === 'A' ? steps : [...steps].reverse()) step()
}

type Strategy = 'em' | 'naive' | 'oracle'

/** Tout ce que la session montre, sous forme de texte comparable : rationnels en `toString`, flottants tels quels. */
async function snapshot(): Promise<string> {
  const est = estimation()
  const set = prepared()
  const match = matchResult()
  setRepN(100)
  await runRepetitions(fakeIo())
  const decisions = (['em', 'naive', 'oracle'] as const).map((id: Strategy) =>
    set[id].situations.map((s) => ({
      c2: s.c2,
      a1: s.a1,
      actions: s.actions,
      tie: s.tie,
      dependsOnStart: s.dependsOnStart,
      impossible: s.impossible,
    })),
  )
  return JSON.stringify({
    hands: est.history.hands,
    counts: est.history.counts,
    naive: est.naive,
    em: { theta: est.em.theta, phi: est.em.phi, stopK: est.em.stopK, status: est.em.status },
    decisions,
    gains: Object.fromEntries(Object.entries(match.play.gains).map(([id, g]) => [id, Array.from(g)])),
    exact: Object.fromEntries(Object.entries(match.exact).map(([id, v]) => [id, v.toString()])),
    focal: match.focal.toString(),
    first: repRecords().slice(0, FIRST_RECORDS),
  })
}

describe('la graine rejoue la session entiere (WEB-05, ordre des reglages)', () => {
  it('deux ordres de reglage donnent le meme historique, la meme estimation, la meme reponse, le meme match et les memes repetitions', async () => {
    configure('A')
    const a = await snapshot()
    resetAll()
    configure('B')
    const b = await snapshot()
    expect(b).toBe(a)
    // Le test compare bien quelque chose : dix enregistrements, un match de 300 donnes, 1 000 mains.
    expect(repRecords().length).toBe(100)
    expect(matchResult().play.scripts.length).toBe(300)
    expect(estimation().history.hands.length).toBe(1000)
  }, HEAVY_MS)

  it('une session rejouee depuis l\'etat d\'ouverture (rechargement) redonne le meme instantane', async () => {
    configure('A')
    const first = await snapshot()
    resetAll()
    configure('A')
    expect(await snapshot()).toBe(first)
  }, HEAVY_MS)

  it('une autre graine donne un autre historique, un autre match et d\'autres repetitions', async () => {
    configure('A')
    const first = await snapshot()
    const hands = JSON.stringify(estimation().history.hands)
    const gains = JSON.stringify(Array.from(matchResult().play.gains.em))
    const reps = JSON.stringify(repRecords().slice(0, FIRST_RECORDS))
    resetAll()
    configure('A')
    setEstSeed(124)
    const other = await snapshot()
    expect(other).not.toBe(first)
    expect(JSON.stringify(estimation().history.hands)).not.toBe(hands)
    expect(JSON.stringify(Array.from(matchResult().play.gains.em))).not.toBe(gains)
    expect(JSON.stringify(repRecords().slice(0, FIRST_RECORDS))).not.toBe(reps)
  }, HEAVY_MS)
})

describe('les trois flux de la graine sont independants (D-13)', () => {
  it('trois flux, trois etiquettes distinctes, trois suites distinctes pour une meme graine', () => {
    // Les trois flux du module 2 ; truth, deal et play (phase 4) ont leurs propres tests dans rng.test.ts.
    const tags = (['history', 'match', 'reps'] as const).map((name) => STREAM_TAGS[name])
    expect(new Set(tags).size).toBe(3)
    const draws = (['history', 'match', 'reps'] as const).map((name) => {
      const rng = streamRng(123, name)
      return [rng.next(), rng.next(), rng.next()].join(',')
    })
    expect(new Set(draws).size).toBe(3)
  })

  it('changer la taille du match ne change ni l\'historique ni l\'estimation', () => {
    configure('A')
    const before = estimation()
    const json = JSON.stringify(before.history.hands)
    setMatchSize(3000)
    matchResult()
    expect(estimation()).toBe(before)
    expect(JSON.stringify(estimation().history.hands)).toBe(json)
  })

  it('le match de 300 donnes est le debut de celui de 1 000 : memes donnes, memes gains', () => {
    configure('A')
    const short = Array.from(matchResult().play.gains.em)
    setMatchSize(1000)
    const long = Array.from(matchResult().play.gains.em)
    expect(long.length).toBe(1000)
    expect(long.slice(0, 300)).toEqual(short)
  })

  it('lancer les repetitions ne change ni l\'historique, ni l\'estimation, ni le match', async () => {
    configure('A')
    const est = estimation()
    const match = matchResult()
    const gains = JSON.stringify(Array.from(match.play.gains.em))
    const exact = match.exact.em.toString()
    setRepN(100)
    await runRepetitions(fakeIo())
    expect(estimation()).toBe(est)
    expect(matchResult()).toBe(match)
    expect(JSON.stringify(Array.from(matchResult().play.gains.em))).toBe(gains)
    expect(matchResult().exact.em.toString()).toBe(exact)
  }, HEAVY_MS)

  it('changer la taille de l\'historique ne change pas le match tire (flux a part), seulement les strategies preparees', () => {
    configure('A')
    const scripts = JSON.stringify(matchResult().play.scripts)
    setEstSize(100)
    expect(JSON.stringify(matchResult().play.scripts)).toBe(scripts)
  })
})
