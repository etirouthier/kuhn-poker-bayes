import { describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { CARDS, NASH_P2, kuhnNetwork, nashP1, type Card, type P1Cpd, type P2Cpd } from '../src/core/kuhn/network'
import { bayesTable, type A1 } from '../src/core/kuhn/calculator'
import { JOINT_LEVELS, jointLevels } from '../src/core/kuhn/jointTable'
import { NATURAL_BASE, naturalFrequencies, roundCount } from '../src/core/kuhn/frequencies'

const nashNet = kuhnNetwork(RationalField, nashP1(Rational.of(1, 6)), NASH_P2)

// J2 indifferent partout : la loi jointe ne doit pas le voir.
const half = Rational.of(1, 2)
const UNIFORM_P2: P2Cpd<Rational> = {
  call: { V: half, D: half, R: half },
  bet: { V: half, D: half, R: half },
}
const uniformNet = kuhnNetwork(RationalField, nashP1(Rational.of(1, 6)), UNIFORM_P2)

// J1 ne mise jamais avec V ni D : une mise face au Roi de J2 est impossible.
const impossibleP1: P1Cpd<Rational> = {
  bet: { V: Rational.ZERO, D: Rational.ZERO, R: Rational.of(1, 4) },
  call: { V: Rational.ZERO, D: Rational.of(1, 2), R: Rational.ONE },
}
const impossibleNet = kuhnNetwork(RationalField, impossibleP1, NASH_P2)

const rows = (cells: Record<Card, Record<Card, Rational>>) =>
  Object.fromEntries(CARDS.map((c1) => [c1, CARDS.map((k) => cells[c1][k].toString())]))

describe('jointLevels, Nash alpha = 1/6', () => {
  it('nomme les trois niveaux dans l ordre', () => {
    expect(JOINT_LEVELS).toEqual(['none', 'a1', 'all'])
    expect(Object.keys(jointLevels(nashNet, 'D', 'mise'))).toEqual(['none', 'a1', 'all'])
  })

  it('sans evidence : 1/6 hors diagonale, la diagonale est de meme carte', () => {
    const level = jointLevels(nashNet, 'D', 'mise').none
    expect(rows(level.cells)).toEqual({ V: ['0', '1/6', '1/6'], D: ['1/6', '0', '1/6'], R: ['1/6', '1/6', '0'] })
    for (const c1 of CARDS) for (const k of CARDS) expect(level.kinds[c1][k]).toBe(c1 === k ? 'same' : 'live')
    expect(level.impossible).toBe(false)
    expect(level.total.toString()).toBe('1')
  })

  it('apres l action de J1 : normalise par P(mise) = 2/9, la ligne de D est ecartee', () => {
    const level = jointLevels(nashNet, 'D', 'mise').a1
    expect(rows(level.cells)).toEqual({ V: ['0', '1/8', '1/8'], D: ['0', '0', '0'], R: ['3/8', '3/8', '0'] })
    expect(level.kinds.D).toEqual({ V: 'out', D: 'same', R: 'out' })
    expect(level.kinds.V).toEqual({ V: 'same', D: 'live', R: 'live' })
    expect(level.total.toString()).toBe('1')
  })

  it('avec la carte de J2 : seule sa colonne reste, V 1/4 et R 3/4', () => {
    const level = jointLevels(nashNet, 'D', 'mise').all
    expect(rows(level.cells)).toEqual({ V: ['0', '1/4', '0'], D: ['0', '0', '0'], R: ['0', '3/4', '0'] })
    expect(level.kinds.V).toEqual({ V: 'same', D: 'live', R: 'out' })
    expect(level.kinds.R).toEqual({ V: 'out', D: 'live', R: 'same' })
    expect(level.rowTotals.V.toString()).toBe('1/4')
    expect(level.rowTotals.R.toString()).toBe('3/4')
    expect(level.colTotals.D.toString()).toBe('1')
  })

  it('(R, check) : V 5/11 et D 6/11 dans la colonne de R', () => {
    const level = jointLevels(nashNet, 'R', 'check').all
    expect(level.cells.V.R.toString()).toBe('5/11')
    expect(level.cells.D.R.toString()).toBe('6/11')
  })

  it('au dernier niveau, le total de chaque ligne est le posterior de la table de Bayes', () => {
    for (const c2 of CARDS) {
      for (const a1 of ['mise', 'check'] as A1[]) {
        const table = bayesTable(nashNet, c2, a1)
        if (!table.ok) continue
        const level = jointLevels(nashNet, c2, a1).all
        for (const row of table.rows) expect(level.rowTotals[row.card].toString()).toBe(row.posterior.toString())
        expect(level.rowTotals[c2].toString()).toBe('0')
        expect(level.total.toString()).toBe('1')
      }
    }
  })

  it('un niveau impossible est signale, jamais renormalise', () => {
    const levels = jointLevels(impossibleNet, 'R', 'mise')
    expect(levels.all.impossible).toBe(true)
    expect(levels.all.total.toString()).toBe('0')
    for (const c1 of CARDS) for (const k of CARDS) expect(levels.all.cells[c1][k].toString()).toBe('0')
    expect(levels.a1.impossible).toBe(false)
    expect(levels.none.impossible).toBe(false)
    expect(bayesTable(impossibleNet, 'R', 'mise').ok).toBe(false)
  })

  it('ne lit que C1, C2 et A1 : identique avec deux strategies de J2', () => {
    for (const c2 of CARDS) {
      for (const a1 of ['mise', 'check'] as A1[]) {
        const a = jointLevels(nashNet, c2, a1)
        const b = jointLevels(uniformNet, c2, a1)
        for (const name of JOINT_LEVELS) {
          expect(rows(a[name].cells), `${c2} ${a1} ${name}`).toEqual(rows(b[name].cells))
          expect(a[name].kinds).toEqual(b[name].kinds)
          expect(a[name].impossible).toBe(b[name].impossible)
        }
      }
    }
  })
})

describe('roundCount', () => {
  it('arrondit au demi superieur, en entiers exacts', () => {
    expect(roundCount(Rational.of(5, 2))).toBe(3n)
    expect(roundCount(Rational.of(7, 2))).toBe(4n)
    expect(roundCount(Rational.of(1, 2))).toBe(1n)
    expect(roundCount(Rational.of(250, 9))).toBe(28n)
    expect(roundCount(Rational.of(250, 3))).toBe(83n)
    expect(roundCount(Rational.of(500, 3))).toBe(167n)
    expect(roundCount(Rational.ZERO)).toBe(0n)
  })

  it('refuse un effectif negatif', () => {
    expect(() => roundCount(Rational.of(-1, 2))).toThrow(RangeError)
  })
})

describe('naturalFrequencies', () => {
  it('prend n = 1000 comme constante du moteur', () => {
    expect(NATURAL_BASE).toBe(1000)
    expect(naturalFrequencies(nashNet, 'D', 'mise').n).toBe(1000)
  })

  it('(D, mise) : 1000/3, 500/3, 250/9 et 250/3', () => {
    const f = naturalFrequencies(nashNet, 'D', 'mise')
    expect(f.c2.exact.toString()).toBe('1000/3')
    expect(f.c2.rounded).toBe(333n)
    expect(f.c2.approx).toBe(true)
    expect(Object.keys(f.c1).sort()).toEqual(['R', 'V'])
    expect(f.c1.V?.exact.toString()).toBe('500/3')
    expect(f.c1.V?.rounded).toBe(167n)
    expect(f.a1.V?.exact.toString()).toBe('250/9')
    expect(f.a1.V?.rounded).toBe(28n)
    expect(f.a1.R?.exact.toString()).toBe('250/3')
    expect(f.a1.R?.rounded).toBe(83n)
  })

  it('le posterior est exact, jamais recalcule sur les effectifs arrondis (28/111 n est pas 1/4)', () => {
    const f = naturalFrequencies(nashNet, 'D', 'mise')
    expect(f.posterior?.V.toString()).toBe('1/4')
    expect(f.posterior?.R.toString()).toBe('3/4')
    expect(f.posterior?.D.toString()).toBe('0')
    const rebuilt = Rational.of((f.a1.V?.rounded ?? 0n) as bigint, ((f.a1.V?.rounded ?? 0n) as bigint) + ((f.a1.R?.rounded ?? 0n) as bigint))
    expect(rebuilt.toString()).toBe('28/111')
    expect(rebuilt.eq(f.posterior?.V as Rational)).toBe(false)
  })

  it('le posterior est celui de la table de Bayes du calculateur', () => {
    for (const c2 of CARDS) {
      for (const a1 of ['mise', 'check'] as A1[]) {
        const table = bayesTable(nashNet, c2, a1)
        const f = naturalFrequencies(nashNet, c2, a1)
        if (!table.ok) {
          expect(f.posterior).toBeNull()
          continue
        }
        for (const row of table.rows) expect(f.posterior?.[row.card].toString()).toBe(row.posterior.toString())
      }
    }
  })

  it('un effectif entier n est pas approche', () => {
    const f = naturalFrequencies(nashNet, 'V', 'mise')
    expect(f.a1.D?.exact.toString()).toBe('0') // D ne mise jamais a Nash
    expect(f.a1.D?.approx).toBe(false)
    expect(f.a1.D?.rounded).toBe(0n)
  })

  it('un effectif est approche si et seulement s il n est pas entier', () => {
    for (const c2 of CARDS) {
      for (const a1 of ['mise', 'check'] as A1[]) {
        const f = naturalFrequencies(nashNet, c2, a1)
        for (const count of [f.c2, ...Object.values(f.c1), ...Object.values(f.a1)]) {
          expect(count.approx).toBe(count.exact.d !== 1n)
          expect(count.rounded).toBe(roundCount(count.exact))
        }
      }
    }
  })

  it('une observation impossible n a pas de posterior', () => {
    const f = naturalFrequencies(impossibleNet, 'R', 'mise')
    expect(f.posterior).toBeNull()
    expect(f.c2.exact.toString()).toBe('1000/3')
  })

  it('ne depend pas de la strategie de J2', () => {
    const a = naturalFrequencies(nashNet, 'D', 'mise')
    const b = naturalFrequencies(uniformNet, 'D', 'mise')
    expect(b.c2.exact.toString()).toBe(a.c2.exact.toString())
    expect(b.a1.V?.exact.toString()).toBe(a.a1.V?.exact.toString())
    expect(b.posterior?.V.toString()).toBe(a.posterior?.V.toString())
  })
})
