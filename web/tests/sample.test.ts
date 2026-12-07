import { describe, expect, it } from 'vitest'
import { mulberry32, type Rng } from '../src/core/rng'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { NASH_P2, joint, kuhnNetwork, legalA3, nashP1, type Card } from '../src/core/kuhn/network'
import { PRESETS, toP1Cpd } from '../src/core/kuhn/presets'
import { observeA1, resolve, respondA3, sampleHand } from '../src/core/kuhn/sample'
import type { A1 } from '../src/core/kuhn/calculator'
import type { A2, A3 } from '../src/core/kuhn/payoff'

// Le tirage est ancestral sur les CPD du reseau (WEB-04) ; les probabilites exactes viennent de joint().
// Vitest 4+ : les options d'un test se passent en deuxieme argument (le troisieme est refuse).
// Le generateur est injecte : la graine appartient a l'appelant, jamais au coeur.

const N = 100000
const SEED = 12345

const key = (c1: string, c2: string, a1: string, a2: string, a3: string) => `${c1}|${c2}|${a1}|${a2}|${a3}`

/** Comparer chaque issue a sa probabilite exacte : |frequence - p| <= 4 sigma, aucune issue impossible tiree. */
function checkAgainstExact(net: ReturnType<typeof kuhnNetwork<Rational>>) {
  const exact = new Map<string, number>()
  for (const [a, p] of joint(net).entries()) {
    exact.set(key(a.C1!, a.C2!, a.A1!, a.A2!, a.A3!), p.toNumber())
  }
  const counts = new Map<string, number>()
  const rng = mulberry32(SEED)
  for (let i = 0; i < N; i++) {
    const h = sampleHand(net, rng)
    const k = key(h.c1, h.c2, h.a1, h.a2, h.a3)
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  const impossible: string[] = []
  for (const k of counts.keys()) if ((exact.get(k) ?? 0) === 0) impossible.push(k)
  expect(impossible, 'issues de probabilite nulle tirees').toEqual([])

  const outliers: string[] = []
  let positive = 0
  for (const [k, p] of exact) {
    if (p === 0) continue
    positive++
    const freq = (counts.get(k) ?? 0) / N
    const sigma = Math.sqrt((p * (1 - p)) / N)
    if (Math.abs(freq - p) > 4 * sigma) outliers.push(`${k} : frequence ${freq}, exacte ${p}, 4 sigma ${4 * sigma}`)
  }
  expect(positive).toBeGreaterThan(0)
  expect(outliers).toEqual([])
}

describe('mulberry32', () => {
  it('produit la meme suite de 5 valeurs a chaque creation avec la graine 42', () => {
    const first = Array.from({ length: 5 }, ((r) => () => r.next())(mulberry32(42)))
    const second = Array.from({ length: 5 }, ((r) => () => r.next())(mulberry32(42)))
    expect(first).toEqual(second)
    expect(new Set(first).size).toBe(5)
  })

  it('donne des valeurs dans [0, 1) sur 10 000 tirages, et des graines differentes des suites differentes', () => {
    const rng = mulberry32(7)
    for (let i = 0; i < 10000; i++) {
      const x = rng.next()
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThan(1)
    }
    expect(mulberry32(1).next()).not.toBe(mulberry32(2).next())
  })
})

describe('resolve : issue d une main', () => {
  it('J2 se couche apres une mise : J1 gagne 1, la carte de J1 reste cachee', () => {
    expect(resolve('R', 'V', 'mise', 'couche', 'aucun')).toEqual({ folder: 2, j2: -1, revealedC1: null })
  })

  it('J1 se couche apres check puis mise de J2 : J2 gagne 1, la carte de J1 reste cachee', () => {
    expect(resolve('V', 'D', 'check', 'mise', 'couche')).toEqual({ folder: 1, j2: 1, revealedC1: null })
  })

  it('abattage : la carte de J1 est revelee', () => {
    expect(resolve('V', 'D', 'check', 'check', 'aucun')).toEqual({ folder: 0, j2: 1, revealedC1: 'V' })
    expect(resolve('R', 'D', 'mise', 'suit', 'aucun')).toEqual({ folder: 0, j2: -2, revealedC1: 'R' })
  })

  it('ne revele jamais la carte de J1 quand un joueur s est couche (T-01-26)', () => {
    const cards: Card[] = ['V', 'D', 'R']
    const paths: [A1, A2, A3][] = [
      ['mise', 'couche', 'aucun'],
      ['check', 'mise', 'couche'],
    ]
    for (const c1 of cards) {
      for (const c2 of cards) {
        if (c1 === c2) continue
        for (const [a1, a2, a3] of paths) expect(resolve(c1, c2, a1, a2, a3).revealedC1).toBeNull()
      }
    }
  })
})

describe('respondA3 et observeA1', () => {
  const net = kuhnNetwork(RationalField, nashP1(Rational.of(1, 6)), NASH_P2)

  it('renvoie aucun sans consommer de tirage quand J1 n a pas a repondre', () => {
    let calls = 0
    const rng: Rng = { next: () => (calls++, 0.5) }
    expect(legalA3('mise', 'suit')).toEqual([])
    expect(respondA3(net, 'R', 'mise', 'suit', rng)).toBe('aucun')
    expect(respondA3(net, 'V', 'check', 'check', rng)).toBe('aucun')
    expect(calls).toBe(0)
  })

  it('consomme un tirage quand J1 doit repondre, et suit toujours avec le Roi (phi_R = 1)', () => {
    let calls = 0
    const rng: Rng = { next: () => (calls++, 0.999999) }
    expect(respondA3(net, 'R', 'check', 'mise', rng)).toBe('suit')
    expect(calls).toBe(1)
  })

  it('J1 mise toujours avec le Roi quand theta_R = 1, quel que soit le tirage', () => {
    const cursors = { bet: { ...PRESETS.collant.bet, R: 12 }, call: { ...PRESETS.collant.call } }
    const sure = kuhnNetwork(RationalField, toP1Cpd(cursors), NASH_P2)
    const rng = mulberry32(99)
    for (let i = 0; i < 1000; i++) expect(observeA1(sure, 'R', rng)).toBe('mise')
  })

  it('ne tire jamais une action de probabilite nulle : theta_D = 0, J1 checke toujours avec la Dame', () => {
    const rng = mulberry32(3)
    for (let i = 0; i < 1000; i++) expect(observeA1(net, 'D', rng)).toBe('check')
  })
})

describe('sampleHand : frequences contre l enumeration exacte (WEB-04)', () => {
  it(
    '100000 mains, Nash alpha = 1/6 contre NASH_P2 : chaque issue a moins de 4 sigma de sa probabilite exacte',
    { timeout: 60_000 },
    () => {
      checkAgainstExact(kuhnNetwork(RationalField, nashP1(Rational.of(1, 6)), NASH_P2))
    },
  )

  it(
    '100000 mains, profil Collant contre NASH_P2 : chaque issue a moins de 4 sigma de sa probabilite exacte',
    { timeout: 60_000 },
    () => {
      checkAgainstExact(kuhnNetwork(RationalField, toP1Cpd(PRESETS.collant), NASH_P2))
    },
  )
})
