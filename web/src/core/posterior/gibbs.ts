/**
 * Gibbs sampler of the online posterior, used beyond `EXACT_BUDGET` aggregated states (D-07, LIVE-04).
 *
 * It runs on the sufficient statistics of `stats.ts`, never on the hands: the hidden hands of one type are
 * exchangeable, so one sweep draws, for each type t and each of its two candidate cards (u, v), a single
 * Binomial (the number of hands of that type given to u) instead of n_t Bernoulli draws, then the six Beta
 * conditionals of the parameters. The cost of a sweep therefore depends little on the length of the game (D-19).
 * Binomials are drawn by Knuth's Beta splitting (`binomialDraw`), not by counting.
 *
 * Rao-Blackwell. The numbers shown (mean, bounds, width) never come from the raw draws: each retained sweep
 * keeps its assignment counts (m_c, x_c), and the marginal of a parameter is the empirical mixture of the Beta
 * conditionals given those counts, theta_c ~ Beta(A + m_c, B + x_c) and phi_c ~ Beta(A', B' + x_c), the same
 * form as the exact mixture of `mixture.ts` with empirical weights (Pitfall 7: one source per number). The raw
 * draws only feed the R-hat diagnostic and the drawing of the density.
 *
 * Chains. Each chain c reads its own sfc32 generator `drawRng(seed, lane0 + c, 0)`: the seed of a chain never
 * depends on the number of hands, so the same stream is replayed from one hand to the next and the band of a
 * parameter varies smoothly (Pattern 4); the 32-bit generator of the deals is not used here (too little state, Pitfall 4). A chain
 * starts from a uniform draw on [0, 1] for each parameter, over-dispersed as R-hat requires.
 *
 * A non-finite or null total in a split probability, or a non-finite parameter, is a bug of the engine and
 * raises `PosteriorError('bug')`: a NaN is never turned into a 0 (Pitfall 9). Pure module: no clock, no
 * ambient random source.
 */
import { CARDS } from '../kuhn/network'
import type { ParamName } from '../match/prepared'
import { drawRng, type Rng } from '../rng'
import { GIBBS_BURN, GIBBS_CHAINS, GIBBS_ITERS } from './constants'
import { betaDraw, binomialDraw } from './draws'
import { PosteriorError } from './error'
import { PARAM_IDS, PRIORS, type PriorId } from './priors'
import type { BetaMixture } from './special'
import type { SufficientStats } from './stats'

/** Candidates (u, v) for J1's card when J2 holds the card c2: the two cards other than c2, in CARDS order. */
const CAND: readonly (readonly [number, number])[] = [
  [1, 2],
  [0, 2],
  [0, 1],
]

/** Posterior parameters of each card before the hidden hands: prior plus revealed counts, plus the hidden counts. */
export type GibbsModel = {
  n1: readonly [number, number, number]
  n4: readonly [number, number, number]
  thA: number[]
  thB: number[]
  phA: number[]
  phB: number[]
}

/** State of one chain: current parameters and the assignment counts drawn at the last sweep. */
export type GibbsState = {
  th: number[]
  ph: number[]
  m: number[]
  x: number[]
}

export function buildModel(stats: SufficientStats, prior: PriorId): GibbsModel {
  const pr = PRIORS[prior]
  return {
    n1: stats.n1,
    n4: stats.n4,
    thA: CARDS.map((c) => pr[`theta_${c}`].a + stats.yes[`theta_${c}`]),
    thB: CARDS.map((c) => pr[`theta_${c}`].b + stats.no[`theta_${c}`]),
    phA: CARDS.map((c) => pr[`phi_${c}`].a + stats.yes[`phi_${c}`]),
    phB: CARDS.map((c) => pr[`phi_${c}`].b + stats.no[`phi_${c}`]),
  }
}

/**
 * Probability that a hand goes to the candidate u rather than v, from the two unnormalised weights. A weight
 * that is negative or not finite, or a total that is not finite and positive, raises `PosteriorError('bug')`
 * (Pitfall 9): there is no value to substitute.
 */
