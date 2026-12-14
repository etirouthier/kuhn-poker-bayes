import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Rational } from '../src/core/num/rational'
import type { Card, P1Cpd, P2Cpd } from '../src/core/kuhn/network'
import { STRATEGY_IDS, playMatch, playScript, toNumberCpd, type HandScript, type StrategyId } from '../src/core/match/script'
import { Z_95, pairedSummary, summarize, type Summary } from '../src/core/match/stats'

type RawCpd = { bet: Record<Card, string>; call: Record<Card, string> }
type RawSummary = { n: number; mean: number | null; sd: number | null; lo: number | null; hi: number | null; degenerate: boolean }
type RawPlay = { a1: string; a2: string; a3: string | null; j2: number }
type Case = {
  name: string
  true_p1: RawCpd
  strategies: Record<StrategyId, RawCpd>
  exact: Record<StrategyId, string>
  scripts: { c1: Card; c2: Card; u_a1: number; u_tie: number; u_a3: number }[]
  plays: Record<StrategyId, RawPlay>[]
  summaries: Record<StrategyId, RawSummary>
  gaps: Record<'em' | 'naive' | 'oracle', RawSummary>
}

const fixture = JSON.parse(readFileSync(new URL('./fixtures/match.json', import.meta.url), 'utf-8')) as {
  schema: number
  z_95: number
  cases: Case[]
}

const CARDS: readonly Card[] = ['V', 'D', 'R']
const TOL = 1e-12

function parseCpd(raw: RawCpd): P1Cpd<Rational> & P2Cpd<Rational> {
  const read = (r: Record<Card, string>) => Object.fromEntries(CARDS.map((c) => [c, Rational.parse(r[c])])) as Record<Card, Rational>
  return { bet: read(raw.bet), call: read(raw.call) }
}

function near(actual: number | null | undefined, expected: number | null, what: string): void {
  if (expected === null) {
    expect(actual, what).toBeNull()
    return
  }
  expect(actual, what).not.toBeNull()
  expect(Math.abs((actual as number) - expected), `${what} : ${actual} contre ${expected}`).toBeLessThanOrEqual(TOL)
}

let compared = 0

function expectSummary(actual: Summary, expected: RawSummary, what: string): void {
  expect(actual.n, `${what} n`).toBe(expected.n)
  near(actual.mean, expected.mean, `${what} mean`)
  near(actual.sd, expected.sd, `${what} sd`)
  if (expected.lo === null || expected.hi === null) {
    expect(actual.ci, `${what} ci`).toBeNull()
  } else {
    expect(actual.ci, `${what} ci`).not.toBeNull()
    near(actual.ci?.lo, expected.lo, `${what} lo`)
    near(actual.ci?.hi, expected.hi, `${what} hi`)
  }
  expect(actual.degenerate, `${what} degenerate`).toBe(expected.degenerate)
  compared += 1
}

describe('golden match : rejeu des scripts listes de match.json contre la reference Python', () => {
  it('lit les cas et la constante z_95 (une fixture tronquee ne passe pas)', () => {
    expect(fixture.schema).toBe(1)
    expect(fixture.cases.length).toBeGreaterThanOrEqual(2)
    expect(fixture.z_95).toBe(Z_95)
    for (const c of fixture.cases) {
      expect(c.scripts.length).toBeGreaterThan(0)
      expect(c.plays).toHaveLength(c.scripts.length)
    }
  })

  for (const c of fixture.cases) {
    describe(c.name, () => {
      const trueP1 = parseCpd(c.true_p1)
      const strategies = Object.fromEntries(STRATEGY_IDS.map((id) => [id, parseCpd(c.strategies[id])])) as Record<
        StrategyId,
        P2Cpd<Rational>
      >
      const scripts: HandScript[] = c.scripts.map((s) => ({ c1: s.c1, c2: s.c2, uA1: s.u_a1, uTie: s.u_tie, uA3: s.u_a3 }))

      it('playScript rejoue les coups et le gain entier de J2 de Python, pour les quatre strategies', () => {
        const p1 = toNumberCpd(trueP1)
        let n = 0
        scripts.forEach((s, i) => {
          for (const id of STRATEGY_IDS) {
            const got = playScript(p1, toNumberCpd(strategies[id]), s)
            const want = c.plays[i]![id]
            expect(got, `donne ${i} ${id}`).toEqual({ a1: want.a1, a2: want.a2, a3: want.a3, j2: want.j2 })
            n += 1
          }
        })
        expect(n).toBe(scripts.length * STRATEGY_IDS.length)
        compared += n
      })

      it('playMatch donne les memes gains que les plays de la fixture', () => {
        const match = playMatch(trueP1, strategies, scripts)
        for (const id of STRATEGY_IDS) {
          expect(Array.from(match.gains[id]), id).toEqual(c.plays.map((p) => p[id].j2))
        }
      })

      it('summarize egale summaries a 1e-12 (moyenne, ecart-type, IC, degenerate)', () => {
        const match = playMatch(trueP1, strategies, scripts)
        for (const id of STRATEGY_IDS) expectSummary(summarize(match.gains[id]), c.summaries[id], `${c.name} ${id}`)
      })

      it('pairedSummary egale gaps : ecart de chaque strategie a Nash, donne par donne', () => {
        const match = playMatch(trueP1, strategies, scripts)
        for (const id of ['em', 'naive', 'oracle'] as const) {
          expectSummary(pairedSummary(match.gains[id], match.gains.nash), c.gaps[id], `${c.name} ecart ${id}`)
        }
      })
    })
  }

  it('a compare au moins un resultat par cas et par strategie', () => {
    expect(compared).toBeGreaterThan(0)
  })
})
