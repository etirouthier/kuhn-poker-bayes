<script lang="ts">
  /**
   * Section #jouer-j2 (module 3, etape 2) : l'apprenant joue J2 contre le J1 cache de l'etape 1, avec la valeur de chaque
   * action sous le posterior, puis son gain cumule et celui de Nash sur les memes donnes. Le posterior de depart est celui de
   * la position du lecteur de l'etape 1 ; tant qu'aucune decision n'est jouee, deplacer le lecteur, changer le prior ou la
   * graine recalcule les valeurs de la main en cours. Les nombres viennent du store (liveplay.svelte.ts) : aucun n'est ecrit ici.
   * Le calcul est lance depuis un `$effect` (jamais pendant un rendu) ; la premiere execution n'annonce rien.
   */
  import { untrack } from 'svelte'
  import { Rational } from '../core/num/rational'
  import { live } from '../state/live.svelte'
  import { cumulativeGains, syncPlay } from '../state/liveplay.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount } from './format'
  import Frac from './Frac.svelte'
  import LiveHand from './LiveHand.svelte'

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
  const gap = $derived(totals.you - totals.nash)
</script>

<section id="jouer-j2" aria-labelledby="liveplay-title">
  <h2 id="liveplay-title">{t('live.play.title')}</h2>
  <p class="lead">{t('live.play.lead')}</p>
  <p class="from" data-testid="lv-play-from">
    {live.position === 0 ? t('live.play.from.none') : t('live.play.from', { n: formatCount(live.position, lang) })}
  </p>
  <nav aria-label={t('live.nav.aria')}>
    <a href="#live-main">{t('live.nav.hand')}</a>
    <a href="#live-gain">{t('live.nav.gain')}</a>
  </nav>

  <section id="live-main" class="sub" aria-labelledby="live-main-title" data-testid="lv-main">
    <h3 id="live-main-title">{t('live.ev.title')}</h3>
    <LiveHand />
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
      <dl class="totals">
        <div class="total">
          <dt>{t('live.gain.you')}</dt>
          <dd>
            <span data-testid="lv-gain-cum-you" data-kind="exact" data-value={String(totals.you)}>
              <Frac value={Rational.of(totals.you)} signed />
            </span>
          </dd>
        </div>
        <div class="total">
          <dt>{t('mt.s.nash')}</dt>
          <dd>
            <span data-testid="lv-gain-cum-nash" data-kind="exact" data-value={String(totals.nash)}>
              <Frac value={Rational.of(totals.nash)} signed />
            </span>
          </dd>
        </div>
      </dl>
      <div class="gap" role="status" aria-live="polite" data-testid="lv-gap" data-kind="exact" data-value={String(gap)}>
        <span class="gap-label">{t('live.gain.gap')}</span>
        <span class="gap-value"><Frac value={Rational.of(gap)} signed /></span>
      </div>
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
  .gain-lead {
    margin: 0 0 var(--space-md);
  }
  .totals {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-lg);
    margin: 0 0 var(--space-md);
  }
  .total {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
  }
  dt {
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  dd {
    margin: 0;
    font-size: var(--size-heading);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .gap {
    display: inline-flex;
    flex-direction: column;
    gap: var(--space-xs);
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
  @media (min-width: 640px) {
    #jouer-j2 {
      margin-top: var(--space-2xl);
    }
  }
</style>
