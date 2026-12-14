import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { mulberry32, type Rng } from '../src/core/rng'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { NASH_P2, kuhnNetwork, type Card, type P1Cpd, type P2Cpd } from '../src/core/kuhn/network'
import { gameValue } from '../src/core/kuhn/payoff'
import {
  DRAWS_PER_DEAL,
  STRATEGY_IDS,
  drawScripts,
  playMatch,
  playScript,
  toNumberCpd,
  type StrategyId,
} from '../src/core/match/script'
import { Z_95, cumulative, pairedSummary, summarize, type Summary } from '../src/core/match/stats'

// Proprietes du moteur du match : nombres aleatoires communs (cinq tirages par donne, prefixe stable, meme
// a1 pour les quatre J2), cas limites des intervalles (jamais NaN, jamais un intervalle faussement certain)
// et verification statistique deterministe (graines fixes) contre l'esperance exacte.

type RawCpd = { bet: Record<Card, string>; call: Record<Card, string> }
type RawCase = { true_profile: string; true_p1: RawCpd; strategies: Record<StrategyId, RawCpd> }

const fixture = JSON.parse(readFileSync(new URL('./fixtures/match.json', import.meta.url), 'utf-8')) as { cases: RawCase[] }

const CARDS: readonly Card[] = ['V', 'D', 'R']

function parseCpd(raw: RawCpd): P1Cpd<Rational> & P2Cpd<Rational> {
  const read = (r: Record<Card, string>) => Object.fromEntries(CARDS.map((c) => [c, Rational.parse(r[c])])) as Record<Card, Rational>
  return { bet: read(raw.bet), call: read(raw.call) }
}

function fromFixture(profile: string): RawCase {
  const found = fixture.cases.find((c) => c.true_profile === profile)
  if (found === undefined) throw new Error(`cas ${profile} absent de match.json`)
  return found
}

const half = Rational.of(1, 2)
const ALL_HALF: P2Cpd<Rational> = {
  call: { V: half, D: half, R: half },
  bet: { V: half, D: half, R: half },
}

const bluffeur = fromFixture('bluffeur')
const TRUE_P1: P1Cpd<Rational> = parseCpd(bluffeur.true_p1)
const NET = kuhnNetwork(RationalField, TRUE_P1, NASH_P2)

// Quatre J2 directs : l'oracle du bluffeur et la preparee EM du cas trop_prudent (lues dans match.json),
// Nash, et « tout a 1/2 » ecrite a la main.
const STRATEGIES: Record<StrategyId, P2Cpd<Rational>> = {
  em: parseCpd(fromFixture('trop_prudent').strategies.em),
  naive: ALL_HALF,
  nash: NASH_P2,
  oracle: parseCpd(bluffeur.strategies.oracle),
}

function counting(rng: Rng): { rng: Rng; calls: () => number } {
  let calls = 0
  return {
    rng: {
      next() {
        calls += 1
        return rng.next()
      },
    },
    calls: () => calls,
  }
}

/** P(J2 joue la premiere action) dans la situation (c2, a1) : le meme nombre pour deux strategies = meme coup. */
function situationProbability(p2: P2Cpd<Rational>, c2: Card, a1: 'mise' | 'check'): Rational {
  return a1 === 'mise' ? p2.call[c2] : p2.bet[c2]
}

function expectNoNaN(s: Summary, what: string): void {
  expect(Number.isNaN(s.n), `${what} n`).toBe(false)
  for (const v of [s.mean, s.sd, s.ci?.lo ?? null, s.ci?.hi ?? null]) {
    if (v !== null) {
      expect(Number.isNaN(v), `${what} : NaN`).toBe(false)
      expect(Number.isFinite(v), `${what} : non fini`).toBe(true)
    }
  }
}

describe('drawScripts : cinq tirages par donne, flux prefixe-stable', () => {
  it('consomme exactement 5 x n tirages, quelle que soit la partie jouee', () => {
    expect(DRAWS_PER_DEAL).toBe(5)
    for (const n of [1, 2, 7, 100, 1000]) {
      const c = counting(mulberry32(3))
      const scripts = drawScripts(NET, c.rng, n)
      expect(scripts).toHaveLength(n)
      expect(c.calls(), `n = ${n}`).toBe(DRAWS_PER_DEAL * n)
    }
  })

  it('le match de 100 donnes est le debut du match de 1 000 (meme graine)', () => {
    const short = drawScripts(NET, mulberry32(9), 100)
    const long = drawScripts(NET, mulberry32(9), 1000)
    expect(short).toEqual(long.slice(0, 100))
  })

  it('est deterministe a graine fixee et differe d une graine a l autre', () => {
    expect(drawScripts(NET, mulberry32(5), 50)).toEqual(drawScripts(NET, mulberry32(5), 50))
    expect(drawScripts(NET, mulberry32(5), 50)).not.toEqual(drawScripts(NET, mulberry32(6), 50))
  })

  it('refuse un n qui n est pas un entier >= 1', () => {
    for (const n of [0, -1, 1.5, Number.NaN]) {
      expect(() => drawScripts(NET, mulberry32(1), n), `n = ${n}`).toThrow(RangeError)
    }
  })

  it('tire des uniformes dans [0, 1) et des cartes distinctes', () => {
    for (const s of drawScripts(NET, mulberry32(11), 2000)) {
      expect(s.c1).not.toBe(s.c2)
      for (const u of [s.uA1, s.uTie, s.uA3]) {
        expect(u).toBeGreaterThanOrEqual(0)
        expect(u).toBeLessThan(1)
      }
    }
  })
})

