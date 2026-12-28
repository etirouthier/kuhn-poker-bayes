<script lang="ts">
  /**
   * Cases des series des graphiques de `#agents-gain` (phase 5, LIVE-09) : un fieldset `agents.series.group`, une case native de 44 px par
   * serie (« Vous », les cinq agents dans l'ordre fixe), toutes cochees par defaut, chacune avec le meme pictogramme que la legende
   * des graphiques (`SeriesPicto`) et le mot de son style. L'oracle (son gain espere) n'est offert qu'apres « Reveler J1 » et decoche par
   * defaut : le gain espere de l'oracle est calcule sous la vraie CPD de J1. Decocher une serie la retire du trace, de ses etiquettes,
   * de sa legende et du texte alternatif des graphiques ; la table `AgentTable` garde toujours les six lignes. Aucune serie
   * cochee : les graphiques le disent (`agents.series.none`). Aucune couleur : la case et son dessin portent le sens.
   */
  import { agents, toggleSeries } from '../state/agents.svelte'
  import { live } from '../state/live.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { SERIES_ORDER, seriesName, seriesStyleWord } from './charts/seriesStyle'
  import SeriesPicto from './SeriesPicto.svelte'

  const lang = $derived(locale.lang)
  /** Les series offertes : l'oracle seulement apres la revelation. */
  const ids = $derived(SERIES_ORDER.filter((id) => id !== 'oracle' || live.revealed))
</script>

<fieldset class="series" data-testid="ag-series">
  <legend>{t('agents.series.group')}</legend>
  <div class="options">
    {#each ids as id (id)}
      <label class="option">
        <input type="checkbox" checked={agents.series[id]} data-testid="ag-series-{id}" onchange={() => toggleSeries(id)} />
        <SeriesPicto {id} />
        <span class="name">{seriesName(id, agents.horizon, lang)}</span>
        <span class="style">{seriesStyleWord(id)}</span>
      </label>
    {/each}
  </div>
</fieldset>

<style>
  .series {
    margin: 0 0 var(--space-md);
    padding: 0;
    border: 0;
    min-width: 0;
  }
  legend {
    padding: 0;
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .options {
    display: flex;
    flex-wrap: wrap;
    column-gap: var(--space-lg);
  }
  /* Cible de 44 px : la ligne entiere (case, dessin, nom et style) coche la serie. */
  .option {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    min-height: var(--touch-min);
    min-width: var(--touch-min);
    cursor: pointer;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  input {
    flex: none;
    width: 24px;
    height: 24px;
    margin: 0;
    accent-color: var(--accent);
  }
  .name {
    font-weight: var(--weight-semibold);
  }
  .style {
    color: var(--text-muted);
  }
</style>
