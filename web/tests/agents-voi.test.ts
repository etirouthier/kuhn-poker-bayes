import { describe, expect, it } from 'vitest'
import { VOI_HORIZONS, type VoiHorizon } from '../src/core/agents/constants'
import { agentPosterior } from '../src/core/agents/moments'
import { agentStep, type AgentDecision } from '../src/core/agents/step'
import { expectedGreedyValue, knowledgeGradient } from '../src/core/agents/voi'
import type { A1 } from '../src/core/kuhn/calculator'
import { CARDS, NASH_P2, legalA2, type Card } from '../src/core/kuhn/network'
import type { A2 } from '../src/core/kuhn/payoff'
import { countPatterns, PATTERN_SLOTS, type PatternCounts } from '../src/core/learn/patterns'
import { toNumberCpd } from '../src/core/match/script'
import { drawJ1, observe, stageOneScripts } from '../src/core/posterior/session'
import { toEstHand } from '../src/core/posterior/stats'

// Agent VOI (05-RESEARCH « VOI », Pitfalls 6 et 7) : gradient de connaissance KG, bonus (H - 1) KG, bascule d'horizon.
// Les comptes d'etape 1 se construisent comme `countsAt` de state/live.svelte.ts : J1 = drawJ1(graine), mains jouees
// contre Nash, comptes de motifs.
const NASH_NUM = toNumberCpd(NASH_P2)
const A1S: A1[] = ['mise', 'check']

function stageOneCounts(seed: number, n: number): PatternCounts {
  if (n === 0) return new Array<number>(PATTERN_SLOTS).fill(0)
  const j1 = drawJ1(seed)
  const hands = stageOneScripts(seed, n).map((script) => toEstHand(observe(j1, NASH_NUM, script).observed))
  return countPatterns(hands)
}

function decide(counts: PatternCounts, seed: number, c2: Card, a1: A1, horizon: VoiHorizon): AgentDecision {
  const posterior = agentPosterior(counts, 'spec', seed)
  return agentStep('voi', { k: 0, seed, c2, a1, counts, prior: 'spec', posterior, horizon })
}

function entryOf(d: AgentDecision, action: A2) {
  const e = d.entries.find((x) => x.action === action)
  if (e === undefined) throw new Error(`action ${action} absente`)
  return e
}

