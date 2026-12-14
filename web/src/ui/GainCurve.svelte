<script lang="ts">
  /**
   * Sous-section #match-courbe (EST-08, D-10) : le gain cumule des quatre J2 sur les memes donnes, avec un curseur de
   * donne. Le match est calcule d'un bloc : rien n'est anime et il n'y a pas de lecteur (pas de lecture automatique).
   * La donne choisie (`mt.deal`, de 0 a N) est la meme que celle de la liste des donnes : une seule source (T-03-33).
   *
   * Aucun gain n'est ecrit dans le SVG (T-03-22) : seuls des noms de strategie, un mot traduit et des graduations produites
   * par `charts/scale.ts` y figurent. Les valeurs exactes a la donne choisie sont dans la table equivalente, toujours
   * visible, qui est l'alternative textuelle du graphique (entiers, `Frac signed`, jamais colores). La courbe est
   * sous-echantillonnee par `envelope` (minimum et maximum de chaque colonne, ordre conserve : aucun extreme n'est perdu) et
   * les marques ne sont posees que toutes les N/10 donnes.
   */
  import { STRATEGY_IDS, type StrategyId } from '../core/match/script'
  import { cumulative } from '../core/match/stats'
  import { Rational } from '../core/num/rational'
  import { locale, t } from '../state/locale.svelte'
  import { chosenDeal, matchResult, setDeal } from '../state/match.svelte'
  import Marker from './charts/Marker.svelte'
  import { envelope, integerTicks, linearScale, markerPoints, niceTicks, spreadLabels, tickLabel } from './charts/scale'
  import { formatCount } from './format'
  import Frac from './Frac.svelte'

  const result = $derived(matchResult())
  const lang = $derived(locale.lang)
  const total = $derived(result.play.scripts.length)
  const deal = $derived(chosenDeal())

  /** Forme de la marque de chaque serie : meme grammaire que sur toute la page. */
  const SHAPE: Record<StrategyId, 'diamond' | 'disc' | 'square' | 'triangle'> = {
    oracle: 'diamond',
    em: 'disc',
    naive: 'square',
    nash: 'triangle',
  }
  /** Ordre de trace : l'oracle, trait le plus epais, est dessine en dernier (au-dessus). */
  const DRAW_ORDER: readonly StrategyId[] = ['nash', 'naive', 'em', 'oracle']

  // ---- Geometrie (viewBox 360 x 264) ----
  const LEFT = 52
  const RIGHT = 254
  const TOP = 28
  const BOTTOM = 228
  const COLUMNS = 360
  // Ecart minimal entre deux etiquettes : la boite d'un texte de 14 px mesure environ 22 px de haut, 16 la faisait recouvrir sa voisine.
  const LABEL_GAP = 24

  const cum = $derived.by(() => {
    const out = {} as Record<StrategyId, number[]>
    for (const id of STRATEGY_IDS) out[id] = cumulative(result.play.gains[id])
    return out
  })
  const yBounds = $derived.by((): [number, number] => {
    // La ligne de zero est toujours dans le cadre.
    let lo = 0
    let hi = 0
    for (const id of STRATEGY_IDS) {
      for (const v of cum[id]) {
        if (v < lo) lo = v
        if (v > hi) hi = v
      }
    }
    return hi > lo ? [lo, hi] : [-1, 1]
  })
  const sx = $derived(linearScale([0, Math.max(total, 1)], [LEFT, RIGHT]))
  const sy = $derived(linearScale(yBounds, [BOTTOM, TOP]))
  const xTicks = $derived(integerTicks(total, 4))
  const yTicks = $derived(niceTicks(yBounds[0], yBounds[1]))
  const r1 = (x: number): number => Math.round(x * 10) / 10

  const polylines = $derived.by(() => {
    const out = {} as Record<StrategyId, string>
    for (const id of STRATEGY_IDS) {
      out[id] = envelope(cum[id], COLUMNS)
        .map((p) => `${r1(sx(p.i))},${r1(sy(p.v))}`)
        .join(' ')
    }
    return out
  })
  const every = $derived(Math.max(1, Math.round(total / 10)))
  const marks = $derived.by(() => {
    const out = {} as Record<StrategyId, { k: number; x: number; y: number }[]>
    for (const id of STRATEGY_IDS) {
      out[id] = markerPoints(total, every).map((k) => ({ k, x: sx(k), y: sy(cum[id][k]!) }))
    }
    return out
  })
  // Etiquettes directes a l'extremite droite, ecartees pour ne jamais se chevaucher.
  const labelY = $derived.by(() => {
    const ys = spreadLabels(
      STRATEGY_IDS.map((id) => sy(cum[id][total]!)),
      LABEL_GAP,
      [TOP, BOTTOM],
    )
    const out = {} as Record<StrategyId, number>
    STRATEGY_IDS.forEach((id, i) => {
      out[id] = ys[i]!
    })
    return out
  })
  const curX = $derived(sx(deal))
  const curAnchor = $derived(curX > (LEFT + RIGHT) / 2 ? 'end' : 'start')

  const atText = $derived(t('mt.curve.at', { k: formatCount(deal, lang), n: formatCount(total, lang) }))
  const altText = $derived(t('mt.curve.alt', { n: formatCount(total, lang) }))

  function onScrub(event: Event & { currentTarget: HTMLInputElement }): void {
    setDeal(Number(event.currentTarget.value))
  }
