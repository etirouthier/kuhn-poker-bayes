import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { mulberry32 } from '../src/core/rng'
import { CARDS, NASH_P2, kuhnNetwork, type Card, type P2Cpd } from '../src/core/kuhn/network'
import { UNIFORM_P2, posteriorC1 } from '../src/core/kuhn/estep'
import { PRESETS, toP1Cpd } from '../src/core/kuhn/presets'
import { resolve, sampleHand } from '../src/core/kuhn/sample'
import { countPatterns, patternEntries, patternIndex, pathOf, type EstHand } from '../src/core/learn/patterns'
import {
  classifyGain,
  em,
  eStepDetail,
  expectedCounts,
  observedLoglik,
  type Params,
} from '../src/core/learn/estimate'

// Un J2 sans zero structurel, different de UNIFORM_P2 (meme choix que golden.estep.test.ts) :
// le posterior de C1 n'en depend pas.
const OTHER_P2: P2Cpd<number> = {
  call: { V: 0.2, D: 0.7, R: 0.9 },
  bet: { V: 0.4, D: 0.1, R: 0.6 },
}

const half = (): Params => ({ V: 0.5, D: 0.5, R: 0.5 })
const hidden = (c2: Card, a1: 'mise' | 'check', a2: EstHand['a2'], a3: EstHand['a3'] = null): EstHand => ({ c1: null, c2, a1, a2, a3 })

describe('eStepDetail : une main, ses completions ponderees', () => {
  it('main cachee (J1 mise, J2 se couche, c2 = D) : deux lignes V et R, poids qui somment a 1', () => {
    const d = eStepDetail(hidden('D', 'mise', 'couche'), { V: 0.2, D: 0.5, R: 0.6 }, half())
    expect(d.ok).toBe(true)
    if (!d.ok) return
    expect(d.rows.map((r) => r.c1)).toEqual(['V', 'R'])
    expect(d.rows[0]!.likelihood).toBe(0.2)
    expect(d.rows[1]!.likelihood).toBe(0.6)
    expect(d.rows[0]!.weight).toBeCloseTo(0.25, 15)
    expect(d.rows[1]!.weight).toBeCloseTo(0.75, 15)
    expect(d.total).toBeCloseTo(1, 15)
    expect(d.total).toBe(d.rows[0]!.weight + d.rows[1]!.weight)
    expect(d.rows[0]!.adds).toEqual([{ param: 'theta', card: 'V', outcome: 'mise' }])
    expect(d.rows[1]!.adds).toEqual([{ param: 'theta', card: 'R', outcome: 'mise' }])
  })

  it('main cachee check-mise-couche : ajoute theta (check) puis phi (couche) a chaque candidat', () => {
    const d = eStepDetail(hidden('V', 'check', 'mise', 'couche'), { V: 0.5, D: 0.5, R: 0.5 }, { V: 0.5, D: 0.25, R: 0.75 })
    expect(d.ok).toBe(true)
    if (!d.ok) return
    expect(d.rows.map((r) => r.c1)).toEqual(['D', 'R'])
    for (const row of d.rows) {
      expect(row.adds).toEqual([
        { param: 'theta', card: row.c1, outcome: 'check' },
        { param: 'phi', card: row.c1, outcome: 'couche' },
      ])
    }
    // D : 0.5 * (1 - 0.25) = 0.375 ; R : 0.5 * (1 - 0.75) = 0.125 ; total 0.5
    expect(d.rows[0]!.weight).toBeCloseTo(0.75, 15)
    expect(d.rows[1]!.weight).toBeCloseTo(0.25, 15)
  })

  it('main revelee : une ligne, poids 1, total 1', () => {
    const d = eStepDetail({ c1: 'R', c2: 'V', a1: 'check', a2: 'mise', a3: 'suit' }, half(), { V: 0.5, D: 0.5, R: 0.9 })
    expect(d.ok).toBe(true)
    if (!d.ok) return
    expect(d.rows).toHaveLength(1)
    expect(d.rows[0]!.weight).toBe(1)
    expect(d.total).toBe(1)
    expect(d.rows[0]!.adds).toEqual([
      { param: 'theta', card: 'R', outcome: 'check' },
      { param: 'phi', card: 'R', outcome: 'suit' },
    ])
  })

  it('observation impossible aux parametres affiches : { ok: false, impossible: true }, ni NaN ni repli uniforme', () => {
    const d = eStepDetail(hidden('D', 'mise', 'couche'), { V: 0, D: 0.5, R: 0 }, half())
    expect(d).toEqual({ ok: false, impossible: true })
  })

  it('une main illegale leve une RangeError (ce n\'est pas une observation impossible)', () => {
    expect(() => eStepDetail(hidden('D', 'mise', 'check'), half(), half())).toThrow(RangeError)
    expect(() => eStepDetail({ c1: 'D', c2: 'D', a1: 'mise', a2: 'suit', a3: null }, half(), half())).toThrow(RangeError)
  })
})

