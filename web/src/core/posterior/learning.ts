/**
 * Learning indicator of module 3 (LIVE-10, D-16, D-21): for each parameter, whether the hands of the stage on
 * display feed it. Read from the pattern counts only, so a hidden card is never looked at, and computed on the
 * strategy that was actually played, never fixed in advance (not even under Nash). Pure module.
 */
import type { PatternCounts } from '../learn/patterns'
import type { ParamName } from '../match/prepared'

export type LearnState = {
  state: 'always' | 'fed' | 'pending' | 'unfed'
  shown: number
  hidden: number
  occasions: number
}

export function learningStates(_counts: PatternCounts): Record<ParamName, LearnState> {
  throw new Error('learningStates: pas encore implemente')
}
