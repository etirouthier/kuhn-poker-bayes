/**
 * Fast sampler of pattern counts for the repetitions (EST-06).
 *
 * A history only matters through its pattern counts, and a hand falls in a pattern with a fixed probability:
 * the sum of the joint law over the cells that J2 observes as that pattern. That law is computed once per
 * network, exactly (Rational: the joint law of the network, each cell mapped to its pattern with the same
 * `pathOf`, `resolve` and `patternIndex` as `sampleCounts`), then turned into a Vose alias table, so a hand
 * costs ONE uniform draw and two array reads instead of five draws and string-keyed lookups.
 *
 * The counts have the same distribution as those of `sampleCounts` (the multinomial of n draws), but the
 * generator is consumed differently: one number per hand. `simulateHistory` is unchanged, since the history
 * browser needs real hands; the repetitions read their own stream and never need to match it.
 *
 * Pure module: no browser access, no clock, no global random source.
 */
import type { Rational } from '../num/rational'
import type { Rng } from '../rng'
import { joint, type Card, type KuhnNetwork } from '../kuhn/network'
import type { A1 } from '../kuhn/calculator'
import type { A2, A3 } from '../kuhn/payoff'
import { resolve } from '../kuhn/sample'
import { PATTERN_SLOTS, pathOf, patternIndex, type PatternCounts } from './patterns'

/**
 * Exact probability of each pattern slot (`PATTERN_SLOTS` Rationals, indexed by `patternIndex`; unreachable
 * slots are zero). They sum to exactly 1 when the network is a proper joint law.
 */
export function patternProbabilities(net: KuhnNetwork<Rational>): Rational[] {
  const { field } = net
  const probs = new Array<Rational>(PATTERN_SLOTS).fill(field.zero)
  for (const [cell, p] of joint(net).entries()) {
    if (field.isZero(p)) continue
    const c1 = cell.C1 as Card
    const c2 = cell.C2 as Card
    const a1 = cell.A1 as A1
    const a2 = cell.A2 as A2
    const a3 = cell.A3 as A3
    const { revealedC1 } = resolve(c1, c2, a1, a2, a3)
    const slot = patternIndex(c2, pathOf(a1, a2, a3 === 'aucun' ? null : a3), revealedC1)
    probs[slot] = field.add(probs[slot]!, p)
  }
  return probs
}

/** Vose alias table over the slots of positive probability only: a zero-probability slot is never drawn. */
type Alias = { slots: number[]; prob: number[]; alias: number[] }

function buildAlias(probs: readonly Rational[]): Alias {
  const slots: number[] = []
  const weights: number[] = []
  probs.forEach((p, slot) => {
    if (!p.isZero()) {
      slots.push(slot)
      weights.push(p.toNumber())
    }
  })
  const k = slots.length
  if (k === 0) throw new Error('patternSampler: aucun motif de probabilite positive')
  const total = weights.reduce((a, b) => a + b, 0)
  const scaled = weights.map((w) => (w * k) / total)
  const prob = new Array<number>(k).fill(1)
  const alias = Array.from({ length: k }, (_, i) => i)
  const small: number[] = []
  const large: number[] = []
  scaled.forEach((s, i) => (s < 1 ? small : large).push(i))
  while (small.length > 0 && large.length > 0) {
    const s = small.pop()!
    const l = large.pop()!
    prob[s] = scaled[s]!
    alias[s] = l
    scaled[l] = scaled[l]! + scaled[s]! - 1
    ;(scaled[l]! < 1 ? small : large).push(l)
  }
  // What is left (float rounding) keeps its own column whole: prob 1, alias itself, never another slot.
  return { slots, prob, alias }
}

/** Memo of the alias tables: derived data only, keyed by the immutable network object. */
const ALIASES = new WeakMap<KuhnNetwork<Rational>, Alias>()

function aliasOf(net: KuhnNetwork<Rational>): Alias {
  let t = ALIASES.get(net)
  if (t === undefined) {
    t = buildAlias(patternProbabilities(net))
    ALIASES.set(net, t)
  }
  return t
}

/**
 * Pattern counts of `n` hands (an integer >= 1): each hand is one draw of a pattern from its exact law, with a
 * single uniform number from `rng`. Same distribution as `sampleCounts`, several times faster.
 */
export function samplePatternCounts(net: KuhnNetwork<Rational>, n: number, rng: Rng): PatternCounts {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`n doit etre un entier >= 1, recu ${n}`)
  const { slots, prob, alias } = aliasOf(net)
  const k = slots.length
  const counts = new Array<number>(PATTERN_SLOTS).fill(0)
  for (let i = 0; i < n; i++) {
    const x = rng.next() * k
    const col = Math.min(Math.floor(x), k - 1)
    const pick = x - col < prob[col]! ? col : alias[col]!
    counts[slots[pick]!]! += 1
  }
  return counts
}
