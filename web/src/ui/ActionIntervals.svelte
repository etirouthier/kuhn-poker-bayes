<script lang="ts">
  /**
   * Graphique et table des valeurs d'action (LIVE-06, D-13, D-20) : sous les deux cartes, une ligne par action sur un axe commun des
   * gains nets. Les lignes suivent l'ordre de `legalA2`, sans tri ; les deux ont la meme forme (memes elements, memes classes) :
   * ni teinte, ni gras, ni accent, aucune n'est mise en avant. Une valeur tiree est un disque de 8 px (la moyenne) et une barre de
   * 2 px a capuchons (l'intervalle) ; une valeur constante (elle ne depend pas de J1) est un disque sans barre.
   *
   * Les bornes de l'axe viennent du moteur de paiement (`payoffBounds`) ; les graduations sont fabriquees par `charts/actionAxis.ts`.
   * Aucune valeur du posterior n'est ecrite dans le SVG : seulement des mots d'action, « aucune donnee » et des graduations. Les
   * nombres exacts sont dans la table equivalente, toujours visible : `PosteriorNumber` (avec leur methode) pour un nombre tire,
   * `Frac` pour une constante. Une valeur non calculee (`null`) n'est jamais dessinee ni lue comme 0.
   */
  import type { A2 } from '../core/kuhn/payoff'
  import { CREDIBLE_LEVEL } from '../core/posterior/constants'
  import type { ActionValueEntry } from '../core/posterior/actionValue'
  import { locale, t } from '../state/locale.svelte'
  import { axisTicks, payoffBounds } from './charts/actionAxis'
  import { linearScale, tickLabel } from './charts/scale'
  import { formatCount, formatLevel } from './format'
  import Frac from './Frac.svelte'
  import MethodBadge from './MethodBadge.svelte'
  import PosteriorNumber from './PosteriorNumber.svelte'

  let {
    legal,
    entries,
    hand,
  }: { legal: readonly A2[]; entries: readonly ActionValueEntry[] | null; hand: number } = $props()

  const lang = $derived(locale.lang)
  const bounds = payoffBounds()

  // ---- Geometrie (viewBox 360 x 152) ----
  const LEFT = 88
  const RIGHT = 336
  const TOP = 14
  const AXIS_Y = 112
  const ROW_FIRST = 38
  const ROW_STEP = 48
  const CAP = 6

  const sx = linearScale([bounds.min, bounds.max], [LEFT, RIGHT])
  const ticks = $derived(axisTicks(bounds.min, bounds.max, lang))
  const r1 = (x: number): number => Math.round(x * 10) / 10

  const entryOf = (action: A2): ActionValueEntry | null => entries?.find((entry) => entry.action === action) ?? null
  /** Les valeurs de la decision, dans l'ordre de `legal` : jamais triees. */
  const rows = $derived(
    legal.map((action, i) => {
      const entry = entryOf(action)
      const y = ROW_FIRST + i * ROW_STEP
      if (entry === null) return { action, y, kind: 'none' as const }
      if (entry.kind === 'constant') return { action, y, kind: 'constant' as const, mean: r1(sx(entry.value.toNumber())) }
      return {
        action,
        y,
        kind: 'posterior' as const,
        mean: r1(sx(entry.mean)),
        lo: r1(sx(entry.lo)),
        hi: r1(sx(entry.hi)),
      }
    }),
  )
  /** Methodes des valeurs tirees, chacune une fois, dans l'ordre d'apparition des lignes. */
  const methods = $derived.by(() => {
    const seen: ('sampled' | 'gibbs')[] = []
    for (const action of legal) {
      const entry = entryOf(action)
      if (entry !== null && entry.kind === 'posterior' && !seen.includes(entry.method)) seen.push(entry.method)
    }
    return seen
  })

  const level = $derived(formatLevel(CREDIBLE_LEVEL, lang))
  const altText = $derived(
    t('live.ev.chart.alt', { level, min: tickLabel(bounds.min, lang), max: tickLabel(bounds.max, lang) }),
  )
</script>

