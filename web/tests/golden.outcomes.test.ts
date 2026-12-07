import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { NASH_P2, a3FromNullable, hiddenProbability, joint, kuhnNetwork, nashP1 } from '../src/core/kuhn/network'

type Cpd = Record<'V' | 'D' | 'R', string>
type Row = { c1: string; c2: string; a1: string; a2: string; a3: string | null; p: string }
type Case = {
  name: string
  alpha: string | null
  p1: { bet: Cpd; call: Cpd }
  p2: { call: Cpd; bet: Cpd }
  outcomes: Row[]
  hidden: string
  total: string
}

const fixture = JSON.parse(readFileSync(new URL('./fixtures/outcomes.json', import.meta.url), 'utf-8')) as {
  schema: number
  cases: Case[]
}

const parseCpd = (c: Cpd) => ({ V: Rational.parse(c.V), D: Rational.parse(c.D), R: Rational.parse(c.R) })

describe('golden outcomes : reseau TS contre la reference Python', () => {
  it('couvre la grille alpha de Nash, les 4 profils et un J2 non Nash en 10 cas', () => {
    expect(fixture.schema).toBe(1)
    expect(fixture.cases.map((c) => c.name)).toEqual([
      'nash_alpha_0',
      'nash_alpha_1_12',
      'nash_alpha_1_6',
      'nash_alpha_1_4',
      'nash_alpha_1_3',
      'bluffeur',
      'passif',
      'trop_prudent',
      'collant',
      'nash_alpha_1_6_j2_uniforme',
    ])
  })

  for (const cas of fixture.cases) {
    describe(cas.name, () => {
      const net = kuhnNetwork(
        RationalField,
        { bet: parseCpd(cas.p1.bet), call: parseCpd(cas.p1.call) },
        { call: parseCpd(cas.p2.call), bet: parseCpd(cas.p2.bet) },
      )
      const j = joint(net)

      it('la jointe donne les 30 probabilites en chaines exactes', () => {
        expect(cas.outcomes).toHaveLength(30)
        for (const r of cas.outcomes) {
          const got = j.get({ C1: r.c1, C2: r.c2, A1: r.a1, A2: r.a2, A3: a3FromNullable(r.a3) }).toString()
          expect(got, `${r.c1} ${r.c2} ${r.a1} ${r.a2} ${String(r.a3)}`).toBe(r.p)
        }
      })

      it('aucune entree non nulle en dehors des 30 issues (Pitfall 3)', () => {
        const nonZeroTs = [...j.entries()].filter(([, p]) => !p.isZero()).length
        const nonZeroPy = cas.outcomes.filter((r) => r.p !== '0').length
        expect(nonZeroTs).toBe(nonZeroPy)
      })

      it('le chemin de la page (nashP1 + NASH_P2) redonne les CPD et la carte cachee de la fixture', () => {
        // Seuls les cas de la famille de Nash (alpha non nul) passent par nashP1 ; J2 doit etre Nash.
        if (cas.alpha === null || cas.name.endsWith('_j2_uniforme')) return
        const page = kuhnNetwork(RationalField, nashP1(Rational.parse(cas.alpha)), NASH_P2)
        expect(hiddenProbability(page).toString()).toBe(cas.hidden)
        const { bet, call } = nashP1(Rational.parse(cas.alpha))
        for (const c of ['V', 'D', 'R'] as const) {
          expect(bet[c].toString()).toBe(cas.p1.bet[c])
          expect(call[c].toString()).toBe(cas.p1.call[c])
        }
      })

      it('probabilite de carte cachee et total', () => {
        expect(hiddenProbability(net).toString()).toBe(cas.hidden)
        expect(j.total().toString()).toBe('1')
        expect(cas.total).toBe('1')
      })
    })
  }

  it('alpha = 1/6 : probabilite de carte cachee 11/27', () => {
    const cas = fixture.cases.find((c) => c.name === 'nash_alpha_1_6')
    expect(cas?.hidden).toBe('11/27')
  })
})
