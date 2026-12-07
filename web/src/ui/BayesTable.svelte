<script lang="ts">
  /**
   * Table de Bayes sur la carte de J1 (D-05, INF-01) : prior, vraisemblance, produit, posterior.
   * Chaque nombre passe par Frac. La somme des posteriors est calculee (Rational.add), pas ecrite :
   * elle vaut 1 et montre que la normalisation est juste. Une observation impossible n'a ni colonne
   * posterior ni loi de repli : un bloc explicite en tient lieu (WEB-07).
   */
  import type { A1, BayesTableResult } from '../core/kuhn/calculator'
  import { Rational } from '../core/num/rational'
  import { t } from '../state/locale.svelte'
  import Frac from './Frac.svelte'

  let { table, action }: { table: BayesTableResult<Rational>; action: A1 } = $props()

  // Somme des posteriors : calculee a partir des lignes, jamais un litteral.
  const posteriorSum = $derived(
    table.ok ? table.rows.reduce((sum, row) => sum.add(row.posterior), Rational.ZERO) : null,
  )
</script>

<div class="bayes">
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="scroll" role="region" tabindex="0" aria-labelledby="bayes-caption">
    <table>
      <caption id="bayes-caption">{t('bayes.caption')}</caption>
      <thead>
        <tr>
          <th scope="col" class="first">{t('bayes.card')}</th>
          <th scope="col">{t('bayes.prior')}<span class="notation">P(C1)</span></th>
          <th scope="col">{t('bayes.likelihood')}<span class="notation">P(A1 | C1)</span></th>
          <th scope="col">{t('bayes.product')}<span class="notation">P(C1)·P(A1 | C1)</span></th>
          {#if table.ok}
            <th scope="col">{t('bayes.posterior')}<span class="notation">÷ Z</span></th>
          {/if}
        </tr>
      </thead>
      <tbody>
        {#each table.rows as row (row.card)}
          <tr data-testid={`bayes-row-${row.card}`}>
            <th scope="row" class="first">{t(`card.${row.card}.name`)}</th>
            <td><Frac value={row.prior} /></td>
            <td><Frac value={row.likelihood} /></td>
            <td><Frac value={row.product} /></td>
            {#if 'posterior' in row}
              <td><Frac value={row.posterior} /></td>
            {/if}
          </tr>
        {/each}
      </tbody>
      <tfoot>
        <tr class="total" data-testid="bayes-total">
          <th scope="row" colspan="3" class="first">{t('bayes.total')}</th>
          <td><Frac value={table.total} /></td>
          {#if posteriorSum !== null}
            <td><Frac value={posteriorSum} /></td>
          {/if}
        </tr>
      </tfoot>
    </table>
  </div>

  {#if table.ok}
    <p class="note">{t('bayes.note')}</p>
  {:else}
    <div class="impossible" role="status" data-testid="impossible">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M12 3L2 20h20L12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
        <path d="M12 10v4M12 17.5v.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      </svg>
      <div>
        <p class="title">{t('bayes.impossible.title')}</p>
        <p class="body">{t('bayes.impossible', { action: t(`action.${action}`) })}</p>
      </div>
    </div>
  {/if}
</div>

<style>
  .scroll {
    max-width: 100%;
    overflow-x: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    background: var(--surface);
  }
  caption {
    padding-bottom: var(--space-sm);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    text-align: left;
    color: var(--text-muted);
  }
  th,
  td {
    padding: var(--space-sm);
    border-bottom: 1px solid var(--border);
    text-align: center;
    vertical-align: middle;
    font-weight: var(--weight-regular);
  }
  thead th {
    background: var(--panel);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .notation {
    display: block;
    font-weight: var(--weight-regular);
    white-space: nowrap;
  }
  .first {
    text-align: left;
  }
  tbody th {
    font-weight: var(--weight-regular);
  }
  .total th,
  .total td {
    background: var(--panel);
    font-weight: var(--weight-semibold);
  }
  .note {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .impossible {
    display: flex;
    gap: var(--space-md);
    align-items: flex-start;
    margin-top: var(--space-md);
    padding: var(--space-md);
    background: var(--warning-soft);
    border: 2px solid var(--warning-border);
    border-radius: var(--radius-card);
    color: var(--warning);
  }
  .impossible svg {
    flex: none;
  }
  .impossible p {
    margin: 0;
  }
  .title {
    font-weight: var(--weight-semibold);
    color: var(--warning);
  }
  .body {
    color: var(--text);
  }
  @media (min-width: 480px) {
    th,
    td {
      padding: var(--space-sm) var(--space-md);
    }
  }
</style>