type Cpd = Record<Card, number>
type EstepFixture = { cases: { name: string; theta: Cpd; phi: Cpd; hands: { c2: Card; a1: string; a2: string; a3: string | null }[] }[] }
const estep = JSON.parse(readFileSync(new URL('./fixtures/estep.json', import.meta.url), 'utf-8')) as EstepFixture

describe('forme fermee de l\'etape E contre posteriorC1 (oracle des tests)', () => {
  let compared = 0
  let impossible = 0
  for (const cas of estep.cases) {
    for (const [i, fh] of cas.hands.entries()) {
      it(`${cas.name} main ${i} : ${fh.c2} / ${fh.a1} ${fh.a2} ${fh.a3 ?? '-'}`, () => {
        const p1 = { bet: cas.theta, call: cas.phi }
        const hand = { c1: null, c2: fh.c2, a1: fh.a1, a2: fh.a2, a3: fh.a3 } as EstHand
        const detail = eStepDetail(hand, cas.theta, cas.phi)
        for (const p2 of [UNIFORM_P2, OTHER_P2]) {
          const oracle = posteriorC1(p1, fh, p2)
          if (oracle === null) {
            impossible += 1
            expect(detail).toEqual({ ok: false, impossible: true })
            continue
          }
          expect(detail.ok).toBe(true)
          if (!detail.ok) return
          expect(detail.rows.map((r) => r.c1)).toEqual(Object.keys(oracle))
          for (const row of detail.rows) {
            compared += 1
            expect(Math.abs(row.weight - (oracle[row.c1] as number)), `${cas.name} ${row.c1}`).toBeLessThanOrEqual(1e-15)
          }
        }
      })
    }
  }

  it('a compare 4 jeux x 6 mains, dont au moins une impossible', () => {
    expect(estep.cases).toHaveLength(4)
    expect(compared).toBeGreaterThanOrEqual(24)
    expect(impossible).toBeGreaterThanOrEqual(1)
  })
})

// ---- EM main par main : port ligne a ligne de em / observed_loglik de la reference Python, ici seulement ----

type Counts = { bet: Record<Card, [number, number]>; call: Record<Card, [number, number]> }

function byHandLikelihood(h: EstHand, c: Card, theta: Params, phi: Params): number {
  let p = h.a1 === 'mise' ? theta[c] : 1 - theta[c]
  if (h.a1 === 'check' && h.a2 === 'mise') p *= h.a3 === 'suit' ? phi[c] : 1 - phi[c]
  return p
}

function byHandCandidates(h: EstHand): Card[] {
  return h.c1 !== null ? [h.c1] : CARDS.filter((c) => c !== h.c2)
}

function byHandLoglik(hands: EstHand[], theta: Params, phi: Params): number {
  let total = 0
  for (const h of hands) {
    let z = 0
    for (const c of byHandCandidates(h)) z += byHandLikelihood(h, c, theta, phi)
    if (z === 0) throw new Error('main impossible')
    total += Math.log(z)
  }
  return total
}

