/**
 * Injected random source. The core never owns a seed or a global generator: the caller (a test, or the
 * interface at mount) builds one and passes it down, so every draw is reproducible from its seed.
 */
export interface Rng {
  /** Uniform value in [0, 1). */
  next(): number
}

/** mulberry32 (32-bit state, `Math.imul`): small, fast, and good enough for a teaching game. */
export function mulberry32(seed: number): Rng {
  let state = seed >>> 0
  return {
    next(): number {
      state = (state + 0x6d2b79f5) >>> 0
      let z = state
      z = Math.imul(z ^ (z >>> 15), z | 1)
      z ^= z + Math.imul(z ^ (z >>> 7), z | 61)
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296
    },
  }
}

/**
 * murmur3's 32-bit finaliser: a bijection of the unsigned 32-bit integers with good avalanche, so two
 * neighbouring inputs give two unrelated outputs.
 */
export function fmix32(h: number): number {
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

/**
 * One tag per stream (ASCII of "hist", "matc", "reps", "trut", "deal", "play", "aver"). Each stream of a session is
 * read sequentially from its own generator: never one seed per deal nor per repetition (D-13), so a stream
 * does not depend on how many numbers the others have drawn.
 *
 * The streams of one seed are "distincts": their derived seeds differ, hence their sequences start at
 * different places. That is all that is promised. mulberry32 has only 32 bits of state, so two streams can
 * overlap for about 0.27 % of the seeds if one of them is read very long (03-REVIEW IN-01): accepted for the
 * deals, not for the Gibbs chains, which use sfc32 (see `drawRng`, Pitfall 4).
 */
export const STREAM_TAGS = {
  history: 0x68697374,
  match: 0x6d617463,
  reps: 0x72657073,
  truth: 0x74727574,
  deal: 0x6465616c,
  play: 0x706c6179,
  /** The average over many P1s of phase 5 ('aver'): each P1 derives its own seed from it. */
  avg: 0x61766572,
} as const
export type StreamName = keyof typeof STREAM_TAGS

/** Seed of one stream. Bijective in `seed` for a fixed tag, so seeds s and s + 1 give two distinct streams. */
export function deriveSeed(seed: number, tag: number): number {
  return fmix32((fmix32(seed >>> 0) ^ tag) >>> 0)
}

/** Generator of one named stream of a session seed. */
export function streamRng(seed: number, stream: StreamName): Rng {
  return mulberry32(deriveSeed(seed, STREAM_TAGS[stream]))
}

/**
 * Tag of the posterior draws (ASCII of "gibb"). Kept out of `STREAM_TAGS` on purpose: those draws run on
 * sfc32 through `drawRng`, so `streamRng(seed, 'gibbs')` does not exist.
 */
export const GIBBS_TAG = 0x67696262

/**
 * sfc32 (small fast counter, 128 bits of state): the generator of the posterior draws. Twelve warm-up rounds
 * hide a poorly mixed starting state; the output is a 32-bit word divided by 2^32.
 */
export function sfc32(a: number, b: number, c: number, d: number): Rng {
  a |= 0
  b |= 0
  c |= 0
  d |= 0
  const step = (): number => {
    d = (d + 1) | 0
    const t = (((a + b) | 0) + d) | 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) | 0
    c = (((c << 21) | (c >>> 11)) + t) | 0
    return t >>> 0
  }
  for (let i = 0; i < 12; i++) step()
  return { next: () => step() / 4294967296 }
}

/**
 * Generator of one lane of the posterior draws. Lanes: 0 to 3 posterior chains, 4 to 7 action-value chains,
 * 8 i.i.d. action-value draws; 16 common tie-break of the agents, 17 epsilon-greedy, 18 Thompson, 19 draws of the
 * VOI bonus (the agents of phase 5, `agents/constants.ts` `AGENT_LANES`, `index` = the hand index k: one fresh
 * stream per hand, so no agent's draws depend on another's or on a setting); 20 to 23 are reserved. For lanes 0 to 8
 * `index` is 0 (a chain seed does not depend on the hand, so the band varies smoothly); the argument stays to
 * separate other uses. The four state words come from fmix32
 * applied in a chain to `deriveSeed(seed, GIBBS_TAG)`, `lane` and `index`, so each (lane, index) pair gives
 * its own state (fmix32 is a bijection, so lane then index determine the first two words one to one).
 */
export function drawRng(seed: number, lane: number, index: number): Rng {
  const base = deriveSeed(seed, GIBBS_TAG)
  const a = fmix32((base ^ fmix32((lane + 0x7f4a7c15) >>> 0)) >>> 0)
  const b = fmix32((a ^ fmix32((index + 0x85ebca77) >>> 0)) >>> 0)
  const c = fmix32((b ^ 0x9e3779b9) >>> 0)
  const d = fmix32((c + a) >>> 0)
  return sfc32(a, b, c, d)
}

export const DEFAULT_SEED = 2026
/** Largest seed: an unsigned 32-bit integer. */
export const SEED_MAX = 4294967295

/**
 * Seed typed by the learner: exactly a decimal integer from 0 to SEED_MAX, else null (empty text, spaces,
 * sign, separator, more than 10 digits, or above SEED_MAX). Nothing is rounded or trimmed in silence.
 */
export function parseSeed(text: string): number | null {
  if (!/^\d{1,10}$/.test(text)) return null
  const value = Number(text)
  return value <= SEED_MAX ? value : null
}
