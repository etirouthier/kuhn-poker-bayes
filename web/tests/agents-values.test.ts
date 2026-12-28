import { describe, expect, it } from 'vitest'
import { agentPosterior, momentsOf, type Moments } from '../src/core/agents/moments'
import { agentStep, chooseGreedy } from '../src/core/agents/step'
import { pluginValues, predictiveValues, type ActionEntry } from '../src/core/agents/values'
import { VOI_DEFAULT_HORIZON, AGENT_LANES } from '../src/core/agents/constants'
import type { A1 } from '../src/core/kuhn/calculator'
import { CARDS, NASH_P2, legalA2, type Card } from '../src/core/kuhn/network'
import type { A2 } from '../src/core/kuhn/payoff'
import { countPatterns, PATTERN_SLOTS, type PatternCounts } from '../src/core/learn/patterns'
import { toNumberCpd } from '../src/core/match/script'
import { gibbsPosterior } from '../src/core/posterior/gibbs'
import { buildExact } from '../src/core/posterior/mixture'
import { PRIOR_IDS, type PriorId } from '../src/core/posterior/priors'
import { drawJ1, observe, stageOneScripts } from '../src/core/posterior/session'
import { sufficientStats, toEstHand } from '../src/core/posterior/stats'
import { drawRng } from '../src/core/rng'

// Identites entre le glouton plug-in (P) et le glouton predictif (B), regle d'egalite commune, moments Gibbs
// (05-RESEARCH « Valeurs plug-in et predictive », Pitfalls 1 et 2). Les comptes d'etape 1 se construisent comme
// `countsAt` de state/live.svelte.ts : J1 = drawJ1(graine), mains jouees contre Nash, comptes de motifs.
const NASH_NUM = toNumberCpd(NASH_P2)
const A1S: A1[] = ['mise', 'check']
const STRENGTH: Record<Card, number> = { V: 0, D: 1, R: 2 }
const s = (c2: Card, c: Card): number => (STRENGTH[c2] > STRENGTH[c] ? 1 : -1)

function stageOneCounts(seed: number, n: number): PatternCounts {
  if (n === 0) return new Array<number>(PATTERN_SLOTS).fill(0)
  const j1 = drawJ1(seed)
  const hands = stageOneScripts(seed, n).map((script) => toEstHand(observe(j1, NASH_NUM, script).observed))
  return countPatterns(hands)
}

function valueOfAction(entries: ActionEntry[], action: A2): number {
  const e = entries.find((x) => x.action === action)
  if (e === undefined) throw new Error(`action ${action} absente`)
  return e.value
}

describe('agents : exemples au depart (prior spec, aucune main)', () => {
  const start = agentPosterior(stageOneCounts(0, 0), 'spec', 0)

  it('(D, mise) : suit = couche = -1, une egalite que chooseGreedy tranche par uTie', () => {
    for (const entries of [pluginValues(start.moments, 'D', 'mise'), predictiveValues(start.moments, 'D', 'mise')]) {
      expect(valueOfAction(entries, 'suit')).toBeCloseTo(-1, 12)
      expect(valueOfAction(entries, 'couche')).toBeCloseTo(-1, 12)
      expect(chooseGreedy(entries, 0.1)).toEqual({ action: 'suit', tie: true })
      expect(chooseGreedy(entries, 0.9)).toEqual({ action: 'couche', tie: true })
    }
  })

  it('(D, check) : check 0,5 et mise 0,625 ; (V, check) : -1 et -0,75 ; (V, mise) : suit -2 et couche -1', () => {
    for (const entries of [(c2: Card, a1: A1) => pluginValues(start.moments, c2, a1), (c2: Card, a1: A1) => predictiveValues(start.moments, c2, a1)]) {
      expect(valueOfAction(entries('D', 'check'), 'check')).toBeCloseTo(0.5, 12)
      expect(valueOfAction(entries('D', 'check'), 'mise')).toBeCloseTo(0.625, 12)
      expect(valueOfAction(entries('V', 'check'), 'check')).toBeCloseTo(-1, 12)
      expect(valueOfAction(entries('V', 'check'), 'mise')).toBeCloseTo(-0.75, 12)
      expect(valueOfAction(entries('V', 'mise'), 'suit')).toBeCloseTo(-2, 12)
      expect(valueOfAction(entries('V', 'mise'), 'couche')).toBeCloseTo(-1, 12)
    }
  })
})

