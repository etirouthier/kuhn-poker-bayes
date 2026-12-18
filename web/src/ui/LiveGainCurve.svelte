<script lang="ts">
  /**
   * Courbe du gain cumule de l'apprenant contre Nash (LIVE-05, D-15), a la place du bloc vide : deux series sur les memes donnes,
   * « Vous » (trait plein epais, disques) et Nash (tirets, triangles), les gains REALISES de la partie, des entiers. Modele de
   * `GainCurve` (phase 3) : ligne de zero, marques toutes les N/10 mains, etiquettes directes a droite, trait du curseur a la main
   * choisie, legende HTML et table equivalente toujours visible. Le curseur (`lv-gain-scrub`, de 1 au nombre de mains terminees)
   * choisit la main de `lv-gap` et de la table ; il n'y a pas de lecture automatique.
   *
   * Aucun gain n'est ecrit dans le SVG (seulement des mots traduits et des graduations produites par `charts/scale.ts`). Seul le
   * cumul de Nash est montre, jamais son gain d'une main ni un gain espere sous la vraie CPD de J1 : ils trahiraient la carte cachee
   * (Pitfall 8, T-04-27). L'ecart « vous moins Nash » est un entier, jamais colore : le signe et le chiffre portent le sens.
   * Au-dela de 2 000 mains, `envelope` borne le trace sans perdre les extremes. Les nombres viennent du store.
   */
  import { Rational } from '../core/num/rational'
  import { gainSeries, play, setGainCursor } from '../state/liveplay.svelte'
  import { locale, t } from '../state/locale.svelte'
  import Marker from './charts/Marker.svelte'
  import { envelope, integerTicks, linearScale, markerPoints, niceTicks, spreadLabels, tickLabel } from './charts/scale'
  import { formatCount } from './format'
  import Frac from './Frac.svelte'

  type Id = 'you' | 'nash'
  const IDS: readonly Id[] = ['you', 'nash']
  /** Forme de la marque de chaque serie : la meme grammaire que sur toute la page. */
  const SHAPE: Record<Id, 'disc' | 'triangle'> = { you: 'disc', nash: 'triangle' }
  /** Ordre de trace : Nash d'abord, la serie d'emphase (trait le plus epais) au-dessus. */
  const DRAW_ORDER: readonly Id[] = ['nash', 'you']
  /** Au-dela de ce nombre de mains, le trace est borne par `envelope`. */
  const ENVELOPE_FROM = 2000

  const lang = $derived(locale.lang)
  const series = $derived(gainSeries())
  const total = $derived(series.you.length)
  const chosen = $derived(Math.min(Math.max(play.gainCursor, 1), Math.max(total, 1)))
  const youAt = $derived(series.you[chosen - 1] ?? 0)
  const nashAt = $derived(series.nash[chosen - 1] ?? 0)
  const gap = $derived(youAt - nashAt)

  // ---- Geometrie (viewBox 360 x 264) ----
  const LEFT = 52
  const RIGHT = 254
  const TOP = 28
  const BOTTOM = 228
  const COLUMNS = 360
  const LABEL_GAP = 24

  const yBounds = $derived.by((): [number, number] => {
    // La ligne de zero est toujours dans le cadre.
    let lo = 0
    let hi = 0
    for (const id of IDS) {
      for (const v of series[id]) {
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

  /** Points du trait : la serie entiere, ou son enveloppe au-dela de `ENVELOPE_FROM` mains. Une main seule n'a pas de trait. */
  const polylines = $derived.by(() => {
    const out = {} as Record<Id, string>
    for (const id of IDS) {
      const points =
        total > ENVELOPE_FROM ? envelope(series[id], COLUMNS) : series[id].map((v, i) => ({ i, v }))
      out[id] = total < 2 ? '' : points.map((p) => `${r1(sx(p.i + 1))},${r1(sy(p.v))}`).join(' ')
    }
    return out
  })
  const every = $derived(Math.max(1, Math.round(total / 10)))
  /** Une marque toutes les N/10 mains et a la derniere ; une seule main donne une seule marque (D-15). */
  const marks = $derived.by(() => {
    const out = {} as Record<Id, { k: number; x: number; y: number }[]>
    const hands = markerPoints(total, every).filter((k) => k >= 1)
    for (const id of IDS) out[id] = hands.map((k) => ({ k, x: sx(k), y: sy(series[id][k - 1]!) }))
    return out
  })
  // Etiquettes directes a l'extremite droite, ecartees pour ne jamais se chevaucher.
  const labelY = $derived.by(() => {
    const ys = spreadLabels(
      IDS.map((id) => sy(series[id][total - 1] ?? 0)),
      LABEL_GAP,
      [TOP, BOTTOM],
    )
    return { you: ys[0]!, nash: ys[1]! } satisfies Record<Id, number>
  })
  const curX = $derived(sx(chosen))
  const curAnchor = $derived(curX > (LEFT + RIGHT) / 2 ? 'end' : 'start')

  const atText = $derived(t('mt.curve.at', { k: formatCount(chosen, lang), n: formatCount(total, lang) }))
  const altText = $derived(t('live.gain.curve.alt', { n: formatCount(total, lang) }))
  const nameOf = (id: Id): string => (id === 'you' ? t('live.gain.you') : t('mt.s.nash'))
  const styleOf = (id: Id): string => (id === 'you' ? t('live.style.you') : t('mt.style.nash'))
  const cumAt = (id: Id): number => (id === 'you' ? youAt : nashAt)

  function onScrub(event: Event & { currentTarget: HTMLInputElement }): void {
    setGainCursor(Number(event.currentTarget.value))
  }
</script>

<div class="curve" data-testid="lv-gain-block">
  <div class="gap" role="status" aria-live="polite" data-testid="lv-gap" data-kind="exact" data-value={String(gap)}>
    <span class="gap-label">{t('live.gain.gap')}</span>
    <span class="gap-value"><Frac value={Rational.of(gap)} signed /></span>
  </div>

  <div class="layout">
    <div class="left">
      <p class="visually-hidden" id="lv-gain-alt">{altText}</p>
      <svg
        viewBox="0 0 360 264"
        role="img"
        aria-labelledby="live-gain-title lv-gain-alt"
        data-testid="lv-gain-curve"
        data-hand={chosen}
      >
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
        <line x1={LEFT} x2={RIGHT} y1={sy(0)} y2={sy(0)} class="zero" data-testid="lv-gain-zero" />

        {#each DRAW_ORDER as id (id)}
          <polyline points={polylines[id]} class="line" data-series={id} data-testid="lv-gain-line-{id}" />
          {#each marks[id] as m (m.k)}
            <Marker shape={SHAPE[id]} x={m.x} y={m.y} />
          {/each}
        {/each}

        {#each IDS as id (id)}
          <text x={RIGHT + 12} y={labelY[id] + 5} class="label" text-anchor="start" data-testid="lv-gain-label-{id}">{nameOf(id)}</text>
        {/each}

        <line x1={curX} x2={curX} y1={TOP} y2={BOTTOM} class="cursor" data-testid="lv-gain-cursor" />
        <text x={curX + (curAnchor === 'end' ? -6 : 6)} y="16" class="mark" text-anchor={curAnchor}>{t('mt.curve.cursor')}</text>
      </svg>

      <div class="scrub">
        <input
          type="range"
          min="1"
          max={total}
          step="1"
          value={chosen}
          aria-label={t('mt.curve.scrub')}
          aria-valuetext={atText}
          data-testid="lv-gain-scrub"
          oninput={onScrub}
        />
        <p class="at" data-testid="lv-gain-at" data-hand={chosen}>{atText}</p>
      </div>
    </div>

    <div class="right">
      <ul class="legend" data-testid="lv-gain-legend">
        {#each IDS as id (id)}
          <li data-testid="lv-gain-legend-{id}">
            <svg class="pict" viewBox="0 0 32 16" aria-hidden="true" focusable="false">
              <line x1="1" x2="31" y1="8" y2="8" class="line" data-series={id} />
              <Marker shape={SHAPE[id]} x={16} y={8} />
            </svg>
            <span class="name">{nameOf(id)}</span>
            <span class="style">{styleOf(id)}</span>
          </li>
        {/each}
      </ul>

      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class="scroll" role="region" tabindex="0" aria-label={t('live.gain.table.caption')}>
        <table data-testid="lv-gain-table">
          <caption>{t('live.gain.table.caption')}</caption>
          <tbody>
            {#each IDS as id (id)}
              <tr data-testid="lv-gain-row-{id}">
                <th scope="row">{nameOf(id)}</th>
                <td>
                  <span data-testid="lv-gain-cum-{id}" data-kind="exact" data-value={String(cumAt(id))}>
                    <Frac value={Rational.of(cumAt(id))} signed />
                  </span>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  </div>
</div>

<style>
  .gap {
    display: inline-flex;
    flex-direction: column;
    gap: var(--space-xs);
    margin-bottom: var(--space-md);
    padding: var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  .gap-label {
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .gap-value {
    font-size: var(--size-display);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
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
  svg[data-testid='lv-gain-curve'] {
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
  /* Grammaire des series (UI-SPEC « Graphiques ») : plein epais pour vous, tirets pour Nash ; la forme des marques fait le reste. */
  .line {
    fill: none;
    stroke: var(--text);
    stroke-width: 2;
    stroke-linejoin: round;
  }
  .line[data-series='you'] {
    stroke-width: 3;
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
  /* Region defilante focalisable de la table equivalente ; `position: relative` ancre le texte masque a la region. */
  .scroll {
    position: relative;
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
  }
  tbody th {
    position: sticky;
    left: 0;
    background: var(--surface);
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
  @media (min-width: 960px) {
    .layout {
      grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    }
  }
</style>
