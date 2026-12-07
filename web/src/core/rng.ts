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