describe('voi : au depart (prior spec, aucune main)', () => {
  const counts = stageOneCounts(0, 0)
  const posterior = agentPosterior(counts, 'spec', 0)

  it('(D, check) : KG = { check 1/160, mise 3/640 } a 1e-12, methode exacte', () => {
    const r = knowledgeGradient(posterior, counts, 'spec', 0, 0, 'D', 'check')
    expect(r.method).toBe('exact')
    expect(Math.abs(r.kg.check! - 1 / 160)).toBeLessThanOrEqual(1e-12)
    expect(Math.abs(r.kg.mise! - 3 / 640)).toBeLessThanOrEqual(1e-12)
  })

  it('(D, check) : Q aux horizons 10, 50, 200 et action mise, mise, check (bascule a H - 1 = 80)', () => {
    const expected: Record<VoiHorizon, { check: number; mise: number; played: A2 }> = {
      10: { check: 0.5 + 9 / 160, mise: 0.625 + (9 * 3) / 640, played: 'mise' },
      50: { check: 0.5 + 49 / 160, mise: 0.625 + (49 * 3) / 640, played: 'mise' },
      200: { check: 0.5 + 199 / 160, mise: 0.625 + (199 * 3) / 640, played: 'check' },
    }
    for (const h of VOI_HORIZONS) {
      const d = decide(counts, 0, 'D', 'check', h)
      expect(Math.abs(entryOf(d, 'check').total! - expected[h].check), `H=${h} check`).toBeLessThanOrEqual(1e-12)
      expect(Math.abs(entryOf(d, 'mise').total! - expected[h].mise), `H=${h} mise`).toBeLessThanOrEqual(1e-12)
      expect(d.played, `H=${h}`).toBe(expected[h].played)
      expect(d.method).toBe('exact')
      // Le bonus affiche est (H - 1) KG, la valeur est B, le total est leur somme.
      for (const e of d.entries) expect(Math.abs(e.value + e.bonus! - e.total!)).toBeLessThanOrEqual(1e-15)
    }
  })

  it('le coup d\'exploration est l\'action qui quitte l\'argmax B : mise (exploite) a H = 10 et 50, check (explore) a H = 200', () => {
    expect(decide(counts, 0, 'D', 'check', 10).explore).toBe(false)
    expect(decide(counts, 0, 'D', 'check', 50).explore).toBe(false)
    const long = decide(counts, 0, 'D', 'check', 200)
    expect(long.explore).toBe(true)
    expect(long.reason).toBe('voi.explore')
    expect(decide(counts, 0, 'D', 'check', 50).reason).toBe('voi.exploit')
  })

  it('(D, mise) : KG(couche) = 0 exactement (+0, jamais -0) et KG(suit) = 1/160', () => {
    const r = knowledgeGradient(posterior, counts, 'spec', 0, 0, 'D', 'mise')
    expect(Object.is(r.kg.couche, 0)).toBe(true)
    expect(Math.abs(r.kg.suit! - 1 / 160)).toBeLessThanOrEqual(1e-12)
  })

  it('(V, mise), (R, mise), (R, check) : KG nul, la decision suit les valeurs constantes', () => {
    for (const [c2, a1] of [['V', 'mise'], ['R', 'mise'], ['R', 'check']] as const) {
      const r = knowledgeGradient(posterior, counts, 'spec', 0, 0, c2, a1)
      for (const action of legalA2(a1) as readonly A2[]) expect(Object.is(r.kg[action], 0), `${c2} ${a1} ${action}`).toBe(true)
    }
  })

  it('l\'egalite de B en (D, mise) est tranchee par le bonus des que H >= 2 : le VOI suit', () => {
    for (const h of VOI_HORIZONS) {
      const d = decide(counts, 0, 'D', 'mise', h)
      expect(d.played).toBe('suit')
      // B egal pour les deux actions : le VOI n'a pas explore, il a seulement departage.
      expect(d.explore).toBe(false)
    }
  })
})

describe('voi : proprietes de KG sur des historiques', () => {
  it('KG >= 0, sans -0, a la tolerance pres, et F >= 0 pour 3 graines x 3 priors x 6 contextes', () => {
    let compared = 0
    for (const [seed, n] of [[1, 0], [3, 30], [12, 60]] as const) {
      const counts = stageOneCounts(seed, n)
      for (const prior of ['spec', 'flat', 'wrong'] as const) {
        const posterior = agentPosterior(counts, prior, seed)
        expect(expectedGreedyValue(posterior.moments)).toBeGreaterThan(-1)
        for (const c2 of CARDS) {
          for (const a1 of A1S) {
            const r = knowledgeGradient(posterior, counts, prior, seed, 0, c2, a1)
            for (const action of legalA2(a1) as readonly A2[]) {
              const v = r.kg[action]!
              expect(v, `${prior} graine ${seed} n=${n} (${c2}, ${a1}) ${action}`).toBeGreaterThanOrEqual(0)
              expect(Object.is(v, -0)).toBe(false)
              compared += 1
            }
            expect(r.kg.couche ?? 0).toBe(0)
          }
        }
      }
    }
    expect(compared).toBe(3 * 3 * 6 * 2)
  })

  it('KG ne depend pas de l\'horizon ni de k : le meme gradient a toute main', () => {
    const counts = stageOneCounts(5, 30)
    const posterior = agentPosterior(counts, 'spec', 5)
    const a = knowledgeGradient(posterior, counts, 'spec', 5, 0, 'D', 'check')
    const b = knowledgeGradient(posterior, counts, 'spec', 5, 17, 'D', 'check')
    expect(b).toEqual(a)
  })

  it('les comptes observes ne sont jamais mutes par le calcul des mains hypothetiques', () => {
    const counts = stageOneCounts(3, 30)
    const copy = [...counts]
    const posterior = agentPosterior(counts, 'spec', 3)
    knowledgeGradient(posterior, counts, 'spec', 3, 0, 'D', 'check')
    expect([...counts]).toEqual(copy)
  })
})