describe('agents : identites P contre B', () => {
  const cases: { seed: number; n: number; prior: PriorId }[] = []
  for (const prior of PRIOR_IDS) for (const [seed, n] of [[1, 0], [3, 30], [12, 30], [5, 100], [2, 200]] as const) cases.push({ seed, n, prior })

  it('|P - B| < 1e-12 pour tout contexte autre que mise apres un check', () => {
    let compared = 0
    for (const { seed, n, prior } of cases) {
      const m = agentPosterior(stageOneCounts(seed, n), prior, seed).moments
      for (const c2 of CARDS) {
        for (const a1 of A1S) {
          const p = pluginValues(m, c2, a1)
          const b = predictiveValues(m, c2, a1)
          for (const action of legalA2(a1) as readonly A2[]) {
            if (a1 === 'check' && action === 'mise') continue
            expect(Math.abs(valueOfAction(p, action) - valueOfAction(b, action)), `${prior} graine ${seed} n=${n} (${c2}, ${a1}) ${action}`).toBeLessThan(1e-12)
            compared += 1
          }
        }
      }
    }
    expect(compared).toBe(cases.length * 3 * 3)
  })

  it('pour mise apres un check, B - P = - sum (2 s_c - 1) Cov(theta_c, phi_c) / sum (1 - E theta_c) a 1e-12', () => {
    let covariant = 0
    for (const { seed, n, prior } of cases) {
      const m = agentPosterior(stageOneCounts(seed, n), prior, seed).moments
      for (const c2 of CARDS) {
        const others = CARDS.filter((c) => c !== c2)
        const gap = valueOfAction(predictiveValues(m, c2, 'check'), 'mise') - valueOfAction(pluginValues(m, c2, 'check'), 'mise')
        let cov = 0
        let lam = 0
        for (const c of others) {
          cov += (2 * s(c2, c) - 1) * (m[c].thetaPhi - m[c].theta * m[c].phi)
          lam += 1 - m[c].theta
        }
        expect(Math.abs(gap - -cov / lam), `${prior} graine ${seed} n=${n} ${c2}`).toBeLessThan(1e-12)
        if (Math.abs(cov) > 1e-6) covariant += 1
      }
    }
    // Garde contre un test vide : la covariance est non nulle dans une partie des cas (mains cachees de chemin 4).
    expect(covariant).toBeGreaterThan(0)
  })
})

describe('agents : deux cas concrets ou le plug-in et le predictif different (D-14)', () => {
  it('spec, graine 12, 30 mains, (D, check) : P joue check, B joue mise', () => {
    const m = agentPosterior(stageOneCounts(12, 30), 'spec', 12).moments
    const p = pluginValues(m, 'D', 'check')
    const b = predictiveValues(m, 'D', 'check')
    expect(Math.abs(valueOfAction(p, 'check') - 0.4262)).toBeLessThan(5e-6)
    expect(Math.abs(valueOfAction(p, 'mise') - 0.42577)).toBeLessThan(5e-6)
    expect(Math.abs(valueOfAction(b, 'check') - 0.4262)).toBeLessThan(5e-6)
    expect(Math.abs(valueOfAction(b, 'mise') - 0.4269)).toBeLessThan(5e-6)
    expect(0.42690).toBeGreaterThan(0.4262)
    for (const u of [0, 0.5, 0.99]) {
      expect(chooseGreedy(p, u)).toEqual({ action: 'check', tie: false })
      expect(chooseGreedy(b, u)).toEqual({ action: 'mise', tie: false })
    }
  })

  it('spec, graine 2, 200 mains, (V, check) : P = {-1, -1,01375}, B = {-1, -0,97645}, P check et B mise', () => {
    const m = agentPosterior(stageOneCounts(2, 200), 'spec', 2).moments
    const p = pluginValues(m, 'V', 'check')
    const b = predictiveValues(m, 'V', 'check')
    expect(Math.abs(valueOfAction(p, 'check') - -1)).toBeLessThan(5e-6)
    expect(Math.abs(valueOfAction(p, 'mise') - -1.01375)).toBeLessThan(5e-6)
    expect(Math.abs(valueOfAction(b, 'check') - -1)).toBeLessThan(5e-6)
    expect(Math.abs(valueOfAction(b, 'mise') - -0.97645)).toBeLessThan(5e-6)
    expect(chooseGreedy(p, 0.5)).toEqual({ action: 'check', tie: false })
    expect(chooseGreedy(b, 0.5)).toEqual({ action: 'mise', tie: false })
  })
})