describe('nombres aleatoires communs entre les quatre J2', () => {
  const scripts = drawScripts(NET, mulberry32(21), 10_000)
  const match = playMatch(TRUE_P1, STRATEGIES, scripts)

  it('le coup de J1 (a1) est identique pour les quatre strategies, donne par donne', () => {
    scripts.forEach((_, i) => {
      const first = match.plays.em[i]!.a1
      for (const id of STRATEGY_IDS) expect(match.plays[id][i]!.a1, `donne ${i} ${id}`).toBe(first)
    })
  })

  it('deux J2 de meme probabilite dans la situation jouent le meme coup et gagnent pareil', () => {
    let tested = 0
    scripts.forEach((s, i) => {
      for (const idA of STRATEGY_IDS) {
        for (const idB of STRATEGY_IDS) {
          if (idA >= idB) continue
          const a = match.plays[idA][i]!
          const b = match.plays[idB][i]!
          const pA = situationProbability(STRATEGIES[idA], s.c2, a.a1)
          const pB = situationProbability(STRATEGIES[idB], s.c2, b.a1)
          if (pA.cmp(pB) !== 0) continue
          tested += 1
          expect(a, `donne ${i} ${idA}/${idB}`).toEqual(b)
        }
      }
    })
    // Garde : les strategies de test se recoupent bien (sinon le test ne prouverait rien).
    expect(tested).toBeGreaterThan(1000)
  })

  it('une strategie comparee a elle-meme donne D_i = 0 : ecart apparie degenere', () => {
    const copy = parseCpd({
      bet: { V: '1/3', D: '0', R: '1' },
      call: { V: '0', D: '1/3', R: '1' },
    })
    const again = playMatch(TRUE_P1, { ...STRATEGIES, naive: copy }, scripts)
    const gap = pairedSummary(again.gains.naive, again.gains.nash)
    expect(gap.mean).toBe(0)
    expect(gap.sd).toBe(0)
    expect(gap.ci).toBeNull()
    expect(gap.degenerate).toBe(true)
    expect(Array.from(again.gains.naive)).toEqual(Array.from(again.gains.nash))
  })

  it('les gains sont des entiers de -2 a 2, alignes sur les scripts', () => {
    for (const id of STRATEGY_IDS) {
      expect(match.gains[id]).toHaveLength(scripts.length)
      expect(match.plays[id]).toHaveLength(scripts.length)
      for (const g of match.gains[id]) {
        expect(Number.isInteger(g)).toBe(true)
        expect(Math.abs(g)).toBeLessThanOrEqual(2)
      }
    }
  })
})

describe('summarize et pairedSummary : cas limites', () => {
  it('0 valeur : moyenne null, jamais NaN', () => {
    expect(summarize([])).toEqual({ n: 0, mean: null, sd: null, ci: null, degenerate: false })
  })

  it('1 valeur : ecart-type et IC null', () => {
    expect(summarize([2])).toEqual({ n: 1, mean: 2, sd: null, ci: null, degenerate: false })
  })

  it('valeurs toutes egales : IC null et degenerate = true', () => {
    const s = summarize([1, 1, 1])
    expect(s).toEqual({ n: 3, mean: 1, sd: 0, ci: null, degenerate: true })
  })

  it('[1, -1] : moyenne 0, erreur standard 1, IC = 0 +/- 1,96', () => {
    const s = summarize([1, -1])
    expect(s.mean).toBe(0)
    expect(s.sd).toBeCloseTo(Math.SQRT2, 12)
    expect(s.degenerate).toBe(false)
    expect(s.ci?.lo).toBeCloseTo(-1.96 * 1, 12)
    expect(s.ci?.hi).toBeCloseTo(1.96 * 1, 12)
    expect(Z_95).toBe(1.96)
  })

  it('accepte un Int8Array et ne contient aucun NaN sur un balayage de cas', () => {
    const samples: ArrayLike<number>[] = [
      [],
      [0],
      [0, 0],
      [2, 2, 2, 2],
      [-2, 2],
      Int8Array.from([1, 0, -1, 2, -2]),
      Float64Array.from([0.5, 0.25, 1e-300, 1e300 / 1e300]),
      Int8Array.from({ length: 1000 }, (_, i) => (i % 5) - 2),
    ]
    for (const [k, xs] of samples.entries()) expectNoNaN(summarize(xs), `echantillon ${k}`)
    for (const [k, xs] of samples.entries()) {
      expectNoNaN(pairedSummary(xs, Array.from({ length: xs.length }, () => 1)), `ecart ${k}`)
    }
  })

  it('pairedSummary prend les differences x_i - y_i et refuse deux longueurs differentes', () => {
    const s = pairedSummary([3, 1, 2], [1, 1, 0])
    expect(s.n).toBe(3)
    expect(s.mean).toBeCloseTo(4 / 3, 12)
    expect(() => pairedSummary([1, 2], [1])).toThrow(RangeError)
  })

  it('cumulative : longueur n + 1, commence a 0', () => {
    expect(cumulative([])).toEqual([0])
    expect(cumulative([1, -1, 2, 2])).toEqual([0, 1, 0, 2, 4])
    expect(cumulative(Int8Array.from([-2, -2]))).toEqual([0, -2, -4])
  })
})

