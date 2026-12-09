/**
 * Notation des indices : « θ_c » s'ecrit θ suivi de c en indice. Module pur (pas de Svelte), comme `format.ts`.
 * Cette premiere version est la fonction de la phase 1, deplacee telle quelle depuis NetworkFigure.svelte.
 */

/** « θ_c » -> θ avec indice : les indices sont rendus en <sub>. */
export function withSubscripts(text: string): { text: string; sub: boolean }[] {
  return text
    .split(/(_[A-Za-z])/)
    .filter((part) => part !== '')
    .map((part) => (/^_[A-Za-z]$/.test(part) ? { text: part.slice(1), sub: true } : { text: part, sub: false }))
}
