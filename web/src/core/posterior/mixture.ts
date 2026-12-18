/**
 * Exact posterior of J1's six parameters as a mixture of products of Betas, from the sufficient statistics
 * only (`stats.ts`): a hidden hand enters by the counts n1[c2] and n4[c2] of its type, never by a card (D-11,
 * missing at random).
 *
 * Model. A hidden hand of J2's card c2 has two candidates for J1's card, the two cards other than c2, equally
 * likely a priori. On path 1 (J1 bet, J2 folded) a candidate c contributes one "yes" of theta_c; on path 4
 * (J1 checked, J2 bet, J1 folded) one "no" of theta_c and one "no" of phi_c. Given an assignment of a
 * candidate to every hidden hand, the six parameters are independent Betas, and the weight of the assignment
 * is the product of the six Beta functions of its parameters times the number of ways to obtain it.
 *
 * Aggregation. Hands of one type are exchangeable, so an assignment is summarised by m = (m_V, m_D, m_R), the
 * number of path-1 hands given to each card, and x = (x_V, x_D, x_R) for path 4. Two assignments with the
 * same (m, x) give the same six Betas and merge into one state. The states are the product of two tables
 * (`typeTable`, one for path 1, one for path 4), so there are S1 x S4 of them and the posterior is
 * never stored component by component: two sweeps over the product accumulate, for each card, the weight
 * W_c[m_c][x_c]. The marginal of theta_c is the mixture of Beta(A + m_c, B + x_c) of weight W_c[m_c][x_c];
 * that of phi_c depends on x_c only. Pure module: no clock; the random source is the `rng` passed to `sample`.
 */
import type { Rng } from '../rng'
import type { ParamName } from '../match/prepared'
import { CARDS } from '../kuhn/network'
import { LOG_CUT } from './constants'
import { betaDraw } from './draws'
import { PosteriorError } from './error'
import { PARAM_IDS, PRIORS, type PriorId } from './priors'
import { lBeta, lf, type BetaMixture } from './special'
import type { SufficientStats } from './stats'

type Counts3 = readonly [number, number, number]

/** One table of reachable assignment states of one path: (m0, m1, m2) per state and its log multiplicity. */
export type TypeTable = {
  size: number
  m0: Int32Array
  m1: Int32Array
  m2: Int32Array
  /** log of the number of assignments (sum of product of binomials C(n_t, k_t)) that give the state. */
  lm: Float64Array
}

function logChoose(n: number, k: number): number {
  return lf(n) - lf(k) - lf(n - k)
}

/**
 * States (m0, m1, m2) reachable by distributing the hidden hands of one path, with the log of their
 * multiplicity. `n[t]` hands of J2's card t, each given to one of the two other cards: k_t of them to the
 * first candidate. The first candidates are t = 0: D (card 1), t = 1: V (card 0), t = 2: V (card 0), so
 *   m0 = k1 + k2,   m1 = k0 + (n2 - k2),   m2 = (n0 - k0) + (n1 - k1).
 * For (m0, m1) the free variable is k2 (k1 = m0 - k2, k0 = m1 - n2 + k2): the multiplicity is a log-sum-exp
 * over the k2 that keep every k_t in [0, n_t]. A state with no admissible k2 is unreachable.
 */
export function typeTable(n: Counts3): TypeTable {
  const [n0, n1, n2] = n
  const total = n0 + n1 + n2
  const m0s: number[] = []
  const m1s: number[] = []
  const lms: number[] = []
  // Only the reachable cells are visited: for each m0 the admissible m1 form the interval of `stateCountOf`, so the cost is
  // proportional to the number of states, not to total^2 (a game with one dominant hidden type stays cheap).
  for (let m0 = 0; m0 <= n1 + n2; m0++) {
    for (let m1 = Math.max(0, n2 - m0); m1 <= Math.min(n0 + n2, total - m0); m1++) {
      const lo = Math.max(0, m0 - n1, n2 - m1)
      const hi = Math.min(n2, m0, n0 + n2 - m1)
      if (lo > hi) continue
      let top = -Infinity
      for (let k2 = lo; k2 <= hi; k2++) {
        top = Math.max(top, logChoose(n0, m1 - n2 + k2) + logChoose(n1, m0 - k2) + logChoose(n2, k2))
      }
      let sum = 0
      for (let k2 = lo; k2 <= hi; k2++) {
        sum += Math.exp(logChoose(n0, m1 - n2 + k2) + logChoose(n1, m0 - k2) + logChoose(n2, k2) - top)
      }
      m0s.push(m0)
      m1s.push(m1)
      lms.push(top + Math.log(sum))
    }
  }
  const size = m0s.length
  const m0 = Int32Array.from(m0s)
  const m1 = Int32Array.from(m1s)
  const m2 = new Int32Array(size)
  for (let i = 0; i < size; i++) m2[i] = total - m0[i]! - m1[i]!
  return { size, m0, m1, m2, lm: Float64Array.from(lms) }
}

