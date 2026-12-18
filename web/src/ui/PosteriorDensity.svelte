<script lang="ts">
  /**
   * Densite du posterior d'un parametre a la main affichee (D-08, LIVE-04) : le prior en pointilles, le posterior en courbe
   * lisse quand il est exact et en histogramme en escalier de `HIST_BINS` cases fixes quand il est approche (Gibbs), sur
   * une echelle verticale commune aux deux, un disque a la moyenne et une barre a capuchons pour l'intervalle a 95 %.
   * Aucun nombre n'est ecrit dans le SVG : seulement les graduations de l'axe (constantes). Les nombres (moyenne, bornes)
   * sont dans la table du posterior, et la courbe n'en calcule aucun (Pitfall 7). Jamais d'estimation par noyau : elle
   * deborderait de [0 ; 1] pres des bords, ou vivent phi_R = 1 et theta_D = 0.
   * Le graphique a `role="img"`, un titre visible, une alternative masquee et une legende HTML aux memes pictogrammes.
   * Apres la revelation de J1 (plan 04-13), un trait vertical de 2 px et un losange a l'abscisse de la vraie valeur ; avant,
   * rien : la verite vient de `revealedTruth` (null avant le clic), jamais lue autrement. Aucun texte n'est ajoute au SVG.
   */
  import { CREDIBLE_LEVEL } from '../core/posterior/constants'
  import type { ParamName } from '../core/match/prepared'
  import { priorDensity, type PosteriorResult } from '../core/posterior/posterior'
  import { live, revealedTruth } from '../state/live.svelte'
  import { locale, t } from '../state/locale.svelte'
  import Marker from './charts/Marker.svelte'
  import {
    DENSITY_BOX,
    densityHeightAt,
    densityPath,
    densityScale,
    densityX,
    densityY,
  } from './charts/posterior'
  import { UNIT_TICKS, tickLabel } from './charts/scale'
  import { formatCount, formatLevel } from './format'
  import MethodBadge from './MethodBadge.svelte'
  import { withSubscripts } from './notation'

  let {
    param,
    result,
    position,
    truth,
    testidPrefix = 'lv',
    failed = false,
  }: {
    param: ParamName
    result: PosteriorResult | null
    /** Le calcul du posterior a echoue : le message d'erreur remplace « calcul en cours » (WR-B04). */
    failed?: boolean
    /** Main affichee, nommee dans le titre. */
    position: number
    /** Vraie valeur imposee par l'appelant ; sinon celle du store, `null` tant que J1 n'est pas revele. */
    truth?: number
    /** Prefixe des `data-testid` et des `id` : `lv-s2` pour l'instance compacte de l'etape 2 (aucun doublon dans la page). */
    testidPrefix?: 'lv' | 'lv-s2'
  } = $props()

  const lang = $derived(locale.lang)
  const level = $derived(formatLevel(CREDIBLE_LEVEL, lang))
  const symbol = $derived(withSubscripts(`${param.startsWith('theta') ? 'θ' : 'φ'}_${param.split('_')[1]}`).map((p) => p.text).join(''))
  const kk = $derived(formatCount(position, lang))
  const box = DENSITY_BOX
  const SIZE = 8
  const INTERVAL_Y = 154
  const CAP = 6

  const prior = $derived(priorDensity(live.prior, param))
  const post = $derived(result?.params[param] ?? null)
  const scale = $derived(densityScale(prior.ys, post?.density.ys ?? []))
  const priorD = $derived(densityPath(prior.xs, prior.ys, scale, false))
  const postD = $derived(post === null ? '' : densityPath(post.density.xs, post.density.ys, scale, post.density.steps))
  const stepped = $derived(post?.density.steps ?? false)
  const meanX = $derived(post === null ? 0 : densityX(post.mean))
  const meanY = $derived(
    post === null ? box.base : densityY(densityHeightAt(post.density.xs, post.density.ys, post.mean, post.density.steps), scale),
  )
  const loX = $derived(post === null ? 0 : densityX(post.lo))
  const hiX = $derived(post === null ? 0 : densityX(post.hi))

  const id = $derived(`${testidPrefix}-density-${param}`)
  const shownTruth = $derived(truth ?? revealedTruth(param))
  const truthX = $derived(shownTruth === null ? 0 : densityX(shownTruth))
</script>