export function splitProb(lu: number, lv: number): number {
  const total = lu + lv
  if (!(lu >= 0) || !(lv >= 0) || !Number.isFinite(total) || !(total > 0)) {
    throw new PosteriorError('bug', `probabilite de repartition invalide (poids ${lu} et ${lv})`)
  }
  return lu / total
}

/** Beta draw of a conditional; a non-finite result is a bug, never a value. */
function drawParam(rng: Rng, a: number, b: number): number {
  const v = betaDraw(rng, a, b)
  if (!Number.isFinite(v)) throw new PosteriorError('bug', `tirage Beta(${a}, ${b}) non fini`)
  return v
}

/** One sweep: assignment counts of the hidden hands, then the six Beta conditionals. Updates `st` in place. */
export function sweep(model: GibbsModel, st: GibbsState, rng: Rng): void {
  const { th, ph, m, x } = st
  m.fill(0)
  x.fill(0)
  for (let c2 = 0; c2 < 3; c2++) {
    const [u, v] = CAND[c2]!
    const k1 = model.n1[c2]!
    if (k1 > 0) {
      const k = binomialDraw(rng, k1, splitProb(th[u]!, th[v]!))
      m[u]! += k
      m[v]! += k1 - k
    }
    const k4 = model.n4[c2]!
    if (k4 > 0) {
      const lu = (1 - th[u]!) * (1 - ph[u]!)
      const lv = (1 - th[v]!) * (1 - ph[v]!)
      const k = binomialDraw(rng, k4, splitProb(lu, lv))
      x[u]! += k
      x[v]! += k4 - k
    }
  }
  for (let c = 0; c < 3; c++) {
    th[c] = drawParam(rng, model.thA[c]! + m[c]!, model.thB[c]! + x[c]!)
    ph[c] = drawParam(rng, model.phA[c]!, model.phB[c]! + x[c]!)
  }
}

/**
 * Mixture of the Beta conditionals of one parameter over the retained assignment counts: theta_c reads
 * (m_c, x_c), phi_c reads x_c alone. Identical states are merged with their frequency as weight, components
 * in increasing (m, x) order so that the result does not depend on the order of the sweeps.
 */
