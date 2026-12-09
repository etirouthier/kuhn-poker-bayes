/**
 * Couche d'animation : fonction pure de (trace, etape) (decision « Couche d'animation », 02-UI-SPEC).
 *
 * `frameAt` ne lit que la trace du moteur et PARENTS : etat de chaque noeud, titre et phrase de l'etape.
 * Ni store, ni DOM, ni horloge, ni langue ; aucun nombre du jeu, aucun nom de variable ecrit a la main
 * (les noms viennent de PARENTS et de la trace). Un message est une cle de dictionnaire et des parametres :
 * `renderMsg` les traduit avec la traduction que l'appelant lui passe, ce qui garde le module pur.
 */
import type { VeStep, VeStepKind, VeTrace } from '../../core/bn/trace'
import { CARDS, PARENTS } from '../../core/kuhn/network'
import type { MessageKey } from '../../i18n/fr'

/** Parametre de message : une chaine telle quelle, une carte ou une action a traduire. */
export type MsgParam = string | { card: string } | { action: string }
export type Msg = { key: MessageKey; params: Record<string, MsgParam> }
export type NodeState = 'idle' | 'observed' | 'query' | 'active' | 'eliminated'
/** Etat d'un arc : au repos, implique dans le calcul de l'etape, ou parcouru par un flux de probabilite. */
export type ArcState = 'idle' | 'involved' | 'flow'
/** Sens d'un flux par rapport a la fleche du reseau : avec elle (forward) ou a contre-sens (backward). */
export type FlowDir = 'forward' | 'backward'

export type Frame = {
  title: Msg
  caption: Msg
  /** Etat de chaque variable du reseau. */
  nodes: Record<string, NodeState>
  /** Etat de chaque arc de PARENTS, cle `${parent}-${child}`. */
  arcs: Record<string, ArcState>
  /** Sens du flux des seuls arcs en flux (pas de champ de lien : l'elimination n'en cree aucun dans ce reseau). */
  flows: Record<string, FlowDir>
  /** Variables observees a cette etape, avec leur valeur (vide avant l'etape d'evidence). */
  observed: Record<string, string>
  alive: string[]
  involved: string[]
  created: string[]
  kind: VeStepKind
}

export type Translate = (key: MessageKey, params?: Record<string, string>) => string

const VARIABLES: readonly string[] = Object.keys(PARENTS)
/** Un arc par couple (parent, enfant) de PARENTS. */
const EDGES: readonly { parent: string; child: string }[] = VARIABLES.flatMap((child) =>
  (PARENTS[child as keyof typeof PARENTS] as readonly string[]).map((parent) => ({ parent, child })),
)

const msg = (key: MessageKey, params: Record<string, MsgParam> = {}): Msg => ({ key, params })

/** Une valeur d'evidence est une carte si elle figure parmi les cartes du jeu, sinon une action. */
const valueParam = (value: string): MsgParam =>
  (CARDS as readonly string[]).includes(value) ? { card: value } : { action: value }

function factorOf(trace: VeTrace, id: string | undefined): { name: string; scope: string } {
  const factor = id === undefined ? undefined : trace.factors[id]
  if (factor === undefined) throw new Error(`frameAt: facteur absent de la trace : ${String(id)}`)
  return { name: factor.name, scope: factor.vars.map((v) => v.name).join(', ') }
}

function titleOf(step: VeStep): Msg {
  const v = step.focus ?? ''
  switch (step.kind) {
    case 'start':
      return msg('ve.s.start.t')
    case 'evidence':
      return msg('ve.s.evidence.t')
    case 'gather':
      return msg('ve.s.gather.t', { v })
    case 'sum':
      return msg('ve.s.sum.t', { v })
    case 'combine':
      return msg('ve.s.combine.t')
    case 'normalise':
      return msg('ve.s.normalise.t')
    case 'impossible':
      return msg('ve.s.impossible.t')
  }
}

function captionOf(trace: VeTrace, step: VeStep): Msg {
  const v = step.focus ?? ''
  switch (step.kind) {
    case 'start':
      return msg('ve.s.start.c')
    case 'evidence': {
      // Le nom du parametre est celui de la variable en minuscules (C2 -> c2), la valeur vient de la trace.
      const params: Record<string, MsgParam> = {}
      for (const [name, value] of Object.entries(trace.evidence)) params[name.toLowerCase()] = valueParam(value)
      return msg('ve.s.evidence.c', params)
    }
    case 'gather': {
      if (step.single) return msg('ve.s.gather.one', { v, ...factorOf(trace, step.involved[0]) })
      return msg('ve.s.gather.c', { v, count: String(step.involved.length), ...factorOf(trace, step.created[0]) })
    }
    case 'sum':
      return msg('ve.s.sum.c', { v, ...factorOf(trace, step.created[0]) })
    case 'combine':
      return msg('ve.s.combine.c')
    case 'normalise':
      return msg('ve.s.normalise.c')
    case 'impossible':
      return msg('ve.s.impossible.c')
  }
}

