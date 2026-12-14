<script lang="ts">
  /**
   * Illustration de la table de comparaison (#est-comparaison, EST-03) : une ligne par parametre, un axe de 0 a 1,
   * un losange plein (vraie valeur), un carre creux (naif) et un disque plein (EM). Une valeur absente (`null`) n'a
   * aucune marque : le texte `est.nodata` est ecrit sur la ligne, jamais un zero ni la valeur de depart (D-06). Un EM
   * interrompu n'a pas de marque non plus. Le graphique est une illustration, pas une commande : aucun survol,
   * aucune info-bulle. Aucun nombre de donnee dans le SVG : les `<text>` sont des noms de parametres, `est.nodata` et
   * les graduations de l'axe produites par `charts/scale.ts` ; toutes les valeurs sont dans la table qui precede.
   * La position d'une marque est une pure geometrie (la vraie valeur exacte k/12 est ramenee a un flottant pour la
   * seule position). Les series n'utilisent jamais la couleur d'accent.
   */
  import { PARAM_IDS, estimation, paramParts, type ParamId } from '../state/estimation.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { UNIT_TICKS, linearScale, spreadLabels, tickLabel } from './charts/scale'
  import Marker from './charts/Marker.svelte'
  import { withSubscripts } from './notation'

  const result = $derived(estimation())
  const lang = $derived(locale.lang)

  const LEFT = 48
  const RIGHT = 344
  const TOP = 16
  const BOTTOM = 200
  const ROW = (BOTTOM - TOP) / PARAM_IDS.length
  const GAP = 15
  const sx = linearScale([0, 1], [LEFT, RIGHT])

  type Series = 'true' | 'naive' | 'em'
  /** Decalage vertical de chaque serie dans sa ligne : deux series de meme valeur restent toutes deux visibles. */
  const SERIES: { key: Series; dy: number; shape: 'diamond' | 'square' | 'disc' }[] = [
    { key: 'true', dy: -9, shape: 'diamond' },
    { key: 'naive', dy: 0, shape: 'square' },
    { key: 'em', dy: 9, shape: 'disc' },
  ]

  type Mark = { key: Series; shape: 'diamond' | 'square' | 'disc'; x: number; y: number }
  type Row = {
    id: ParamId
    y: number
    symbol: ReturnType<typeof withSubscripts>
    marks: Mark[]
    absent: { key: Series; y: number }[]
  }

  const rows = $derived.by((): Row[] => {
    const emOk = result.em.status === 'ok'
    return PARAM_IDS.map((id, i): Row => {
      const { kind, card } = paramParts(id)
      const sym = kind === 'bet' ? 'theta' : 'phi'
      const truth = result.trueP1[kind][card]
      const values: Record<Series, number | null> = {
        true: Number(truth.n) / Number(truth.d),
        naive: result.naive[sym][card],
        em: emOk ? result.em[sym][card] : null,
      }
      const y = TOP + (i + 0.5) * ROW
      const marks: Mark[] = []
      const wanted: { key: Series; y: number }[] = []
      for (const s of SERIES) {
        const v = values[s.key]
        if (v !== null) marks.push({ key: s.key, shape: s.shape, x: sx(v), y: y + s.dy })
        // Une valeur absente (hors EM interrompu, qui n'est pas « aucune donnee ») : le texte est ecrit a la place de la marque.
        else if (s.key !== 'em' || emOk) wanted.push({ key: s.key, y: y + s.dy + 5 })
      }
      const placed = spreadLabels(
        wanted.map((w) => w.y),
        GAP,
        [y - ROW / 2 + 12, y + ROW / 2 - 3],
      )
      return {
        id,
        y,
        symbol: withSubscripts(`${kind === 'bet' ? 'θ' : 'φ'}_${card}`),
        marks,
        absent: wanted.map((w, j) => ({ key: w.key, y: placed[j]! })),
      }
    })
  })
</script>

<figure class="plot">
  <p class="title" id="est-plot-title">{t('est.plot.title')}</p>
  <p class="visually-hidden" id="est-plot-alt">{t('est.plot.alt')}</p>
  <svg viewBox="0 0 360 240" role="img" aria-labelledby="est-plot-title est-plot-alt" data-testid="est-plot">
    <rect x="0" y="0" width="360" height="240" rx="8" class="bg" />
    {#each UNIT_TICKS as v (v)}
      <line x1={sx(v)} x2={sx(v)} y1={TOP} y2={BOTTOM} class="grid" />
      <text x={sx(v)} y={BOTTOM + 20} class="tick" text-anchor="middle">{tickLabel(v, lang)}</text>
    {/each}
    <line x1={LEFT} x2={RIGHT} y1={BOTTOM} y2={BOTTOM} class="axis" />
    <line x1={LEFT} x2={LEFT} y1={TOP} y2={BOTTOM} class="axis" />

    {#each rows as row (row.id)}
      <g data-testid={`est-plot-row-${row.id}`}>
        <text x={LEFT - 8} y={row.y + 5} class="name" text-anchor="end">{#each row.symbol as piece}{#if piece.sub}<tspan dy="4" class="sub">{piece.text}</tspan>{:else}{piece.text}{/if}{/each}</text>
        {#each row.marks as mark (mark.key)}
          <g data-testid={`est-plot-${row.id}-${mark.key}`}>
            <Marker shape={mark.shape} x={mark.x} y={mark.y} />
          </g>
        {/each}
        {#each row.absent as gone (gone.key)}
          <text x={LEFT + 8} y={gone.y} class="nodata" text-anchor="start" data-testid={`est-plot-${row.id}-nodata-${gone.key}`}>{t('est.nodata')}</text>
        {/each}
      </g>
    {/each}
  </svg>

  <ul class="legend" data-testid="est-plot-legend">
    {#each SERIES as s (s.key)}
      <li>
        <svg class="pict" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <Marker shape={s.shape} x={8} y={8} />
        </svg>
        {t(`est.mark.${s.key}`)}
      </li>
    {/each}
  </ul>
</figure>

<style>
  .plot {
    min-width: 0;
    margin: 0;
  }
  .title {
    margin: 0 0 var(--space-xs);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  svg[data-testid='est-plot'] {
    display: block;
    width: 100%;
    height: auto;
    max-height: 480px;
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
  .name {
    fill: var(--text);
    font-size: var(--size-label);
  }
  .sub {
    font-size: 0.75em;
  }
  .nodata {
    fill: var(--text-muted);
    font-size: var(--size-label);
    /* Halo : le texte reste lisible la ou il croise un quadrillage ou une marque. */
    paint-order: stroke;
    stroke: var(--panel);
    stroke-width: 3px;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs) var(--space-md);
    margin: var(--space-sm) 0 0;
    padding: 0;
    list-style: none;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .legend li {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
  }
  /* Pictogramme de legende : meme Marker que le graphique, a la taille du jeton (viewBox 16 = deux marques). */
  .pict {
    flex: none;
    width: calc(var(--chart-marker) * 2);
    height: calc(var(--chart-marker) * 2);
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