describe('verification statistique deterministe (graines fixes)', () => {
  const EXACT = Object.fromEntries(
    STRATEGY_IDS.map((id) => [id, gameValue(RationalField, kuhnNetwork(RationalField, TRUE_P1, STRATEGIES[id])).toNumber()]),
  ) as Record<StrategyId, number>

  it(
    'la moyenne observee sur 200 000 donnes concorde avec l esperance exacte (gameValue) a 4 sigma',
    { timeout: 60_000 },
    () => {
      const scripts = drawScripts(NET, mulberry32(2024), 200_000)
      const match = playMatch(TRUE_P1, STRATEGIES, scripts)
      for (const id of STRATEGY_IDS) {
        const s = summarize(match.gains[id])
        const sigma = (s.sd as number) / Math.sqrt(s.n)
        expect(Math.abs((s.mean as number) - EXACT[id]), `${id} : moyenne ${s.mean}, exacte ${EXACT[id]}, sigma ${sigma}`).toBeLessThanOrEqual(
          4 * sigma,
        )
      }
    },
  )

  /** Fraction de matchs dont l'IC contient l'esperance exacte (un IC null ne couvre rien). */
  function coverage(n: number, matches: number, seed: number, strategy: StrategyId) {
    const rng = mulberry32(seed)
    const p1 = toNumberCpd(TRUE_P1)
    const p2 = toNumberCpd(STRATEGIES[strategy])
    const pNash = toNumberCpd(STRATEGIES.nash)
    const trueMean = EXACT[strategy]
    const trueGap = EXACT[strategy] - EXACT.nash
    let coveredMean = 0
    let coveredGap = 0
    for (let m = 0; m < matches; m++) {
      const scripts = drawScripts(NET, rng, n)
      const x = new Int8Array(n)
      const y = new Int8Array(n)
      for (let i = 0; i < n; i++) {
        x[i] = playScript(p1, p2, scripts[i]!).j2
        y[i] = playScript(p1, pNash, scripts[i]!).j2
      }
      const ci = summarize(x).ci
      if (ci !== null && ci.lo <= trueMean && trueMean <= ci.hi) coveredMean += 1
      const gap = pairedSummary(x, y).ci
      if (gap !== null && gap.lo <= trueGap && trueGap <= gap.hi) coveredGap += 1
    }
    return { mean: coveredMean / matches, gap: coveredGap / matches }
  }

  it('couverture de l IC a 95 % sur 2 000 matchs : [0,90 ; 1,00] a N = 100', { timeout: 60_000 }, () => {
    for (const strategy of ['oracle', 'em'] as const) {
      const c = coverage(100, 2000, 100, strategy)
      expect(c.mean, `${strategy} moyenne`).toBeGreaterThanOrEqual(0.9)
      expect(c.mean, `${strategy} moyenne`).toBeLessThanOrEqual(1)
      expect(c.gap, `${strategy} ecart apparie`).toBeGreaterThanOrEqual(0.9)
      expect(c.gap, `${strategy} ecart apparie`).toBeLessThanOrEqual(1)
    }
  })

  it('couverture de l IC a 95 % sur 2 000 matchs : [0,93 ; 0,97] a N = 1 000', { timeout: 60_000 }, () => {
    for (const strategy of ['oracle', 'em'] as const) {
      const c = coverage(1000, 2000, 1000, strategy)
      expect(c.mean, `${strategy} moyenne`).toBeGreaterThanOrEqual(0.93)
      expect(c.mean, `${strategy} moyenne`).toBeLessThanOrEqual(0.97)
      expect(c.gap, `${strategy} ecart apparie`).toBeGreaterThanOrEqual(0.93)
      expect(c.gap, `${strategy} ecart apparie`).toBeLessThanOrEqual(0.97)
    }
  })
})
