/**
 * Store du scenario : tout ce que la langue ne doit jamais modifier (D-06, Pitfall 4).
 * Ce module n'importe rien de locale.svelte.ts, et inversement.
 * Defaut : J2 tient la Dame, J1 a mise, alpha = 2/12 = 1/6 (indifference exacte), fractions.
 * Le type de a1 est l'union litterale, structurellement egale au type A1 du calculateur.
 */
import type { Card } from '../core/kuhn/network'

export const scenario = $state({
  alphaK: 2,
  display: 'fraction' as 'fraction' | 'decimal',
  c2: 'D' as Card,
  a1: 'mise' as 'mise' | 'check',
})
