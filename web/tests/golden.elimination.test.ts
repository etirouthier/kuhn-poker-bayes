import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { CARDS, kuhnNetwork, type Card } from '../src/core/kuhn/network'
import { bayesTable, type A1 } from '../src/core/kuhn/calculator'
import { eliminationTrace } from '../src/core/kuhn/elimination'
import type { TraceFactor } from '../src/core/bn/trace'

type Cpd = Record<Card, string>
type Situation = {
  profile: string
  c2: Card
  a1: A1
  z: string
  masses: Record<Card, string>
  posterior: Record<Card, string> | null
}

type Table = { vars: string[]; cells: string[] }
type OrderTables = {
  steps: { eliminate: string; product: Table | null; result: Table }[]
  z: string
  masses: Record<Card, string>
}
type DetailedCase = {
  name: string
  profile: string
  p2: 'nash' | 'uniforme'
  c2: Card
  a1: A1
  evidence: Record<string, Table>
  orders: Record<string, OrderTables>
}

const fixture = JSON.parse(readFileSync(new URL('./fixtures/elimination.json', import.meta.url), 'utf-8')) as {
  schema: number
  p2: { call: Cpd; bet: Cpd }
  p2_uniforme: { call: Cpd; bet: Cpd }
  profiles: { name: string; p1: { bet: Cpd; call: Cpd } }[]
  situations: Situation[]
  cases: DetailedCase[]
}

const parseCpd = (c: Cpd) => ({ V: Rational.parse(c.V), D: Rational.parse(c.D), R: Rational.parse(c.R) })
const ORDERS = [
  ['A2', 'A3'],
  ['A3', 'A2'],
] as const

describe('golden elimination : trace TS contre la reference Python et le calculateur', () => {
  it('lit 11 profils et 66 situations (une fixture tronquee ne passe pas)', () => {
    expect(fixture.schema).toBe(1)
    expect(fixture.profiles).toHaveLength(11)
    expect(fixture.situations).toHaveLength(66)
    expect(fixture.situations.filter((s) => s.posterior === null).length).toBeGreaterThanOrEqual(5)
  })

  let compared = 0
  const p2 = { call: parseCpd(fixture.p2.call), bet: parseCpd(fixture.p2.bet) }

  for (const profile of fixture.profiles) {
    describe(profile.name, () => {
      const net = kuhnNetwork(RationalField, { bet: parseCpd(profile.p1.bet), call: parseCpd(profile.p1.call) }, p2)
      for (const cas of fixture.situations.filter((s) => s.profile === profile.name)) {
        for (const order of ORDERS) {
          it(`${cas.c2} / ${cas.a1} / ${order.join(' puis ')}`, () => {
            const trace = eliminationTrace(net, cas.c2, cas.a1, order)
            compared += 1
            expect(trace.z.toString()).toBe(cas.z)
            expect(Object.fromEntries(CARDS.map((c) => [c, trace.masses[c].toString()]))).toEqual(cas.masses)

            const table = bayesTable(net, cas.c2, cas.a1)
            if (cas.posterior === null) {
              // D-05 : observation impossible, aucune loi de repli
              expect(trace.posterior).toBeNull()
              expect(trace.steps[trace.steps.length - 1].kind).toBe('impossible')
              expect(table.ok).toBe(false)
              return
            }
            expect(trace.posterior).not.toBeNull()
            expect(trace.steps[trace.steps.length - 1].kind).toBe('normalise')
            expect(Object.fromEntries(CARDS.map((c) => [c, trace.posterior?.[c].toString()]))).toEqual(cas.posterior)
            expect(table.ok).toBe(true)
            if (!table.ok) return
            // meme posterior que la table de Bayes du calculateur, carte par carte
            for (const row of table.rows) expect(trace.posterior?.[row.card].toString()).toBe(row.posterior.toString())
            expect(trace.z.mul(Rational.of(CARDS.length)).toString()).toBe(table.total.toString())
          })
        }
      }
    })
  }

  it('a compare 132 traces', () => {
    expect(compared).toBe(132)
  })
})

