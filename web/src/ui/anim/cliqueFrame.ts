/**
 * Couche d'animation de l'arbre de cliques : fonction pure de (trace, etape), sur le patron de `frame.ts` (INF-06).
 *
 * `cliqueFrameAt` ne lit que la trace du moteur : quelle clique envoie ou absorbe, quel message circule, et si les
 * deux cliques sont coherentes. Ni store, ni DOM, ni horloge, ni langue ; aucun nombre du jeu, aucun nom de variable
 * ecrit a la main (les noms viennent de la trace). La mention « les deux cliques sont coherentes » et l'etat
 * `calibrated` des boites ne dependent que du drapeau `calibrated` de l'etape, calcule par le moteur (T-02-15) : un
 * drapeau faux n'affiche jamais la mention. Un message est une cle de dictionnaire et des parametres, traduit par
 * `renderMsg` (frame.ts) avec la traduction que l'appelant lui passe.
 */
import type { CtStep, CtStepKind, CtTrace } from '../../core/bn/trace'
import { CARDS } from '../../core/kuhn/network'
import type { MessageKey } from '../../i18n/fr'
import type { Msg, MsgParam } from './frame'

export type BoxState = 'idle' | 'send' | 'absorb' | 'calibrated'
/** Un message est au repos (pas encore envoye), en flux (envoye a cette etape) ou arrive (envoye avant). */
export type MessageState = 'idle' | 'flow' | 'done'

export type CliqueFrame = {
  title: Msg
  caption: Msg
  /** Mention ajoutee a la legende (coherence atteinte), ou null : seulement quand le moteur a etabli la coherence. */
  extra: Msg | null
  /** Etat de chaque clique, cle = numero de la clique en chaine. */
  boxes: Record<string, BoxState>
  /** Etat de chaque message, cle `${from}-${to}` lue dans les etapes `send` de la trace. */
  messages: Record<string, MessageState>
  alive: string[]
  created: string[]
  kind: CtStepKind
}

const msg = (key: MessageKey, params: Record<string, MsgParam> = {}): Msg => ({ key, params })

/** Une valeur d'evidence est une carte si elle figure parmi les cartes du jeu, sinon une action. */
const valueParam = (value: string): MsgParam =>
  (CARDS as readonly string[]).includes(value) ? { card: value } : { action: value }

/** Numero de clique d'une etape qui en nomme une ; une etape qui n'en nomme pas ici est une trace mal formee. */
function cliqueOf(id: number | null, what: string): string {
  if (id === null) throw new Error(`cliqueFrameAt: l'etape n'a pas de clique ${what}`)
  return String(id)
}

function titleOf(step: CtStep): Msg {
  switch (step.kind) {
    case 'start':
      return msg('ct.s.start.t')
    case 'send':
      return msg('ct.s.send.t', { from: cliqueOf(step.from, 'emettrice'), to: cliqueOf(step.to, 'destinataire') })
    case 'absorb':
      return msg('ct.s.absorb.t', { to: cliqueOf(step.to, 'destinataire') })
    case 'read':
      return msg('ct.s.read.t')
    case 'normalise':
      return msg('ct.s.normalise.t')
    case 'impossible':
      // Meme titre que l'elimination : « Normalisation refusee » (la phrase, elle, est propre a l'arbre).
      return msg('ve.s.impossible.t')
  }
}

function captionOf(trace: CtTrace, step: CtStep): Msg {
  switch (step.kind) {
    case 'start': {
      // Le nom du parametre est celui de la variable en minuscules (C2 -> c2), la valeur vient de la trace.
      const params: Record<string, MsgParam> = {}
      for (const [name, value] of Object.entries(trace.evidence)) params[name.toLowerCase()] = valueParam(value)
      return msg('ct.s.start.c', params)
    }
    case 'send':
      return msg('ct.s.send.c', {
        from: cliqueOf(step.from, 'emettrice'),
        to: cliqueOf(step.to, 'destinataire'),
        drop: step.drop.join(', '),
      })
    case 'absorb':
      return msg('ct.s.absorb.c', { to: cliqueOf(step.to, 'destinataire') })
    case 'read':
      return msg('ct.s.read.c')
    case 'normalise':
      return msg('ct.s.normalise.c')
    case 'impossible':
      return msg('ct.s.impossible.c')
  }
}

export function cliqueFrameAt(trace: CtTrace, step: number): CliqueFrame {
  const { steps } = trace
  if (!Number.isInteger(step) || step < 0 || step >= steps.length) {
    throw new RangeError(`cliqueFrameAt: etape ${step} hors de la trace (0 a ${steps.length - 1})`)
  }
  const current = steps[step]!

  // Coherence : seul le drapeau de l'etape, pose par le moteur, decide (T-02-15).
  const calibrated = current.calibrated
  const boxes: Record<string, BoxState> = {}
  for (const clique of trace.cliques) {
    const id = String(clique.id)
    if (calibrated) boxes[id] = 'calibrated'
    else if (current.kind === 'send' && current.from === clique.id) boxes[id] = 'send'
    else if (current.kind === 'absorb' && current.to === clique.id) boxes[id] = 'absorb'
    else boxes[id] = 'idle'
  }

  // Un message existe pour chaque etape `send` de la trace : en flux a son etape, arrive apres, au repos avant.
  const messages: Record<string, MessageState> = {}
  steps.forEach((s, k) => {
    if (s.kind !== 'send') return
    messages[`${cliqueOf(s.from, 'emettrice')}-${cliqueOf(s.to, 'destinataire')}`] = k === step ? 'flow' : k < step ? 'done' : 'idle'
  })

  return {
    title: titleOf(current),
    caption: captionOf(trace, current),
    extra: calibrated ? msg('ct.s.calibrated') : null,
    boxes,
    messages,
    alive: [...current.alive],
    created: [...current.created],
    kind: current.kind,
  }
}