function byHandEm(hands: EstHand[], iterations: number): { theta: Params; phi: Params; loglik: number }[] {
  let theta = half()
  let phi = half()
  const trace = [{ theta, phi, loglik: byHandLoglik(hands, theta, phi) }]
  for (let k = 1; k <= iterations; k++) {
    const counts: Counts = {
      bet: { V: [0, 0], D: [0, 0], R: [0, 0] },
      call: { V: [0, 0], D: [0, 0], R: [0, 0] },
    }
    for (const h of hands) {
      const cands = byHandCandidates(h)
      const w = cands.map((c) => byHandLikelihood(h, c, theta, phi))
      const z = w.reduce((a, b) => a + b, 0)
      cands.forEach((c, i) => {
        const q = w[i]! / z
        counts.bet[c][h.a1 === 'mise' ? 0 : 1] += q
        if (h.a1 === 'check' && h.a2 === 'mise') counts.call[c][h.a3 === 'suit' ? 0 : 1] += q
      })
    }
    const ratio = (yn: [number, number], previous: number): number => (yn[0] + yn[1] > 0 ? yn[0] / (yn[0] + yn[1]) : previous)
    const prevTheta = theta
    const prevPhi = phi
    theta = { V: ratio(counts.bet.V, prevTheta.V), D: ratio(counts.bet.D, prevTheta.D), R: ratio(counts.bet.R, prevTheta.R) }
    phi = { V: ratio(counts.call.V, prevPhi.V), D: ratio(counts.call.D, prevPhi.D), R: ratio(counts.call.R, prevPhi.R) }
    trace.push({ theta, phi, loglik: byHandLoglik(hands, theta, phi) })
  }
  return trace
}

function randomHistory(seed: number, profile: keyof typeof PRESETS, n: number): EstHand[] {
  const net = kuhnNetwork(RationalField, toP1Cpd(PRESETS[profile]), NASH_P2)
  const rng = mulberry32(seed)
  const hands: EstHand[] = []
  for (let i = 0; i < n; i++) {
    const h = sampleHand(net, rng)
    const { revealedC1 } = resolve(h.c1, h.c2, h.a1, h.a2, h.a3)
    hands.push({ c1: revealedC1, c2: h.c2, a1: h.a1, a2: h.a2, a3: h.a3 === 'aucun' ? null : h.a3 })
  }
  return hands
}

describe('EM par motifs contre EM main par main (30 iterations, tol = 0)', () => {
  const profiles = ['bluffeur', 'passif', 'trop_prudent', 'collant'] as const
  for (let i = 0; i < 20; i++) {
    const profile = profiles[i % profiles.length]!
    it(`historique ${i} (${profile}, 300 mains)`, () => {
      const hands = randomHistory(i, profile, 300)
      const byHand = byHandEm(hands, 30)
      const got = em(countPatterns(hands), { maxIterations: 30, tol: 0 })
      expect(got.status).toBe('ok')
      expect(got.trace).toHaveLength(31)
      for (const [k, want] of byHand.entries()) {
        const step = got.trace[k]!
        expect(Math.abs(step.loglik - want.loglik), `loglik k=${k}`).toBeLessThanOrEqual(1e-10)
        for (const c of CARDS) {
          expect(Math.abs(step.theta[c] - want.theta[c]), `theta_${c} k=${k}`).toBeLessThanOrEqual(1e-12)
          expect(Math.abs(step.phi[c] - want.phi[c]), `phi_${c} k=${k}`).toBeLessThanOrEqual(1e-12)
        }
      }
    })
  }
})

