/**
 * The three priors of module 3 (D-17), single source on the web side (the Python reference holds the same
 * values; the fixture compares them). The law that generates J1 is the `spec` prior (D-01): there is no
 * free prior (D-02). Every prior is a Beta with integer parameters >= 1, so its support is the full ]0 ; 1[
 * and no hand is ever impossible. Pure module: no clock, no random.
 */
import type { ParamName } from '../match/prepared'
import { Rational } from '../num/rational'

/** Prior ids, in the interface order: well specified, flat, over-confident and shifted. */
export const PRIOR_IDS = ['spec', 'flat', 'wrong'] as const
export type PriorId = (typeof PRIOR_IDS)[number]

/** The six parameters in the interface order: theta (bet) by card V, D, R, then phi (call) by card V, D, R. */
export const PARAM_IDS: ParamName[] = ['theta_V', 'theta_D', 'theta_R', 'phi_V', 'phi_D', 'phi_R']

export type BetaParams = { a: number; b: number }

function priorOf(params: readonly [number, number][]): Readonly<Record<ParamName, BetaParams>> {
  const out = {} as Record<ParamName, BetaParams>
  PARAM_IDS.forEach((id, i) => {
    out[id] = Object.freeze({ a: params[i][0], b: params[i][1] })
  })
  return Object.freeze(out)
}

export const PRIORS: Record<PriorId, Readonly<Record<ParamName, BetaParams>>> = Object.freeze({
  // Generation law and "well specified" prior, a + b = 4: means 1/4, 1/2, 3/4 for V, D, R.
  spec: priorOf([[1, 3], [2, 2], [3, 1], [1, 3], [2, 2], [3, 1]]),
  // Uniform on every parameter.
  flat: priorOf([[1, 1], [1, 1], [1, 1], [1, 1], [1, 1], [1, 1]]),
  // Over-confident and shifted, a + b = 20: twenty imaginary hands per parameter, "never bluffs".
  wrong: priorOf([[1, 19], [1, 19], [19, 1], [1, 19], [1, 19], [19, 1]]),
})

/** Prior mean a / (a + b), exact. */
export function priorMean(prior: PriorId, param: ParamName): Rational {
  const { a, b } = PRIORS[prior][param]
  return Rational.of(a, a + b)
}

/** Strength of a prior in imaginary hands, a + b. */
export function priorStrength(prior: PriorId, param: ParamName): number {
  const { a, b } = PRIORS[prior][param]
  return a + b
}
