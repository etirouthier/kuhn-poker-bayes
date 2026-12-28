<script lang="ts">
  /**
   * Table gain, regret et exploration de « Vous » et des cinq agents a la main du curseur (phase 5, LIVE-09, LIVE-08) : l'equivalent
   * des deux graphiques, toujours visible sous le curseur partage. Six lignes, « Vous » en premier puis les cinq agents dans l'ordre
   * fixe de `AGENT_IDS`, un filet de 2 px sous « Vous », JAMAIS triees par gain ni par regret (aucun palmares). Le gain cumule est
   * un entier du jeu (`Frac`, signe) et la colonne focale ; le regret est mesure contre la meilleure reponse au vrai J1 (`OracleNumber`) ;
   * les coups d'exploration sont un effectif (« — » pour vous et pour les deux gloutons, qui n'explorent pas).
   *
   * Le composant n'est monte qu'apres « Reveler J1 » (par `Agents.svelte`) et ne lit que des acces gardes du store : sans
   * revelation, `regretSeries` et les autres rendent `null` et aucune cellule de regret n'existe. Un agent qui n'a pas (encore) joue
   * la main montree, ou qui s'est arrete sur une erreur, montre « aucune donnee » et non 0. Aucun nombre n'est colore.
   */
  import { AGENT_IDS, type AgentId } from '../core/agents/constants'
  import { Rational } from '../core/num/rational'
  import { agentGainSeries, agents, exploreCount, learnerRegretSeries, regretSeries, shownHand } from '../state/agents.svelte'
  import { gainSeries } from '../state/liveplay.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { seriesName } from './charts/seriesStyle'
  import { formatCount } from './format'
  import Frac from './Frac.svelte'
  import OracleNumber from './OracleNumber.svelte'

  type RowId = 'you' | AgentId
  const ROWS: readonly RowId[] = ['you', ...AGENT_IDS]

  const lang = $derived(locale.lang)
  /** Main du curseur partage (de 1) : la meme que celle des cartes de #agents-why. */
  const k = $derived(shownHand())

  /** Gain cumule, regret cumule et coups d'exploration de chaque ligne a la main `k` ; `undefined` : pas de valeur a cette main. */
  const cells = $derived.by(() => {
    const out = {} as Record<RowId, { gain: number | undefined; regret: number | undefined; explore: number | null }>
    out.you = { gain: gainSeries().you[k - 1], regret: learnerRegretSeries()?.[k - 1], explore: null }
    for (const agent of AGENT_IDS) {
      out[agent] = { gain: agentGainSeries(agent)?.[k - 1], regret: regretSeries(agent)?.[k - 1], explore: exploreCount(agent, k) }
    }
    return out
  })

  const nameOf = (id: RowId): string => seriesName(id, agents.horizon, lang)
</script>

<div class="block" data-testid="ag-table-block">
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="scroll" role="region" tabindex="0" aria-label={t('agents.table.caption', { k: formatCount(k, lang) })}>
    <table data-testid="ag-table" data-hand={k}>
      <caption>{t('agents.table.caption', { k: formatCount(k, lang) })}</caption>
      <thead>
        <tr>
          <th scope="col">{t('agents.col.agent')}</th>
          <th scope="col" class="focal">{t('agents.col.gain')}</th>
          <th scope="col" class="regret">{t('agents.col.regret')}</th>
          <th scope="col">{t('agents.col.explore')}</th>
        </tr>
      </thead>
      <tbody>
        {#each ROWS as id (id)}
          {@const cell = cells[id]}
          <tr data-testid="ag-row-{id}" class:you={id === 'you'}>
            <th scope="row">{nameOf(id)}</th>
            <td class="focal" data-testid="ag-cell-{id}-gain" data-source="game" data-kind="exact" data-value={cell.gain === undefined ? undefined : String(cell.gain)}>
              {#if cell.gain === undefined}
                <span class="nodata" data-kind="none">{t('est.nodata')}</span>
              {:else}
                <Frac value={Rational.of(cell.gain)} signed />
              {/if}
            </td>
            <td class="regret">
              <!-- Le nombre porte lui-meme `data-source="oracle"`, `data-value` et le badge : le testid est sur lui. -->
              {#if cell.regret === undefined}
                <span class="nodata" data-kind="none" data-testid="ag-cell-{id}-regret">{t('est.nodata')}</span>
              {:else}
                <OracleNumber value={cell.regret} testid="ag-cell-{id}-regret" />
              {/if}
            </td>
            <td data-testid="ag-cell-{id}-explore" data-source="game" data-value={cell.explore === null ? undefined : String(cell.explore)}>
              {#if cell.explore === null}
                —
              {:else}
                {formatCount(cell.explore, lang)}
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="note" data-testid="ag-regret-def">{t('agents.regret.def')}</p>
  <p class="note" data-testid="ag-regret-kind-note">{t('agents.regret.kind.note')}</p>
</div>

<style>
  .block {
    min-width: 0;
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
  /* Filet de 2 px sous « Vous » : l'apprenant est la reference, les cinq agents viennent ensuite dans l'ordre fixe. */
  tr.you th,
  tr.you td {
    border-bottom: 2px solid var(--border-strong);
  }
  /* Le badge « calcule sous la vraie CPD » de chaque regret revient a la ligne sur trois lignes environ, pas sur sept : la region defile si la colonne est etroite. */
  .regret {
    min-width: 11rem;
  }
  /* Colonne focale : le gain cumule, 16/600. */
  .focal {
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
  }
  /* Un agent qui n'a pas (encore) joue la main montree : « aucune donnee », jamais 0. */
  .nodata {
    color: var(--text-muted);
    font-weight: var(--weight-regular);
  }
  .note {
    margin: var(--space-sm) 0 0;
    color: var(--text-muted);
  }
</style>
