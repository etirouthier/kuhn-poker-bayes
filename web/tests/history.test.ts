import { describe, expect, it } from 'vitest'
import { RationalField } from '../src/core/num/field'
import { streamRng } from '../src/core/rng'
import { NASH_P2, joint, kuhnNetwork } from '../src/core/kuhn/network'
import { PRESETS, toP1Cpd } from '../src/core/kuhn/presets'
import { countPatterns, isHiddenPath, pathOf, patternIndex, PATTERN_SLOTS } from '../src/core/learn/patterns'
import { DEFAULT_HISTORY_SIZE, HISTORY_SIZES, observedHand, simulateHistory } from '../src/core/learn/history'

// L'historique ne lit que son propre flux (WEB-05 ordering) et se tire avec la seule definition du jeu
// (sampleHand). Ses effectifs de motifs concordent avec l'enumeration exacte.

const p1 = toP1Cpd(PRESETS.trop_prudent)
const p2 = NASH_P2

describe('simulateHistory', () => {
  it('HISTORY_SIZES et la taille par defaut', () => {
    expect(HISTORY_SIZES).toEqual([100, 300, 1000, 3000, 10000])
    expect(DEFAULT_HISTORY_SIZE).toBe(1000)
    expect(HISTORY_SIZES).toContain(DEFAULT_HISTORY_SIZE)
  })

  it('ne lit que son flux : tirer avant ou apres dans les autres flux ne change rien', () => {
    const plain = simulateHistory(p1, p2, 1000, streamRng(7, 'history'))
    const match = streamRng(7, 'match')
    for (let i = 0; i < 5000; i++) match.next()
    const reps = streamRng(7, 'reps')
    for (let i = 0; i < 123; i++) reps.next()
    const after = simulateHistory(p1, p2, 1000, streamRng(7, 'history'))
    for (let i = 0; i < 5000; i++) match.next()
    expect(after).toEqual(plain)
  })

  it('les 100 premieres mains de l\'historique de 1 000 sont l\'historique de 100 (prefixe)', () => {
    const long = simulateHistory(p1, p2, 1000, streamRng(7, 'history'))
    const short = simulateHistory(p1, p2, 100, streamRng(7, 'history'))
    expect(long.hands.slice(0, 100)).toEqual(short.hands)
  })

  it('deux graines voisines donnent deux historiques differents', () => {
    const a = simulateHistory(p1, p2, 300, streamRng(7, 'history'))
    const b = simulateHistory(p1, p2, 300, streamRng(8, 'history'))
    expect(a.hands).not.toEqual(b.hands)
  })

  it('numerote les mains a partir de 1 et marque revelee exactement une main allee a l\'abattage', () => {
    const h = simulateHistory(p1, p2, 300, streamRng(3, 'history'))
    expect(h.hands.map((x) => x.n)).toEqual(Array.from({ length: 300 }, (_, i) => i + 1))
    for (const x of h.hands) {
      expect(x.revealed).toBe(!isHiddenPath(pathOf(x.a1, x.a2, x.a3)))
      expect(x.c1).not.toBe(x.c2)
    }
    expect(h.hidden).toBe(h.hands.filter((x) => !x.revealed).length)
    expect(h.hidden).toBeGreaterThan(0)
    expect(h.hidden).toBeLessThan(300)
  })

  it('observedHand cache la carte de J1 quand la main n\'est pas revelee', () => {
    const h = simulateHistory(p1, p2, 300, streamRng(3, 'history'))
    for (const x of h.hands) {
      const o = observedHand(x)
      expect(o.c1).toBe(x.revealed ? x.c1 : null)
      expect({ c2: o.c2, a1: o.a1, a2: o.a2, a3: o.a3 }).toEqual({ c2: x.c2, a1: x.a1, a2: x.a2, a3: x.a3 })
    }
  })

  it('les effectifs sont ceux des mains observees (24 motifs, somme n)', () => {
    const h = simulateHistory(p1, p2, 1000, streamRng(11, 'history'))
    expect(h.counts).toEqual(countPatterns(h.hands.map(observedHand)))
    expect(h.counts).toHaveLength(PATTERN_SLOTS)
    expect(h.counts.reduce((a, b) => a + b, 0)).toBe(1000)
  })

  it('refuse un nombre de mains qui n\'est pas un entier >= 1', () => {
    for (const n of [0, -1, 1.5, Number.NaN]) {
      expect(() => simulateHistory(p1, p2, n, streamRng(1, 'history')), String(n)).toThrow(RangeError)
    }
  })
})

describe('frequences des motifs contre l\'enumeration exacte', () => {
  it('100 000 mains : chaque motif a 4 sigma de sa probabilite exacte, aucun motif impossible tire', { timeout: 60_000 }, () => {
    const N = 100000
    const net = kuhnNetwork(RationalField, p1, p2)
    const exact = new Map<number, number>()
    for (const [a, p] of joint(net).entries()) {
      // The joint table also lists assignments outside the game tree; they all have probability zero.
      if (p.toNumber() === 0) continue
      const a3 = a.A3 === 'aucun' ? null : (a.A3 as 'suit' | 'couche')
      const path = pathOf(a.A1!, a.A2!, a3)
      const c1 = isHiddenPath(path) ? null : (a.C1 as 'V' | 'D' | 'R')
      const slot = patternIndex(a.C2 as 'V' | 'D' | 'R', path, c1)
      exact.set(slot, (exact.get(slot) ?? 0) + p.toNumber())
    }
    const history = simulateHistory(p1, p2, N, streamRng(12345, 'history'))
    const outliers: string[] = []
    let positive = 0
    for (let slot = 0; slot < PATTERN_SLOTS; slot++) {
      const p = exact.get(slot) ?? 0
      const count = history.counts[slot]!
      if (p === 0) {
        expect(count, `motif ${slot} impossible`).toBe(0)
        continue
      }
      positive += 1
      const sigma = Math.sqrt((p * (1 - p)) / N)
      if (Math.abs(count / N - p) > 4 * sigma) outliers.push(`motif ${slot} : frequence ${count / N}, exacte ${p}`)
    }
    expect(positive).toBeGreaterThan(10)
    expect(outliers).toEqual([])
  })
})
