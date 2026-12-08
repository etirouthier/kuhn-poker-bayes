/**
 * Vitesses de lecture de l'animation (WEB-06). Seul fichier de web/src/ui/anim/ qui contient des nombres :
 * les delais entre deux etapes, en millisecondes. Ils sont un choix de conception, jamais affiches a l'ecran.
 */
export type Speed = 'slow' | 'normal' | 'fast'

/** Les trois vitesses nommees, de la plus lente a la plus rapide (ordre d'affichage des pastilles). */
export const SPEEDS: readonly Speed[] = ['slow', 'normal', 'fast']

/** Delai entre deux etapes pendant la lecture automatique. */
export const STEP_DELAY_MS: Record<Speed, number> = {
  slow: 2500,
  normal: 1500,
  fast: 750,
}
