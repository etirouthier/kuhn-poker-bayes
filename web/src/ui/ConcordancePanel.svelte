<script lang="ts">
  /**
   * Concordance des trois methodes (INF-07) : l'elimination de variables, l'arbre de cliques et l'enumeration de la loi
   * jointe, cote a cote, ligne par ligne (Z, puis le posterior de chaque carte possible de J1). La colonne « = » et le
   * verdict viennent de `data` : l'egalite est calculee par le moteur (Rational.eq), jamais ici par comparaison de
   * chaines ou de decimales. Un ecart (jamais attendu) est rendu en « ≠ » avec un bloc d'alerte : un bogue visible,
   * jamais masque. Les cinq tables sont sous le verdict : la verification contre le calculateur, puis les notes.
   * Chaque nombre passe par Frac ; les tailles viennent des traces (MethodResult.maxSize).
   */
  import type { A1 } from '../core/kuhn/calculator'
  import type { Concordance, MethodResult } from '../core/kuhn/concordance'
  import type { Card } from '../core/kuhn/network'
  import type { MessageKey } from '../i18n/fr'
  import { t } from '../state/locale.svelte'
  import Frac from './Frac.svelte'
  import ImpossibleBlock from './ImpossibleBlock.svelte'

  let { data, c2, a1 }: { data: Concordance; c2: Card; a1: A1 } = $props()

  const METHOD_LABEL = {
    ve: 'cc.method.ve',
    ct: 'cc.method.ct',
    enum: 'cc.method.enum',
  } as const satisfies Record<MethodResult['id'], MessageKey>

  const rowLabel = (key: 'z' | Card): string =>
    key === 'z'
      ? t('cc.row.z', { c2: t(`card.${c2}.name`), a1: t(`action.${a1}`) })
      : t('cc.row.card', { card: t(`card.${key}.name`) })
</script>

{#snippet equalMark(equal: boolean)}
  {#if equal}
    <span class="sym">=</span>
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    <span>{t('cc.equal.yes')}</span>
  {:else}
    <span class="sym">≠</span>
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
      <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
    </svg>
    <span>{t('cc.equal.no')}</span>
  {/if}
{/snippet}

<div class="concord">
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="scroll" role="region" tabindex="0" aria-labelledby="concord-caption">
    <table data-testid="concord">
      <caption id="concord-caption">{t('cc.lead')}</caption>
      <thead>
        <tr>
          <td class="first"></td>
          {#each data.methods as method (method.id)}
            <th scope="col" data-testid={`concord-method-${method.id}`}>
              {t(METHOD_LABEL[method.id])}
              <span class="size">{t('cc.maxsize', { size: String(method.maxSize) })}</span>
            </th>
          {/each}
          <th scope="col">{t('cc.col.equal')}</th>
        </tr>
      </thead>
      <tbody>
        {#each data.rows as row (row.key)}
          <tr data-testid={`concord-row-${row.key}`}>
            <th scope="row" class="first">{rowLabel(row.key)}</th>
            {#each row.values as value, k (data.methods[k].id)}
              <td><Frac {value} /></td>
            {/each}
            <td class="eq" class:bad={!row.equal} data-testid={`concord-equal-${row.key}`} data-equal={row.equal}>
              {@render equalMark(row.equal)}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  {#if data.impossible}
    <ImpossibleBlock testid="concord-impossible" body={t('cc.impossible.body')} />
  {/if}

  {#if data.agree}
    <p class="verdict ok" data-testid="concord-verdict">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
        <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <span>{t('cc.verdict.yes')}</span>
    </p>
  {:else}
    <div class="verdict bad" role="alert" data-testid="concord-verdict">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
        <path d="M12 3L2 20h20L12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
        <path d="M12 10v4M12 17.5v.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      </svg>
      <span>{t('cc.verdict.no')}</span>
    </div>
  {/if}

  {#if data.bayes.length > 0}
    <ul class="bayes">
      {#each data.bayes as check (check.card)}
        <li data-testid={`concord-bayes-${check.card}`} data-equal={check.equal}>
          <span>{t('cc.bayes.check', { card: t(`card.${check.card}.name`) })}</span>
          <Frac value={check.posterior} />
          <span class="mark" class:bad={!check.equal}>{@render equalMark(check.equal)}</span>
        </li>
      {/each}
    </ul>
  {/if}

  <p class="note">{t('cc.z.note')}</p>
  <p class="note">{t('cc.enum.desc')}</p>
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
    font-weight: var(--weight-regular);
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
  thead th,
  thead td {
    background: var(--panel);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .size {
    display: block;
    font-weight: var(--weight-regular);
  }
  .first {
    text-align: left;
  }
  tbody th {
    font-weight: var(--weight-regular);
  }
  .eq,
  .mark {
    white-space: nowrap;
    background: var(--success-soft);
    color: var(--success);
  }
  .eq.bad,
  .mark.bad {
    background: var(--warning-soft);
    color: var(--warning);
  }
  .eq svg,
  .mark svg {
    vertical-align: middle;
  }
  .sym {
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
  }
  .verdict {
    display: flex;
    gap: var(--space-sm);
    align-items: center;
    margin: var(--space-md) 0 0;
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
  }
  .verdict svg {
    flex: none;
  }
  .verdict.ok {
    color: var(--success);
  }
  .verdict.bad {
    padding: var(--space-md);
    background: var(--warning-soft);
    border: 2px solid var(--warning-border);
    border-radius: var(--radius-card);
    color: var(--warning);
  }
  .bayes {
    margin: var(--space-md) 0 0;
    padding: 0;
    list-style: none;
  }
  .bayes li {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-sm);
    align-items: center;
    min-height: var(--touch-min);
  }
  .mark {
    display: inline-flex;
    gap: var(--space-xs);
    align-items: center;
    padding: 0 var(--space-sm);
    border-radius: var(--radius-card);
  }
  .note {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  @media (min-width: 480px) {
    th,
    td {
      padding: var(--space-sm) var(--space-md);
    }
  }
</style>
