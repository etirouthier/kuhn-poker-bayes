<script lang="ts">
  /**
   * Petit multiple d'un agent dans la moyenne sur de nombreux J1 (phase 5, LIVE-09, D-08, D-10) : un graphique par agent, les cinq sur le
   * MEME axe des mains et la MEME echelle verticale (`yDomain`, la comparaison est le but). On y voit quatre choses, que la legende
   * HTML unique nomme (`AverageLegend`) :
   *  - la moyenne sur les J1 : trait plein de 2 px ;
   *  - la dispersion ENTRE J1 (centiles 5 et 95) : bande claire (aplat a 0,12), bords pointilles `2 4` ;
   *  - l'incertitude sur la MOYENNE (intervalle a 95 %) : bande foncee (aplat a 0,35), bords pleins ;
   *  - la partie de l'apprenant : trait plein de 3 px a disques, identique dans les cinq graphiques.
   * L'intensite ET le style des bords distinguent les deux bandes, jamais la teinte. Sous deux J1 aucune bande n'existe (jamais une bande
   * de largeur nulle) : la moyenne seule est tracee. En regret, la courbe de l'apprenant est ABSENTE avant « Reveler J1 » (son regret se
   * mesure contre la vraie CPD de J1) ; le reste du graphique s'affiche.
   *
   * Aucun nombre de donnee dans le SVG : seulement des graduations de l'axe des mains et de l'axe des valeurs, et le mot du curseur ;
   * chaque valeur est dans `AverageTable`. Le composant ne lit que le resultat de la moyenne et des acces gardes du store.
   */
  import { handAxisMax } from '../core/posterior/constants'
  import type { AgentId } from '../core/agents/constants'
  import { agents, learnerRegretSeries, shownHand } from '../state/agents.svelte'
  import { gainSeries } from '../state/liveplay.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { bandRuns, runAreaPath, runEdgePath, type BandKind } from './charts/averageBand'
  import Marker from './charts/Marker.svelte'
  import { integerTicks, linearScale, markerPoints, niceTicks, tickLabel } from './charts/scale'
  import { seriesName } from './charts/seriesStyle'
  import { formatCount } from './format'
  import MethodBadge from './MethodBadge.svelte'

  let { agent, yDomain }: { agent: AgentId; yDomain: [number, number] } = $props()

  const lang = $derived(locale.lang)
  const result = $derived(agents.avg.result)
  const metric = $derived(agents.avg.metric)
  const hands = $derived(result?.hands ?? 0)
  const points = $derived(result === null ? [] : result[metric][agent])
  /** L'horizon du VOI est celui du calcul (sa provenance), pas celui que l'apprenant a choisi depuis. */
  const horizon = $derived(agents.avg.setting?.horizon ?? agents.horizon)
  const name = $derived(seriesName(agent, horizon, lang))
  const metricWord = $derived(t(`agents.avg.metric.${metric}`).toLocaleLowerCase(lang))

  /** La partie de l'apprenant sur les mains de la moyenne ; `null` (regret avant la revelation) : aucune courbe. */
  const you = $derived.by((): readonly number[] | null => {
    const series = metric === 'gain' ? gainSeries().you : learnerRegretSeries()
    return series === null ? null : series.slice(0, hands)
  })

  // ---- Geometrie (viewBox 360 x 192, meme cadre que `PosteriorBand`) ----
  const LEFT = 52
  const RIGHT = 344
  const TOP = 20
  const BOTTOM = 152
  const axisMax = $derived(handAxisMax(hands))
  const sx = $derived(linearScale([0, axisMax], [LEFT, RIGHT]))
  const sy = $derived(linearScale(yDomain, [BOTTOM, TOP]))
  const xTicks = $derived(integerTicks(axisMax, 4))
  const yTicks = $derived(niceTicks(yDomain[0], yDomain[1]))
  const r1 = (x: number): number => Math.round(x * 10) / 10
  const line = (values: readonly number[]): string => (values.length < 2 ? '' : values.map((v, i) => `${r1(sx(i + 1))},${r1(sy(v))}`).join(' '))

  const meanLine = $derived(line(points.map((p) => p.mean)))
  const youLine = $derived(you === null ? '' : line(you))
  const EDGES = ['hi', 'lo'] as const
  const BANDS: readonly { kind: BandKind; opacity: number; dash: string | null }[] = [
    { kind: 'spread', opacity: 0.12, dash: '2 4' },
    { kind: 'ci', opacity: 0.35, dash: null },
  ]
  const runs = $derived(Object.fromEntries(BANDS.map((b) => [b.kind, bandRuns(points, b.kind, metric)])) as Record<BandKind, ReturnType<typeof bandRuns>>)

  /** Une marque toutes les N/10 mains et a la derniere, sur la partie de l'apprenant. */
  const every = $derived(Math.max(1, Math.round(hands / 10)))
  const marks = $derived(
    you === null ? [] : markerPoints(hands, every).filter((k) => k >= 1 && k <= you.length).map((k) => ({ k, x: sx(k), y: sy(you[k - 1]!) })),
  )

  /** Main du curseur partage, bornee aux mains de la moyenne. */
  const chosen = $derived(Math.min(Math.max(shownHand(), 1), Math.max(hands, 1)))
  const curX = $derived(sx(chosen))
  const curAnchor = $derived(curX > (LEFT + RIGHT) / 2 ? 'end' : 'start')
  const meanAtCursor = $derived(points[chosen - 1]?.mean ?? null)

  const base = $derived(`ag-avgband-${agent}`)
  const title = $derived(t('agents.avg.chart.title', { agent: name, metric: metricWord }))
  const alt = $derived(
    t('agents.avg.alt', { metric: metricWord, agent: name, max: formatCount(axisMax, lang), n: formatCount(result?.j1Done ?? 0, lang) }),
  )
