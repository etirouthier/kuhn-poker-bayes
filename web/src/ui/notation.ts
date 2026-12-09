/**
 * Notation des indices : « θ_c » s'ecrit θ suivi de c en indice, « τ_1 » τ suivi de 1, « f_A3 » f suivi de A3,
 * « μ_{1→2} » μ suivi de « 1→2 ». Module pur (pas de Svelte), comme `format.ts`.
 * Un indice est « _ » suivi d'une suite de lettres et de chiffres, ou d'un groupe entre accolades.
 */

/** « _ » puis un groupe entre accolades, ou une suite de lettres et de chiffres (capturee en entier). */
const SUBSCRIPT = /(_\{[^{}]*\}|_[\p{L}\p{N}]+)/u

/** « θ_c » -> θ avec indice : les indices sont rendus en <sub>. */
export function withSubscripts(text: string): { text: string; sub: boolean }[] {
  return text
    .split(SUBSCRIPT)
    .filter((part) => part !== '')
    .map((part) => {
      if (!part.startsWith('_') || part.length < 2) return { text: part, sub: false }
      const body = part.slice(1)
      const inner = body.startsWith('{') && body.endsWith('}') ? body.slice(1, -1) : body
      return { text: inner, sub: true }
    })
}
