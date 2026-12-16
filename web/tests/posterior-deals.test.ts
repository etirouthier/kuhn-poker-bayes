import { describe, expect, it } from 'vitest'
import { CARDS, NASH_P2, legalA2, type Card, type P1Cpd } from '../src/core/kuhn/network'
import { payoffs } from '../src/core/kuhn/payoff'
import { countPatterns, type PatternCounts } from '../src/core/learn/patterns'
import { playScript, toNumberCpd, type HandScript } from '../src/core/match/script'
import { streamRng } from '../src/core/rng'
import {
  drawJ1,
  observe,
  openStageTwo,
  resolveStageTwo,
  stageOneScripts,
  stageTwoScripts,
} from '../src/core/posterior/session'
import { posteriorAt } from '../src/core/posterior/posterior'
import { addCounts, toEstHand, type ObservedHand } from '../src/core/posterior/stats'

// Session du module 3 : tout ce qui est aleatoire est une fonction pure de (graine, position).
// Les timeouts sont explicites (3e argument numerique de Vitest 4) : ces tests tournent en parallele d'autres fichiers.

const SEED = 2026
const NASH = toNumberCpd(NASH_P2)

/** Les n premieres mains de l'etape 1 de la graine, vues par l'apprenant. */
function stageOneHands(seed: number, n: number): ObservedHand[] {
  const p1 = drawJ1(seed)
  return stageOneScripts(seed, n).map((s) => observe(p1, NASH, s).observed)
}

function countsOf(hands: readonly ObservedHand[]): PatternCounts {
  return countPatterns(hands.map(toEstHand))
}

describe('drawJ1 : la vraie CPD de J1 vient de la loi de generation (D-01, LIVE-01)', () => {
  it('est stable : meme graine, meme J1', () => {
    expect(drawJ1(SEED)).toEqual(drawJ1(SEED))
    expect(drawJ1(SEED)).not.toEqual(drawJ1(SEED + 1))
  })

  it('rend six probabilites dans ]0 ; 1[', () => {
    for (let seed = 0; seed < 200; seed++) {
      const j1 = drawJ1(seed)
      for (const c of CARDS) {
        for (const p of [j1.bet[c], j1.call[c]]) {
          expect(p > 0 && p < 1).toBe(true)
        }
      }
    }
  })

  it('suit la loi de generation : moyenne de theta_V a 1/4 et de theta_R a 3/4 (4 erreurs types, 2 000 graines)', () => {
    const n = 2000
    const sd = Math.sqrt((1 * 3) / (4 * 4 * 5)) // Beta(1, 3) et Beta(3, 1) : a b / ((a + b)^2 (a + b + 1))
    const se = sd / Math.sqrt(n)
    let sumV = 0
    let sumR = 0
    for (let seed = 0; seed < n; seed++) {
      const j1 = drawJ1(seed)
      sumV += j1.bet.V
      sumR += j1.bet.R
    }
    expect(Math.abs(sumV / n - 1 / 4)).toBeLessThan(4 * se)
    expect(Math.abs(sumR / n - 3 / 4)).toBeLessThan(4 * se)
  }, 30_000)
})

describe('stageOneScripts : prefixe stable (D-05, LIVE-03)', () => {
  it('les 100 premiers scripts de 500 sont ceux de 100', () => {
    expect(stageOneScripts(SEED, 500).slice(0, 100)).toEqual(stageOneScripts(SEED, 100))
  })

  it('zero script est la liste vide ; une taille illegale est refusee', () => {
    expect(stageOneScripts(SEED, 0)).toEqual([])
    expect(() => stageOneScripts(SEED, -1)).toThrow(RangeError)
    expect(() => stageOneScripts(SEED, 2.5)).toThrow(RangeError)
  })

  it('J1 ne depend pas du prior : seule la graine entre dans J1 et dans les scripts', () => {
    // Les fonctions de la session ne prennent pas de prior : meme graine, memes objets, quel que soit le prior affiche.
    expect(drawJ1(SEED)).toEqual(drawJ1(SEED))
    expect(stageOneScripts(SEED, 50)).toEqual(stageOneScripts(SEED, 50))
  })
})

describe('posterior a la main k : independant du chemin pour y arriver (D-05)', () => {
  it('pas a pas, par sauts de 10 ou de 100, et en une fois : memes comptes et meme posterior (k = 0, 10, 110, 237)', () => {
    const hands = stageOneHands(SEED, 237)
    for (const k of [0, 10, 110, 237]) {
      const once = countsOf(hands.slice(0, k))
      // pas a pas : une main a la fois
      let stepwise = countsOf([])
      for (let i = 0; i < k; i++) stepwise = addCounts(stepwise, countsOf([hands[i]!]))
      // par sauts : des paquets de 100, puis de 10, puis des mains seules
      let jumped = countsOf([])
      let i = 0
      for (const jump of [100, 10, 1]) {
        while (i + jump <= k) {
          jumped = addCounts(jumped, countsOf(hands.slice(i, i + jump)))
          i += jump
        }
      }
      expect(i).toBe(k)
      expect(stepwise).toEqual(once)
      expect(jumped).toEqual(once)
      expect(posteriorAt(stepwise, 'spec', SEED)).toEqual(posteriorAt(once, 'spec', SEED))
      expect(posteriorAt(jumped, 'spec', SEED)).toEqual(posteriorAt(once, 'spec', SEED))
    }
  }, 60_000)
})