</script>

{#if result !== null}
  <figure class="fig">
    <figcaption class="head">
      <span class="title" id="{base}-title">{title}</span>
      <MethodBadge method="sampled" />
    </figcaption>
    <p class="visually-hidden" id="{base}-alt">{alt}</p>
    <svg
      viewBox="0 0 360 192"
      role="img"
      aria-labelledby="{base}-title {base}-alt"
      data-testid={base}
      data-axis-max={axisMax}
      data-y-min={yDomain[0]}
      data-y-max={yDomain[1]}
      data-hand={chosen}
    >
      <rect x="0" y="0" width="360" height="192" rx="8" class="bg" />
      {#each yTicks as v (v)}
        <line x1={LEFT} x2={RIGHT} y1={sy(v)} y2={sy(v)} class="grid" />
        <text x={LEFT - 4} y={sy(v) + 4} class="tick" text-anchor="end">{tickLabel(v, lang)}</text>
      {/each}
      {#each xTicks as v (v)}
        <text x={sx(v)} y={BOTTOM + 16} class="tick" text-anchor="middle">{tickLabel(v, lang)}</text>
      {/each}
      <line x1={LEFT} x2={RIGHT} y1={BOTTOM} y2={BOTTOM} class="axis" />
      <line x1={LEFT} x2={LEFT} y1={TOP} y2={BOTTOM} class="axis" />
      {#if yDomain[0] < 0 && yDomain[1] > 0}
        <line x1={LEFT} x2={RIGHT} y1={sy(0)} y2={sy(0)} class="axis" data-testid="{base}-zero" />
      {/if}

      <!-- Les bandes d'abord (la claire, puis la foncee), la moyenne et la partie de l'apprenant au-dessus. -->
      {#each BANDS as band (band.kind)}
        {#each runs[band.kind] as run, i (i)}
          {#if run.length >= 2}
            <path d={runAreaPath(run, sx, sy)} class="area" fill-opacity={band.opacity} data-testid="{base}-{band.kind}-area" />
            {#each EDGES as edge (edge)}
              <path
                d={runEdgePath(run, sx, sy, edge)}
                class="edge"
                stroke-width="1"
                stroke-dasharray={band.dash ?? undefined}
                data-testid="{base}-{band.kind}-edge"
              />
            {/each}
          {:else}
            <!-- Une seule main : la bande n'est qu'une barre verticale (meme grammaire de bords). -->
            <line
              x1={sx(run[0]!.k)}
              x2={sx(run[0]!.k)}
              y1={sy(run[0]!.lo)}
              y2={sy(run[0]!.hi)}
              class="edge"
              stroke-width={band.kind === 'ci' ? 4 : 1}
              stroke-dasharray={band.dash ?? undefined}
              data-testid="{base}-{band.kind}-bar"
            />
          {/if}
        {/each}
      {/each}

      <polyline points={meanLine} class="mean" stroke-width="2" data-testid="{base}-mean" />
      {#if points.length === 1}
        <Marker shape="square" x={sx(1)} y={sy(points[0]!.mean)} />
      {/if}

      {#if you !== null}
        <polyline points={youLine} class="you" stroke-width="3" data-testid="{base}-you" />
        <g data-testid="{base}-you-marks">
          {#each marks as m (m.k)}
            <Marker shape="disc" x={m.x} y={m.y} />
          {/each}
        </g>
      {/if}

      <line x1={curX} x2={curX} y1={TOP} y2={BOTTOM} class="cursor" data-testid="{base}-cursor" />
      {#if meanAtCursor !== null}
        <circle cx={curX} cy={sy(meanAtCursor)} r="4" class="dot" />
      {/if}
      <text x={curX + (curAnchor === 'end' ? -6 : 6)} y="14" class="mark" text-anchor={curAnchor}>{t('agents.cursor.label')}</text>
    </svg>
  </figure>
{/if}

<style>
  .fig {
    min-width: 0;
    margin: 0 0 var(--space-md);
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-sm);
    margin-bottom: var(--space-sm);
  }
  .title {
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  svg {
    display: block;
    width: 100%;
    height: auto;
    max-height: 380px;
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
  /* Deux aplats `--text-muted` d'opacite differente (0,12 et 0,35, donnees par `fill-opacity`) ; leurs bords portent le contraste. */
  .area {
    fill: var(--text-muted);
  }
  .edge {
    fill: none;
    stroke: var(--text-muted);
  }
  .mean {
    fill: none;
    stroke: var(--text);
    stroke-linejoin: round;
  }
  .you {
    fill: none;
    stroke: var(--text);
    stroke-linejoin: round;
  }
  /* L'accent marque la main affichee, jamais une serie. */
  .cursor {
    stroke: var(--accent);
    stroke-width: 3;
  }
  .dot {
    fill: var(--accent);
    stroke: var(--panel);
    stroke-width: 2;
  }
  .mark {
    fill: var(--text);
    font-size: 12px;
    font-weight: 600;
    paint-order: stroke;
    stroke: var(--panel);
    stroke-width: 3px;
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