/** Variables de la portee des facteurs `ids`, lues dans la trace. */
function scopeOf(trace: VeTrace, ids: readonly string[]): Set<string> {
  const scope = new Set<string>()
  for (const id of ids) {
    const factor = trace.factors[id]
    if (factor === undefined) throw new Error(`frameAt: facteur absent de la trace : ${id}`)
    for (const v of factor.vars) scope.add(v.name)
  }
  return scope
}

/**
 * Arcs de l'etape et sens des flux. A `gather` de v : un arc incident a v dont l'autre extremite est dans la portee du
 * produit (le facteur cree, ou l'unique facteur reuni quand `single`) est implique. A `sum` de v : un arc incident a v
 * dont l'autre extremite est dans la portee du facteur cree est en flux, `forward` si v est le parent, `backward` si v
 * est l'enfant. Partout ailleurs, au repos : la figure ne dessine pas un flux que le calcul n'a pas.
 */
function arcsAt(trace: VeTrace, step: VeStep): { arcs: Record<string, ArcState>; flows: Record<string, FlowDir> } {
  const arcs: Record<string, ArcState> = {}
  const flows: Record<string, FlowDir> = {}
  const focus = step.focus
  const scope =
    focus === null
      ? null
      : step.kind === 'gather'
        ? scopeOf(trace, step.single ? step.involved : step.created)
        : step.kind === 'sum'
          ? scopeOf(trace, step.created)
          : null
  for (const { parent, child } of EDGES) {
    const edge = `${parent}-${child}`
    arcs[edge] = 'idle'
    if (focus === null || scope === null) continue
    const other = parent === focus ? child : child === focus ? parent : null
    if (other === null || !scope.has(other)) continue
    if (step.kind === 'gather') {
      arcs[edge] = 'involved'
    } else {
      arcs[edge] = 'flow'
      flows[edge] = parent === focus ? 'forward' : 'backward'
    }
  }
  return { arcs, flows }
}

export function frameAt(trace: VeTrace, step: number): Frame {
  const { steps } = trace
  if (!Number.isInteger(step) || step < 0 || step >= steps.length) {
    throw new RangeError(`frameAt: etape ${step} hors de la trace (0 a ${steps.length - 1})`)
  }
  const current = steps[step]!
  const evidenceAt = steps.findIndex((s) => s.kind === 'evidence')
  const observed: Record<string, string> = evidenceAt >= 0 && step >= evidenceAt ? { ...trace.evidence } : {}
  // Une variable est eliminee des que son etape `sum` est derriere nous ; pendant gather et sum, elle est en cours.
  const summed = new Set(steps.slice(0, step).filter((s) => s.kind === 'sum').map((s) => s.focus))
  const working = current.kind === 'gather' || current.kind === 'sum' ? current.focus : null

  const nodes: Record<string, NodeState> = {}
  for (const name of VARIABLES) {
    if (name in observed) nodes[name] = 'observed'
    else if (name === trace.query) nodes[name] = 'query'
    else if (name === working) nodes[name] = 'active'
    else if (summed.has(name)) nodes[name] = 'eliminated'
    else nodes[name] = 'idle'
  }

  return {
    title: titleOf(current),
    caption: captionOf(trace, current),
    nodes,
    ...arcsAt(trace, current),
    observed,
    alive: [...current.alive],
    involved: [...current.involved],
    created: [...current.created],
    kind: current.kind,
  }
}

/** Traduit un message : une carte passe par `card.X.name`, une action par `action.X`, une chaine reste telle quelle. */
export function renderMsg(message: Msg, tr: Translate): string {
  const params: Record<string, string> = {}
  for (const [name, p] of Object.entries(message.params)) {
    if (typeof p === 'string') params[name] = p
    else if ('card' in p) params[name] = tr(`card.${p.card}.name` as MessageKey)
    else params[name] = tr(`action.${p.action}` as MessageKey)
  }
  return tr(message.key, params)
}