</script>

<section id="match-courbe" class="sub" aria-labelledby="mt-curve-title">
  <h3 id="mt-curve-title">{t('mt.curve.title')}</h3>

  <div class="layout">
    <div class="left">
      <p class="visually-hidden" id="mt-curve-alt">{altText}</p>
      <svg viewBox="0 0 360 264" role="img" aria-labelledby="mt-curve-title mt-curve-alt" data-testid="mt-curve" data-deal={deal}>
        <rect x="0" y="0" width="360" height="264" rx="8" class="bg" />
        {#each yTicks as v (v)}
          <line x1={LEFT} x2={RIGHT} y1={sy(v)} y2={sy(v)} class="grid" />
          <text x={LEFT - 6} y={sy(v) + 4} class="tick" text-anchor="end">{tickLabel(v, lang)}</text>
        {/each}
        {#each xTicks as v (v)}
          <text x={sx(v)} y={BOTTOM + 18} class="tick" text-anchor="middle">{tickLabel(v, lang)}</text>
        {/each}
        <line x1={LEFT} x2={RIGHT} y1={BOTTOM} y2={BOTTOM} class="axis" />
        <line x1={LEFT} x2={LEFT} y1={TOP} y2={BOTTOM} class="axis" />
        <line x1={LEFT} x2={RIGHT} y1={sy(0)} y2={sy(0)} class="zero" data-testid="mt-curve-zero" />

        {#each DRAW_ORDER as id (id)}
          <polyline points={polylines[id]} class="line" data-series={id} data-testid="mt-curve-line-{id}" />
          {#each marks[id] as m (m.k)}
            <Marker shape={SHAPE[id]} x={m.x} y={m.y} />
          {/each}
        {/each}

        {#each STRATEGY_IDS as id (id)}
          <text x={RIGHT + 12} y={labelY[id] + 5} class="label" text-anchor="start" data-testid="mt-curve-label-{id}">{t(`mt.s.${id}`)}</text>
        {/each}

        <line x1={curX} x2={curX} y1={TOP} y2={BOTTOM} class="cursor" data-testid="mt-curve-cursor" />
        <text x={curX + (curAnchor === 'end' ? -6 : 6)} y="16" class="mark" text-anchor={curAnchor}>{t('mt.curve.cursor')}</text>
      </svg>

      <div class="scrub">
        <input
          type="range"
          min="0"
          max={total}
          step="1"
          value={deal}
          aria-label={t('mt.curve.scrub')}
          aria-valuetext={atText}
          data-testid="mt-curve-scrub"
          oninput={onScrub}
        />
        <p class="at" data-testid="mt-curve-at" data-deal={deal}>{atText}</p>
      </div>
    </div>

    <div class="right">
      <ul class="legend" data-testid="mt-curve-legend">
        {#each STRATEGY_IDS as id (id)}
          <li data-testid="mt-curve-legend-{id}">
            <svg class="pict" viewBox="0 0 32 16" aria-hidden="true" focusable="false">
              <line x1="1" x2="31" y1="8" y2="8" class="line" data-series={id} />
              <Marker shape={SHAPE[id]} x={16} y={8} />
            </svg>
            <span class="name">{t(`mt.s.${id}`)}</span>
            <span class="style">{t(`mt.style.${id}`)}</span>
          </li>
        {/each}
      </ul>

      <table data-testid="mt-curve-table">
        <caption>{t('mt.curve.table.caption')}</caption>
        <tbody>
          {#each STRATEGY_IDS as id (id)}
            {@const value = Rational.of(cum[id][deal]!)}
            <tr data-testid="mt-curve-row-{id}">
              <th scope="row">{t(`mt.s.${id}`)}</th>
              <td>
                <span data-testid="mt-curve-cum-{id}" data-kind="exact" data-value={value.toString()}>
                  <Frac {value} signed />
                </span>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>
</section>

<style>
  .sub {
    margin-top: var(--space-xl);
    padding-top: var(--space-lg);
    border-top: 1px solid var(--border);
  }
  h3 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    column-gap: var(--space-xl);
    row-gap: var(--space-md);
  }
  .left,
  .right {
    min-width: 0;
  }
  svg[data-testid='mt-curve'] {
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
  .axis,
  .zero {
    stroke: var(--border-strong);
    stroke-width: 1;
  }
  .tick {
    fill: var(--text-muted);
    font-size: var(--size-label);
  }
  /* Grammaire des series (UI-SPEC « Graphiques ») : trait, pointille ou tirets ; la forme des marques fait le reste. */
  .line {
    fill: none;
    stroke: var(--text);
    stroke-width: 2;
    stroke-linejoin: round;
  }
  .line[data-series='oracle'] {
    stroke-width: 3;
  }
  .line[data-series='naive'] {
    stroke: var(--text-muted);
    stroke-dasharray: 2 4;
  }
  .line[data-series='nash'] {
    stroke: var(--text-muted);
    stroke-dasharray: 8 6;
  }
  .label {
    fill: var(--text);
    font-size: 14px;
    font-weight: 600;
    /* Halo : l'etiquette reste lisible la ou elle croise un trait. */
    paint-order: stroke;
    stroke: var(--panel);
    stroke-width: 3px;
  }
  .cursor {
    stroke: var(--accent);
    stroke-width: 3;
  }
  .mark {
    fill: var(--text);
    font-size: 14px;
    font-weight: 600;
    paint-order: stroke;
    stroke: var(--panel);
    stroke-width: 3px;
  }
  .scrub {
    margin-top: var(--space-sm);
  }
  .scrub input {
    box-sizing: border-box;
    display: block;
    width: 100%;
    min-height: var(--touch-min);
    margin: 0;
    accent-color: var(--accent);
  }
  .at {
    margin: var(--space-xs) 0 0;
    font-weight: var(--weight-semibold);
  }
  .legend {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    margin: 0 0 var(--space-md);
    padding: 0;
    list-style: none;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .legend li {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
  }
  /* Pictogramme de legende : meme trait et meme Marker que le graphique (viewBox 32 x 16). */
  .pict {
    flex: none;
    width: calc(var(--chart-marker) * 4);
    height: calc(var(--chart-marker) * 2);
  }
  .name {
    font-weight: var(--weight-semibold);
  }
  .style {
    color: var(--text-muted);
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
  tbody th {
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
  @media (min-width: 640px) {
    .sub {
      margin-top: var(--space-2xl);
    }
  }
  @media (min-width: 960px) {
    .layout {
      grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    }
  }
</style>
