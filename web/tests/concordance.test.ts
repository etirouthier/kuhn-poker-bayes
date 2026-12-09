import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Factor } from '../src/core/bn/factor'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { bayesTable, type A1 } from '../src/core/kuhn/calculator'
import { concordance } from '../src/core/kuhn/concordance'
import { enumerationMasses } from '../src/core/kuhn/enumeration'
import { CARDS, NASH_P2, kuhnNetwork, nashP1, type Card, type P2Cpd } from '../src/core/kuhn/network'
import { eliminationTrace } from '../src/core/kuhn/elimination'

// INF-07 : l'elimination, l'arbre de cliques et l'enumeration de la loi jointe donnent les memes fractions,
// et la table de Bayes du calculateur concorde. L'egalite est calculee par le moteur (Rational.eq).

type Cpd = Record<Card, string>
type Situation = { profile: string; c2: Card; a1: A1; z: string; posterior: Record<Card, string> | null }
const fixture = JSON.parse(readFileSync(new URL('./fixtures/elimination.json', import.meta.url), 'utf-8')) as {
  p2: { call: Cpd; bet: Cpd }
  profiles: { name: string; p1: { bet: Cpd; call: Cpd } }[]
  situations: Situation[]
}
const parseCpd = (c: Cpd) => ({ V: Rational.parse(c.V), D: Rational.parse(c.D), R: Rational.parse(c.R) })

const ALPHA = Rational.of(1, 6)
const nashNet = () => kuhnNetwork(RationalField, nashP1(ALPHA), NASH_P2)
const ORDER = ['A2', 'A3']

// Neuf strategies de J2 : Nash, uniforme a 1/2, puis sept strategies a curseurs dans {0, 6, 12}/12.
// Chaque liste donne [call V, call D, call R, bet V, bet D, bet R] en douziemes.
const SLIDERS: readonly (readonly number[])[] = [
  [0, 0, 0, 0, 0, 0],
  [12, 12, 12, 12, 12, 12],
  [0, 6, 12, 12, 6, 0],
  [12, 6, 0, 0, 6, 12],
  [6, 0, 12, 6, 12, 0],
  [12, 0, 6, 0, 12, 6],
  [6, 12, 0, 12, 0, 6],
]
const p2FromSliders = (s: readonly number[]): P2Cpd<Rational> => ({
  call: { V: Rational.of(s[0], 12), D: Rational.of(s[1], 12), R: Rational.of(s[2], 12) },
  bet: { V: Rational.of(s[3], 12), D: Rational.of(s[4], 12), R: Rational.of(s[5], 12) },
})
const HALF = Rational.of(1, 2)
const J2_STRATEGIES: readonly P2Cpd<Rational>[] = [
  NASH_P2,
  { call: { V: HALF, D: HALF, R: HALF }, bet: { V: HALF, D: HALF, R: HALF } },
  ...SLIDERS.map(p2FromSliders),
]

