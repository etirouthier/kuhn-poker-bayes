/**
 * Decalage vertical des points d'un nuage (RepetitionPlot) : fonction pure de l'indice de repetition, jamais tiree au
 * hasard. Deux ouvertures de la page donnent la meme image (T-03-36) ; le generateur aleatoire du navigateur n'est
 * jamais lu ici. Suite a faible discrepance : partie fractionnaire de i x phi (phi = nombre d'or conjugue), qui repartit
 * les points de facon reguliere dans [0, 1) quel que soit le nombre de points deja poses.
 */
const GOLDEN_CONJUGATE = 0.6180339887498949

/** Partie fractionnaire de `i` x 0,618... : dans [0, 1), la meme valeur pour le meme indice. */
export function jitter(i: number): number {
  const x = i * GOLDEN_CONJUGATE
  return x - Math.floor(x)
}