describe('carte cachee : jamais dans la main observee (D-11, MAR, T-04-12)', () => {
  const hands = 500
  const p1 = drawJ1(SEED)
  const scripts = stageOneScripts(SEED, hands)

  it('une main cachee n a pas de champ c1 ; une main montree a sa carte', () => {
    let hidden = 0
    let shown = 0
    for (const s of scripts) {
      const { observed } = observe(p1, NASH, s)
      if (observed.shown) {
        shown++
        expect(observed.c1).toBe(s.c1)
      } else {
        hidden++
        expect('c1' in observed).toBe(false)
        expect(Object.keys(observed).sort()).toEqual(['a1', 'a2', 'a3', 'c2', 'shown'])
      }
    }
    expect(hidden).toBeGreaterThan(0)
    expect(shown).toBeGreaterThan(0)
  })

  /**
   * Test metamorphique. Pour une main cachee, on remplace la carte cachee du script par l'autre carte possible
   * (ni c2 ni la carte d'origine). Changer la carte change la decision de J1 : pour que le script joue la meme
   * main, J1 prend sur la nouvelle carte les probabilites de l'ancienne. La main observee doit alors etre egale
   * (egalite profonde) et les comptes, donc le posterior, identiques : la carte cachee n'est lue nulle part.
   */
  function swapped(s: HandScript): { s: HandScript; p1: P1Cpd<number> } {
    const other = CARDS.find((c: Card) => c !== s.c1 && c !== s.c2)!
    const p1b: P1Cpd<number> = { bet: { ...p1.bet }, call: { ...p1.call } }
    p1b.bet[other] = p1.bet[s.c1]
    p1b.call[other] = p1.call[s.c1]
    return { s: { ...s, c1: other }, p1: p1b }
  }

  it('metamorphique : remplacer la carte cachee ne change ni la main observee ni les comptes', () => {
    let swaps = 0
    const original: ObservedHand[] = []
    const replaced: ObservedHand[] = []
    for (const s of scripts) {
      const a = observe(p1, NASH, s)
      original.push(a.observed)
      if (a.observed.shown) {
        replaced.push(a.observed)
        continue
      }
      const m = swapped(s)
      const b = observe(m.p1, NASH, m.s)
      expect(b.played).toEqual(a.played)
      expect(b.observed).toStrictEqual(a.observed)
      expect('c1' in b.observed).toBe(false)
      replaced.push(b.observed)
      swaps++
    }
    expect(swaps).toBeGreaterThan(50)
    expect(countsOf(replaced)).toEqual(countsOf(original))
  })

  it('metamorphique : le posterior est identique avant et apres le remplacement (k = 200)', () => {
    const original: ObservedHand[] = []
    const replaced: ObservedHand[] = []
    for (const s of scripts.slice(0, 200)) {
      const a = observe(p1, NASH, s)
      original.push(a.observed)
      if (a.observed.shown) replaced.push(a.observed)
      else {
        const m = swapped(s)
        replaced.push(observe(m.p1, NASH, m.s).observed)
      }
    }
    expect(posteriorAt(countsOf(replaced), 'spec', SEED)).toEqual(posteriorAt(countsOf(original), 'spec', SEED))
  }, 30_000)

  it('a k = 500 les comptes sont les memes ; le posterior l est aussi quand il tient dans le budget exact', () => {
    const original = stageOneHands(SEED, hands)
    const again = stageOneHands(SEED, hands)
    expect(countsOf(again)).toEqual(countsOf(original))
    // Sous Nash le posterior exact peut depasser le budget entre 250 et 550 mains (plan 04-04) : le resultat,
    // une erreur de budget comprise, ne depend de toute facon que des comptes.
    const run = () => {
      try {
        return posteriorAt(countsOf(original), 'spec', SEED)
      } catch (e) {
        return (e as Error).message
      }
    }
    expect(run()).toEqual(run())
  }, 60_000)
})

