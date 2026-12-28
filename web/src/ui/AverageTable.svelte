<script lang="ts">
  /**
   * Table de la moyenne sur de nombreux J1 a la main du curseur (phase 5, LIVE-09, D-10, D-13) : l'equivalent des cinq petits multiples
   * de `AverageBand`. Une ligne par agent dans l'ordre fixe de `AGENT_IDS`, JAMAIS triee (aucun palmares) ; trois colonnes : la moyenne
   * sur les J1 (colonne focale), l'intervalle a 95 % de cette moyenne (l'incertitude sur la moyenne) et la dispersion entre J1
   * (centiles 5 et 95). Chaque nombre est un `SimNumber` (« par tirages ») ; sous deux J1 l'intervalle et les centiles n'existent pas :
   * « aucune donnee », jamais 0. La grandeur est `agents.avg.metric` (gain ou regret cumule) ; les J1 de la moyenne sont ceux de la
   * simulation, pas celui de l'apprenant : le regret moyen se lit sans reveler quoi que ce soit de la partie.
   *
   * Le composant lit le resultat du store tel qu'il est (les J1 termines, partiel apres un arret) et ne calcule rien. La main montree est
   * celle du curseur partage, bornee au nombre de mains de la moyenne (une partie de plus de 200 mains est plafonnee).
   */
  import { AGENT_IDS, AVG_PERCENTILES } from '../core/agents/constants'
  import { Rational } from '../core/num/rational'
  import { CREDIBLE_LEVEL } from '../core/posterior/constants'
  import { agents, learnerRegretSeries, shownHand } from '../state/agents.svelte'
  import { gainSeries } from '../state/liveplay.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { shownLo } from './charts/averageBand'
  import { seriesName } from './charts/seriesStyle'
  import { formatCount, formatLevel } from './format'
  import Frac from './Frac.svelte'
  import MaskedValue from './MaskedValue.svelte'
  import MethodBadge from './MethodBadge.svelte'
  import OracleNumber from './OracleNumber.svelte'
  import SimNumber from './SimNumber.svelte'

  const lang = $derived(locale.lang)
  const result = $derived(agents.avg.result)
  const metric = $derived(agents.avg.metric)
  /** Main montree : celle du curseur partage, au moins 1 et au plus le nombre de mains de la moyenne. */
  const k = $derived(result === null ? 1 : Math.min(Math.max(shownHand(), 1), result.hands))
  /** L'horizon du VOI est celui du calcul (sa provenance), pas celui que l'apprenant a choisi depuis. */
  const horizon = $derived(agents.avg.setting?.horizon ?? agents.horizon)
  const level = $derived(formatLevel(CREDIBLE_LEVEL, lang))
  const percentile = (p: number): string => formatCount(Math.round(p * 100), lang)
  const rows = $derived(result === null ? [] : AGENT_IDS.map((agent) => ({ agent, point: result[metric][agent][k - 1] ?? null })))
  /**
   * Votre partie a la main `k`, hors de la moyenne : le gain cumule est un entier realise, toujours visible ; le regret cumule se
   * mesure contre la vraie CPD de J1 et `learnerRegretSeries` rend `null` avant « Reveler J1 » (alors un `MaskedValue`, aucun nombre).
   */
  const youGain = $derived(gainSeries().you[k - 1])
  const youRegretSeries = $derived(learnerRegretSeries())
  const youRegret = $derived(youRegretSeries === null ? undefined : youRegretSeries[k - 1])
</script>

