import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { aggregate, studentQuantile } from '../src/core/agents/average'
import { cumulativeRegret, oracleValue, regretOf } from '../src/core/agents/regret'
import { chooseGreedy } from '../src/core/agents/step'
import { agentPosterior } from '../src/core/agents/moments'
import { expectedGreedyValue, knowledgeGradient } from '../src/core/agents/voi'
import { pluginValues, predictiveValues, type ActionEntry } from '../src/core/agents/values'
import type { A1 } from '../src/core/kuhn/calculator'
import { CARDS, legalA2, type Card, type P1Cpd } from '../src/core/kuhn/network'
import type { A2 } from '../src/core/kuhn/payoff'
import { countPatterns, type EstHand } from '../src/core/learn/patterns'
import type { PriorId } from '../src/core/posterior/priors'

// Concordance des moments, des valeurs plug-in (P) et predictives (B) des agents avec la reference Python
// (kuhn_bayes/agents.py) par la fixture agents.json (plan 05-01) : exacte, a 1e-12 (flottants issus de Fractions).
type ContextRecord = {
  c2: Card
  a1: A1
  plugin: Record<string, number>
  bayes: Record<string, number>
  kg: Record<string, number>
}
type PriorRecord = { contexts: ContextRecord[]; f: number; moments: Record<Card, [number, number, number]> }
type RegretRow = { c2: Card; a1: A1; values: Record<string, number>; regret: Record<string, number> }
type RegretRecord = { name: string; cpd: P1Cpd<number>; rows: RegretRow[] }
type Dataset = { name: string; hands: EstHand[]; records: Record<PriorId, PriorRecord> }
/** Un vecteur d'agregat de la reference Python (`statistics`) : `stdev`, `p05` et `p95` valent `null` pour un seul J1. */
type AggregateRecord = { name: string; values: number[]; mean: number; stdev: number | null; p05: number | null; p95: number | null }

const fixture = JSON.parse(readFileSync(new URL('./fixtures/agents.json', import.meta.url), 'utf-8')) as {
  tolerance: number
  datasets: Dataset[]
  regret: RegretRecord[]
  aggregate: AggregateRecord[]
}

const TOL = 1e-12
const PRIORS_IN_FIXTURE: PriorId[] = ['spec', 'flat', 'wrong']

function expectEntries(got: ActionEntry[], expected: Record<string, number>, label: string): number {
  expect(got.map((e) => e.action).sort(), `${label} : actions`).toEqual(Object.keys(expected).sort())
  for (const e of got) {
    expect(Math.abs(e.value - expected[e.action]!), `${label} ${e.action} : ${e.value} contre ${expected[e.action]}`).toBeLessThanOrEqual(TOL)
  }
  return got.length
}

describe('golden agents : moments, P et B contre Python a 1e-12', () => {
  it('lit la fixture (une fixture tronquee ne passe pas)', () => {
    expect(fixture.tolerance).toBeLessThanOrEqual(TOL)
    expect(fixture.datasets.length).toBeGreaterThanOrEqual(2)
    for (const d of fixture.datasets) {
      for (const prior of PRIORS_IN_FIXTURE) expect(d.records[prior].contexts, `${d.name} ${prior}`).toHaveLength(6)
    }
  })

  it('moments et valeurs de chaque contexte, pour chaque jeu et chaque prior', () => {
    let compared = 0
    for (const dataset of fixture.datasets) {
      const counts = countPatterns(dataset.hands)
      for (const prior of PRIORS_IN_FIXTURE) {
        const rec = dataset.records[prior]
        const label = `${dataset.name} ${prior}`
        const posterior = agentPosterior(counts, prior, 0)
        expect(posterior.method, label).toBe('exact')
        for (const c of CARDS) {
          const [theta, phi, thetaPhi] = rec.moments[c]
          for (const [name, got, expected] of [
            ['theta', posterior.moments[c].theta, theta],
            ['phi', posterior.moments[c].phi, phi],
            ['thetaPhi', posterior.moments[c].thetaPhi, thetaPhi],
          ] as const) {
            expect(Math.abs(got - expected), `${label} moment ${name} ${c} : ${got} contre ${expected}`).toBeLessThanOrEqual(TOL)
            compared += 1
          }
        }
        for (const ctx of rec.contexts) {
          const where = `${label} (${ctx.c2}, ${ctx.a1})`
          compared += expectEntries(pluginValues(posterior.moments, ctx.c2, ctx.a1), ctx.plugin, `${where} P`)
          compared += expectEntries(predictiveValues(posterior.moments, ctx.c2, ctx.a1), ctx.bayes, `${where} B`)
        }
      }
    }
    // Par jeu et par prior : 9 moments + 6 contextes x (2 valeurs P + 2 valeurs B). Jamais zero comparaison.
    expect(compared).toBe(fixture.datasets.length * PRIORS_IN_FIXTURE.length * (9 + 6 * 4))
  })

  it('au depart (aucune main, prior spec) le glouton predictif mise sur (D, check) et le plug-in aussi', () => {
    const start = fixture.datasets.find((d) => d.name === 'aucune_main')
    if (start === undefined) throw new Error('jeu aucune_main absent de la fixture')
    const posterior = agentPosterior(countPatterns(start.hands), 'spec', 0)
    for (const values of [predictiveValues(posterior.moments, 'D', 'check'), pluginValues(posterior.moments, 'D', 'check')]) {
      for (const u of [0, 0.5, 0.999]) expect(chooseGreedy(values, u)).toEqual({ action: 'mise' as A2, tie: false })
    }
  })
})