/**
 * Number of states of one table without building it: for each m0 the admissible m1 form an interval
 * [max(0, n2 - m0), min(n0 + n2, N - m0)] (the conditions on k2 reduce to it), so the count is O(N).
 */
function stateCountOf(n: Counts3): number {
  const [n0, n1, n2] = n
  const total = n0 + n1 + n2
  let count = 0
  for (let m0 = 0; m0 <= n1 + n2; m0++) {
    const lo = Math.max(0, n2 - m0)
    const hi = Math.min(n0 + n2, total - m0)
    if (hi >= lo) count += hi - lo + 1
  }
  return count
}

/** Number of aggregated states S1 x S4 of the exact posterior, computed before anything is built (T-04-08). */
export function exactStateCount(stats: Pick<SufficientStats, 'n1' | 'n4'>): number {
  return stateCountOf(stats.n1) * stateCountOf(stats.n4)
}

export type ExactPosterior = {
  /** Aggregated states S1 x S4 (before the LOG_CUT cut). */
  states: number
  /** Normalised mixture of Betas of one parameter, components in increasing (m, x) order. */
  marginal(param: ParamName): BetaMixture
  /** `n` i.i.d. draws of the six parameters from the exact mixture. */
  sample(n: number, rng: Rng): Record<ParamName, Float64Array>
}

