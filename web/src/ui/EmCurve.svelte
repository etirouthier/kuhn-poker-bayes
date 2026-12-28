<script lang="ts">
  /**
   * Sous-section #est-em (EST-04) : la courbe de log-vraisemblance de l'EM, parcourue iteration par iteration avec le
   * lecteur de la phase 2 (prefixe `em`). L'etape affichee est une fonction pure de (trace, indice) : aucun nombre
   * n'est ecrit dans le SVG, seulement des mots traduits et des graduations produites par `charts/scale.ts` ; les
   * valeurs (log-vraisemblance, gain, six parametres) vivent dans des tables HTML en `Flt`. Aucune lecture
   * automatique : le lecteur ne programme rien a la creation, et changer un reglage le remet a l'iteration 0 en pause
   * (ctl.reset.auto). Le critere d'arret est marque (converge ou plafond), et l'EM interrompu ou la baisse de la
   * log-vraisemblance sont rendus visibles (ImpossibleBlock, bloc d'alerte), jamais un NaN.
   * Un parametre sans donnee garde dans la trace la valeur precedente (report de l'EM, D-15) : elle n'est jamais
   * presentee comme une estimation, la table des parametres l'affiche « aucune donnee » des l'iteration 1.
   */
  import { untrack } from 'svelte'
  import { EM_TOL, type EmResult, type EmStep } from '../core/learn/estimate'
  import { Rational } from '../core/num/rational'
  import { PARAM_IDS, estSituationKey, paramParts, type ParamId } from '../state/estimation.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { motionMode } from '../state/motion.svelte'
  import type { Player } from '../state/player.svelte'
  import Marker from './charts/Marker.svelte'
  import { integerTicks, linearScale, markerPoints, niceTicks, tickLabel } from './charts/scale'
  import { formatCount, formatSci } from './format'
  import Flt from './Flt.svelte'
  import Frac from './Frac.svelte'
  import ImpossibleBlock from './ImpossibleBlock.svelte'
  import PlayerControls from './PlayerControls.svelte'
  import { withSubscripts } from './notation'

  let { result, player }: { result: EmResult; player: Player } = $props()

  // Changer la situation remet le lecteur a l'iteration 0, en pause (ctl.reset.auto). syncSituation ecrit dans le
  // lecteur : l'appel est hors suivi, l'effet ne depend que de la cle (meme patron que le module 1).
  $effect(() => {
    const key = estSituationKey()
    untrack(() => {
      player.syncSituation(key)
    })
  })

  const trace = $derived(result.trace)
  const total = $derived(trace.length)
  const last = $derived(Math.max(total - 1, 0))
  const cur = $derived<EmStep | undefined>(trace[player.step])
  const curK = $derived(cur === undefined ? 0 : cur.k)
  const startValue = Rational.of(1, 2)
  // Le critere d'arret n'existe que pour une trace complete ; une trace interrompue n'a pas d'arret a marquer.
  const stopped = $derived(result.status === 'ok')

  // ---- Geometrie de la courbe (viewBox 360 x 240) ----
  const LEFT = 64
  const RIGHT = 344
  const TOP = 28
  const BOTTOM = 212
  const POINT_EVERY = 10
  const ALL_POINTS_UP_TO = 40
  const lang = $derived(locale.lang)

  const logs = $derived(trace.map((s) => s.loglik))
  const yBounds = $derived.by((): [number, number] => {
    if (logs.length === 0) return [0, 1]
    const lo = Math.min(...logs)
    const hi = Math.max(...logs)
    return hi > lo ? [lo, hi] : [lo - 1, hi + 1]
  })
  const sx = $derived(linearScale([0, Math.max(last, 1)], [LEFT, RIGHT]))
  const sy = $derived(linearScale(yBounds, [BOTTOM, TOP]))
  const xTicks = $derived(integerTicks(last))
  const yTicks = $derived(niceTicks(yBounds[0], yBounds[1]))
  const points = $derived(trace.map((s) => `${sx(s.k)},${sy(s.loglik)}`).join(' '))
  const markers = $derived(markerPoints(last, last <= ALL_POINTS_UP_TO ? 1 : POINT_EVERY).map((k) => trace[k]!))
  const stopX = $derived(sx(result.stopK))
  const stopLabel = $derived(t(result.converged ? 'est.em.mark.stop' : 'est.em.mark.max'))
  const curX = $derived(sx(curK))
  const curY = $derived(cur === undefined ? BOTTOM : sy(cur.loglik))
  // Etiquettes de marque : du cote ou il reste de la place, pour ne pas sortir du cadre.
  const stopAnchor = $derived(stopX > (LEFT + RIGHT) / 2 ? 'end' : 'start')
  const curAnchor = $derived(curX > (LEFT + RIGHT) / 2 ? 'end' : 'start')

  // ---- Texte et tables ----
  const SPLIT = '\u2063' // U+2063 : emplacement de {tol}, remplace par 1 × 10^-9 en <sup>
  const tolSci = $derived(formatSci(EM_TOL, lang))
  const stopParts = $derived(
    t(result.converged ? 'est.em.stop.ok' : 'est.em.stop.max', { k: formatCount(result.stopK, lang), tol: SPLIT }).split(SPLIT),
  )
  // Alternative du graphique : les deux bornes en `Flt` (jamais un nombre ecrit hors des composants de rendu).
  const FROM = '\u2063'
  const TO = '\u2064'
  const altParts = $derived(t('est.em.chart.alt', { from: FROM, to: TO }).split(/([\u2063\u2064])/))
  const first = $derived(trace[0])
  const final = $derived(trace[last])

  function noData(id: ParamId): boolean {
    const { kind, card } = paramParts(id)
    return (kind === 'bet' ? result.noData.theta : result.noData.phi).includes(card)
  }
  /** Valeur d'un parametre a une iteration. Sans donnee, le report de l'EM n'est pas une estimation : null des k >= 1. */
  function valueAt(step: EmStep, id: ParamId): number | null {
    const { kind, card } = paramParts(id)
    if (step.k >= 1 && noData(id)) return null
    return (kind === 'bet' ? step.theta : step.phi)[card]
  }

  let tableOpen = $state(false)