<div class="intervals">
  <p class="visually-hidden" id="lv-ev-chart-alt">{altText}</p>
  <svg viewBox="0 0 360 152" role="img" aria-labelledby="lv-ev-chart-alt" data-testid="lv-ev-chart">
    <rect x="0" y="0" width="360" height="152" rx="8" class="bg" />
    {#each ticks as tick (tick.value)}
      <line x1={r1(sx(tick.value))} x2={r1(sx(tick.value))} y1={TOP} y2={AXIS_Y} class="grid" data-testid="lv-ev-chart-tick-{tick.value}" />
      <text x={r1(sx(tick.value))} y={AXIS_Y + 20} class="tick" text-anchor="middle">{tick.label}</text>
    {/each}
    <line x1={LEFT} x2={RIGHT} y1={AXIS_Y} y2={AXIS_Y} class="axis" />

    {#each rows as row (row.action)}
      <g class="row" data-testid="lv-ev-chart-row-{row.action}">
        <text x={LEFT - 12} y={row.y + 5} class="name" text-anchor="end">{t(`action.${row.action}`)}</text>
        {#if row.kind === 'none'}
          <text x={LEFT + 12} y={row.y + 5} class="empty" text-anchor="start">{t('est.nodata')}</text>
        {:else}
          {#if row.kind === 'posterior'}
            <line x1={row.lo} x2={row.hi} y1={row.y} y2={row.y} class="bar" />
            <line x1={row.lo} x2={row.lo} y1={row.y - CAP} y2={row.y + CAP} class="cap" />
            <line x1={row.hi} x2={row.hi} y1={row.y - CAP} y2={row.y + CAP} class="cap" />
          {/if}
          <circle cx={row.mean} cy={row.y} r="4" class="mean" />
        {/if}
      </g>
    {/each}
  </svg>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="scroll" role="region" tabindex="0" aria-label={t('live.ev.caption', { k: formatCount(hand, lang) })}>
    <table data-testid="lv-ev-table">
      <caption>
        {t('live.ev.caption', { k: formatCount(hand, lang) })}
        {#each methods as method (method)}
          <MethodBadge {method} />
        {/each}
      </caption>
      <thead>
        <tr>
          <th scope="col">{t('net.A2.step')}</th>
          <th scope="col">{t('live.ev.mean')}</th>
          <th scope="col">{t('live.col.lo')}</th>
          <th scope="col">{t('live.col.hi')}</th>
        </tr>
      </thead>
      <tbody>
        {#each legal as action (action)}
          {@const entry = entryOf(action)}
          <tr data-testid="lv-ev-row-{action}">
            <th scope="row">{t(`action.${action}`)}</th>
            <td>
              {#if entry === null}
                <PosteriorNumber value={null} method="sampled" testid="lv-evt-{action}-mean" />
              {:else if entry.kind === 'constant'}
                <span data-testid="lv-evt-{action}-mean" data-kind="exact" data-value={entry.value.toString()}>
                  <Frac value={entry.value} signed />
                </span>
              {:else}
                <PosteriorNumber value={entry.mean} method={entry.method} signed testid="lv-evt-{action}-mean" />
              {/if}
            </td>
            {#if entry === null}
              <td><PosteriorNumber value={null} method="sampled" testid="lv-evt-{action}-lo" /></td>
              <td><PosteriorNumber value={null} method="sampled" testid="lv-evt-{action}-hi" /></td>
            {:else if entry.kind === 'constant'}
              <td colspan="2" class="const">{t('live.ev.const')}</td>
            {:else}
              <td><PosteriorNumber value={entry.lo} method={entry.method} signed testid="lv-evt-{action}-lo" /></td>
              <td><PosteriorNumber value={entry.hi} method={entry.method} signed testid="lv-evt-{action}-hi" /></td>
            {/if}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

<style>
  .intervals {
    margin-top: var(--space-md);
    min-width: 0;
  }
  svg {
    display: block;
    width: 100%;
    max-width: 480px;
    height: auto;
  }
  .bg {
    fill: var(--panel);
  }
  .grid {
    stroke: var(--border);
    stroke-width: 1;
  }
  .axis {
    stroke: var(--border-strong);
    stroke-width: 1;
  }
  .tick {
    fill: var(--text-muted);
    font-size: var(--size-label);
  }
  /* Une seule grammaire pour toutes les lignes : aucune n'est en gras, teintee ni accentuee. */
  .name {
    fill: var(--text);
    font-size: var(--size-label);
  }
  .empty {
    fill: var(--text-muted);
    font-size: var(--size-label);
  }
  .bar,
  .cap {
    stroke: var(--text);
    stroke-width: 2;
  }
  .mean {
    fill: var(--text);
  }
  /* `position: relative` : le texte masque des badges compacts (`.visually-hidden`, absolu) reste ancre dans la region qui defile,
     jamais au bord droit de la table hors de l'ecran (la table est plus large que 390 px). */
  .scroll {
    position: relative;
    max-width: 100%;
    margin-top: var(--space-md);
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
  }
  thead th {
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  tbody th {
    font-weight: var(--weight-regular);
  }
  /* Premiere colonne collante : le nom de l'action reste lisible quand la table defile (390 px). */
  tbody th,
  thead th:first-child {
    position: sticky;
    left: 0;
    background: var(--surface);
  }
  thead th:first-child {
    background: var(--panel);
  }
  .const {
    color: var(--text-muted);
    font-size: var(--size-label);
    line-height: var(--lh-label);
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
