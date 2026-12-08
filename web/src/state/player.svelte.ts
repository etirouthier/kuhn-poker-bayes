/**
 * Lecteur d'animation : l'etape courante d'une trace, bornee a [0, total - 1] (WEB-06).
 * Meme forme que scenario.svelte.ts : de l'etat de module, aucune dependance a la langue ni au DOM ; un lecteur
 * cree au niveau d'un module n'est jamais recree par la bascule de langue.
 * Ici : etape, precedent, suivant, remise a zero, saut. La lecture automatique (minuterie, vitesse) vient au
 * plan 02-04, dans ce meme module.
 */
export type Player = {
  /** Etape courante, toujours dans [0, total - 1] meme si la trace a change depuis la derniere ecriture. */
  readonly step: number
  readonly atStart: boolean
  readonly atEnd: boolean
  next(): void
  prev(): void
  reset(): void
  goto(k: number): void
}

/** `total` donne le nombre d'etapes de la trace courante ; il est relu a chaque acces. */
export function createPlayer(total: () => number): Player {
  let raw = $state(0)
  const last = (): number => Math.max(total() - 1, 0)
  const clamp = (k: number): number => Math.min(Math.max(k, 0), last())
  return {
    get step() {
      return clamp(raw)
    },
    get atStart() {
      return clamp(raw) === 0
    },
    get atEnd() {
      return clamp(raw) === last()
    },
    next() {
      raw = clamp(clamp(raw) + 1)
    },
    prev() {
      raw = clamp(clamp(raw) - 1)
    },
    reset() {
      raw = 0
    },
    goto(k: number) {
      if (!Number.isFinite(k)) return
      raw = clamp(Math.trunc(k))
    },
  }
}
