<script lang="ts">
  /**
   * Pictogramme d'une serie (phase 5) : le trait et la marque de la serie sur 32 x 16, identiques a ceux du graphique. Partage par
   * la legende de `AgentCurve` et par les cases de `SeriesToggles`, pour que la legende et la case montrent exactement le meme dessin.
   * Decoratif : `aria-hidden`, le nom et le mot du style sont a cote, en texte.
   */
  import type { SeriesId } from '../state/agents.svelte'
  import Marker from './charts/Marker.svelte'
  import { SERIES_SHAPE, SERIES_STROKE } from './charts/seriesStyle'

  let { id }: { id: SeriesId } = $props()

  const stroke = $derived(SERIES_STROKE[id])
</script>

<svg class="pict" viewBox="0 0 32 16" aria-hidden="true" focusable="false" data-series={id}>
  <line
    x1="1"
    x2="31"
    y1="8"
    y2="8"
    fill="none"
    stroke-width={stroke.width}
    stroke-dasharray={stroke.dash ?? undefined}
    style:stroke={stroke.muted ? 'var(--text-muted)' : 'var(--text)'}
  />
  <Marker shape={SERIES_SHAPE[id]} x={16} y={8} />
</svg>

<style>
  /* Meme taille que la legende des graphiques de la phase 4 : `--chart-marker` x 4 sur x 2. */
  .pict {
    flex: none;
    width: calc(var(--chart-marker) * 4);
    height: calc(var(--chart-marker) * 2);
  }
</style>
