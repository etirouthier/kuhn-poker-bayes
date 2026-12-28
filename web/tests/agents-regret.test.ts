import { describe, expect, it } from 'vitest'
import { cumulativeRegret, oracleValue, regretOf } from '../src/core/agents/regret'
import type { A1 } from '../src/core/kuhn/calculator'
import { CARDS, legalA2, nashP1, type Card } from '../src/core/kuhn/network'
import type { A2 } from '../src/core/kuhn/payoff'
import { toNumberCpd } from '../src/core/match/script'
import { valueOf } from '../src/core/posterior/actionValue'
import { drawJ1 } from '../src/core/posterior/session'
import { Rational } from '../src/core/num/rational'

// Regret d'une main (D-07, LIVE-09) : meilleure valeur moins valeur jouee, au vrai J1 fourni par l'appelant.
const A1S: A1[] = ['mise', 'check']
const NASH = toNumberCpd(nashP1(Rational.of(1, 6)))

describe('regret : proprietes', () => {
  it('est >= 0 pour tout contexte et toute action legale, et nul pour une meilleure reponse', () => {
    let checked = 0
    for (let seed = 0; seed < 40; seed++) {
      const j1 = drawJ1(seed)
      for (const c2 of CARDS) {
        for (const a1 of A1S) {
          const best = oracleValue(j1, c2, a1)
          let zeros = 0
          for (const a of legalA2(a1) as readonly A2[]) {
            const r = regretOf(j1, c2, a1, a)
            expect(r, `graine ${seed} (${c2}, ${a1}) ${a}`).toBeGreaterThanOrEqual(0)
            expect(Object.is(r, -0)).toBe(false)
            if (valueOf(c2, a1, a, j1.bet, j1.call) === best) {
              expect(r).toBe(0)
              zeros += 1
            }
            checked += 1
          }
          expect(zeros, `graine ${seed} (${c2}, ${a1}) : au moins une meilleure reponse`).toBeGreaterThanOrEqual(1)
        }
      }
    }
    expect(checked).toBe(40 * 3 * 2 * 2)
  })

  it('sous Nash, (D, mise) : suit et couche valent la meme chose, regret 0 pour chacune', () => {
    expect(regretOf(NASH, 'D', 'mise', 'suit')).toBe(0)
    expect(regretOf(NASH, 'D', 'mise', 'couche')).toBe(0)
    expect(oracleValue(NASH, 'D', 'mise')).toBeCloseTo(-1, 12)
  })

  it('l oracle est la plus grande valeur des actions legales', () => {
    const j1 = drawJ1(7)
    for (const c2 of CARDS) {
      for (const a1 of A1S) {
        const values = (legalA2(a1) as readonly A2[]).map((a) => valueOf(c2, a1, a, j1.bet, j1.call))
        expect(oracleValue(j1, c2, a1)).toBe(Math.max(...values))
      }
    }
  })

  it('un regret de bruit flottant (< 1e-12) est ramene a 0 : jamais -0 ni 1e-16 affiche', () => {
    // Une CPD ou deux actions valent la meme chose a un ulp pres.
    for (const c2 of ['D'] as Card[]) {
      const r1 = regretOf(NASH, c2, 'mise', 'suit')
      const r2 = regretOf(NASH, c2, 'mise', 'couche')
      expect(Math.max(r1, r2)).toBe(0)
    }
  })

  it('cumulativeRegret([0, 0.5, 0, 0.25]) vaut [0, 0.5, 0.5, 0.75] et ne decroit jamais', () => {
    expect(cumulativeRegret([0, 0.5, 0, 0.25])).toEqual([0, 0.5, 0.5, 0.75])
    expect(cumulativeRegret([])).toEqual([])
    const rows: number[] = []
    const j1 = drawJ1(3)
    for (let i = 0; i < 60; i++) {
      const c2 = CARDS[i % 3]!
      const a1 = A1S[i % 2]!
      rows.push(regretOf(j1, c2, a1, (legalA2(a1) as readonly A2[])[i % 2]!))
    }
    const cum = cumulativeRegret(rows)
    expect(cum).toHaveLength(rows.length)
    for (let i = 1; i < cum.length; i++) expect(cum[i]!).toBeGreaterThanOrEqual(cum[i - 1]!)
  })

  it('ne prend aucune carte : seule la CPD fournie par l appelant entre (arite 4)', () => {
    expect(regretOf.length).toBe(4)
    expect(oracleValue.length).toBe(3)
  })
})