describe('concordance des trois methodes et du calculateur (INF-07)', () => {
  it('(D, mise), Nash alpha = 1/6 : memes z et posteriors, tailles 36, 72, 216', () => {
    const c = concordance(nashNet(), 'D', 'mise', ORDER)
    expect(c.methods.map((m) => m.id)).toEqual(['ve', 'ct', 'enum'])
    for (const m of c.methods) {
      expect(m.z.toString()).toBe('1/9')
      expect(m.posterior).not.toBeNull()
      expect(m.posterior?.V.toString()).toBe('1/4')
      expect(m.posterior?.D.toString()).toBe('0')
      expect(m.posterior?.R.toString()).toBe('3/4')
    }
    expect(c.methods.map((m) => m.maxSize)).toEqual([36, 72, 216])
    expect(c.rows.map((r) => r.key)).toEqual(['z', 'V', 'R'])
    expect(c.rows.every((r) => r.equal && r.values.length === 3)).toBe(true)
    expect(c.agree).toBe(true)
    expect(c.impossible).toBe(false)
    expect(c.bayes.map((b) => b.card)).toEqual(['V', 'R'])
    expect(c.bayes.every((b) => b.equal)).toBe(true)
  })

  it('66 situations x 9 strategies de J2 : toutes les egalites sont vraies', () => {
    expect(fixture.situations).toHaveLength(66)
    expect(J2_STRATEGIES).toHaveLength(9)
    let compared = 0
    for (const situation of fixture.situations) {
      const profile = fixture.profiles.find((p) => p.name === situation.profile)
      if (profile === undefined) throw new Error(`profil inconnu : ${situation.profile}`)
      const p1 = { bet: parseCpd(profile.p1.bet), call: parseCpd(profile.p1.call) }
      const reference = concordance(kuhnNetwork(RationalField, p1, NASH_P2), situation.c2, situation.a1, ORDER)
      for (const p2 of J2_STRATEGIES) {
        const c = concordance(kuhnNetwork(RationalField, p1, p2), situation.c2, situation.a1, ORDER)
        compared += 1
        expect(c.agree).toBe(true)
        expect(c.rows.every((r) => r.equal)).toBe(true)
        expect(c.bayes.every((b) => b.equal)).toBe(true)
        expect(c.impossible).toBe(situation.posterior === null)
        // Pitfall 13 : la carte de J2 et l'action de J1 sont observees, donc la strategie de J2 ne change ni z ni les masses.
        for (const [k, m] of c.methods.entries()) {
          expect(m.z.eq(reference.methods[k].z)).toBe(true)
          for (const card of CARDS) expect(m.masses[card].eq(reference.methods[k].masses[card])).toBe(true)
        }
        expect(c.methods[0].z.toString()).toBe(situation.z)
      }
    }
    expect(compared).toBe(66 * 9)
  })

  it('observation impossible : une seule ligne z = 0, aucun posterior, rien a comparer au calculateur', () => {
    const net = kuhnNetwork(RationalField, parseCpd0(), NASH_P2)
    const c = concordance(net, 'R', 'mise', ORDER)
    expect(c.impossible).toBe(true)
    expect(c.rows).toHaveLength(1)
    expect(c.rows[0].key).toBe('z')
    expect(c.rows[0].equal).toBe(true)
    expect(c.rows[0].values.every((v) => v.isZero())).toBe(true)
    expect(c.bayes).toEqual([])
    expect(c.methods.every((m) => m.posterior === null)).toBe(true)
    expect(c.agree).toBe(true)
  })

  it('un ordre qui n\'est pas une permutation est refuse (aucun repli)', () => {
    expect(() => concordance(nashNet(), 'D', 'mise', ['A2'])).toThrow(RangeError)
  })
})

/** J1 ne mise jamais avec le Valet ni la Dame ; le Roi mise : (R, mise) est impossible pour J2 qui tient le Roi. */
function parseCpd0() {
  return {
    bet: { V: Rational.ZERO, D: Rational.ZERO, R: Rational.of(1, 2) },
    call: { V: Rational.ZERO, D: Rational.of(1, 2), R: Rational.ONE },
  }
}

describe('enumerationMasses : troisieme methode, parcours de la loi jointe', () => {
  afterEach(() => vi.restoreAllMocks())

  it('parcourt les 216 cases et rend les memes masses que l\'elimination', () => {
    const net = nashNet()
    const e = enumerationMasses(net, 'D', 'mise')
    expect(e.size).toBe(216)
    const ve = eliminationTrace(net, 'D', 'mise', ORDER)
    expect(e.z.eq(ve.z)).toBe(true)
    for (const card of CARDS) expect(e.masses[card].eq(ve.masses[card])).toBe(true)
    expect(e.posterior).not.toBeNull()
  })

  it('une masse nulle donne un posterior nul (null), sans division', () => {
    const e = enumerationMasses(kuhnNetwork(RationalField, parseCpd0(), NASH_P2), 'R', 'mise')
    expect(e.z.isZero()).toBe(true)
    expect(e.posterior).toBeNull()
  })

  it('n\'appelle ni reduce ni sumOut', () => {
    const reduce = vi.spyOn(Factor.prototype, 'reduce')
    const sumOut = vi.spyOn(Factor.prototype, 'sumOut')
    enumerationMasses(nashNet(), 'D', 'mise')
    expect(reduce).not.toHaveBeenCalled()
    expect(sumOut).not.toHaveBeenCalled()
  })

  it('concorde avec la table de Bayes du calculateur sur le posterior', () => {
    const net = nashNet()
    const table = bayesTable(net, 'D', 'mise')
    const e = enumerationMasses(net, 'D', 'mise')
    if (!table.ok || e.posterior === null) throw new Error('situation possible attendue')
    for (const row of table.rows) expect(e.posterior[row.card].eq(row.posterior)).toBe(true)
  })
})