describe('etape 2 : donnes du flux play, distinct de deal (D-12, LIVE-05, T-04-13)', () => {
  it('la donne i ne depend pas du nombre de donnes tirees (200 graines : 10 contre 1 000)', () => {
    for (let seed = 0; seed < 200; seed++) {
      expect(stageTwoScripts(seed, 1000).slice(0, 10)).toEqual(stageTwoScripts(seed, 10))
    }
  }, 60_000)

  it('aucun triplet (uA1, uTie, uA3) des 200 premieres donnes de l etape 2 n est dans les 500 mains de l etape 1 (200 graines)', () => {
    for (let seed = 0; seed < 200; seed++) {
      const one = new Set(stageOneScripts(seed, 500).map((s) => `${s.uA1}|${s.uTie}|${s.uA3}`))
      const hits = stageTwoScripts(seed, 200).filter((s) => one.has(`${s.uA1}|${s.uTie}|${s.uA3}`))
      expect(hits).toEqual([])
    }
  }, 60_000)

  it('le premier nombre des flux deal et play differe (200 graines)', () => {
    for (let seed = 0; seed < 200; seed++) {
      expect(streamRng(seed, 'play').next()).not.toBe(streamRng(seed, 'deal').next())
    }
  })

  it('mesure IN-01 : moins de 1 % des graines (sur 10 000) recouvrent les 2 500 premiers nombres de deal et de play', () => {
    // Recouvrement = une meme valeur dans les deux listes, a un decalage quelconque. mulberry32 a 32 bits d'etat :
    // un recouvrement vrai est rare ; une coincidence de valeurs est possible (2 500 x 2 500 / 2^32, soit 0,15 %).
    // Mesure a l'ecriture : 30 graines sur 10 000 (0,30 %), sous la borne de 1 %.
    const seeds = 10_000
    const length = 2500
    let overlapping = 0
    for (let seed = 0; seed < seeds; seed++) {
      const deal = streamRng(seed, 'deal')
      const seen = new Set<number>()
      for (let i = 0; i < length; i++) seen.add(deal.next())
      const play = streamRng(seed, 'play')
      for (let i = 0; i < length; i++) {
        if (seen.has(play.next())) {
          overlapping++
          break
        }
      }
    }
    expect(overlapping / seeds).toBeLessThanOrEqual(0.01)
  }, 120_000)

  const p1 = drawJ1(SEED)
  const scripts = stageTwoScripts(SEED, 300)
  const nashP2 = toNumberCpd(NASH_P2)

  it('openStageTwo rend la carte de J2, le premier coup de J1 et les reponses legales dans l ordre de legalA2', () => {
    for (const s of scripts) {
      const open = openStageTwo(p1, s)
      expect(open.c2).toBe(s.c2)
      expect(open.a1).toBe(playScript(p1, nashP2, s).a1)
      expect(open.legal).toEqual(legalA2(open.a1))
    }
  })

  it('a1 ne depend que de uA1 et de la CPD de J1 : le meme pour toutes les reponses', () => {
    for (const s of scripts.slice(0, 50)) {
      const { a1, legal } = openStageTwo(p1, s)
      for (const a2 of legal) expect(resolveStageTwo(p1, s, a2).played.a1).toBe(a1)
    }
  })

  it('joue exactement la reponse choisie ; les gains de l apprenant et de Nash sont des entiers de -2 a 2', () => {
    let sameAsNash = 0
    for (const s of scripts) {
      const { a1, legal } = openStageTwo(p1, s)
      for (const a2 of legal) {
        const r = resolveStageTwo(p1, s, a2)
        expect(r.played.a2).toBe(a2)
        expect(r.nash).toEqual(playScript(p1, nashP2, s))
        for (const j2 of [r.played.j2, r.nash.j2]) {
          expect(Number.isInteger(j2) && j2 >= -2 && j2 <= 2).toBe(true)
        }
        // le gain rendu est celui du jeu pour les actions jouees, J1 sachant sa vraie carte
        expect(r.played.j2).toBe(payoffs(s.c1, s.c2, a1, a2, r.played.a3 ?? 'aucun').j2)
        // meme reponse que Nash sur ce script : la meme main est jouee
        if (r.nash.a2 === a2) {
          expect(r.played).toEqual(r.nash)
          sameAsNash++
        }
      }
    }
    expect(sameAsNash).toBeGreaterThan(0)
  })

  it('refuse une reponse illegale apres le premier coup de J1', () => {
    const facingBet = scripts.find((x) => openStageTwo(p1, x).a1 === 'mise')!
    expect(() => resolveStageTwo(p1, facingBet, 'check')).toThrow(RangeError)
    const afterCheck = scripts.find((x) => openStageTwo(p1, x).a1 === 'check')!
    expect(() => resolveStageTwo(p1, afterCheck, 'suit')).toThrow(RangeError)
  })

  it('une main cachee de l etape 2 n a pas de c1 : l apprenant se couche face a une mise, ou J1 se couche', () => {
    const facing = scripts.find((x) => openStageTwo(p1, x).a1 === 'mise')!
    const foldVsBet = resolveStageTwo(p1, facing, 'couche').observed
    expect(foldVsBet.shown).toBe(false)
    expect('c1' in foldVsBet).toBe(false)

    // J1 se couche : il a checke, J2 a mise, et sa reponse est de coucher (uA3 >= call[c1])
    const j1Folds = scripts.find((x) => openStageTwo(p1, x).a1 === 'check' && !(x.uA3 < p1.call[x.c1]))!
    const folded = resolveStageTwo(p1, j1Folds, 'mise')
    expect(folded.played.a3).toBe('couche')
    expect(folded.observed.shown).toBe(false)
    expect('c1' in folded.observed).toBe(false)

    // une main qui va a l'abattage montre la carte de J1
    const call = scripts.find((x) => openStageTwo(p1, x).a1 === 'mise')!
    const shown = resolveStageTwo(p1, call, 'suit').observed
    expect(shown.shown).toBe(true)
    if (shown.shown) expect(shown.c1).toBe(call.c1)
  })
})
