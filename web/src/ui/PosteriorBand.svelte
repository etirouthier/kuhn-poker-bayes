<script lang="ts">
  /**
   * Bande du posterior d'un parametre au fil des mains (D-08, D-09, LIVE-04) : la moyenne et l'intervalle a 95 % de la main 0
   * a la main affichee, jamais au-dela. L'abscisse est le numero de main sur [0 ; `handAxisMax(position)`] (25, 50, 100,
   * 200, 500, puis 1-2-5 sans fin : l'axe ne change que quelques fois), l'ordonnee va de 0 a 1.
   * Un segment exact est plein (aplat a 0,2 d'opacite et bords), un segment approche (Gibbs) est hachure : le motif, jamais
   * la teinte, les distingue. La bascule est un trait vertical avec le mot `live.switch.mark` ; la main affichee, un trait
   * `--accent` de 3 px et un disque. A la main 0, la bande n'est qu'un point : un disque et une barre, pas une aire.
   * Aucun nombre n'est ecrit dans le SVG (graduations de constantes seulement) : la table repliable de la carte porte les
   * memes valeurs, chacune avec sa methode.
   * Apres la revelation de J1 (plan 04-13), une ligne horizontale de 2 px en tirets a la vraie valeur et un losange a son
   * extremite droite ; avant, rien : la verite vient de `revealedTruth` (null avant le clic). Aucun texte n'est ajoute.
   * A l'etape 2 (plan 04-14), `series` prolonge celle de l'etape 1 par les mains de la partie, `stageStart` pose un trait
   * vertical de 2 px au debut de l'etape 2 et `testidPrefix` (`lv-s2`) rend les `id` et les `data-testid` distincts.
   */
  import type { ParamName } from '../core/match/prepared'
  import { CREDIBLE_LEVEL, handAxisMax } from '../core/posterior/constants'
  import type { BandPoint } from '../state/live.svelte'
  import { revealedTruth } from '../state/live.svelte'
  import { locale, t } from '../state/locale.svelte'
  import Marker from './charts/Marker.svelte'
  import { bandAreaPath, bandLinePath, bandSegments, switchX } from './charts/posterior'
  import { UNIT_TICKS, integerTicks, linearScale, tickLabel } from './charts/scale'
  import { formatCount, formatLevel } from './format'
  import MethodBadge from './MethodBadge.svelte'
  import { withSubscripts } from './notation'

  let {
    param,
    series,
    position,
    truth,
    testidPrefix = 'lv',
    stageStart,
  }: {
    param: ParamName
    series: readonly BandPoint[]
    /** Main affichee : la bande s'arrete la. */
    position: number
    /** Vraie valeur imposee par l'appelant ; sinon celle du store, `null` tant que J1 n'est pas revele. */
    truth?: number
    /** Prefixe des `data-testid` et des `id` : `lv-s2` pour l'instance de l'etape 2 (aucun doublon dans la page). */
    testidPrefix?: 'lv' | 'lv-s2'
    /** Numero de main ou commence l'etape 2 : un trait vertical de 2 px y separe les mains de l'etape 1 de celles de la partie. */
    stageStart?: number
  } = $props()

  const LEFT = 48
  const RIGHT = 344
  const TOP = 20
  const BOTTOM = 152
  const SIZE = 8
  const CAP = 6

  const lang = $derived(locale.lang)
  const level = $derived(formatLevel(CREDIBLE_LEVEL, lang))
  const symbol = $derived(withSubscripts(`${param.startsWith('theta') ? 'θ' : 'φ'}_${param.split('_')[1]}`).map((p) => p.text).join(''))
  const axisMax = $derived(handAxisMax(position))
  const sx = $derived(linearScale([0, axisMax], [LEFT, RIGHT]))
  const sy = linearScale([0, 1], [BOTTOM, TOP])
  const xTicks = $derived(integerTicks(axisMax))

  // Jamais au-dela de la main affichee : la serie est coupee a `position`, puis a l'axe.
  const shown = $derived(series.filter((p) => p.k <= position))
  const segments = $derived(bandSegments(shown, axisMax))
  const last = $derived(shown.at(-1) ?? null)
  const first = $derived(shown[0] ?? null)
  const bascule = $derived(switchX(shown))
  const hasGibbs = $derived(bascule !== null)
  const single = $derived(shown.length === 1)
  const markLeft = $derived(bascule !== null && sx(bascule) > (LEFT + RIGHT) / 2)
  const method = $derived(last?.method ?? 'exact')
  const id = $derived(`${testidPrefix}-band-${param}`)
  const hatch = $derived(`${testidPrefix}-hatch-${param}`)
  const shownTruth = $derived(truth ?? revealedTruth(param))