describe('countPatterns et motifs', () => {
  it('leve une RangeError sur une main illegale', () => {
    expect(() => countPatterns([hidden('V', 'mise', 'check')])).toThrow(RangeError)
    expect(() => countPatterns([hidden('V', 'check', 'mise')])).toThrow(RangeError) // J1 doit repondre
    expect(() => countPatterns([{ c1: 'D', c2: 'V', a1: 'relance' as 'mise', a2: 'suit', a3: null }])).toThrow(RangeError)
  })

  it('leve une RangeError sur c1 nul dans un chemin revele', () => {
    expect(() => countPatterns([hidden('V', 'mise', 'suit')])).toThrow(RangeError)
    expect(() => countPatterns([hidden('V', 'check', 'check')])).toThrow(RangeError)
    expect(() => countPatterns([hidden('V', 'check', 'mise', 'suit')])).toThrow(RangeError)
  })

  it('leve une RangeError sur c1 present dans un chemin cache', () => {
    expect(() => countPatterns([{ c1: 'D', c2: 'V', a1: 'mise', a2: 'couche', a3: null }])).toThrow(RangeError)
    expect(() => countPatterns([{ c1: 'D', c2: 'V', a1: 'check', a2: 'mise', a3: 'couche' }])).toThrow(RangeError)
  })

  it('leve une RangeError quand J1 et J2 ont la meme carte', () => {
    expect(() => countPatterns([{ c1: 'V', c2: 'V', a1: 'mise', a2: 'suit', a3: null }])).toThrow(RangeError)
  })

  it('pathOf nomme la suite illegale', () => {
    expect(() => pathOf('mise', 'check', null)).toThrow(/a1=mise, a2=check/)
    expect([pathOf('mise', 'suit', null), pathOf('mise', 'couche', null), pathOf('check', 'check', null)]).toEqual([0, 1, 2])
    expect([pathOf('check', 'mise', 'suit'), pathOf('check', 'mise', 'couche')]).toEqual([3, 4])
  })

  it('les motifs atteignables sont au nombre de 24 et tiennent dans 60 cases distinctes', () => {
    const slots = new Set<number>()
    for (const c2 of CARDS) {
      for (const path of [0, 2, 3] as const) for (const c1 of CARDS) if (c1 !== c2) slots.add(patternIndex(c2, path, c1))
      for (const path of [1, 4] as const) slots.add(patternIndex(c2, path, null))
    }
    expect(slots.size).toBe(24)
    expect(Math.max(...slots)).toBeLessThan(60)
  })

  it('patternEntries rend les effectifs non nuls dans l\'ordre de patternIndex', () => {
    const hands: EstHand[] = [
      { c1: 'V', c2: 'D', a1: 'mise', a2: 'suit', a3: null },
      hidden('V', 'mise', 'couche'),
      hidden('V', 'mise', 'couche'),
    ]
    const entries = patternEntries(countPatterns(hands))
    expect(entries).toEqual([
      { c2: 'V', path: 1, c1: null, count: 2 },
      { c2: 'D', path: 0, c1: 'V', count: 1 },
    ])
  })
})

describe('classifyGain', () => {
  it('classe la baisse, le gain nul, le gain sous la tolerance et le gain au-dessus', () => {
    expect(classifyGain(-2e-9, 1e-9)).toBe('bug')
    expect(classifyGain(-5e-10, 1e-9)).toBe('continue')
    expect(classifyGain(0, 1e-9)).toBe('converged')
    expect(classifyGain(5e-10, 1e-9)).toBe('converged')
    expect(classifyGain(1e-9, 1e-9)).toBe('continue')
  })

  it('avec tol = 0, jamais converged', () => {
    for (const gain of [0, 1e-300, 1e-9, 1]) expect(classifyGain(gain, 0)).toBe('continue')
  })
})

describe('em : arguments et observations impossibles', () => {
  const counts = countPatterns([
    { c1: 'V', c2: 'D', a1: 'mise', a2: 'suit', a3: null },
    hidden('D', 'mise', 'couche'),
    { c1: 'R', c2: 'D', a1: 'check', a2: 'check', a3: null },
  ])

  it('maxIterations < 1 et tol < 0 levent une RangeError', () => {
    expect(() => em(counts, { maxIterations: 0 })).toThrow(RangeError)
    expect(() => em(counts, { tol: -1 })).toThrow(RangeError)
    expect(() => em(counts, { maxIterations: 1.5 })).toThrow(RangeError)
  })

  it('un depart qui rend une main impossible donne le statut impossible, sans NaN ni repli', () => {
    const got = em(counts, { start: 0 })
    expect(got.status).toBe('impossible')
    expect(got.failedAt).toBe(0)
    expect(got.converged).toBe(false)
    expect(got.weights).toBeNull()
    for (const c of CARDS) {
      expect(Number.isNaN(got.theta[c])).toBe(false)
      expect(got.theta[c]).toBe(0)
    }
  })

  it('expectedCounts et observedLoglik renvoient null pour un motif impossible, jamais NaN', () => {
    const c = countPatterns([hidden('D', 'mise', 'couche')])
    const theta = { V: 0, D: 0.5, R: 0 }
    expect(expectedCounts(c, theta, half())).toBeNull()
    expect(observedLoglik(c, theta, half())).toBeNull()
  })

  it('a l\'arret normal, status ok et failedAt nul', () => {
    const got = em(counts)
    expect(got.status).toBe('ok')
    expect(got.failedAt).toBeNull()
    expect(got.stopK).toBe(got.trace[got.trace.length - 1]!.k)
  })
})
