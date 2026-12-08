import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { kuhnNetwork, type Card } from '../src/core/kuhn/network'
import type { A1 } from '../src/core/kuhn/calculator'
import { cliqueTrace } from '../src/core/kuhn/cliques'
import type { TraceFactor } from '../src/core/bn/trace'

type Cpd = Record<Card, string>
type Table = { vars: string[]; cells: string[] }
const CLIQUE_IDS = ['psi_1', 'psi_2', 'mu_1_2', 'mu_2_1', 'beta_1', 'beta_2'] as const
type DetailedCase = {
  name: string
  profile: string
  p2: 'nash' | 'uniforme'
  c2: Card
  a1: A1
  cliques: Record<(typeof CLIQUE_IDS)[number], Table>
}

const fixture = JSON.parse(readFileSync(new URL('./fixtures/elimination.json', import.meta.url), 'utf-8')) as {
  p2: { call: Cpd; bet: Cpd }
  p2_uniforme: { call: Cpd; bet: Cpd }
  profiles: { name: string; p1: { bet: Cpd; call: Cpd } }[]
  cases: DetailedCase[]
}

const parseCpd = (c: Cpd) => ({ V: Rational.parse(c.V), D: Rational.parse(c.D), R: Rational.parse(c.R) })
const asTable = (f: TraceFactor): Table => ({ vars: f.vars.map((v) => v.name), cells: f.cells.map((x) => x.toString()) })

// Chaque table de l'arbre de cliques (potentiels, messages, croyances) est comparee, cellule par cellule et en
// chaine exacte, au mini-facteur Python independant. L'ordre des cases est celui du moteur : variables en ordre
// canonique, ligne-majeure.
describe('golden cliques : chaque table de l arbre contre la reference de mini-facteur', () => {
  const cases = fixture.cases ?? []
  let compared = 0

  it('lit six cas detailles, chacun avec ses six tables de cliques', () => {
    expect(cases).toHaveLength(6)
    for (const c of cases) expect(Object.keys(c.cliques ?? {}).sort(), c.name).toEqual([...CLIQUE_IDS].sort())
  })

  for (const cas of cases) {
    const profile = fixture.profiles.find((p) => p.name === cas.profile)
    it(`${cas.name} : six tables`, () => {
      if (profile === undefined) throw new Error(`profil inconnu : ${cas.profile}`)
      const j2 = cas.p2 === 'nash' ? fixture.p2 : fixture.p2_uniforme
      const net = kuhnNetwork(RationalField, { bet: parseCpd(profile.p1.bet), call: parseCpd(profile.p1.call) }, { call: parseCpd(j2.call), bet: parseCpd(j2.bet) })
      const trace = cliqueTrace(net, cas.c2, cas.a1)
      for (const id of CLIQUE_IDS) {
        expect(asTable(trace.factors[id]), id).toEqual(cas.cliques[id])
        compared += 1
      }
      expect(trace.calibrated).toBe(true)
    })
  }

  it('a compare 36 tables (6 cas x 6)', () => {
    expect(compared).toBe(36)
    expect(compared).toBe(cases.length * CLIQUE_IDS.length)
  })
})