describe('agents : egalite commune a tous les agents', () => {
  const posterior = agentPosterior(stageOneCounts(0, 0), 'spec', 0)
  const input = (k: number, seed: number) => ({ k, seed, c2: 'D' as Card, a1: 'mise' as A1, counts: stageOneCounts(0, 0), prior: 'spec' as PriorId, posterior, horizon: VOI_DEFAULT_HORIZON })

  it('meme graine et meme main : le plug-in et le predictif jouent la meme action et disent egalite', () => {
    let both = 0
    for (let k = 0; k < 40; k++) {
      const p = agentStep('plugin', input(k, 9))
      const b = agentStep('bayes', input(k, 9))
      expect(p.tie).toBe(true)
      expect(b.tie).toBe(true)
      expect(p.reason).toBe('tie')
      expect(p.played).toBe(b.played)
      const u = drawRng(9, AGENT_LANES.tie, k).next()
      expect(p.played).toBe(u < 0.5 ? 'suit' : 'couche')
      both += 1
    }
    expect(both).toBe(40)
  })

  it('l egalite n est pas tranchee par l ordre des actions : les deux issues arrivent, sans biais fixe', () => {
    const played = new Set<A2>()
    for (let k = 0; k < 40; k++) played.add(agentStep('bayes', input(k, 4)).played)
    expect([...played].sort()).toEqual(['couche', 'suit'])
  })

  it('une decision sans egalite porte tie: false, la raison de l agent et la methode du posterior', () => {
    const d = agentStep('bayes', { ...input(3, 9), c2: 'R', a1: 'check' })
    expect(d.tie).toBe(false)
    expect(d.reason).toBe('bayes')
    expect(d.method).toBe('exact')
    expect(d.explore).toBeNull()
    expect(d.draw).toBeNull()
    expect(d.entries.map((e) => e.action)).toEqual(['check', 'mise'])
    expect(d.entries.every((e) => e.bonus === null && e.total === null)).toBe(true)
    expect(d.played).toBe('mise')
  })
})

describe('agents : moments Gibbs (Rao-Blackwell) contre exact', () => {
  it('a moins de 1e-2 des moments exacts sur un jeu calculable des deux manieres', { timeout: 60_000 }, () => {
    const counts = stageOneCounts(5, 100)
    const stats = sufficientStats(counts)
    let compared = 0
    for (const prior of PRIOR_IDS) {
      const exact = momentsOf((p) => buildExact(stats, prior).marginal(p), stats, prior)
      const g = gibbsPosterior(stats, prior, 5)
      const approx = momentsOf((p) => g.marginal(p), stats, prior)
      for (const c of CARDS) {
        for (const key of ['theta', 'phi', 'thetaPhi'] as const) {
          expect(Math.abs(approx[c][key] - exact[c][key]), `${prior} ${c} ${key}`).toBeLessThan(1e-2)
          compared += 1
        }
      }
    }
    expect(compared).toBe(27)
  })

  it('au-dela du budget exact, le posterior de l agent est Gibbs et le dit', { timeout: 60_000 }, () => {
    const posterior = agentPosterior(stageOneCounts(5, 500), 'spec', 5)
    expect(posterior.method).toBe('gibbs')
    const m: Moments = posterior.moments
    for (const c of CARDS) {
      expect(m[c].theta).toBeGreaterThan(0)
      expect(m[c].theta).toBeLessThan(1)
      // E[theta phi] est un moment croise de deux Beta : entre 0 et min(E theta, E phi) hors bruit de Monte-Carlo.
      expect(m[c].thetaPhi).toBeGreaterThan(0)
    }
    expect(posterior.sampleJoint(drawRng(5, AGENT_LANES.ts, 0)).theta.V).toBeGreaterThan(0)
  })
})