export function buildExact(stats: SufficientStats, prior: PriorId): ExactPosterior {
  const t1 = typeTable(stats.n1)
  const t4 = typeTable(stats.n4)
  const n1Total = stats.n1[0] + stats.n1[1] + stats.n1[2]
  const n4Total = stats.n4[0] + stats.n4[1] + stats.n4[2]
  const pr = PRIORS[prior]
  // Posterior parameters of card c before the hidden hands: prior plus revealed counts.
  const thetaBase = CARDS.map((c) => ({
    a: pr[`theta_${c}`].a + stats.yes[`theta_${c}`],
    b: pr[`theta_${c}`].b + stats.no[`theta_${c}`],
  }))
  const phiBase = CARDS.map((c) => ({
    a: pr[`phi_${c}`].a + stats.yes[`phi_${c}`],
    b: pr[`phi_${c}`].b + stats.no[`phi_${c}`],
  }))
  // Range of m_c and x_c: the hands of J2's card c cannot be given to c.
  const mMax = CARDS.map((_, c) => n1Total - stats.n1[c]!)
  const xMax = CARDS.map((_, c) => n4Total - stats.n4[c]!)
  const width = xMax.map((x) => x + 1)
  // L_c[m][x]: log of the Beta functions of theta_c and phi_c (the prior's own Beta functions are a constant
  // that cancels in the normalisation, so they are left out).
  const L = CARDS.map((_, c) => {
    const table = new Float64Array((mMax[c]! + 1) * width[c]!)
    for (let m = 0; m <= mMax[c]!; m++) {
      for (let x = 0; x <= xMax[c]!; x++) {
        table[m * width[c]! + x] =
          lBeta(thetaBase[c]!.a + m, thetaBase[c]!.b + x) + lBeta(phiBase[c]!.a, phiBase[c]!.b + x)
      }
    }
    return table
  })
  const [L0, L1, L2] = L as [Float64Array, Float64Array, Float64Array]
  const [w0, w1, w2] = width as [number, number, number]

  /** Visits every state with its log weight and the flat offsets of its cells in the three W_c tables. */
  function sweep(visit: (lw: number, o0: number, o1: number, o2: number) => void): void {
    for (let i = 0; i < t1.size; i++) {
      const r0 = t1.m0[i]! * w0
      const r1 = t1.m1[i]! * w1
      const r2 = t1.m2[i]! * w2
      const base = t1.lm[i]!
      for (let j = 0; j < t4.size; j++) {
        const o0 = r0 + t4.m0[j]!
        const o1 = r1 + t4.m1[j]!
        const o2 = r2 + t4.m2[j]!
        visit(base + t4.lm[j]! + L0[o0]! + L1[o1]! + L2[o2]!, o0, o1, o2)
      }
    }
  }

  // Pass 1: the largest log weight, a shift that keeps every exp() finite.
  let top = -Infinity
  sweep((lw) => {
    if (lw > top) top = lw
  })
  // No state at all (negative or NaN counts): nothing explains the data. Never a uniform posterior instead.
  if (top === -Infinity) throw new PosteriorError('impossible', 'aucun etat atteignable pour ces effectifs')
  if (!Number.isFinite(top)) throw new PosteriorError('bug', `poids logarithmique non fini (${top})`)

  // Pass 2: accumulate the weight of each card's (m, x) cell. No component is kept.
  const W = L.map((t) => new Float64Array(t.length))
  const [W0, W1, W2] = W as [Float64Array, Float64Array, Float64Array]
  let z = 0
  sweep((lw, o0, o1, o2) => {
    const d = lw - top
    if (d < -LOG_CUT) return
    const w = Math.exp(d)
    z += w
    W0[o0]! += w
    W1[o1]! += w
    W2[o2]! += w
  })
  if (!(z > 0) || !Number.isFinite(z)) {
    throw new PosteriorError('impossible', `somme des poids nulle ou non finie (${z})`)
  }

  function marginal(param: ParamName): BetaMixture {
    const isTheta = param.startsWith('theta_')
    const c = PARAM_IDS.indexOf(param) % 3
    const wc = W[c]!
    const rows = mMax[c]! + 1
    const cols = width[c]!
    const ws: number[] = []
    const as: number[] = []
    const bs: number[] = []
    if (isTheta) {
      for (let m = 0; m < rows; m++) {
        for (let x = 0; x < cols; x++) {
          const w = wc[m * cols + x]!
          if (w <= 0) continue
          ws.push(w / z)
          as.push(thetaBase[c]!.a + m)
          bs.push(thetaBase[c]!.b + x)
        }
      }
    } else {
      for (let x = 0; x < cols; x++) {
        let w = 0
        for (let m = 0; m < rows; m++) w += wc[m * cols + x]!
        if (w <= 0) continue
        ws.push(w / z)
        as.push(phiBase[c]!.a)
        bs.push(phiBase[c]!.b + x)
      }
    }
    return { w: Float64Array.from(ws), a: Float64Array.from(as), b: Float64Array.from(bs) }
  }

  /**
   * `n` i.i.d. draws of (theta, phi) from the exact mixture. `n` uniforms are sorted (numeric comparator,
   * Pitfall 1) and a single sweep over the states with a running sum of their normalised weights gives the
   * state of each one; one Beta draw per parameter follows. The draws come out ordered by state, so they are
   * shuffled afterwards (Fisher-Yates on the same `rng`). No allocation per state.
   */
  function sample(n: number, rng: Rng): Record<ParamName, Float64Array> {
    if (!Number.isInteger(n) || n < 0) throw new RangeError(`sample: n doit etre un entier >= 0, recu ${n}`)
    const out = {} as Record<ParamName, Float64Array>
    for (const p of PARAM_IDS) out[p] = new Float64Array(n)
    const us = new Float64Array(n)
    for (let i = 0; i < n; i++) us[i] = rng.next()
    us.sort((x, y) => x - y)
    let next = 0
    // Draw of the two parameters of card c at the state whose cell of W_c is `offset` = m * width + x.
    const drawCard = (c: number, offset: number): void => {
      const m = Math.floor(offset / width[c]!)
      const x = offset - m * width[c]!
      out[PARAM_IDS[c]!]![next] = betaDraw(rng, thetaBase[c]!.a + m, thetaBase[c]!.b + x)
      out[PARAM_IDS[3 + c]!]![next] = betaDraw(rng, phiBase[c]!.a, phiBase[c]!.b + x)
    }
    const draw = (o0: number, o1: number, o2: number): void => {
      drawCard(0, o0)
      drawCard(1, o1)
      drawCard(2, o2)
      next += 1
    }
    let cum = 0
    let last0 = -1
    let last1 = -1
    let last2 = -1
    sweep((lw, o0, o1, o2) => {
      if (next >= n) return
      const d = lw - top
      if (d < -LOG_CUT) return
      cum += Math.exp(d) / z
      last0 = o0
      last1 = o1
      last2 = o2
      while (next < n && us[next]! <= cum) draw(o0, o1, o2)
    })
    // The running sum can end a few ulps below 1: the uniforms above it belong to the last state visited.
    while (next < n) draw(last0, last1, last2)
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1))
      for (const p of PARAM_IDS) {
        const arr = out[p]
        const tmp = arr[i]!
        arr[i] = arr[j]!
        arr[j] = tmp
      }
    }
    return out
  }

  return { states: t1.size * t4.size, marginal, sample }
}

/** `n` i.i.d. draws of the six parameters from the exact posterior of `stats` (action values, plan 04-07). */
export function sampleExact(stats: SufficientStats, prior: PriorId, n: number, rng: Rng): Record<ParamName, Float64Array> {
  return buildExact(stats, prior).sample(n, rng)
}
