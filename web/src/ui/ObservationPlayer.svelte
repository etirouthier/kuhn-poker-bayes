<script lang="ts">
  /**
   * Sous-section #live-observation (LIVE-03, D-05, D-06) : le lecteur des mains de l'etape 1, de la main 0 (le prior seul)
   * a LIVE_OBS_MAX, et la main courante. Aucune lecture automatique : le lecteur s'ouvre en pause a la main 0.
   * Le lecteur vient du store (`livePlayer`) ; la position affichee est celle du lecteur. Aucun nombre n'est ecrit ici :
   * tout vient du store et des constantes du moteur. La main courante n'a jamais la carte de J1 quand elle est cachee.
   */
  import { untrack } from 'svelte'
  import { LIVE_OBS_MAX } from '../core/posterior/constants'
  import { live, livePlayer, observedAt, requestPosition } from '../state/live.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount } from './format'
  import ObservedHandCard from './ObservedHandCard.svelte'
  import PlayerControls from './PlayerControls.svelte'

  const k = $derived(livePlayer.step)
  const hand = $derived(observedAt(k))
  const positionLabel = $derived(
    k === 0
      ? t('live.obs.pos.zero')
      : t('live.obs.pos', { k: formatCount(k, locale.lang), n: formatCount(LIVE_OBS_MAX, locale.lang) }),
  )

  // Le lecteur d'ici n'a pas encore de porte : la position affichee demande son calcul (ecriture hors suivi).
  $effect(() => {
    const target = livePlayer.step
    untrack(() => void requestPosition(target))
  })
</script>

<section id="live-observation" class="sub" aria-labelledby="live-obs-title" aria-busy={live.busy ? 'true' : 'false'}>
  <h3 id="live-obs-title">{t('live.obs.title')}</h3>
  <p class="lead">{t('live.obs.lead')}</p>
  <p class="max">{t('live.obs.max', { max: formatCount(LIVE_OBS_MAX, locale.lang) })}</p>

  <PlayerControls player={livePlayer} prefix="lv" total={LIVE_OBS_MAX + 1} {positionLabel} frozen={live.locked} />

  {#if hand === null}
    <div class="empty" data-testid="lv-obs-empty">
      <h4>{t('live.obs.empty.title')}</h4>
      <p>{t('live.obs.empty.body')}</p>
    </div>
  {:else}
    <ObservedHandCard {hand} {k} />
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
    margin: 0 0 var(--space-sm);
  }
  .max {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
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
  @media (min-width: 640px) {
    .sub {
      margin-top: var(--space-2xl);
    }
  }
</style>