{#if result !== null}
  <div class="block" data-testid="ag-avg-table-block">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="scroll" role="region" tabindex="0" aria-label={t('agents.avg.table.caption', { k: formatCount(k, lang) })}>
      <table data-testid="ag-avg-table" data-hand={k} data-metric={metric}>
        <caption>
          <span>{t('agents.avg.table.caption', { k: formatCount(k, lang) })}</span>
          <MethodBadge method="sampled" />
        </caption>
        <thead>
          <tr>
            <th scope="col">{t('agents.col.agent')}</th>
            <th scope="col" class="focal">{t('agents.avg.col.mean')}</th>
            <th scope="col">{t('agents.avg.col.ci', { level })}</th>
            <th scope="col">{t('agents.avg.col.spread', { lo: percentile(AVG_PERCENTILES[0]), hi: percentile(AVG_PERCENTILES[1]) })}</th>
          </tr>
        </thead>
        <tbody>
          {#each rows as { agent, point } (agent)}
            <tr data-testid="ag-avg-row-{agent}">
              <th scope="row">{seriesName(agent, horizon, lang)}</th>
              <td class="focal">
                <SimNumber value={point?.mean ?? null} signed={metric === 'gain'} testid="ag-avg-cell-{agent}-mean" />
              </td>
              <td>
                {#if point === null || shownLo(point, metric) === null || point.hi === null}
                  <span class="nodata" data-kind="none" data-testid="ag-avg-cell-{agent}-ci">{t('est.nodata')}</span>
                {:else}
                  <span class="range" data-testid="ag-avg-cell-{agent}-ci">
                    <SimNumber value={shownLo(point, metric)} signed={metric === 'gain'} testid="ag-avg-cell-{agent}-ci-lo" />
                    <span aria-hidden="true">–</span>
                    <SimNumber value={point.hi} signed={metric === 'gain'} testid="ag-avg-cell-{agent}-ci-hi" />
                  </span>
                {/if}
              </td>
              <td>
                {#if point === null || point.p05 === null || point.p95 === null}
                  <span class="nodata" data-kind="none" data-testid="ag-avg-cell-{agent}-spread">{t('est.nodata')}</span>
                {:else}
                  <span class="range" data-testid="ag-avg-cell-{agent}-spread">
                    <SimNumber value={point.p05} signed={metric === 'gain'} testid="ag-avg-cell-{agent}-spread-lo" />
                    <span aria-hidden="true">–</span>
                    <SimNumber value={point.p95} signed={metric === 'gain'} testid="ag-avg-cell-{agent}-spread-hi" />
                  </span>
                {/if}
              </td>
            </tr>
          {/each}
          <!-- Votre partie : sous un filet de 2 px, hors de la moyenne (une seule partie, un seul J1). -->
          <tr class="you" data-testid="ag-avg-row-you">
            <th scope="row">{t('agents.avg.col.you')}</th>
            <td class="focal" colspan="3">
              {#if metric === 'gain'}
                {#if youGain === undefined}
                  <span class="nodata" data-kind="none" data-testid="ag-avg-you-gain">{t('est.nodata')}</span>
                {:else}
                  <span data-testid="ag-avg-you-gain" data-source="game" data-kind="exact" data-value={String(youGain)}>
                    <Frac value={Rational.of(youGain)} signed />
                  </span>
                {/if}
              {:else if youRegretSeries === null}
                <MaskedValue testid="ag-avg-you-masked" />
              {:else if youRegret === undefined}
                <span class="nodata" data-kind="none" data-testid="ag-avg-you-regret">{t('est.nodata')}</span>
              {:else}
                <OracleNumber value={youRegret} testid="ag-avg-you-regret" />
              {/if}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
{/if}

<style>
  .block {
    min-width: 0;
    margin-bottom: var(--space-md);
  }
  /* Region defilante focalisable : a 390 px la table defile dans sa propre region sans elargir la page. */
  .scroll {
    position: relative;
    max-width: 100%;
    overflow-x: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  caption {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-sm);
    padding: 0 0 var(--space-xs);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
    text-align: left;
  }
  th,
  td {
    padding: var(--space-sm);
    border-bottom: 1px solid var(--border);
    text-align: left;
    vertical-align: top;
  }
  thead th {
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  tbody th {
    position: sticky;
    left: 0;
    background: var(--surface);
    font-weight: var(--weight-semibold);
    white-space: nowrap;
  }
  /* Filet de 2 px au-dessus de « Votre partie » : une partie, pas une moyenne. */
  tr.you th,
  tr.you td {
    border-top: 2px solid var(--border-strong);
  }
  /* Colonne focale : la moyenne, 16/600. */
  .focal {
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
  }
  .range {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs);
  }
  /* Moins de deux J1 : « aucune donnee », jamais 0. */
  .nodata {
    color: var(--text-muted);
    font-weight: var(--weight-regular);
  }
</style>
