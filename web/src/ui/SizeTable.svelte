<script lang="ts">
  /**
   * Tailles des facteurs intermediaires de l'ordre choisi, et comparaison des ordres (INF-05). Chaque entier vient du
   * cout calcule par le moteur (orderCost) ; la formule d'une taille est relue dans les domaines de la trace. La barre est
   * proportionnelle a la taille, normalisee sur le plus grand facteur de tous les ordres affiches. La pastille
   * « plus econome » n'est posee que sur l'id renvoye par compareOrders ; une egalite affiche « tailles egales » sans
   * pastille (T-02-12) : aucun jugement n'est ecrit a la main.
   */
  import type { TraceFactor, VeTrace } from '../core/bn/trace'
  import { compareOrders, orderCost, type ComparisonEntry, type OrderCost } from '../core/kuhn/orders'
  import type { MessageKey } from '../i18n/fr'
  import { t } from '../state/locale.svelte'
  import { withSubscripts } from './notation'

  type Props = {
    /** Trace de l'ordre choisi. */
    trace: VeTrace
    /** Etape courante de l'animation : la ligne de la variable en cours d'elimination est marquee. */
    step: number
    /** Les ordres a comparer, avec leur cout (store : veOrderCosts). */
    costs: (ComparisonEntry & { cost: OrderCost })[]
  }
  let { trace, step, costs }: Props = $props()

  const ORDER_LABEL = {
    topo: 've.order.topo',
    inverse: 've.order.inverse',
    libre: 've.order.libre',
  } as const satisfies Record<ComparisonEntry['id'], MessageKey>

  const chosen = $derived(orderCost(trace))
  const chosenSequence = $derived(trace.order.join(' → '))
  const best = $derived(compareOrders(costs))
  // Echelle des barres : le plus grand facteur de tous les ordres affiches (entiers du cout, aucun litteral).
  const scale = $derived(costs.reduce((m, c) => Math.max(m, c.cost.maxSize), chosen.maxSize))
  const active = $derived(trace.steps[Math.min(step, trace.steps.length - 1)]?.focus ?? null)

  const percent = (size: number): string => `${scale === 0 ? 0 : (size / scale) * 100}%`
  const sameSequence = (a: readonly string[], b: readonly string[]): boolean =>
    a.length === b.length && a.every((v, k) => v === b[k])

  /** « C1 (3) × A2 (4) × A3 (3) » : les domaines de la trace, jamais un texte du dictionnaire. */
  const formula = (factor: TraceFactor): string =>
    factor.vars.map((v) => t('fac.size.var', { v: v.name, n: String(v.domain.length) })).join(' × ')
</script>

