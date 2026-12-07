/** RED stub: replaced in the GREEN commit. */
export interface Rng {
  next(): number
}

export function mulberry32(_seed: number): Rng {
  throw new Error('mulberry32: not implemented')
}