// Chaque table que l'apprenant pourra ouvrir (facteurs apres evidence, produits pi_k, resultats tau_k) est
// comparee, cellule par cellule et en chaine exacte, a la reference Python independante (mini-facteur construit
// depuis l'arbre du jeu). L'ordre des cases est celui du moteur : variables en ordre canonique, ligne-majeure.
const EVIDENCE_IDS = ['f_C1', 'f_C2|e', 'f_A1|e', 'f_A2|e', 'f_A3|e']
const asTable = (f: TraceFactor): Table => ({ vars: f.vars.map((v) => v.name), cells: f.cells.map((x) => x.toString()) })

describe('golden elimination : chaque table de la trace contre la reference de mini-facteur', () => {
  const cases = fixture.cases ?? []
  let compared = 0

  it('lit six cas detailles, deux ordres chacun, J2 de Nash et J2 uniforme', () => {
    expect(cases).toHaveLength(6)
    expect(new Set(cases.map((c) => c.name)).size).toBe(6)
    expect(new Set(cases.map((c) => c.p2))).toEqual(new Set(['nash', 'uniforme']))
    expect(cases.some((c) => c.name.includes('impossible'))).toBe(true)
    for (const c of cases) expect(Object.keys(c.orders).sort()).toEqual(['A2,A3', 'A3,A2'])
  })

  for (const cas of cases) {
    const profile = fixture.profiles.find((p) => p.name === cas.profile)
    describe(cas.name, () => {
      it('le profil du cas existe', () => {
        expect(profile).toBeDefined()
      })
      for (const [orderKey, expected] of Object.entries(cas.orders)) {
        it(`tables de l'evidence, des produits et des sommes, ordre ${orderKey}`, () => {
          if (profile === undefined) throw new Error(`profil inconnu : ${cas.profile}`)
          const j2 = cas.p2 === 'nash' ? fixture.p2 : fixture.p2_uniforme
          const net = kuhnNetwork(RationalField, { bet: parseCpd(profile.p1.bet), call: parseCpd(profile.p1.call) }, { call: parseCpd(j2.call), bet: parseCpd(j2.bet) })
          const order = orderKey.split(',')
          const trace = eliminationTrace(net, cas.c2, cas.a1, order)

          // facteurs apres evidence : exactement les cinq attendus (les cles du JSON sont triees, les cases non)
          expect(Object.keys(cas.evidence).sort()).toEqual([...EVIDENCE_IDS].sort())
          for (const id of EVIDENCE_IDS) {
            expect(asTable(trace.factors[id]), id).toEqual(cas.evidence[id])
            compared += 1
          }

          // une etape par variable eliminee, dans l'ordre demande
          expect(expected.steps.map((s) => s.eliminate)).toEqual(order)
          expected.steps.forEach((step, index) => {
            const k = index + 1
            const gather = trace.steps.find((s) => s.kind === 'gather' && s.focus === step.eliminate)
            expect(gather, `etape de rassemblement de ${step.eliminate}`).toBeDefined()
            // un produit n'existe que si au moins deux facteurs contiennent la variable
            expect(gather?.single, `single de ${step.eliminate}`).toBe(step.product === null)
            if (step.product === null) {
              expect(trace.factors[`pi_${k}`], `pi_${k} absent`).toBeUndefined()
            } else {
              expect(asTable(trace.factors[`pi_${k}`]), `pi_${k}`).toEqual(step.product)
              compared += 1
            }
            expect(asTable(trace.factors[`tau_${k}`]), `tau_${k}`).toEqual(step.result)
            compared += 1
          })

          expect(trace.z.toString()).toBe(expected.z)
          expect(Object.fromEntries(CARDS.map((c) => [c, trace.masses[c].toString()]))).toEqual(expected.masses)
        })
      }
    })
  }

  it('a compare toutes les tables attendues', () => {
    // par cas et par ordre : les cinq facteurs de l'evidence, puis un tau par etape et un pi par produit non nul
    const expectedTotal = cases.reduce(
      (sum, c) =>
        sum +
        Object.values(c.orders).reduce(
          (n, o) => n + EVIDENCE_IDS.length + o.steps.reduce((m, s) => m + 1 + (s.product === null ? 0 : 1), 0),
          0,
        ),
      0,
    )
    expect(expectedTotal).toBeGreaterThanOrEqual(60)
    expect(compared).toBe(expectedTotal)
  })
})
