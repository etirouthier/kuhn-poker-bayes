<script lang="ts">
  /**
   * Legende HTML UNIQUE des cinq petits multiples de la moyenne (phase 5, LIVE-09, D-10), puis les trois notes qui disent ce que la vue
   * mesure : la methode (`agents.method.sampled.avg`, « par tirages »), ce que montre une moyenne qui se distingue d'un agent a l'autre
   * (`agents.avg.band.note`, jamais « l'ecart existe sur chaque J1 ») et ce que la comparaison avec la partie de l'apprenant dit et ne dit
   * pas (`agents.avg.caveat`, jamais « quel agent est le plus fort »). Chaque entree reprend le dessin exact des graphiques : trait plein de
   * 2 px pour la moyenne, bande claire a bords pointilles pour la dispersion entre J1, bande foncee a bords pleins pour l'incertitude sur la
   * moyenne, trait de 3 px a disques pour la partie de l'apprenant (`SeriesPicto`). L'intensite et le style des bords nomment chaque bande.
   * Les niveaux (centiles, niveau de l'intervalle) viennent des constantes du moteur, jamais d'un texte.
   */
  import { AVG_PERCENTILES } from '../core/agents/constants'
  import { CREDIBLE_LEVEL } from '../core/posterior/constants'
  import { agents } from '../state/agents.svelte'
  import { regretFloored } from './charts/averageBand'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount, formatLevel } from './format'
  import SeriesPicto from './SeriesPicto.svelte'

  const lang = $derived(locale.lang)
  const level = $derived(formatLevel(CREDIBLE_LEVEL, lang))
  const percentile = (p: number): string => formatCount(Math.round(p * 100), lang)
  /** Nombre de J1 termines que porte la moyenne affichee (partiel apres un arret). */
  const n = $derived(agents.avg.result?.j1Done ?? 0)
  /** Regret : la borne basse de l'intervalle a ete ramenee a 0 quelque part (un regret moyen ne peut pas etre negatif). */
  const floored = $derived(agents.avg.result !== null && regretFloored(agents.avg.result, agents.avg.metric))
</script>

<div class="legend-block">
  <ul class="legend" data-testid="ag-avg-legend">
    <li data-testid="ag-avg-legend-mean">
      <svg class="pict" viewBox="0 0 32 16" aria-hidden="true" focusable="false">
        <line x1="1" x2="31" y1="8" y2="8" class="mean" stroke-width="2" />
      </svg>
      <span>{t('agents.legend.mean')}</span>
    </li>
    <li data-testid="ag-avg-legend-spread">
      <svg class="pict" viewBox="0 0 32 16" aria-hidden="true" focusable="false">
        <rect x="1" y="2" width="30" height="12" class="area" fill-opacity="0.12" />
        <line x1="1" x2="31" y1="2" y2="2" class="edge" stroke-width="1" stroke-dasharray="2 4" />
        <line x1="1" x2="31" y1="14" y2="14" class="edge" stroke-width="1" stroke-dasharray="2 4" />
      </svg>
      <span>{t('agents.legend.spread', { lo: percentile(AVG_PERCENTILES[0]), hi: percentile(AVG_PERCENTILES[1]) })}</span>
    </li>
    <li data-testid="ag-avg-legend-ci">
      <svg class="pict" viewBox="0 0 32 16" aria-hidden="true" focusable="false">
        <rect x="1" y="5" width="30" height="6" class="area" fill-opacity="0.35" />
        <line x1="1" x2="31" y1="5" y2="5" class="edge" stroke-width="1" />
        <line x1="1" x2="31" y1="11" y2="11" class="edge" stroke-width="1" />
      </svg>
      <span>{t('agents.legend.ci', { level })}</span>
    </li>
    <li data-testid="ag-avg-legend-you">
      <SeriesPicto id="you" />
      <span>{t('agents.legend.you')}</span>
    </li>
  </ul>
  <p class="note" data-testid="ag-avg-sampled">{t('agents.method.sampled.avg', { n: formatCount(n, lang) })}</p>
  {#if floored}
    <p class="note" data-testid="ag-avg-ci-floored">{t('agents.avg.ci.floored')}</p>
  {/if}
  <p class="note" data-testid="ag-avg-band-note">{t('agents.avg.band.note')}</p>
  <p class="note" data-testid="ag-avg-caveat">{t('agents.avg.caveat')}</p>
</div>

<style>
  .legend-block {
    margin: 0 0 var(--space-md);
  }
  .legend {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    margin: 0 0 var(--space-sm);
    padding: 0;
    list-style: none;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .legend li {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
  }
  /* Meme taille que le pictogramme des series (`SeriesPicto`) : `--chart-marker` x 4 sur x 2. */
  .pict {
    flex: none;
    width: calc(var(--chart-marker) * 4);
    height: calc(var(--chart-marker) * 2);
  }
  .mean {
    stroke: var(--text);
    fill: none;
  }
  .area {
    fill: var(--text-muted);
  }
  .edge {
    stroke: var(--text-muted);
    fill: none;
  }
  .note {
    margin: 0 0 var(--space-sm);
    color: var(--text-muted);
  }
</style>
