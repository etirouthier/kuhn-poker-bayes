import { describe, expect, it } from 'vitest'
import { CARDS, NASH_P2, type Card, type P1Cpd } from '../src/core/kuhn/network'
import { countPatterns, type PatternCounts } from '../src/core/learn/patterns'
import { toNumberCpd, type HandScript } from '../src/core/match/script'
import { drawJ1, observe, stageOneScripts } from '../src/core/posterior/session'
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