describe('golden agents : F et KG contre Python a 1e-12', () => {
  it('F de chaque posterior et KG de chaque action de chaque contexte, pour chaque jeu et chaque prior', () => {
    let compared = 0
    for (const dataset of fixture.datasets) {
      const counts = countPatterns(dataset.hands)
      for (const prior of PRIORS_IN_FIXTURE) {
        const rec = dataset.records[prior]
        const label = `${dataset.name} ${prior}`
        const posterior = agentPosterior(counts, prior, 0)
        expect(Math.abs(expectedGreedyValue(posterior.moments) - rec.f), `${label} F`).toBeLessThanOrEqual(TOL)
        compared += 1
        for (const ctx of rec.contexts) {
          const where = `${label} (${ctx.c2}, ${ctx.a1})`
          const got = knowledgeGradient(posterior, counts, prior, 0, 0, ctx.c2, ctx.a1)
          expect(got.method, where).toBe('exact')
          expect(Object.keys(got.kg).sort(), `${where} : actions`).toEqual(Object.keys(ctx.kg).sort())
          for (const action of Object.keys(ctx.kg)) {
            const v = got.kg[action as A2]!
            expect(Math.abs(v - ctx.kg[action]!), `${where} KG ${action} : ${v} contre ${ctx.kg[action]}`).toBeLessThanOrEqual(TOL)
            expect(v, `${where} KG ${action} >= 0`).toBeGreaterThanOrEqual(0)
            compared += 1
          }
        }
      }
    }
    // Par jeu et par prior : F + 6 contextes x 2 actions.
    expect(compared).toBe(fixture.datasets.length * PRIORS_IN_FIXTURE.length * (1 + 6 * 2))
  })
})

describe('golden agents : regret et oracle au vrai J1 contre Python', () => {
  it('chaque regret a 1e-12, l oracle a 1e-12 et le cumul d une suite de 12 x 6 lignes a 1e-9', () => {
    expect(fixture.regret).toHaveLength(12)
    let compared = 0
    const ours: number[] = []
    const theirs: number[] = []
    for (const rec of fixture.regret) {
      expect(rec.rows).toHaveLength(6)
      for (const row of rec.rows) {
        const where = `${rec.name} (${row.c2}, ${row.a1})`
        const best = Math.max(...Object.values(row.values))
        expect(Math.abs(oracleValue(rec.cpd, row.c2, row.a1) - best), `${where} oracle`).toBeLessThanOrEqual(TOL)
        for (const action of legalA2(row.a1) as readonly A2[]) {
          const r = regretOf(rec.cpd, row.c2, row.a1, action)
          expect(Math.abs(r - row.regret[action]!), `${where} ${action} : ${r} contre ${row.regret[action]}`).toBeLessThanOrEqual(TOL)
          compared += 1
        }
        // La suite jouee : la premiere action legale de chaque ligne.
        const played = (legalA2(row.a1) as readonly A2[])[0]!
        ours.push(regretOf(rec.cpd, row.c2, row.a1, played))
        theirs.push(row.regret[played]!)
      }
    }
    expect(compared).toBe(12 * 6 * 2)
    const cumOurs = cumulativeRegret(ours)
    let sum = 0
    expect(cumOurs).toHaveLength(72)
    theirs.forEach((r, i) => {
      sum += r
      expect(Math.abs(cumOurs[i]! - sum), `cumul a la ligne ${i}`).toBeLessThanOrEqual(1e-9)
    })
  })
})

