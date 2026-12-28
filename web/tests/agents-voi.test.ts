import { describe, expect, it } from 'vitest'
import { AGENT_LANES, VOI_EXACT_STATES, VOI_HORIZONS, type VoiHorizon } from '../src/core/agents/constants'
import { agentPosterior, type AgentPosterior } from '../src/core/agents/moments'
import { agentStep, chooseGreedy, type AgentDecision } from '../src/core/agents/step'
import { predictiveValues } from '../src/core/agents/values'
import { expectedGreedyValue, knowledgeGradient, sampledKnowledgeGradient } from '../src/core/agents/voi'
import type { A1 } from '../src/core/kuhn/calculator'
import { CARDS, NASH_P2, legalA2, type Card } from '../src/core/kuhn/network'
import type { A2 } from '../src/core/kuhn/payoff'
import { countPatterns, PATTERN_SLOTS, type PatternCounts } from '../src/core/learn/patterns'
import { toNumberCpd } from '../src/core/match/script'
import { EXACT_BUDGET } from '../src/core/posterior/constants'
import { exactStateCount } from '../src/core/posterior/mixture'
import { PRIOR_IDS, type PriorId } from '../src/core/posterior/priors'
import { drawJ1, observe, stageOneScripts } from '../src/core/posterior/session'
import { sufficientStats, toEstHand } from '../src/core/posterior/stats'
import { drawRng } from '../src/core/rng'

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

// ---- Niveau par tirages (tache 3) : reponderation des tirages du posterior, marque « par tirages » ----

/** Une position de jeu : des comptes d'etape 1, un prior et un contexte de J2. */
type Case = { counts: PatternCounts; prior: PriorId; seed: number; c2: Card; a1: A1 }

/** Q = B + (H - 1) KG sous un gradient donne, et l'action que le VOI en tire (egalite tranchee par l'uniforme commun). */
function voiAction(posterior: AgentPosterior, kg: Partial<Record<A2, number>>, c: Case, k: number, h: VoiHorizon): { action: A2; q: Record<string, number> } {
  const b = predictiveValues(posterior.moments, c.c2, c.a1)
  const totals = b.map((e) => ({ action: e.action, value: e.value + (h - 1) * (kg[e.action] ?? 0) }))
  const uTie = drawRng(c.seed, AGENT_LANES.tie, k).next()
  return { action: chooseGreedy(totals, uTie).action, q: Object.fromEntries(totals.map((e) => [e.action, e.value])) }
}

/** Contextes non constants (un KG exact au-dessus de 1e-6) tires d'historiques d'etape 1 de graines fixes, sous 60 000 etats. */
function nonConstantCases(count: number): Case[] {
  const cases: Case[] = []
  for (const [seed, n] of [[1, 0], [3, 30], [12, 30], [5, 60], [2, 90], [7, 45], [9, 20], [4, 75], [6, 100], [8, 15], [11, 55], [13, 80], [14, 10], [15, 25], [16, 5], [17, 40], [18, 35], [19, 65]] as const) {
    const counts = stageOneCounts(seed, n)
    if (exactStateCount(sufficientStats(counts)) >= VOI_EXACT_STATES) continue
    for (const prior of PRIOR_IDS) {
      const posterior = agentPosterior(counts, prior, seed)
      for (const c2 of CARDS) {
        for (const a1 of A1S) {
          const kg = knowledgeGradient(posterior, counts, prior, seed, 0, c2, a1).kg
          if (Math.max(...Object.values(kg)) > 1e-6) cases.push({ counts, prior, seed, c2, a1 })
        }
      }
    }
  }
  // Un echantillon espace de la liste, pour couvrir plusieurs historiques et priors.
  if (cases.length < count) throw new Error(`seulement ${cases.length} contextes non constants`)
  return Array.from({ length: count }, (_, i) => cases[Math.floor((i * cases.length) / count)]!)
}

