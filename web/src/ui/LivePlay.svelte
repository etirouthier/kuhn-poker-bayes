<script lang="ts">
  /**
   * Section #jouer-j2 (module 3, etape 2) : l'apprenant joue J2 contre le J1 cache de l'etape 1, avec la valeur de chaque
   * action sous le posterior, puis son gain cumule et celui de Nash sur les memes donnes. Le posterior de depart est celui de
   * la position du lecteur de l'etape 1 ; tant qu'aucune decision n'est jouee, deplacer le lecteur, changer le prior ou la
   * graine recalcule les valeurs de la main en cours. Les nombres viennent du store (liveplay.svelte.ts) : aucun n'est ecrit ici.
   * Le calcul est lance depuis un `$effect` (jamais pendant un rendu) ; la premiere execution n'annonce rien.
   * `#live-posterior` (plan 04-14, D-12) montre le posterior de toutes les mains vues avec les composants de l'etape 1 en version
   * compacte (`testidPrefix="lv-s2"` : aucun `id` ni `data-testid` en double), mis a jour a la fin de chaque main.
   */
  import { untrack } from 'svelte'
  import type { ParamName } from '../core/match/prepared'
  import { PARAM_IDS } from '../core/posterior/priors'
  import { live, type BandPoint } from '../state/live.svelte'
  import {
    currentPosterior,
    cumulativeGains,
    play,
    playBandPoints,
    playLearning,
    postHands,
    posteriorFailed,
    syncPlay,
  } from '../state/liveplay.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount } from './format'
  import LiveGainCurve from './LiveGainCurve.svelte'
  import LiveHand from './LiveHand.svelte'
  import MethodPanel from './MethodPanel.svelte'
  import PosteriorBoard from './PosteriorBoard.svelte'
  import PosteriorTable from './PosteriorTable.svelte'

  let first = true
  $effect(() => {
    void live.position
    void live.prior
    void live.seed
    untrack(() => syncPlay(!first))
    first = false
  })

  const lang = $derived(locale.lang)
  const totals = $derived(cumulativeGains())
  /** Posterior de toutes les mains vues (celui de la prochaine main) et son nombre de mains ; `null` tant qu'il se calcule. */
  const posterior = $derived(currentPosterior())
  const hands = $derived(postHands())
  /** Le calcul du posterior de la situation courante a echoue : l'erreur remplace « calcul en cours » (WR-B04). */
  const failed = $derived(posteriorFailed())
  /** Indicateur d'apprentissage calcule sur les seules mains jouees par l'apprenant (LIVE-10). */
  const learn = $derived(playLearning())
  /** Points des six bandes pour les mains de la partie, a la suite de ceux de l'etape 1 ; un resume par main terminee. */
  const extra = $derived(
    Object.fromEntries(PARAM_IDS.map((param) => [param, playBandPoints(param)])) as Partial<Record<ParamName, readonly BandPoint[]>>,
  )
</script>

<section id="jouer-j2" aria-labelledby="liveplay-title">
  <h2 id="liveplay-title">{t('live.play.title')}</h2>
  <p class="lead">{t('live.play.lead')}</p>
  <p class="from" data-testid="lv-play-from">
    {live.position === 0 ? t('live.play.from.none') : t('live.play.from', { n: formatCount(live.position, lang) })}
  </p>
  <nav aria-label={t('live.nav.aria')}>
    <a href="#live-main">{t('live.nav.hand')}</a>
    <a href="#live-posterior">{t('live.nav.post')}</a>
    <a href="#live-gain">{t('live.nav.gain')}</a>
  </nav>

  <section id="live-main" class="sub" aria-labelledby="live-main-title" data-testid="lv-main">
    <h3 id="live-main-title">{t('live.ev.title')}</h3>
    <LiveHand />
  </section>

  <section id="live-posterior" class="sub" aria-labelledby="lv-s2-board-title" data-testid="lv-posterior">
    <MethodPanel testidPrefix="lv-s2" result={posterior} {hands} />
    <PosteriorBoard
      compact
      testidPrefix="lv-s2"
      result={posterior}
      {hands}
      busy={play.busy}
      {failed}
      extraSeries={extra}
      stageStart={live.position}
    />
    {#if play.bandsError !== null}
      <p class="error" role="alert" data-testid="lv-play-bands-error">{t('live.err.compute', { k: formatCount(play.bandsError.hand, lang) })}</p>
    {/if}
    <PosteriorTable testidPrefix="lv-s2" scope="play" {learn} result={posterior} {hands} {failed} />
  </section>

  <section id="live-gain" class="sub" aria-labelledby="live-gain-title" data-testid="lv-gain">
    <h3 id="live-gain-title">{t('live.gain.title')}</h3>
    {#if totals.hands === 0}
      <div class="empty" data-testid="lv-gain-empty">
        <h4>{t('live.gain.empty.title')}</h4>
        <p>{t('live.gain.empty.body')}</p>
      </div>
    {:else}
      <p class="gain-lead">{t('live.gain.lead')}</p>
      <LiveGainCurve />
    {/if}
  </section>
</section>

<style>
  section {
    margin-top: var(--space-xl);
  }
  #jouer-j2 {
    padding-top: var(--space-lg);
    border-top: 1px solid var(--border);
    scroll-margin-top: 76px;
  }
  h2 {
    margin: 0 0 var(--space-md);
    font-size: var(--size-heading);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  h3 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .lead,
  .from {
    margin: 0 0 var(--space-md);
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    column-gap: var(--space-lg);
    margin-bottom: var(--space-md);
  }
  a {
    color: var(--accent);
    text-decoration: underline;
  }
  nav a {
    display: inline-flex;
    align-items: center;
    min-height: var(--touch-min);
  }
  .sub {
    padding-top: var(--space-lg);
    border-top: 1px solid var(--border);
    scroll-margin-top: 76px;
  }
  .empty {
    padding: var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  .empty h4 {
    margin: 0 0 var(--space-xs);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .empty p {
    margin: 0;
  }
  .error {
    margin: var(--space-md) 0 0;
    padding: var(--space-sm) var(--space-md);
    border: 2px solid var(--warning-border);
    border-radius: var(--radius-card);
    background: var(--warning-soft);
  }
  .gain-lead {
    margin: 0 0 var(--space-md);
  }
  @media (min-width: 640px) {
    #jouer-j2 {
      margin-top: var(--space-2xl);
    }
  }
</style>
