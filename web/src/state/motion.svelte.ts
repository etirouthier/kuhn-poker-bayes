/**
 * Preference de mouvement (WEB-08). Store mince, comme locale.svelte.ts : la preference systeme « reduire les
 * animations » est lue par `prefersReducedMotion` de svelte/motion, reactif, qui vaut false sans `window`
 * (rendu serveur, environnement node de Vitest). Aucun code matchMedia ici.
 */
import { prefersReducedMotion } from 'svelte/motion'

export type MotionMode = 'full' | 'reduced'

/** 'reduced' quand le systeme demande de reduire les animations, 'full' sinon. */
export function motionMode(): MotionMode {
  return prefersReducedMotion.current ? 'reduced' : 'full'
}