{#snippet factorName(name: string)}
  {#each withSubscripts(name) as part}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}
{/snippet}

{#snippet sizeCell(id: string, size: number)}
  {@const factor = trace.factors[id]}
  {#if factor !== undefined}
    {@const text = formula(factor)}
    <span class="size" title={text} data-factor={id} data-size={size}>
      <span class="line">
        <span class="name">{@render factorName(factor.name)}</span>
        <span class="num">{t('ve.sizes.cells', { size: String(size) })}</span>
      </span>
      <span class="bar" aria-hidden="true"><span class="fill" style:width={percent(size)}></span></span>
      <span class="visually-hidden">{text}</span>
    </span>
  {/if}
{/snippet}

<section class="sizes" data-testid="ve-sizes" aria-labelledby="ve-sizes-title">
  <h4 id="ve-sizes-title">{t('ve.sizes.title')}</h4>
  <p class="def">{t('ve.sizes.def')}</p>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="scroll" role="region" tabindex="0" aria-labelledby="ve-sizes-caption">
    <table data-testid="ve-sizes-table">
      <caption id="ve-sizes-caption">{t('ve.order.current', { order: chosenSequence })}</caption>
      <thead>
        <tr>
          <th scope="col" class="first">{t('ve.sizes.step')}</th>
          <th scope="col">{t('ve.sizes.product')}</th>
          <th scope="col">{t('ve.sizes.result')}</th>
        </tr>
      </thead>
      <tbody>
        {#each chosen.rows as row (row.variable)}
          {@const now = active === row.variable}
          <tr
            data-testid="ve-sizes-step-{row.variable}"
            data-current={now ? 'true' : 'false'}
            aria-current={now ? 'step' : undefined}
            class:now
          >
            <th scope="row" class="first">
              {row.variable}
              {#if now}<span class="now-text">{t('ve.sizes.now')}</span>{/if}
            </th>
            <td data-testid="ve-sizes-product-{row.variable}">
              {#if row.product === null}
                <span class="none">{t('ve.sizes.none')}</span>
                {@render sizeCell(row.summed.id, row.summed.size)}
              {:else}
                {@render sizeCell(row.product.id, row.product.size)}
              {/if}
            </td>
            <td data-testid="ve-sizes-result-{row.variable}">{@render sizeCell(row.result.id, row.result.size)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <p class="note">{t('ve.sizes.bar.note')}</p>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="scroll" role="region" tabindex="0" aria-labelledby="ve-sizes-compare-caption">
    <table data-testid="ve-sizes-compare">
      <caption id="ve-sizes-compare-caption">{t('ve.sizes.compare')}</caption>
      <thead>
        <tr>
          <th scope="col" class="first">{t('ve.order.title')}</th>
          <th scope="col">{t('ve.sizes.max')}</th>
          <th scope="col">{t('ve.sizes.total')}</th>
        </tr>
      </thead>
      <tbody>
        {#each costs as entry (entry.id)}
          {@const isBest = best === entry.id}
          {@const isChosen = sameSequence(entry.order, trace.order)}
          <tr data-testid="ve-sizes-row-{entry.id}" data-best={isBest ? 'true' : 'false'} data-chosen={isChosen ? 'true' : 'false'}>
            <th scope="row" class="first">
              <span class="label">{t(ORDER_LABEL[entry.id])}</span>
              <span class="sequence">{entry.order.join(' → ')}</span>
              {#if isChosen}<span class="tag current">{t('ve.sizes.current')}</span>{/if}
              {#if isBest}
                <span class="tag best" data-testid="ve-sizes-best-{entry.id}">
                  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                  {t('ve.sizes.best')}
                </span>
              {/if}
            </th>
            <td data-testid="ve-sizes-max-{entry.id}" data-value={entry.cost.maxSize}>
              {t('ve.sizes.cells', { size: String(entry.cost.maxSize) })}
            </td>
            <td data-testid="ve-sizes-total-{entry.id}" data-value={entry.cost.createdTotal}>
              {t('ve.sizes.cells', { size: String(entry.cost.createdTotal) })}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  {#if best === null}
    <p class="tie" data-testid="ve-sizes-tie">{t('ve.sizes.tie')}</p>
  {/if}
</section>

<style>
  .sizes {
    min-width: 0;
  }
  h4 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .def,
  .note {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .note {
    margin-top: var(--space-xs);
    margin-bottom: var(--space-md);
  }
  .scroll {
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
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  tbody th {
    font-weight: var(--weight-semibold);
  }
  tr.now > * {
    background: var(--accent-soft);
  }
  tr.now > .first {
    box-shadow: inset 3px 0 0 var(--accent);
  }
  .now-text {
    display: block;
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .size {
    display: block;
    min-width: 7rem;
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    column-gap: var(--space-sm);
  }
  .name {
    font-weight: var(--weight-semibold);
  }
  .bar {
    display: block;
    height: 8px;
    margin-top: var(--space-xs);
    border-radius: 4px;
    background: var(--panel);
    overflow: hidden;
  }
  .fill {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  .none {
    display: block;
    color: var(--text-muted);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .label {
    display: block;
  }
  .sequence {
    display: block;
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    color: var(--text-muted);
  }
  .tag {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
    margin: var(--space-xs) var(--space-xs) 0 0;
    padding: 0 var(--space-sm);
    border-radius: var(--radius-pill);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .tag.current {
    border: 2px solid var(--accent);
    background: var(--accent-soft);
  }
  .tag.best {
    border: 2px solid var(--success);
    background: var(--success-soft);
    color: var(--success);
  }
  .tag svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .tie {
    margin: var(--space-sm) 0 0;
    font-weight: var(--weight-semibold);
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
  @media (max-width: 479px) {
    th,
    td {
      padding: var(--space-xs);
    }
  }
</style>