</script>

<figure class="fig">
  <figcaption class="head">
    <span class="title" id="{id}-title">{t('live.band.title')}</span>
    {#if last !== null}<MethodBadge {method} />{/if}
  </figcaption>
  <p class="visually-hidden" id="{id}-alt">{t('live.band.alt', { param: symbol, level, max: formatCount(axisMax, lang) })}</p>
  <svg viewBox="0 0 360 192" role="img" aria-labelledby="{id}-title {id}-alt" data-testid={id} data-axis-max={axisMax}>
    <defs>
      <pattern id={hatch} patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="6" class="hatch" />
      </pattern>
    </defs>
    <rect x="0" y="0" width="360" height="192" rx="8" class="bg" />
    {#each UNIT_TICKS as v (v)}
      <line x1={LEFT} x2={RIGHT} y1={sy(v)} y2={sy(v)} class="grid" />
      <text x={LEFT - 4} y={sy(v) + 4} class="tick" text-anchor="end">{tickLabel(v, lang)}</text>
    {/each}
    {#each xTicks as v (v)}
      <text x={sx(v)} y={BOTTOM + 16} class="tick" text-anchor="middle">{tickLabel(v, lang)}</text>
    {/each}
    <line x1={LEFT} x2={RIGHT} y1={BOTTOM} y2={BOTTOM} class="axis" />
    <line x1={LEFT} x2={LEFT} y1={TOP} y2={BOTTOM} class="axis" />

    {#if !single}
      {#each segments as segment, i (i)}
        {#if segment.points.length >= 2}
          <path
            d={bandAreaPath(segment.points, sx, sy)}
            class={segment.method === 'exact' ? 'area-exact' : 'area-approx'}
            fill={segment.method === 'exact' ? undefined : `url(#${hatch})`}
            data-testid="{id}-area-{segment.method}"
          />
          <path d={bandLinePath(segment.points, sx, sy, 'lo')} class="edge" class:approx={segment.method !== 'exact'} />
          <path d={bandLinePath(segment.points, sx, sy, 'hi')} class="edge" class:approx={segment.method !== 'exact'} />
          <path d={bandLinePath(segment.points, sx, sy, 'mean')} class="mean" data-testid="{id}-mean-{segment.method}" />
        {/if}
      {/each}
    {/if}

    {#if stageStart !== undefined && stageStart <= axisMax}
      <line x1={sx(stageStart)} x2={sx(stageStart)} y1={TOP - 6} y2={BOTTOM} class="stage" data-testid="{id}-stage" data-k={stageStart} />
    {/if}

    {#if bascule !== null}
      <line x1={sx(bascule)} x2={sx(bascule)} y1={TOP - 6} y2={BOTTOM} class="switch" data-testid="{id}-switch" />
      <text x={sx(bascule) + (markLeft ? -4 : 4)} y="12" class="mark" text-anchor={markLeft ? 'end' : 'start'}>{t('live.switch.mark')}</text>
    {/if}

    {#if single && first !== null}
      <!-- Main 0 : le prior seul, un point. Une barre (l'intervalle) et un disque (la moyenne), pas une aire. -->
      <line x1={sx(first.k)} x2={sx(first.k)} y1={sy(first.lo)} y2={sy(first.hi)} class="bar" data-testid="{id}-point-bar" />
      <line x1={sx(first.k) - CAP} x2={sx(first.k) + CAP} y1={sy(first.lo)} y2={sy(first.lo)} class="bar" />
      <line x1={sx(first.k) - CAP} x2={sx(first.k) + CAP} y1={sy(first.hi)} y2={sy(first.hi)} class="bar" />
    {/if}

    {#if last !== null}
      <line x1={sx(last.k)} x2={sx(last.k)} y1={TOP} y2={BOTTOM} class="cursor" data-testid="{id}-now" data-k={last.k} />
      <Marker shape="disc" x={sx(last.k)} y={sy(last.mean)} size={SIZE} />
    {/if}

    {#if shownTruth !== null}
      <g data-testid="{testidPrefix}-truth-line-{param}" data-y={sy(shownTruth)}>
        <line x1={LEFT} x2={RIGHT} y1={sy(shownTruth)} y2={sy(shownTruth)} class="truth" />
        <Marker shape="diamond" x={RIGHT} y={sy(shownTruth)} size={SIZE} />
      </g>
    {/if}
  </svg>
  <ul class="legend">
    <li>
      <svg viewBox="0 0 32 12" width="32" height="12" aria-hidden="true" focusable="false"><line x1="1" x2="31" y1="6" y2="6" class="mean" /></svg>
      <span>{t('live.legend.mean')}</span>
    </li>
    <li>
      <svg viewBox="0 0 32 12" width="32" height="12" aria-hidden="true" focusable="false"><rect x="1" y="2" width="30" height="8" class="area-exact" /></svg>
      <span>{t('live.legend.band.exact')}</span>
    </li>
    {#if hasGibbs}
      <li>
        <svg viewBox="0 0 32 12" width="32" height="12" aria-hidden="true" focusable="false">
          <rect x="1" y="2" width="30" height="8" fill={`url(#${hatch})`} class="area-approx" />
        </svg>
        <span>{t('live.legend.band.gibbs')}</span>
      </li>
    {/if}
    <li>
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false"><line x1="6" x2="6" y1="0" y2="12" class="cursor" /></svg>
      <span>{t('live.legend.now')}</span>
    </li>
    {#if shownTruth !== null}
      <li>
        <svg viewBox="0 0 32 12" width="32" height="12" aria-hidden="true" focusable="false">
          <line x1="1" x2="27" y1="6" y2="6" class="truth" /><polygon points="27,1 31.5,6 27,11 22.5,6" class="diamond" />
        </svg>
        <span>{t('live.legend.truth')}</span>
      </li>
    {/if}
  </ul>
</figure>

<style>
  .fig {
    margin: 0 0 var(--space-md);
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-sm);
    margin-bottom: var(--space-xs);
  }
  .title {
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  svg[role='img'] {
    display: block;
    width: 100%;
    max-width: 560px;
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
  /* Segment exact : aplat a 0,2 d'opacite. */
  .area-exact {
    fill: var(--text-muted);
    fill-opacity: 0.2;
  }
  /* Segment approche : hachures a 45 degres (le motif est le `fill` du trace). */
  .area-approx {
    stroke: none;
  }
  .hatch {
    stroke: var(--text-muted);
    stroke-width: 1.5;
  }
  .edge {
    fill: none;
    stroke: var(--text-muted);
    stroke-width: 1;
  }
  .edge.approx {
    stroke-dasharray: 4 3;
  }
  .mean {
    fill: none;
    stroke: var(--text);
    stroke-width: 2;
    stroke-linejoin: round;
  }
  .bar {
    stroke: var(--text);
    stroke-width: 2;
  }
  .switch {
    stroke: var(--text);
    stroke-width: 2;
  }
  /* Debut de l'etape 2 : trait plein de 2 px, sans texte (la bande de l'etape 1 se prolonge, elle ne recommence pas). */
  .stage {
    stroke: var(--text);
    stroke-width: 2;
  }
  /* Vraie valeur : tirets longs, pour ne pas se confondre avec la moyenne (trait plein de meme epaisseur). */
  .truth {
    stroke: var(--text);
    stroke-width: 2;
    stroke-dasharray: 8 4;
  }
  .diamond {
    fill: var(--text);
  }
  .cursor {
    stroke: var(--accent);
    stroke-width: 3;
  }
  .mark {
    fill: var(--text);
    font-size: 14px;
    font-weight: 600;
    /* Halo : le mot reste lisible la ou il croise un trace. */
    paint-order: stroke;
    stroke: var(--panel);
    stroke-width: 3px;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs) var(--space-md);
    margin: var(--space-xs) 0 0;
    padding: 0;
    list-style: none;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .legend li {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
  }
  .legend svg {
    flex: none;
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
