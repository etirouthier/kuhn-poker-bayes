/**
 * Couche d'animation : fonction pure de (trace, etape). Squelette du cycle RED : les types du contrat sont
 * poses, le comportement ne l'est pas encore.
 */
import type { VeStepKind, VeTrace } from '../../core/bn/trace'
import type { MessageKey } from '../../i18n/fr'

export type MsgParam = string | { card: string } | { action: string }
export type Msg = { key: MessageKey; params: Record<string, MsgParam> }
export type NodeState = 'idle' | 'observed' | 'query' | 'active' | 'eliminated'
export type Frame = {
  title: Msg
  caption: Msg
  nodes: Record<string, NodeState>
  observed: Record<string, string>
  alive: string[]
  involved: string[]
  created: string[]
  kind: VeStepKind
}
export type Translate = (key: MessageKey, params?: Record<string, string>) => string

export function frameAt(trace: VeTrace, step: number): Frame {
  void trace
  void step
  const none: Msg = { key: 'app.title', params: {} }
  return { title: none, caption: none, nodes: {}, observed: {}, alive: [], involved: [], created: [], kind: 'start' }
}

export function renderMsg(msg: Msg, tr: Translate): string {
  return tr(msg.key)
}