</script>

<section id="est-em" class="sub" aria-labelledby="est-em-title" data-tour="emcurve">
  <h3 id="est-em-title">{t('est.em.title')}</h3>
  <p class="lead">{t('est.em.lead')}</p>

  <div class="layout">
    <div class="left">
      <PlayerControls {player} prefix="em" {total} stepTitle={t('est.em.iter', { k: formatCount(curK, lang) })} motion={motionMode()} />

      <p class="start">
        {t('est.em.start')}
        <Frac value={startValue} />
      </p>

      {#if cur !== undefined}
        <p class="iter" data-testid="est-em-iter" data-k={curK}>{t('est.em.iter', { k: formatCount(curK, lang) })}</p>
        <dl class="values">
          <dt>{t('est.em.ll')}</dt>
          <dd><Flt value={cur.loglik} digits={2} kind="loglik" testid="est-em-ll" /></dd>
          {#if cur.gain !== null}
            <dt>{t('est.em.gain')}</dt>
            <dd><Flt value={cur.gain} kind="sci" testid="est-em-gain" /></dd>
          {/if}
        </dl>

        <table class="params" data-testid="est-em-params">
          <caption>{t('est.em.params', { k: formatCount(curK, lang) })}</caption>
          <tbody>
            {#each PARAM_IDS as id (id)}
              {@const part = paramParts(id)}
              <tr>
                <th scope="row">
                  <span class="symbol">{#each withSubscripts(`${part.kind === 'bet' ? 'θ' : 'φ'}_${part.card}`) as piece}{#if piece.sub}<sub>{piece.text}</sub>{:else}{piece.text}{/if}{/each}</span>
                  <span class="label">{t(part.kind === 'bet' ? 'est.param.bet' : 'est.param.call', { card: t(`card.${part.card}.name`) })}</span>
                </th>
                <td><Flt value={valueAt(cur, id)} testid={`est-em-param-${id}`} /></td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    </div>

    <div class="right">
      {#if first !== undefined && final !== undefined}
        <p class="visually-hidden" id="est-em-alt">
          {#each altParts as part}{#if part === FROM}<Flt value={first.loglik} digits={2} kind="loglik" />{:else if part === TO}<Flt value={final.loglik} digits={2} kind="loglik" />{:else}{part}{/if}{/each}
        </p>
        <svg viewBox="0 0 360 240" role="img" aria-labelledby="est-em-title est-em-alt" data-testid="est-em-chart" data-k={curK}>
          <rect x="0" y="0" width="360" height="240" rx="8" class="bg" />
          {#each yTicks as v (v)}
            <line x1={LEFT} x2={RIGHT} y1={sy(v)} y2={sy(v)} class="grid" />
            <text x={LEFT - 4} y={sy(v) + 4} class="tick" text-anchor="end">{tickLabel(v, lang)}</text>
          {/each}
          {#each xTicks as v (v)}
            <text x={sx(v)} y={BOTTOM + 16} class="tick" text-anchor="middle">{tickLabel(v, lang)}</text>
          {/each}
          <line x1={LEFT} x2={RIGHT} y1={BOTTOM} y2={BOTTOM} class="axis" />
          <line x1={LEFT} x2={LEFT} y1={TOP} y2={BOTTOM} class="axis" />

          <polyline {points} class="series" />
          {#each markers as m (m.k)}
            <Marker shape="disc" x={sx(m.k)} y={sy(m.loglik)} />
          {/each}

          {#if stopped}
            <line x1={stopX} x2={stopX} y1={TOP - 8} y2={BOTTOM} class="stop" />
            <text x={stopX + (stopAnchor === 'end' ? -4 : 4)} y="14" class="mark" text-anchor={stopAnchor} data-testid="est-em-mark-stop">{stopLabel}</text>
          {/if}

          {#if cur !== undefined}
            <line x1={curX} x2={curX} y1={TOP} y2={BOTTOM} class="cursor" data-testid="est-em-cursor" />
            <Marker shape="disc" x={curX} y={curY} />
            <text x={curX + (curAnchor === 'end' ? -6 : 6)} y={BOTTOM - 6} class="mark" text-anchor={curAnchor}>{t('est.em.mark.cur')}</text>
          {/if}
        </svg>
      {/if}
    </div>
  </div>

  {#if result.status === 'impossible'}
    <ImpossibleBlock testid="est-em-error" body={t('est.em.error', { k: formatCount(result.failedAt ?? 0, lang) })} />
  {:else if result.status === 'bug'}
    <div class="bug" role="alert" data-testid="est-em-bug">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M12 3L2 20h20L12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
        <path d="M12 10v4M12 17.5v.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      </svg>
      <p>{t('est.em.bug')}</p>
    </div>
  {:else}
    <p class="stop-phrase" data-testid="est-em-stop" data-converged={result.converged}>{stopParts[0]}{tolSci.coefficient} × 10<sup>{tolSci.exponent}</sup>{stopParts[1] ?? ''}</p>
  {/if}

  {#if total > 0}
    <button
      type="button"
      class="toggle"
      data-testid="est-em-table-toggle"
      aria-expanded={tableOpen}
      aria-controls="est-em-table-region"
      onclick={() => (tableOpen = !tableOpen)}
    >
      {t(tableOpen ? 'est.em.table.hide' : 'est.em.table.show')}
    </button>
    {#if tableOpen}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class="scroll" id="est-em-table-region" role="region" tabindex="0" aria-label={t('est.em.table.caption')}>
        <table class="iterations" data-testid="est-em-table">
          <caption>{t('est.em.table.caption')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('est.em.iter', { k: '' }).trim()}</th>
              <th scope="col">{t('est.em.ll')}</th>
              <th scope="col">{t('est.em.gain')}</th>
            </tr>
          </thead>
          <tbody>
            {#each trace as step (step.k)}
              <tr data-testid={`est-em-row-${step.k}`} aria-current={step.k === curK ? 'step' : undefined}>
                <th scope="row">{formatCount(step.k, lang)}</th>
                <td><Flt value={step.loglik} digits={2} kind="loglik" /></td>
                <td>{#if step.gain === null}—{:else}<Flt value={step.gain} kind="sci" />{/if}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  {/if}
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
  .lead {
    margin: 0 0 var(--space-md);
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
  .start {
    margin: 0 0 var(--space-sm);
  }
  .iter {
    margin: 0 0 var(--space-xs);
    font-weight: var(--weight-semibold);
  }
  .values {
    display: grid;
    grid-template-columns: auto 1fr;
    column-gap: var(--space-md);
    row-gap: var(--space-xs);
    margin: 0 0 var(--space-md);
  }
  .values dt {
    color: var(--text-muted);
  }
  .values dd {
    margin: 0;
  }
  svg[data-testid='est-em-chart'] {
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
  .series {
    fill: none;
    stroke: var(--text);
    stroke-width: 2;
    stroke-linejoin: round;
  }
  .stop {
    stroke: var(--text);
    stroke-width: 2;
  }
  .cursor {
    stroke: var(--accent);
    stroke-width: 3;
  }
  .tick {
    fill: var(--text-muted);
    font-size: var(--size-label);
  }
  .mark {
    fill: var(--text);
    font-size: 14px;
    font-weight: 600;
    /* Halo : l'etiquette reste lisible la ou elle croise la courbe. */
    paint-order: stroke;
    stroke: var(--panel);
    stroke-width: 3px;
  }
  .params {
    width: 100%;
    border-collapse: collapse;
  }
  .params caption,
  .iterations caption {
    padding: 0 0 var(--space-xs);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
    text-align: left;
  }
  th,
  td {
    padding: var(--space-xs) var(--space-sm);
    border-bottom: 1px solid var(--border);
    text-align: left;
    vertical-align: top;
  }
  tbody th {
    font-weight: var(--weight-semibold);
  }
  .symbol {
    display: block;
  }
  .label {
    display: block;
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .stop-phrase {
    margin: var(--space-md) 0 0;
    font-weight: var(--weight-semibold);
  }
  .stop-phrase :global(sup) {
    font-size: var(--size-label);
    line-height: 0;
  }
  .toggle {
    box-sizing: border-box;
    min-height: var(--touch-min);
    margin-top: var(--space-md);
    padding: var(--space-xs) var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .toggle:hover {
    background: var(--panel);
  }
  .scroll {
    max-height: 320px;
    margin-top: var(--space-sm);
    overflow: auto;
  }
  .iterations {
    width: 100%;
    border-collapse: collapse;
  }
  .iterations thead th {
    position: sticky;
    top: 0;
    background: var(--panel);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .iterations tr[aria-current='step'] th,
  .iterations tr[aria-current='step'] td {
    background: var(--accent-soft);
  }
  .bug {
    display: flex;
    gap: var(--space-md);
    align-items: flex-start;
    margin-top: var(--space-md);
    padding: var(--space-md);
    background: var(--warning-soft);
    border: 2px solid var(--warning-border);
    border-radius: var(--radius-card);
    color: var(--warning);
  }
  .bug svg {
    flex: none;
  }
  .bug p {
    margin: 0;
    color: var(--text);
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
      grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    }
  }
</style>
