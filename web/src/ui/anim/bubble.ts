import type { ShelfTrace } from '../../core/bn/trace'

export function bubbleAfterStep(trace: ShelfTrace, step: number, open: string | null): { open: string | null; gone: boolean } {
  void trace
  void step
  return { open, gone: false }
}
