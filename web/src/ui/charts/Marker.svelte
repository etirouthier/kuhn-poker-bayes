<script lang="ts">
  /**
   * Marque de serie d'un graphique SVG (UI-SPEC « Graphiques ») : la forme porte le sens, jamais la teinte.
   * Losange et disque pleins `--text`, carre creux (contour 2 px `--text-muted`), triangle plein `--text-muted`.
   * `size` est le diametre ou le cote en unites du viewBox (8 = `--chart-marker`, que la legende HTML lit en CSS) ;
   * `opacity` sert aux nuages de points (lecture de la densite). Aucune couleur d'accent : l'accent marque
   * l'iteration affichee, pas une serie. Decorative : `aria-hidden`, le sens est dans la table associee.
   */
  type Props = {
    shape: 'diamond' | 'square' | 'disc' | 'triangle'
    x: number
    y: number
    size?: number
    opacity?: number
  }
  let { shape, x, y, size = 8, opacity = 1 }: Props = $props()

  const half = $derived(size / 2)
  // Le losange est plus grand que le carre de meme `size` : sa demi-diagonale est 0,7 fois la taille (meme masse visuelle).
  const diamond = $derived(`${x},${y - size * 0.7} ${x + size * 0.7},${y} ${x},${y + size * 0.7} ${x - size * 0.7},${y}`)
  const triangle = $derived(`${x},${y - half * 1.15} ${x + half * 1.15},${y + half} ${x - half * 1.15},${y + half}`)
</script>

<g data-shape={shape} aria-hidden="true" {opacity}>
  {#if shape === 'diamond'}
    <polygon points={diamond} class="solid" />
  {:else if shape === 'square'}
    <!-- Creux : le contour de 2 px est rentre d'un pixel pour que la marque garde `size` hors tout. -->
    <rect x={x - half + 1} y={y - half + 1} width={size - 2} height={size - 2} class="hollow" />
  {:else if shape === 'disc'}
    <circle cx={x} cy={y} r={half} class="solid" />
  {:else}
    <polygon points={triangle} class="muted" />
  {/if}
</g>

<style>
  .solid {
    fill: var(--text);
  }
  .hollow {
    fill: none;
    stroke: var(--text-muted);
    stroke-width: 2;
  }
  .muted {
    fill: var(--text-muted);
  }
</style>
