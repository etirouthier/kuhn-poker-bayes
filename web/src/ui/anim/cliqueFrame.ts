/** Stub du RED : l'implementation arrive au commit suivant. */
import type { CtTrace } from '../../core/bn/trace'
import type { Msg } from './frame'

export type CliqueFrame = { title: Msg }

export function cliqueFrameAt(_trace: CtTrace, _step: number): CliqueFrame {
  throw new Error('cliqueFrameAt: pas encore implemente')
}
