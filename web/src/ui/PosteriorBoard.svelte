<script lang="ts">
  /**
   * Tableau de bord du posterior (LIVE-04, D-08) : six `ParamCard`, dans l'ordre du DOM des tables (theta_V ... phi_R). A partir
   * de 960 px, deux colonnes de trois lignes remplies par colonne (les theta a gauche, les phi a droite, ecart de 32 px) ;
   * jamais trois colonnes (une carte sous 360 px rendrait le texte du SVG inferieur a 14 px) ; une colonne en dessous.
   * Les nombres viennent du store : le resultat de la main affichee.
   */
  import { PARAM_IDS } from '../core/posterior/priors'
  import { live, livePlayer, posteriorAtPosition } from '../state/live.svelte'
  import { t } from '../state/locale.svelte'
  import ParamCard from './ParamCard.svelte'

  const position = $derived(livePlayer.step)
  const result = $derived(posteriorAtPosition(position))
</script>

<section class="board" aria-labelledby="lv-board-title" aria-busy={live.busy ? 'true' : 'false'} data-testid="lv-board">
  <h3 id="lv-board-title">{t('live.board.title')}</h3>
  <div class="grid">
    {#each PARAM_IDS as param (param)}
      <ParamCard {param} {result} {position} />
    {/each}
  </div>
</section>

<style>
  .board {
    margin-top: var(--space-xl);
  }
  h3 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-xl);
  }
  /* Deux colonnes, jamais trois : theta_V, theta_D, theta_R a gauche, phi_V, phi_D, phi_R a droite (l'ordre du DOM ne change pas). */
  @media (min-width: 960px) {
    .grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      grid-template-rows: repeat(3, auto);
      grid-auto-flow: column;
    }
  }
</style>
