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
 * One tag per stream (ASCII of "hist", "matc", "reps"). Each stream of a session is read sequentially from
 * its own generator: never one seed per deal nor per repetition (D-13), so a stream does not depend on how
 * many numbers the others have drawn.
 */
export const STREAM_TAGS = { history: 0x68697374, match: 0x6d617463, reps: 0x72657073 } as const
export type StreamName = keyof typeof STREAM_TAGS

/** Seed of one stream. Bijective in `seed` for a fixed tag, so seeds s and s + 1 give two distinct streams. */
export function deriveSeed(seed: number, tag: number): number {
  return fmix32((fmix32(seed >>> 0) ^ tag) >>> 0)
}

/** Generator of one named stream of a session seed. */
export function streamRng(seed: number, stream: StreamName): Rng {
  return mulberry32(deriveSeed(seed, STREAM_TAGS[stream]))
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
