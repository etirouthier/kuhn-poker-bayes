<script lang="ts">
  /**
   * Sous-section #live-observation (LIVE-03, D-05, D-06) : le lecteur des mains de l'etape 1, de la main 0 (le prior seul)
   * a LIVE_OBS_MAX, deux boutons de saut (+10, +100 : les mains intermediaires sont calculees, par lots) et la main courante.
   * Aucune lecture automatique : le lecteur s'ouvre en pause a la main 0. Le lecteur vient du store (`livePlayer`) et
   * n'avance jamais plus vite que le calcul : une position pas encore calculee n'est pas affichee.
   * Pendant un calcul : `aria-busy`, barre de progression determinee et « Arreter le calcul » ; arrete, la position reste
   * a la derniere main calculee. Une erreur du moteur garde la main et rend le focus au controle qui a lance le calcul.
   * Aucun nombre n'est ecrit ici : tout vient du store et des constantes du moteur. La main courante n'a jamais la carte
   * de J1 quand elle est cachee.
   */
  import { tick } from 'svelte'
  import { JUMPS, LIVE_OBS_MAX } from '../core/posterior/constants'
  import { announceLive, cancelLiveCompute, live, livePlayer, observedAt } from '../state/live.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { motionMode } from '../state/motion.svelte'
  import { formatCount } from './format'
  import ImpossibleBlock from './ImpossibleBlock.svelte'
  import ObservedHandCard from './ObservedHandCard.svelte'
  import PlayerControls from './PlayerControls.svelte'
  import RevealPanel from './RevealPanel.svelte'

  const k = $derived(livePlayer.step)
  const hand = $derived(observedAt(k))
  const positionLabel = $derived(
    k === 0
      ? t('live.obs.pos.zero')
      : t('live.obs.pos', { k: formatCount(k, locale.lang), n: formatCount(LIVE_OBS_MAX, locale.lang) }),
  )
  const atEnd = $derived(livePlayer.atEnd)
  const lang = $derived(locale.lang)

  /**
   * Un saut de `n` mains : jamais au-dela de LIVE_OBS_MAX ; a la fin, il l'annonce sans rien faire. Un saut lance un calcul
   * long : le focus passe sur « Arreter le calcul » (UI-SPEC « Clavier ») et revient au bouton du saut a la fin. Les pas d'une
   * main (Suivant, curseur) gardent leur focus : un calcul d'une main ne doit pas interrompre une frappe repetee.
   */
  async function jump(n: number): Promise<void> {
    if (live.locked) return
    if (atEnd) {
      announceLive(t('live.obs.end', { max: formatCount(LIVE_OBS_MAX, lang) }))
      return
    }
    livePlayer.goto(Math.min(livePlayer.step + n, LIVE_OBS_MAX))
    if (live.busy) {
      await tick()
      cancelButton?.focus()
    }
  }

  // Le controle qui a lance le calcul : le focus lui revient quand le calcul s'arrete ou echoue.
  let lastControl: HTMLElement | null = null
  let cancelButton: HTMLButtonElement | undefined = $state()

  function remember(event: Event): void {
    // Tab ne lance rien : le focus qui passe de controle en controle ne change pas celui qui a lance le calcul.
    if (event instanceof KeyboardEvent && event.key === 'Tab') return
    const control = (event.target as HTMLElement | null)?.closest<HTMLElement>('button, input')
    if (control !== null && control !== undefined && control !== cancelButton) lastControl = control
  }

  async function giveFocusBack(): Promise<void> {
    await tick()
    const active = document.activeElement
    if (lastControl?.isConnected && (active === null || active === document.body || active === cancelButton)) {
      lastControl.focus()
    }
  }

  let wasBusy = false
  $effect(() => {
    const busy = live.busy
    if (wasBusy && !busy) void giveFocusBack()
    wasBusy = busy
  })
  $effect(() => {
    if (live.error !== null) void giveFocusBack()
  })
</script>

<section
  id="live-observation"
  class="sub"
  aria-labelledby="live-obs-title"
  aria-busy={live.busy ? 'true' : 'false'}
  data-testid="lv-observation"
