<script lang="ts">
  /**
   * Courbes du gain cumule et du regret cumule de « Vous » et des cinq agents (phase 5, LIVE-09, D-07), apres « Reveler J1 ». Un
   * composant, deux graphiques (`metric`) : le gain est un entier du jeu, le regret est mesure contre la meilleure reponse au vrai J1
   * et ne decroit jamais. La grammaire est celle de `LiveGainCurve` (axes, quadrillage, `linearScale`, `integerTicks`,
   * `spreadLabels`, `envelope`) : chaque serie a son trait ET sa marque (`charts/seriesStyle.ts`), une etiquette directe a droite
   * (deux series confondues partagent « A, B ») et une legende HTML ; la teinte ne porte jamais le sens. L'axe des mains suit
   * `handAxisMax` (une fonction pure du nombre de mains) ; `envelope` borne le trace des longues parties sans perdre les extremes.
   *
   * Le regret a en plus sa ligne de zero, etiquetee « meilleure reponse au vrai J1 (oracle) » : le zero est l'oracle, la base de
   * comparaison. L'oracle en tant que serie (gain espere) n'existe que dans le graphique du gain, et seulement si l'apprenant la coche.
   * Une serie decochee est retiree du trace, de ses etiquettes, de la legende et de l'alt, jamais de la table `AgentTable`. Aucune
   * serie cochee : `agents.series.none`, aucun trace.
   *
   * Aucun nombre de donnee dans le SVG : seulement des graduations de l'axe des mains et de l'axe des valeurs (`charts/scale.ts`), des
   * noms de serie et des mots traduits ; chaque valeur est dans la table. Le composant n'est monte qu'apres la revelation par
   * `Agents.svelte`, et ne lit que des acces gardes du store (`null` avant la revelation : aucune serie ne serait tracee).
   */
  import { handAxisMax } from '../core/posterior/constants'
  import { agentGainSeries, agents, learnerRegretSeries, oracleGainSeries, regretSeries, shownHand, type SeriesId } from '../state/agents.svelte'
  import { cumulativeGains, gainSeries } from '../state/liveplay.svelte'
  import { locale, t } from '../state/locale.svelte'
  import Marker from './charts/Marker.svelte'
  import { envelope, integerTicks, linearScale, markerPoints, niceTicks, spreadLabels, tickLabel } from './charts/scale'
  import { SERIES_ORDER, SERIES_SHAPE, SERIES_STROKE, seriesName, seriesStyleWord } from './charts/seriesStyle'
  import { formatCount } from './format'
  import SeriesPicto from './SeriesPicto.svelte'

  let { metric }: { metric: 'gain' | 'regret' } = $props()

  const lang = $derived(locale.lang)
  const base = $derived(`ag-curve-${metric}`)
  const titleId = $derived(metric === 'gain' ? 'agents-gain-title' : 'agents-regret-title')

  /** Les series cochees qui ont des valeurs : « Vous », les cinq agents et, pour le gain seulement, l'oracle s'il est coche. */
  const data = $derived.by((): Partial<Record<SeriesId, readonly number[]>> => {
    const out: Partial<Record<SeriesId, readonly number[]>> = {}
    for (const id of SERIES_ORDER) {
      if (!agents.series[id]) continue
      if (id === 'oracle' && metric !== 'gain') continue
      let values: readonly number[] | null
      if (id === 'you') values = metric === 'gain' ? gainSeries().you : learnerRegretSeries()
      else if (id === 'oracle') values = oracleGainSeries()
      else values = metric === 'gain' ? agentGainSeries(id) : regretSeries(id)
      if (values !== null) out[id] = values
    }
    return out
  })
  const ids = $derived(SERIES_ORDER.filter((id) => data[id] !== undefined))
  /** Mains terminees par l'apprenant : la longueur de l'axe (un agent en retard a une serie plus courte). */
  const total = $derived(cumulativeGains().hands)
  const axisMax = $derived(handAxisMax(total))
  const chosen = $derived(Math.min(Math.max(shownHand(), 1), Math.max(total, 1)))

  // ---- Geometrie (viewBox 360 x 264) ----
  const LEFT = 52
  const RIGHT = 196
  const TOP = 28
  /** Le bas du cadre laisse la place des graduations (+16) et, sous le graphique du regret, du nom de la ligne de zero (+34). */
  const BOTTOM = 220
  /** Colonnes du trace : au plus deux points par colonne (`envelope`). */
  const COLUMNS = 360
  /** Hauteur d'une ligne d'etiquette directe, et marge entre deux etiquettes. */
  const LINE_HEIGHT = 16
  const LABEL_MARGIN = 8

  const yBounds = $derived.by((): [number, number] => {
    // La ligne de zero est toujours dans le cadre ; le regret ne descend jamais sous elle.
    let lo = 0
    let hi = 0
    for (const id of ids) {
      for (const v of data[id]!) {
        if (v < lo) lo = v
        if (v > hi) hi = v
      }
    }
    if (hi > lo) return [lo, hi]
    return metric === 'regret' ? [0, 1] : [-1, 1]
  })
  const sx = $derived(linearScale([0, axisMax], [LEFT, RIGHT]))
  const sy = $derived(linearScale(yBounds, [BOTTOM, TOP]))
  const xTicks = $derived(integerTicks(axisMax, 4))
  const yTicks = $derived(niceTicks(yBounds[0], yBounds[1]))
  const r1 = (x: number): number => Math.round(x * 10) / 10

  /** Points du trait : l'enveloppe de la serie (la serie entiere tant qu'elle tient en deux points par colonne). Une main seule n'a pas de trait. */
  const polylines = $derived.by(() => {
    const out: Partial<Record<SeriesId, string>> = {}
    for (const id of ids) {
      const values = data[id]!
      out[id] = values.length < 2 ? '' : envelope(values, COLUMNS).map((p) => `${r1(sx(p.i + 1))},${r1(sy(p.v))}`).join(' ')
    }
    return out
  })
  const every = $derived(Math.max(1, Math.round(total / 10)))
  /** Une marque toutes les N/10 mains et a la derniere, sur les mains que la serie a jouees. */
  const marks = $derived.by(() => {
    const hands = markerPoints(total, every).filter((k) => k >= 1)
    const out: Partial<Record<SeriesId, { k: number; x: number; y: number }[]>> = {}
    for (const id of ids) {
      const values = data[id]!
      out[id] = hands.filter((k) => k <= values.length).map((k) => ({ k, x: sx(k), y: sy(values[k - 1]!) }))
    }
    return out
  })

  /** Etiquettes directes : une par valeur finale, les series confondues (meme valeur finale) partagent « A, B » ; ecartees pour ne jamais se chevaucher. */
  const labels = $derived.by(() => {
    const groups: { ids: SeriesId[]; last: number }[] = []
    for (const id of ids) {
      const values = data[id]!
      if (values.length === 0) continue
      const last = values[values.length - 1]!
      const same = groups.find((g) => Math.abs(g.last - last) < 1e-9)
      if (same === undefined) groups.push({ ids: [id], last })
      else same.ids.push(id)
    }
    const named = groups.map((g) => ({ ids: g.ids, last: g.last, lines: labelLines(g.ids.map((id) => seriesName(id, agents.horizon, lang))) }))
    const tallest = Math.max(1, ...named.map((g) => g.lines.length))
    const ys = spreadLabels(named.map((g) => sy(g.last)), tallest * LINE_HEIGHT + LABEL_MARGIN, [TOP, BOTTOM])
    return named.map((g, i) => ({ ids: g.ids, lines: g.lines, y: ys[i]!, top: ys[i]! + 5 - ((g.lines.length - 1) * LINE_HEIGHT) / 2 }))
  })

  /**
   * Les lignes d'une etiquette directe : un nom par ligne (« A, » puis « B »), et un nom long coupe avant sa parenthese (« Oracle » puis
   * « (gain espere) »), pour que l'etiquette tienne a droite du trace sans etre coupee par le cadre du graphique. Les virgules et les
   * espaces de fin gardent le texte lisible une fois les lignes mises bout a bout.
   */
  function labelLines(names: string[]): string[] {
    const lines: string[] = []
    names.forEach((name, n) => {
      const at = name.length > 12 ? name.indexOf(' (') : -1
      const pieces = at > 0 ? [name.slice(0, at), name.slice(at + 1)] : [name]
      pieces.forEach((piece, p) => {
        const endOfName = p === pieces.length - 1
        const endOfLabel = endOfName && n === names.length - 1
        lines.push(endOfLabel ? piece : endOfName ? `${piece}, ` : `${piece} `)
      })
    })
    return lines
  }

  const curX = $derived(sx(chosen))
  const curAnchor = $derived(curX > (LEFT + RIGHT) / 2 ? 'end' : 'start')
  /** Un disque a la main du curseur sur chaque serie tracee : la position, jamais la valeur (elle est dans la table). */
  const dots = $derived(ids.filter((id) => data[id]!.length >= chosen).map((id) => ({ id, y: sy(data[id]![chosen - 1]!) })))

  /** Texte alternatif : la phrase de la grandeur, puis les series tracees (une serie decochee n'y est plus). */
  const altText = $derived.by(() => {
    const sentence = t(metric === 'gain' ? 'agents.gain.alt' : 'agents.regret.alt', { n: formatCount(total, lang) })
    const names = ids.map((id) => seriesName(id, agents.horizon, lang)).join(', ')
    return `${sentence} ${t('agents.series.group')}${lang === 'fr' ? ' ' : ''}: ${names}.`
  })
