/**
 * Typed failure of the online posterior. Kept in its own module so that `mixture.ts` and `posterior.ts` (and
 * the Gibbs sampler of plan 04-05) can all throw it without importing each other. Pure module.
 *
 * - `impossible`: the observed hands have zero total weight under the model. Never replaced by a uniform
 *   posterior or any other value: that would hide a model that cannot explain the data.
 * - `bug`: a numerical invariant broke (a NaN, a non-finite sum). The store shows `live.err.compute`.
 * - `budget`: the exact mixture would exceed `EXACT_BUDGET` states; the caller must use another method.
 */
export type PosteriorErrorKind = 'impossible' | 'bug' | 'budget'

export class PosteriorError extends Error {
  readonly kind: PosteriorErrorKind

  constructor(kind: PosteriorErrorKind, message: string) {
    super(message)
    this.name = 'PosteriorError'
    this.kind = kind
  }
}
