<script lang="ts">
  /**
   * Rendu d'un intervalle de confiance de match (EST-08, D-17), a trois etats qui ne se confondent jamais :
   * - un IC (`summary.ci`) : `FltInterval`, flottant « ≈ [a ; b] » ;
   * - un IC degenere (ecart-type nul : toutes les valeurs sont egales) : le texte `mt.ci.degenerate`, jamais un
   *   intervalle [x ; x] qui dirait une certitude que la methode ne permet pas d'affirmer ;
   * - pas d'IC (moins de deux donnes) : aucun nombre, seulement le texte masque `est.hist.na` pour un lecteur d'ecran.
   * Aucun nombre n'est calcule ici : tout vient du `Summary` du moteur.
   */
  import type { Summary } from '../core/match/stats'
  import { t } from '../state/locale.svelte'
  import FltInterval from './FltInterval.svelte'

  let { summary, testid }: { summary: Summary; testid?: string } = $props()
</script>

{#if summary.ci !== null}
  <FltInterval lo={summary.ci.lo} hi={summary.ci.hi} {testid} />
{:else if summary.degenerate}
  <span class="degenerate" data-kind="degenerate" data-testid={testid}>{t('mt.ci.degenerate')}</span>
{:else}
  <span class="none" data-kind="none" data-testid={testid}><span class="visually-hidden">{t('est.hist.na')}</span></span>
{/if}

<style>
  .degenerate {
    display: inline-block;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  /* `position: relative` : le texte masque (absolu) reste ancre a sa cellule, donc a la region de defilement de la table. */
  .none {
    position: relative;
    display: inline-block;
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