</script>

<div class="curve" data-testid="{base}-block">
  {#if metric === 'regret'}
    <h4 id={titleId}>{t('agents.regret.title')}</h4>
  {/if}
  {#if ids.length === 0}
    <p class="none" data-testid="{base}-none">{t('agents.series.none')}</p>
  {:else}
    <p class="visually-hidden" id="{base}-alt">{altText}</p>
    <svg viewBox="0 0 360 264" role="img" aria-labelledby="{titleId} {base}-alt" data-testid={base} data-hand={chosen} data-axis-max={axisMax}>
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
      <line x1={LEFT} x2={RIGHT} y1={sy(0)} y2={sy(0)} class="zero" data-testid="{base}-zero" />
      {#if metric === 'regret'}
        <!-- Le zero est l'oracle : la base de comparaison, nommee sous l'axe des mains. -->
        <text x={LEFT} y={BOTTOM + 36} class="zero-label" text-anchor="start" data-testid="{base}-zero-label">{t('agents.oracle.label')}</text>
      {/if}

      <!-- Ordre de trace : l'oracle et les agents d'abord, « Vous » (le trait le plus epais) au-dessus. -->
      {#each [...ids].reverse() as id (id)}
        {@const stroke = SERIES_STROKE[id]}
        <polyline
          points={polylines[id]}
          class="line"
          data-series={id}
          data-testid="{base}-line-{id}"
          stroke-width={stroke.width}
          stroke-dasharray={stroke.dash ?? undefined}
          style:stroke={stroke.muted ? 'var(--text-muted)' : 'var(--text)'}
        />
        <g data-testid="{base}-marks-{id}">
          {#each marks[id] ?? [] as m (m.k)}
            <Marker shape={SERIES_SHAPE[id]} x={m.x} y={m.y} />
          {/each}
        </g>
      {/each}

      {#each labels as label (label.ids[0])}
        <text x={RIGHT + 10} y={label.top} class="label" text-anchor="start" data-series={label.ids.join(' ')} data-testid="{base}-label-{label.ids[0]}">{#each label.lines as line, i (i)}<tspan x={RIGHT + 10} dy={i === 0 ? 0 : LINE_HEIGHT}>{line}</tspan>{/each}</text>
      {/each}

      <line x1={curX} x2={curX} y1={TOP} y2={BOTTOM} class="cursor" data-testid="{base}-cursor" />
      {#each dots as dot (dot.id)}
        <circle cx={curX} cy={dot.y} r="4" class="dot" data-series={dot.id} />
      {/each}
      <text x={curX + (curAnchor === 'end' ? -6 : 6)} y="16" class="mark" text-anchor={curAnchor}>{t('agents.cursor.label')}</text>
    </svg>

    <ul class="legend" data-testid="{base}-legend">
      {#each ids as id (id)}
        <li data-testid="{base}-legend-{id}">
          <SeriesPicto {id} />
          <span class="name">{seriesName(id, agents.horizon, lang)}</span>
          <span class="style">{seriesStyleWord(id)}</span>
        </li>
      {/each}
    </ul>
    {#if metric === 'regret'}
      <p class="note" data-testid="{base}-zero-note">{t('agents.oracle.zero')}</p>
    {/if}
  {/if}
</div>

<style>
  .curve {
    min-width: 0;
    margin-bottom: var(--space-lg);
  }
  h4 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .none {
    margin: 0;
    padding: var(--space-sm) var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  svg {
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
  .zero {
    stroke: var(--border-strong);
    stroke-width: 1;
  }
  .tick {
    fill: var(--text-muted);
    font-size: var(--size-label);
  }
  .zero-label {
    fill: var(--text-muted);
    font-size: 12px;
  }
  /* Le trait de chaque serie (epaisseur, tirets, teinte) est donne par ses attributs : voir `charts/seriesStyle.ts`. */
  .line {
    fill: none;
    stroke-linejoin: round;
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
  /* L'accent marque la main affichee (trait et disques), jamais une serie. */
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
    font-size: 14px;
    font-weight: 600;
    paint-order: stroke;
    stroke: var(--panel);
    stroke-width: 3px;
  }
  .legend {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    margin: var(--space-sm) 0 0;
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
  .name {
    font-weight: var(--weight-semibold);
  }
  .style {
    color: var(--text-muted);
  }
  .note {
    margin: var(--space-sm) 0 0;
    color: var(--text-muted);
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