describe('voi : bonus par repondération des tirages contre le niveau exact', () => {
  it('sur 30 contextes non constants, meme action VOI aux trois horizons des que l\'ecart exact entre les deux Q depasse 0,05', { timeout: 120_000 }, () => {
    const cases = nonConstantCases(30)
    expect(cases).toHaveLength(30)
    let decided = 0
    let skipped = 0
    for (const [i, c] of cases.entries()) {
      const posterior = agentPosterior(c.counts, c.prior, c.seed)
      const exact = knowledgeGradient(posterior, c.counts, c.prior, c.seed, i, c.c2, c.a1)
      const sampled = sampledKnowledgeGradient(posterior, c.seed, i, c.c2, c.a1)
      expect(exact.method).toBe('exact')
      expect(sampled.method).toBe('sampled')
      for (const h of VOI_HORIZONS) {
        const e = voiAction(posterior, exact.kg, c, i, h)
        const s = voiAction(posterior, sampled.kg, c, i, h)
        const [qa, qb] = Object.values(e.q) as [number, number]
        if (Math.abs(qa - qb) <= 0.05) {
          skipped += 1
          continue
        }
        expect(s.action, `${c.prior} graine ${c.seed} (${c.c2}, ${c.a1}) H=${h} : Q exact ${JSON.stringify(e.q)}, par tirages ${JSON.stringify(s.q)}`).toBe(e.action)
        decided += 1
      }
    }
    // Le test compare des decisions : il ne passe pas a vide.
    expect(decided).toBeGreaterThan(30)
    expect(decided + skipped).toBe(30 * VOI_HORIZONS.length)
  })

  it('KG par tirages >= 0, jamais -0, et KG(couche) = 0 : 2 historiques x 3 priors x 6 contextes', () => {
    let compared = 0
    for (const [seed, n] of [[3, 30], [12, 60]] as const) {
      const counts = stageOneCounts(seed, n)
      for (const prior of PRIOR_IDS) {
        const posterior = agentPosterior(counts, prior, seed)
        for (const c2 of CARDS) {
          for (const a1 of A1S) {
            const r = sampledKnowledgeGradient(posterior, seed, 0, c2, a1)
            expect(r.method).toBe('sampled')
            for (const action of legalA2(a1) as readonly A2[]) {
              const v = r.kg[action]!
              expect(v, `${prior} graine ${seed} (${c2}, ${a1}) ${action}`).toBeGreaterThanOrEqual(0)
              expect(Object.is(v, -0)).toBe(false)
              compared += 1
            }
            if (a1 === 'mise') expect(Object.is(r.kg.couche, 0)).toBe(true)
          }
        }
      }
    }
    expect(compared).toBe(2 * 3 * 6 * 2)
  })

  it('un contexte de KG exact nul (V, mise) reste a zero par tirages', () => {
    const counts = stageOneCounts(3, 30)
    const posterior = agentPosterior(counts, 'spec', 3)
    const r = sampledKnowledgeGradient(posterior, 3, 0, 'V', 'mise')
    expect(Object.is(r.kg.suit, 0)).toBe(true)
    expect(Object.is(r.kg.couche, 0)).toBe(true)
  })

  it('meme graine et meme k : meme KG par tirages ; k different : un autre ensemble de tirages', () => {
    const counts = stageOneCounts(1, 0)
    const posterior = agentPosterior(counts, 'spec', 1)
    const a = sampledKnowledgeGradient(posterior, 1, 4, 'D', 'check')
    expect(a.kg.mise).toBeGreaterThan(0)
    expect(sampledKnowledgeGradient(posterior, 1, 4, 'D', 'check')).toEqual(a)
    expect(sampledKnowledgeGradient(posterior, 1, 5, 'D', 'check').kg.mise).not.toBe(a.kg.mise)
    // L'estimation est du bon ordre de grandeur : KG exact (D, check) au depart = { check 1/160, mise 3/640 }.
    expect(Math.abs(a.kg.check! - 1 / 160)).toBeLessThan(0.004)
    expect(Math.abs(a.kg.mise! - 3 / 640)).toBeLessThan(0.004)
  })

  it('la methode : exact sous le seuil, par tirages au-dela de VOI_EXACT_STATES et pour un posterior de Gibbs', { timeout: 120_000 }, () => {
    // Sous le seuil : exact.
    const small = stageOneCounts(3, 30)
    expect(exactStateCount(sufficientStats(small))).toBeLessThan(VOI_EXACT_STATES)
    expect(knowledgeGradient(agentPosterior(small, 'spec', 3), small, 'spec', 3, 0, 'D', 'check').method).toBe('exact')
    // Au-dela de 60 000 etats mais sous le budget exact : le posterior est exact, le bonus est par tirages.
    const mid = stageOneCounts(3, 160)
    const midStates = exactStateCount(sufficientStats(mid))
    expect(midStates).toBeGreaterThanOrEqual(VOI_EXACT_STATES)
    expect(midStates).toBeLessThan(EXACT_BUDGET)
    const midPosterior = agentPosterior(mid, 'spec', 3)
    expect(midPosterior.method).toBe('exact')
    const midKg = knowledgeGradient(midPosterior, mid, 'spec', 3, 0, 'D', 'check')
    expect(midKg.method).toBe('sampled')
    expect(agentStep('voi', { k: 0, seed: 3, c2: 'D', a1: 'check', counts: mid, prior: 'spec', posterior: midPosterior, horizon: 50 }).method).toBe('sampled')
    // Posterior de Gibbs : par tirages, et la decision le dit.
    const big = stageOneCounts(3, 450)
    const bigPosterior = agentPosterior(big, 'spec', 3)
    expect(bigPosterior.method).toBe('gibbs')
    const bigKg = knowledgeGradient(bigPosterior, big, 'spec', 3, 0, 'D', 'check')
    expect(bigKg.method).toBe('sampled')
    for (const v of Object.values(bigKg.kg)) expect(v).toBeGreaterThanOrEqual(0)
    const d = agentStep('voi', { k: 0, seed: 3, c2: 'D', a1: 'check', counts: big, prior: 'spec', posterior: bigPosterior, horizon: 50 })
    expect(d.method).toBe('sampled')
    // Les decisions sans bonus estime gardent la methode du posterior (jamais « par tirages » sans raison).
    expect(agentStep('bayes', { k: 0, seed: 3, c2: 'D', a1: 'check', counts: big, prior: 'spec', posterior: bigPosterior, horizon: 50 }).method).toBe('gibbs')
    expect(agentStep('voi', { k: 0, seed: 3, c2: 'D', a1: 'check', counts: small, prior: 'spec', posterior: agentPosterior(small, 'spec', 3), horizon: 50 }).method).toBe('exact')
  })
})