describe("golden agents : l'agregat de la moyenne contre `statistics` de Python (D-10)", () => {
  // Valeurs de table de t_{0,975} (A&S 26.7) pour les degres des vecteurs de la fixture ; ni calculees ni lues dans le code teste.
  const STUDENT_975: Record<number, number> = { 3: 3.182446, 4: 2.776445, 29: 2.04523 }

  it('lit la fixture (une fixture tronquee ne passe pas), dont le vecteur a un seul J1', () => {
    expect(fixture.aggregate.length).toBeGreaterThanOrEqual(4)
    expect(fixture.aggregate.map((r) => r.name)).toContain('un_seul')
  })

  it('moyenne, centile 5 et centile 95 de type 7 a 1e-12 de Python', () => {
    let compared = 0
    for (const rec of fixture.aggregate) {
      const got = aggregate(rec.values, 1)
      expect(got.n, rec.name).toBe(rec.values.length)
      expect(Math.abs(got.mean - rec.mean), `${rec.name} moyenne`).toBeLessThanOrEqual(TOL)
      compared += 1
      if (rec.p05 === null || rec.p95 === null) continue
      expect(Math.abs(got.p05! - rec.p05), `${rec.name} p05 : ${got.p05} contre ${rec.p05}`).toBeLessThanOrEqual(TOL)
      expect(Math.abs(got.p95! - rec.p95), `${rec.name} p95 : ${got.p95} contre ${rec.p95}`).toBeLessThanOrEqual(TOL)
      compared += 2
    }
    expect(compared).toBeGreaterThanOrEqual(10)
  })

  it('un seul J1 : stdev, p05 et p95 sont null en Python, donc lo, hi, p05 et p95 sont null en TS (jamais 0), et inversement', () => {
    for (const rec of fixture.aggregate) {
      const got = aggregate(rec.values, 1)
      const pythonNoData = rec.stdev === null && rec.p05 === null && rec.p95 === null
      expect(pythonNoData, `${rec.name} : Python`).toBe(rec.values.length < 2)
      for (const field of [got.lo, got.hi, got.p05, got.p95]) expect(field === null, rec.name).toBe(pythonNoData)
    }
    const single = fixture.aggregate.find((r) => r.name === 'un_seul')!
    expect(aggregate(single.values, 1)).toMatchObject({ n: 1, lo: null, hi: null, p05: null, p95: null })
  })

  it("l'intervalle de la moyenne est mean +/- t * stdev / sqrt(n) avec l'ecart type de Python et le t de la table", () => {
    let checked = 0
    for (const rec of fixture.aggregate) {
      if (rec.stdev === null) continue
      const n = rec.values.length
      const t = STUDENT_975[n - 1]
      if (t === undefined) continue
      const got = aggregate(rec.values, 1)
      const half = (t * rec.stdev) / Math.sqrt(n)
      expect(Math.abs(got.lo! - (rec.mean - half)), `${rec.name} lo`).toBeLessThanOrEqual(5e-6 * Math.max(1, rec.stdev))
      expect(Math.abs(got.hi! - (rec.mean + half)), `${rec.name} hi`).toBeLessThanOrEqual(5e-6 * Math.max(1, rec.stdev))
      expect(Math.abs(studentQuantile(n - 1, 0.975) - t)).toBeLessThanOrEqual(5e-7)
      checked += 1
    }
    expect(checked).toBeGreaterThanOrEqual(3)
  })
})
