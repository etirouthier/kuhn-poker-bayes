<script lang="ts">
  /**
   * Esperance de gain de chaque action de J2, par carte de J1 (D-12, INF-02), precedee du verdict (D-13).
   * Le bloc de decision vient avant les tableaux : le verdict se lit sans descendre. La meilleure action
   * (ou l'egalite exacte) est decidee par le moteur sur des rationnels ; ici on ne fait que l'afficher.
   * La couleur n'est jamais le seul signal : coche ou « = » et texte. Chaque nombre passe par Frac.
   */
  import type { ActionValue, BestResponse } from '../core/kuhn/calculator'
  import { Rational } from '../core/num/rational'
  import { t } from '../state/locale.svelte'
  import Frac from './Frac.svelte'

  let { values, best }: { values: ActionValue<Rational>[]; best: BestResponse } = $props()

  const label = (action: string) => t(`action.${action as 'mise'}`)
  const isBest = (action: string) => !best.tie && best.actions.includes(action as ActionValue<Rational>['action'])

  const bestAction = $derived(best.actions[0])
  const otherAction = $derived(values.find((v) => !best.actions.includes(v.action))?.action ?? bestAction)
  // Esperance commune en cas d'egalite exacte (toutes les actions maximisantes ont le meme ev).
  const commonEv = $derived(values.find((v) => v.action === bestAction)?.ev ?? Rational.ZERO)
</script>

<div class="ev" data-tour="ev" id="tour-target-ev">
  <h3 id="ev-title">{t('ev.title')}</h3>

  <div
    class="best"
    class:tie={best.tie}
    role="status"
    aria-live="polite"
    data-testid="best"
    data-actions={best.actions.join(',')}
    data-tie={best.tie ? 'true' : 'false'}
    data-margin={best.margin.toString()}
  >
    {#if best.tie}
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M5 9h14M5 15h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      </svg>
      <div>
        <p class="verdict">
          {t('ev.tie', { a: label(best.actions[0]), b: label(best.actions[1]) })}
          <Frac value={commonEv} />
        </p>
      </div>
    {:else}
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <div>
        <p class="verdict">{t('ev.best', { action: label(bestAction) })}</p>
        <p class="margin">{t('ev.margin', { other: label(otherAction) })} <Frac value={best.margin} /></p>
      </div>
    {/if}
  </div>

  {#each values as value (value.action)}
    <div class="action" class:winner={isBest(value.action)} data-testid={`ev-${value.action}`}>
      <h3 id={`ev-title-${value.action}`} class="action-title">
        {#if isBest(value.action)}
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
            <path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        {/if}
        {t('ev.if', { action: label(value.action) })}
      </h3>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class="scroll" role="region" tabindex="0" aria-labelledby={`ev-title-${value.action}`}>
        <table>
          <thead>
            <tr>
              <th scope="col" class="first">{t('bayes.card')}</th>
              <th scope="col">{t('ev.posterior')}</th>
              <th scope="col">{t('ev.gain')}</th>
              <th scope="col">{t('ev.value')}</th>
              <th scope="col">{t('ev.product')}</th>
            </tr>
          </thead>
          <tbody>
            {#each value.terms as term (term.card)}
              <tr data-testid={`ev-row-${value.action}-${term.card}`}>
                <th scope="row" class="first">{t(`card.${term.card}.name`)}</th>
                <td><Frac value={term.posterior} /></td>
                <td>
                  {#each term.branches as branch (branch.path.join('>'))}
                    {#if branch.path.length === 3}
                      <div class="branch">
                        <span class="branch-label">{t(`ev.branch.${branch.path[2] as 'suit' | 'couche'}`)}</span>
                        <span class="branch-prob">{t('ev.branch.prob')} <Frac value={branch.prob} /></span>
                        <Frac value={Rational.of(branch.gain)} signed />
                      </div>
                    {:else}
                      <Frac value={Rational.of(branch.gain)} signed />
                    {/if}
                  {/each}
                </td>
                <td><Frac value={term.value} /></td>
                <td><Frac value={term.posterior.mul(term.value)} /></td>
              </tr>
            {/each}
          </tbody>
          <tfoot>
            <tr class="total">
              <th scope="row" colspan="4" class="first">{t('ev.total')}</th>
              <td data-testid={`ev-value-${value.action}`}><Frac value={value.ev} /></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  {/each}
</div>

<style>
  .ev {
    margin-top: var(--space-lg);
  }
  h3 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .best {
    display: flex;
    gap: var(--space-md);
    align-items: flex-start;
    margin-bottom: var(--space-md);
    padding: var(--space-md);
    background: var(--success-soft);
    border: 2px solid var(--success);
    border-radius: var(--radius-card);
    color: var(--success);
  }
  .best.tie {
    background: var(--panel);
    border-color: var(--border-strong);
    color: var(--text);
  }
  .best svg {
    flex: none;
  }
  .best p {
    margin: 0;
  }
  .verdict {
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
  }
  .margin {
    color: var(--text);
  }
  .action {
    margin-bottom: var(--space-md);
    padding: var(--space-sm);
    border: 2px solid transparent;
    border-radius: var(--radius-card);
  }
  .action.winner {
    border-color: var(--success);
  }
  .action-title {
    display: flex;
    gap: var(--space-sm);
    align-items: center;
  }
  .winner .action-title {
    color: var(--success);
  }
  .scroll {
    max-width: 100%;
    overflow-x: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    background: var(--surface);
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
  .first {
    text-align: left;
  }
  tbody th {
    font-weight: var(--weight-regular);
  }
  .branch {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs) var(--space-sm);
    align-items: center;
    justify-content: center;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .branch + .branch {
    margin-top: var(--space-xs);
    padding-top: var(--space-xs);
    border-top: 1px dashed var(--border);
  }
  .branch-prob {
    color: var(--text-muted);
  }
  .total th,
  .total td {
    background: var(--panel);
    font-weight: var(--weight-semibold);
  }
  @media (min-width: 480px) {
    th,
    td {
      padding: var(--space-sm) var(--space-md);
    }
  }
</style>