<figure class="fig">
  <figcaption class="head">
    <span class="title" id="{id}-title">{t('live.density.title', { k: kk })}</span>
    {#if result !== null}<MethodBadge method={result.method} />{/if}
  </figcaption>
  <p class="visually-hidden" id="{id}-alt">{t('live.density.alt', { param: symbol, k: kk, level })}</p>
  {#if result === null && failed}
    <p class="busy" data-testid="{id}-error">{t('live.err.compute', { k: kk })}</p>
  {:else if result === null}
    <p class="busy" data-testid="{id}-busy">{t('live.busy', { k: kk })}</p>
  {/if}
  <svg viewBox="0 0 360 176" role="img" aria-labelledby="{id}-title {id}-alt" data-testid={id} data-method={result?.method ?? 'none'}>
    <rect x="0" y="0" width="360" height="176" rx="8" class="bg" />
    {#each UNIT_TICKS as v (v)}
      <line x1={densityX(v)} x2={densityX(v)} y1={box.top} y2={box.base} class="grid" />
      <text x={densityX(v)} y={box.base + 16} class="tick" text-anchor="middle">{tickLabel(v, lang)}</text>
    {/each}
    <line x1={box.left} x2={box.right} y1={box.base} y2={box.base} class="axis" />

    <path d={priorD} class="prior" data-testid="{id}-prior" />
    {#if post !== null}
      <path d={postD} class="post" class:stepped data-testid="{id}-post" data-steps={stepped ? 'true' : 'false'} />
      <line x1={meanX} x2={meanX} y1={meanY} y2={box.base} class="drop" />
      <Marker shape="disc" x={meanX} y={meanY} size={SIZE} />
      <line x1={loX} x2={hiX} y1={INTERVAL_Y} y2={INTERVAL_Y} class="bar" />
      <line x1={loX} x2={loX} y1={INTERVAL_Y - CAP} y2={INTERVAL_Y + CAP} class="bar" />
      <line x1={hiX} x2={hiX} y1={INTERVAL_Y - CAP} y2={INTERVAL_Y + CAP} class="bar" />
    {/if}
    {#if shownTruth !== null}
      <g data-testid="{testidPrefix}-truth-mark-{param}" data-x={truthX}>
        <line x1={truthX} x2={truthX} y1={box.top} y2={box.base} class="truth" />
        <Marker shape="diamond" x={truthX} y={box.base} size={SIZE} />
      </g>
    {/if}
  </svg>
  <ul class="legend">
    <li>
      <svg viewBox="0 0 32 12" width="32" height="12" aria-hidden="true" focusable="false"><line x1="1" x2="31" y1="6" y2="6" class="prior" /></svg>
      <span>{t('live.legend.prior')}</span>
    </li>
    <li>
      <svg viewBox="0 0 32 12" width="32" height="12" aria-hidden="true" focusable="false">
        {#if stepped}
          <path d="M1,10V6H9V3H17V8H25V5H31" class="post stepped" />
        {:else}
          <path d="M1,9C9,9 11,3 16,3S23,9 31,9" class="post" />
        {/if}
      </svg>
      <span>{t(stepped ? 'live.legend.post.gibbs' : 'live.legend.post.exact')}</span>
    </li>
    <li>
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false"><circle cx="6" cy="6" r="4" class="disc" /></svg>
      <span>{t('live.legend.mean')}</span>
    </li>
    <li>
      <svg viewBox="0 0 32 12" width="32" height="12" aria-hidden="true" focusable="false">
        <line x1="3" x2="29" y1="6" y2="6" class="bar" /><line x1="3" x2="3" y1="1" y2="11" class="bar" /><line x1="29" x2="29" y1="1" y2="11" class="bar" />
      </svg>
      <span>{t('live.legend.interval', { level })}</span>
    </li>
    {#if shownTruth !== null}
      <li>
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
          <polygon points="6,0.5 11.5,6 6,11.5 0.5,6" class="disc" />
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
  .busy {
    margin: 0 0 var(--space-xs);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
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
  /* Prior : pointille court, la meme grammaire que la serie « naif » de la phase 3. */
  .prior {
    fill: none;
    stroke: var(--text-muted);
    stroke-width: 2;
    stroke-dasharray: 2 4;
  }
  .post {
    fill: none;
    stroke: var(--text);
    stroke-width: 3;
    stroke-linejoin: round;
  }
  /* Escalier : angles droits, jamais arrondis (l'escalier est le signe de l'approximation). */
  .post.stepped {
    stroke-linejoin: miter;
  }
  .drop {
    stroke: var(--text-muted);
    stroke-width: 1;
  }
  .bar {
    stroke: var(--text);
    stroke-width: 2;
    stroke-linecap: butt;
  }
  .disc {
    fill: var(--text);
  }
  .truth {
    stroke: var(--text);
    stroke-width: 2;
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