>
  <h3 id="live-obs-title">{t('live.obs.title')}</h3>
  <p class="lead">{t('live.obs.lead')}</p>
  <p class="max">{t('live.obs.max', { max: formatCount(LIVE_OBS_MAX, lang) })}</p>
  {#if live.locked}
    <p class="locked" data-testid="lv-locked">{t('live.obs.locked')}</p>
  {/if}

  <!-- Le lecteur et les sauts sont des commandes du meme geste : on retient la derniere pour lui rendre le focus. -->
  <div class="bar" role="presentation" onclickcapture={remember} onkeydowncapture={remember}>
    <PlayerControls player={livePlayer} prefix="lv" total={LIVE_OBS_MAX + 1} {positionLabel} frozen={live.locked} motion={motionMode()} />
    <div class="jumps">
      {#each JUMPS as n (n)}
        <button
          type="button"
          class="jump"
          data-testid="lv-jump-{n}"
          aria-label={t('live.obs.jump.aria', { n: formatCount(n, lang) })}
          aria-disabled={atEnd || live.locked ? 'true' : undefined}
          onclick={() => void jump(n)}
        >
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
            <path d="M5 6l6 6-6 6M12 6l6 6-6 6" />
          </svg>
          {t('live.obs.jump', { n: formatCount(n, lang) })}
        </button>
      {/each}
    </div>
  </div>

  {#if live.busy}
    <div class="busy" data-testid="lv-busy">
      <button type="button" class="cancel" data-testid="lv-cancel" bind:this={cancelButton} onclick={cancelLiveCompute}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
        {t('est.rep.cancel')}
      </button>
      <div class="progress">
        <progress
          data-testid="lv-progress"
          value={live.progress.done}
          max={Math.max(live.progress.total, 1)}
          aria-labelledby="lv-progress-text"
        ></progress>
        <span id="lv-progress-text">{t('live.busy', { k: formatCount(live.target, lang) })}</span>
      </div>
    </div>
  {/if}

  {#if live.stopped}
    <p class="outcome" data-testid="lv-stopped">{t('live.obs.stopped', { k: formatCount(k, lang) })}</p>
  {/if}

  {#if live.error !== null}
    {#if live.error.kind === 'impossible'}
      <ImpossibleBlock testid="lv-err-impossible" body={t('live.err.impossible')} />
    {:else}
      <div class="bug" role="alert" data-testid="lv-err-compute">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
          <path d="M12 3L2 20h20L12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
          <path d="M12 10v4M12 17.5v.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
        <p>{t('live.err.compute', { k: formatCount(live.error.k, lang) })}</p>
      </div>
    {/if}
  {/if}

  {#if hand === null}
    <div class="empty" data-testid="lv-obs-empty">
      <h4>{t('live.obs.empty.title')}</h4>
      <p>{t('live.obs.empty.body')}</p>
    </div>
  {:else}
    <ObservedHandCard {hand} {k} />
  {/if}

  <!-- « Reveler J1 » (D-14) : sous le lecteur et la main courante, a plus de 24 px des commandes de lecture. -->
  <RevealPanel testid="lv-reveal-obs" />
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
  .locked {
    margin: 0 0 var(--space-sm);
    padding: var(--space-sm) var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-card);
    background: var(--panel);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .jumps {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-sm);
    margin-bottom: var(--space-md);
  }
  .jump,
  .cancel {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-xs);
    min-width: var(--touch-min);
    min-height: var(--touch-min);
    padding: var(--space-xs) var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .jump:hover,
  .cancel:hover {
    background: var(--panel);
  }
  .jump[aria-disabled='true'] {
    border-style: dashed;
    background: var(--panel);
    color: var(--text-muted);
    cursor: default;
  }
  .jump:focus-visible,
  .cancel:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .jump svg,
  .cancel svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .busy {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-md);
    margin-bottom: var(--space-md);
  }
  .progress {
    display: flex;
    flex: 1 1 200px;
    flex-direction: column;
    gap: var(--space-xs);
    min-width: 160px;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  progress {
    width: 100%;
    height: 8px;
    border: 0;
    border-radius: 4px;
    overflow: hidden;
    accent-color: var(--accent);
    background: var(--panel);
  }
  .outcome {
    margin: 0 0 var(--space-md);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .bug {
    display: flex;
    gap: var(--space-md);
    align-items: flex-start;
    margin-bottom: var(--space-md);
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