export function rbMixture(
  model: GibbsModel,
  param: ParamName,
  ms: Int32Array,
  xs: Int32Array,
): BetaMixture {
  const isTheta = param.startsWith('theta_')
  const c = PARAM_IDS.indexOf(param) % 3
  const stride = model.n4[0] + model.n4[1] + model.n4[2] + 1
  const counts = new Map<number, number>()
  for (let i = 0; i < xs.length; i++) {
    const key = (isTheta ? ms[i]! : 0) * stride + xs[i]!
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const keys = [...counts.keys()].sort((p, q) => p - q)
  const total = xs.length
  const w = new Float64Array(keys.length)
  const a = new Float64Array(keys.length)
  const b = new Float64Array(keys.length)
  keys.forEach((key, i) => {
    const m = Math.floor(key / stride)
    const x = key - m * stride
    w[i] = counts.get(key)! / total
    a[i] = isTheta ? model.thA[c]! + m : model.phA[c]!
    b[i] = (isTheta ? model.thB[c]! : model.phB[c]!) + x
  })
  return { w, a, b }
}

/** Split R-hat of a set of chains: stub of the tracer, implemented with the diagnostic. */
export function splitRhat(_chains: Float64Array[]): number {
  throw new PosteriorError('bug', 'splitRhat: pas encore implemente')
}

export type GibbsOptions = {
  chains?: number
  iters?: number
  burn?: number
  /** First lane of the chains (0 for the posterior, 4 for the action value, 04-07). */
  lane0?: number
}

export type GibbsPosterior = {
  chains: number
  iters: number
  burn: number
  /** Rao-Blackwell mixture of one parameter: the source of every displayed number. */
  marginal(param: ParamName): BetaMixture
  /** Split R-hat of each parameter, computed on first access. */
  readonly rhat: Record<ParamName, number>
  /** Raw draws kept after the warm-up, all chains concatenated: for the diagnostic and the drawing only. */
  draws: Record<ParamName, Float64Array>
  /** The same draws, one array per chain (to check that no chain is stuck). */
  chainDraws: Record<ParamName, Float64Array[]>
  /** Histogram of the raw draws, HIST_BINS bins of width 1/40 on [0, 1]; a drawing, never a number source. */
  histogram(param: ParamName): { xs: Float64Array; ys: Float64Array }
}

/** Largest R-hat of the six parameters. */
export function maxRhat(rhat: Record<ParamName, number>): number {
  let max = -Infinity
  for (const p of PARAM_IDS) max = Math.max(max, rhat[p])
  return max
}

export function gibbsPosterior(
  stats: SufficientStats,
  prior: PriorId,
  seed: number,
  opts: GibbsOptions = {},
): GibbsPosterior {
  const chains = opts.chains ?? GIBBS_CHAINS
  const iters = opts.iters ?? GIBBS_ITERS
  const burn = opts.burn ?? GIBBS_BURN
  const lane0 = opts.lane0 ?? 0
  if (!Number.isInteger(chains) || chains < 1) throw new RangeError(`gibbsPosterior: chains >= 1 attendu, recu ${chains}`)
  if (!Number.isInteger(burn) || burn < 0) throw new RangeError(`gibbsPosterior: burn >= 0 attendu, recu ${burn}`)
  if (!Number.isInteger(iters) || iters - burn < 4) {
    throw new RangeError(`gibbsPosterior: iters - burn >= 4 attendu, recu ${iters} et ${burn}`)
  }
  const model = buildModel(stats, prior)
  const kept = iters - burn
  const chainDraws = {} as Record<ParamName, Float64Array[]>
  for (const p of PARAM_IDS) chainDraws[p] = []
  // Retained assignment counts of the three cards, all chains: the Rao-Blackwell states.
  const ms = [0, 1, 2].map(() => new Int32Array(chains * kept))
  const xs = [0, 1, 2].map(() => new Int32Array(chains * kept))
  try {
    for (let ch = 0; ch < chains; ch++) {
      const rng = drawRng(seed, lane0 + ch, 0)
      const st: GibbsState = {
        th: [rng.next(), rng.next(), rng.next()],
        ph: [rng.next(), rng.next(), rng.next()],
        m: [0, 0, 0],
        x: [0, 0, 0],
      }
      const out = PARAM_IDS.map(() => new Float64Array(kept))
      for (let it = 0; it < iters; it++) {
        sweep(model, st, rng)
        if (it < burn) continue
        const at = it - burn
        for (let c = 0; c < 3; c++) {
          ms[c]![ch * kept + at] = st.m[c]!
          xs[c]![ch * kept + at] = st.x[c]!
          out[c]![at] = st.th[c]!
          out[3 + c]![at] = st.ph[c]!
        }
      }
      PARAM_IDS.forEach((p, i) => chainDraws[p].push(out[i]!))
    }
  } catch (e) {
    // Any numerical failure of a draw (a Gamma sum that vanishes, ...) is a bug of the engine, typed as such.
    if (e instanceof PosteriorError) throw e
    if (e instanceof Error) throw new PosteriorError('bug', e.message)
    throw e
  }
  const draws = {} as Record<ParamName, Float64Array>
  for (const p of PARAM_IDS) {
    const all = new Float64Array(chains * kept)
    chainDraws[p].forEach((arr, ch) => all.set(arr, ch * kept))
    draws[p] = all
  }
  const cache = new Map<ParamName, BetaMixture>()
  let rhatCache: Record<ParamName, number> | null = null
  return {
    chains,
    iters,
    burn,
    marginal(param) {
      let m = cache.get(param)
      if (m === undefined) {
        const c = PARAM_IDS.indexOf(param) % 3
        m = rbMixture(model, param, ms[c]!, xs[c]!)
        cache.set(param, m)
      }
      return m
    },
    get rhat() {
      if (rhatCache === null) {
        const r = {} as Record<ParamName, number>
        for (const p of PARAM_IDS) r[p] = splitRhat(chainDraws[p])
        rhatCache = r
      }
      return rhatCache
    },
    draws,
    chainDraws,
    histogram() {
      throw new PosteriorError('bug', 'histogram: pas encore implemente')
    },
  }
}
