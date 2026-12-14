import { describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { mulberry32, streamRng } from '../src/core/rng'
import { CARDS, NASH_P2, kuhnNetwork, nashP1, legalA2, legalA3, type KuhnNetwork } from '../src/core/kuhn/network'
import { resolve } from '../src/core/kuhn/sample'
import { PRESETS, toP1Cpd } from '../src/core/kuhn/presets'
import { sampleCounts, simulateHistory } from '../src/core/learn/history'
import { PATTERN_SLOTS, pathOf, patternIndex } from '../src/core/learn/patterns'
import { patternProbabilities, samplePatternCounts } from '../src/core/learn/patternSampler'
import { em, naive, type MaybeParams } from '../src/core/learn/estimate'
import { summarize } from '../src/core/match/stats'
import {
  DEFAULT_REPETITIONS,
  REPETITIONS,
  REPETITION_SIZES,
  createRepetitionRunner,
  notConvergedCount,
  summarizeParam,
  type RepetitionRecord,
  type SizeResult,
} from '../src/core/learn/repetitions'

// Une repetition est une fonction pure du flux des repetitions (D-13) : un seul flux lu sequentiellement,
// jamais une graine par repetition. Les statistiques sautent explicitement les parametres sans donnee (null)
// et ne remplacent jamais une valeur manquante par un nombre (D-15, D-17).

const p1 = toP1Cpd(PRESETS.trop_prudent)
const p2 = NASH_P2
const NONE: MaybeParams = { V: null, D: null, R: null }

/** Enregistrement synthetique : seuls theta_V du naif et de l'EM portent une valeur. */
function sizeResult(
  size: number,
  naiveV: number | null,
  emV: number | null,
  emState: { status?: 'ok' | 'impossible' | 'bug'; converged?: boolean } = {},
): SizeResult {
  return {
    size,
    naive: { theta: { ...NONE, V: naiveV }, phi: { ...NONE } },
    em: { theta: { ...NONE, V: emV }, phi: { ...NONE }, status: emState.status ?? 'ok', converged: emState.converged ?? true },
  }
}

function record(index: number, ...bySize: SizeResult[]): RepetitionRecord {
  return { index, bySize }
}

describe('constantes du contrat', () => {
  it('REPETITIONS, DEFAULT_REPETITIONS, REPETITION_SIZES', () => {
    expect(REPETITIONS).toEqual([100, 200, 300, 500])
    expect(DEFAULT_REPETITIONS).toBe(200)
    expect(REPETITIONS).toContain(DEFAULT_REPETITIONS)
    expect(REPETITION_SIZES).toEqual([100, 1000, 10000])
  })
})

describe('sampleCounts', () => {
  it('donne les memes effectifs que simulateHistory, avec la meme consommation du flux', () => {
    const net = kuhnNetwork(RationalField, p1, p2)
    for (const n of [1, 100, 1000]) {
      const viaCounts = mulberry32(5)
      const viaHistory = mulberry32(5)
      expect(sampleCounts(net, n, viaCounts)).toEqual(simulateHistory(p1, p2, n, viaHistory).counts)
      // meme position dans le flux apres le tirage : le tirage suivant est identique
      expect(viaCounts.next()).toBe(viaHistory.next())
    }
  })

  it('refuse un n qui n\'est pas un entier >= 1', () => {
    const net = kuhnNetwork(RationalField, p1, p2)
    for (const n of [0, -3, 2.5, Number.NaN]) {
      expect(() => sampleCounts(net, n, mulberry32(1))).toThrow(RangeError)
    }
  })
})

/** Pattern law by a route of its own: walk the game tree with the legal moves and the CPDs, no joint table. */
function treePatternLaw(net: KuhnNetwork<Rational>): Rational[] {
  const { C1, C2, A1, A2, A3 } = net.cpds
  const law = new Array<Rational>(PATTERN_SLOTS).fill(Rational.ZERO)
  for (const c1 of CARDS) {
    for (const c2 of CARDS) {
      if (c1 === c2) continue
      for (const a1 of ['mise', 'check'] as const) {
        for (const a2 of legalA2(a1)) {
          const a3s = legalA3(a1, a2)
          for (const a3 of a3s.length === 0 ? (['aucun'] as const) : a3s) {
            const p = C1.get({ C1: c1 })
              .mul(C2.get({ C1: c1, C2: c2 }))
              .mul(A1.get({ C1: c1, A1: a1 }))
              .mul(A2.get({ C2: c2, A1: a1, A2: a2 }))
              .mul(A3.get({ C1: c1, A1: a1, A2: a2, A3: a3 }))
            const { revealedC1 } = resolve(c1, c2, a1, a2, a3)
            const slot = patternIndex(c2, pathOf(a1, a2, a3 === 'aucun' ? null : a3), revealedC1)
            law[slot] = law[slot]!.add(p)
          }
        }
      }
    }
  }
  return law
}

describe('samplePatternCounts', () => {
  // Des profils qui rendent des motifs impossibles (theta_D = 0, phi_V = 0, J2 Nash ne couche jamais R...).
  const profiles = [
    ['trop_prudent', kuhnNetwork(RationalField, p1, p2)],
    ['bluffeur', kuhnNetwork(RationalField, toP1Cpd(PRESETS.bluffeur), p2)],
    ['Nash J1 (alpha = 1/6)', kuhnNetwork(RationalField, nashP1(Rational.of(1, 6)), p2)],
  ] as const

  it('les 24 probabilites de motif somment a 1 exactement et egalent celles de l\'arbre du jeu', () => {
    for (const [, net] of profiles) {
      const law = patternProbabilities(net)
      expect(law).toHaveLength(PATTERN_SLOTS)
      expect(law.reduce((s, p) => s.add(p), Rational.ZERO).cmp(Rational.ONE)).toBe(0)
      const tree = treePatternLaw(net)
      law.forEach((p, i) => expect(p.cmp(tree[i]!)).toBe(0))
    }
    expect(patternProbabilities(profiles[0][1]).filter((p) => !p.isZero()).length).toBeLessThanOrEqual(24)
  })

  it('ne tire jamais un motif de probabilite nulle', () => {
    for (const [, net] of profiles) {
      const law = patternProbabilities(net)
      const counts = samplePatternCounts(net, 20000, mulberry32(7))
      expect(counts.reduce((a, b) => a + b, 0)).toBe(20000)
      counts.forEach((c, i) => {
        if (law[i]!.isZero()) expect(c).toBe(0)
      })
    }
  })

  it('les effectifs d\'un grand echantillon sont a moins de 4 sigma de n p pour chaque motif', () => {
    const n = 200000
    for (const [, net] of profiles) {
      const law = patternProbabilities(net)
      const counts = samplePatternCounts(net, n, mulberry32(2026))
      law.forEach((rat, i) => {
        const p = rat.toNumber()
        const sigma = Math.sqrt(n * p * (1 - p))
        expect(Math.abs(counts[i]! - n * p)).toBeLessThanOrEqual(4 * sigma)
      })
    }
  })

  it('meme loi que les mains tirees une a une (sampleCounts), a 4 sigma pres', () => {
    const net = kuhnNetwork(RationalField, p1, p2)
    const n = 100000
    const law = patternProbabilities(net)
    const slow = sampleCounts(net, n, mulberry32(9))
    law.forEach((rat, i) => {
      const p = rat.toNumber()
      expect(Math.abs(slow[i]! - n * p)).toBeLessThanOrEqual(4 * Math.sqrt(n * p * (1 - p)))
    })
  })

  it('determinisme : meme graine, memes effectifs ; autre graine, autres effectifs', () => {
    const net = kuhnNetwork(RationalField, p1, p2)
    expect(samplePatternCounts(net, 1000, mulberry32(5))).toEqual(samplePatternCounts(net, 1000, mulberry32(5)))
    expect(samplePatternCounts(net, 1000, mulberry32(5))).not.toEqual(samplePatternCounts(net, 1000, mulberry32(6)))
  })

  it('consomme exactement un nombre du flux par main', () => {
    const net = kuhnNetwork(RationalField, p1, p2)
    const used = mulberry32(3)
    const ref = mulberry32(3)
    samplePatternCounts(net, 123, used)
    for (let i = 0; i < 123; i++) ref.next()
    expect(used.next()).toBe(ref.next())
  })

  it('refuse un n qui n\'est pas un entier >= 1', () => {
    const net = kuhnNetwork(RationalField, p1, p2)
    for (const n of [0, -3, 2.5, Number.NaN]) {
      expect(() => samplePatternCounts(net, n, mulberry32(1))).toThrow(RangeError)
    }
  })
})

describe('createRepetitionRunner', () => {
  it('un enregistrement a une entree par taille, dans l\'ordre, numerotee a partir de 1', () => {
    const runner = createRepetitionRunner(p1, p2, streamRng(3, 'reps'))
    const first = runner.next()
    const second = runner.next()
    expect(first.index).toBe(1)
    expect(second.index).toBe(2)
    expect(first.bySize.map((s) => s.size)).toEqual([...REPETITION_SIZES])
    for (const s of first.bySize) {
      expect(s.em.status).toBe('ok')
      expect(Object.keys(s.naive.theta)).toEqual(['V', 'D', 'R'])
    }
  })

  it('un seul flux sequentiel : une repetition est exactement samplePatternCounts + naive + em sur le meme flux', () => {
    const net = kuhnNetwork(RationalField, p1, p2)
    const manual = streamRng(11, 'reps')
    const runner = createRepetitionRunner(p1, p2, streamRng(11, 'reps'))
    for (let r = 1; r <= 3; r++) {
      const rec = runner.next()
      rec.bySize.forEach((s, i) => {
        const counts = samplePatternCounts(net, REPETITION_SIZES[i]!, manual)
        const e = em(counts)
        expect(s.size).toBe(REPETITION_SIZES[i])
        expect(s.naive).toEqual(naive(counts))
        expect(s.em).toEqual({ theta: e.theta, phi: e.phi, status: e.status, converged: e.converged })
      })
    }
  })

  it('meme graine, memes enregistrements ; les 8 premiers d\'une serie de 20 sont ceux d\'une serie de 8', () => {
    const t0 = performance.now()
    const a = createRepetitionRunner(p1, p2, streamRng(3, 'reps'))
    const b = createRepetitionRunner(p1, p2, streamRng(3, 'reps'))
    const c = createRepetitionRunner(p1, p2, streamRng(3, 'reps'))
    const long = Array.from({ length: 20 }, () => a.next())
    const again = Array.from({ length: 20 }, () => b.next())
    const short = Array.from({ length: 8 }, () => c.next())
    const ms = performance.now() - t0
    console.info(`[03-06] 3 x (20 | 20 | 8) repetitions : ${ms.toFixed(0)} ms (repere pour le plan 03-13)`)
    expect(again).toEqual(long)
    expect(long.slice(0, 8)).toEqual(short)
  }, 60_000)

  it('une autre graine donne d\'autres repetitions', () => {
    const a = createRepetitionRunner(p1, p2, streamRng(3, 'reps')).next()
    const b = createRepetitionRunner(p1, p2, streamRng(4, 'reps')).next()
    expect(a).not.toEqual(b)
  })

  it('20 repetitions (trop prudent, J2 Nash) : la moyenne EM de theta_V a 10 000 mains est proche de 1/6', () => {
    const runner = createRepetitionRunner(p1, p2, streamRng(2026, 'reps'))
    const records = Array.from({ length: 20 }, () => runner.next())
    const stats = summarizeParam(records, 10000, 'em', 'theta_V', Rational.of(1, 6))
    expect(stats.count).toBe(20)
    expect(stats.noData).toBe(0)
    expect(Math.abs(stats.mean! - 1 / 6)).toBeLessThan(0.05)
    expect(Math.abs(stats.bias!)).toBeLessThan(0.05)
    expect(stats.sd).toBeGreaterThan(0)
    expect(stats.biasCi).not.toBeNull()
    // l'ecart-type diminue avec la taille de l'historique
    const small = summarizeParam(records, 100, 'em', 'theta_V', Rational.of(1, 6))
    expect(small.sd!).toBeGreaterThan(stats.sd!)
  }, 60_000)
})

describe('summarizeParam', () => {
  const truth = Rational.of(1, 6)

  it('valeurs toutes egales : degenerate, pas d\'IC, jamais NaN', () => {
    const records = [0.25, 0.25, 0.25, 0.25].map((v, i) => record(i + 1, sizeResult(100, v, v)))
    const s = summarizeParam(records, 100, 'naive', 'theta_V', truth)
    expect(s.count).toBe(4)
    expect(s.noData).toBe(0)
    expect(s.mean).toBe(0.25)
    expect(s.sd).toBe(0)
    expect(s.degenerate).toBe(true)
    expect(s.biasCi).toBeNull()
    expect(s.bias).toBeCloseTo(0.25 - 1 / 6, 12)
  })

  it('valeurs toutes null : count 0, noData = nombre de repetitions, rien d\'invente', () => {
    const records = [1, 2, 3].map((i) => record(i, sizeResult(100, null, null)))
    const s = summarizeParam(records, 100, 'naive', 'theta_V', truth)
    expect(s).toEqual({ count: 0, noData: 3, mean: null, sd: null, bias: null, biasCi: null, degenerate: false })
  })

  it('saute les null explicitement : les statistiques portent sur les repetitions qui ont une donnee', () => {
    const records = [0.1, null, 0.3, null, 0.2].map((v, i) => record(i + 1, sizeResult(100, v, v)))
    const s = summarizeParam(records, 100, 'naive', 'theta_V', truth)
    const ref = summarize([0.1, 0.3, 0.2])
    expect(s.count).toBe(3)
    expect(s.noData).toBe(2)
    expect(s.mean).toBeCloseTo(0.2, 12)
    expect(s.sd).toBeCloseTo(ref.sd!, 12)
    expect(s.bias).toBeCloseTo(ref.mean! - 1 / 6, 12)
    expect(s.biasCi!.lo).toBeCloseTo(ref.ci!.lo - 1 / 6, 12)
    expect(s.biasCi!.hi).toBeCloseTo(ref.ci!.hi - 1 / 6, 12)
    expect(s.degenerate).toBe(false)
  })

  it('une seule valeur : moyenne et biais, ni ecart-type ni IC', () => {
    const s = summarizeParam([record(1, sizeResult(100, 0.4, 0.4))], 100, 'em', 'theta_V', truth)
    expect(s.count).toBe(1)
    expect(s.mean).toBe(0.4)
    expect(s.sd).toBeNull()
    expect(s.biasCi).toBeNull()
    expect(s.degenerate).toBe(false)
    expect(s.bias).toBeCloseTo(0.4 - 1 / 6, 12)
  })

  it('une repetition vide donne count 0 et noData 0', () => {
    expect(summarizeParam([], 100, 'naive', 'theta_V', truth)).toEqual({
      count: 0, noData: 0, mean: null, sd: null, bias: null, biasCi: null, degenerate: false,
    })
  })

  it('choisit la taille et la methode demandees', () => {
    const records = [1, 2].map((i) => record(i, sizeResult(100, 0.1, 0.2), sizeResult(1000, 0.3, 0.4)))
    expect(summarizeParam(records, 100, 'naive', 'theta_V', truth).mean).toBeCloseTo(0.1, 12)
    expect(summarizeParam(records, 100, 'em', 'theta_V', truth).mean).toBeCloseTo(0.2, 12)
    expect(summarizeParam(records, 1000, 'naive', 'theta_V', truth).mean).toBeCloseTo(0.3, 12)
    expect(summarizeParam(records, 1000, 'em', 'theta_V', truth).mean).toBeCloseTo(0.4, 12)
    expect(() => summarizeParam(records, 10000, 'em', 'theta_V', truth)).toThrow(RangeError)
  })

  it('lit le bon parametre (theta ou phi, la bonne carte)', () => {
    const phiD: SizeResult = {
      size: 100,
      naive: { theta: { ...NONE }, phi: { ...NONE, D: 0.7 } },
      em: { theta: { ...NONE }, phi: { ...NONE, D: 0.6 }, status: 'ok', converged: true },
    }
    const records = [record(1, phiD), record(2, phiD)]
    expect(summarizeParam(records, 100, 'naive', 'phi_D', truth).mean).toBeCloseTo(0.7, 12)
    expect(summarizeParam(records, 100, 'em', 'phi_D', truth).mean).toBeCloseTo(0.6, 12)
    expect(summarizeParam(records, 100, 'em', 'phi_V', truth)).toMatchObject({ count: 0, noData: 2 })
    expect(summarizeParam(records, 100, 'em', 'theta_D', truth)).toMatchObject({ count: 0, noData: 2 })
  })

  it('un EM qui a echoue (statut autre que ok) ne compte pas comme une estimation', () => {
    const records = [
      record(1, sizeResult(100, 0.2, 0.2)),
      record(2, sizeResult(100, 0.2, 0.9, { status: 'bug', converged: false })),
      record(3, sizeResult(100, 0.2, 0.9, { status: 'impossible', converged: false })),
    ]
    const s = summarizeParam(records, 100, 'em', 'theta_V', truth)
    expect(s.count).toBe(1)
    expect(s.noData).toBe(2)
    expect(s.mean).toBe(0.2)
    // le naif n'est pas touche par l'echec de l'EM
    expect(summarizeParam(records, 100, 'naive', 'theta_V', truth).count).toBe(3)
  })
})

describe('notConvergedCount', () => {
  it('compte les EM de statut ok non convergés, a cette taille seulement', () => {
    const records = [
      record(1, sizeResult(100, 0.1, 0.1, { converged: true }), sizeResult(1000, 0.1, 0.1, { converged: false })),
      record(2, sizeResult(100, 0.1, 0.1, { converged: false }), sizeResult(1000, 0.1, 0.1, { converged: false })),
      record(3, sizeResult(100, 0.1, 0.1, { status: 'bug', converged: false }), sizeResult(1000, 0.1, 0.1, { converged: true })),
    ]
    expect(notConvergedCount(records, 100)).toBe(1)
    expect(notConvergedCount(records, 1000)).toBe(2)
    expect(notConvergedCount([], 100)).toBe(0)
  })
})
