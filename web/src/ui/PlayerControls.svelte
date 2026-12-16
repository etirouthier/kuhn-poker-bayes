<script lang="ts">
  /**
   * Barre de controle d'une animation (WEB-06) : remise a zero, precedent, lecture/pause/rejouer, suivant, trois
   * vitesses nommees et un curseur d'etape. Reutilisable : prefixe `ve` (elimination) ou `ct` (arbre de cliques).
   * Prefixe `lv` (module 3) : le texte de position vient de l'appelant (`positionLabel`, « Main k sur n », ou la main 0) et
   * remplace « Etape k sur n » ; `frozen` pose `aria-disabled` sur tous les controles (le focus reste), sans aucune action.
   * Aucun etat propre : tout vient du lecteur (state/player.svelte.ts), y compris l'annonce de la zone de statut,
   * relue a chaque evenement. Precedent et Suivant restent focalisables aux bornes (aria-disabled, jamais disabled).
   * La prop `motion` est posee en data-motion et affiche `ctl.reduced` en mouvement reduit ; l'appelant la
   * branche sur la preference systeme avec motionMode() (WEB-08). Tous les controles restent disponibles.
   */
  import type { MessageKey } from '../i18n/fr'
  import { t } from '../state/locale.svelte'
  import type { Player, PlayerEvent } from '../state/player.svelte'
  import { SPEEDS } from './anim/timing'

  type Props = {
    player: Player
    prefix: 've' | 'ct' | 'em' | 'lv'
    /** Nombre d'etapes de la trace. */
    total: number
    motion?: 'full' | 'reduced'
    /** Titre de l'etape courante, lu par les lecteurs d'ecran avec la position du curseur. */
    stepTitle?: string
    /** Texte de position (module 3) : remplace « Etape k sur n » a l'ecran et dans la valeur lue du curseur. */
    positionLabel?: string
    /** Controles figes (partie en cours) : `aria-disabled` partout, focus conserve, aucune action. */
    frozen?: boolean
  }
  let { player, prefix, total, motion = 'full', stepTitle = '', positionLabel, frozen = false }: Props = $props()

  const EVENT_MESSAGE: Record<PlayerEvent, MessageKey> = {
    play: 'ctl.state.playing',
    pause: 'ctl.state.paused',
    end: 'ctl.at.end',
    reset: 'ctl.reset.done',
    'auto-reset': 'ctl.reset.auto',
    'at-start': 'ctl.at.start',
    'at-end': 'ctl.at.end',
  }

  const replay = $derived(player.atEnd && !player.playing)
  const primaryLabel = $derived(t(player.playing ? 'ctl.pause' : replay ? 'ctl.replay' : 'ctl.play'))
  const stepParams = $derived({ k: String(player.step + 1), n: String(total) })
  const frozenAttr = $derived(frozen ? 'true' : undefined)
  // La zone de statut du lecteur du module 3 ne porte pas `lv-status` : ce nom est celui de la zone du module (Live.svelte).
  const statusTestid = $derived(prefix === 'lv' ? 'lv-player-status' : `${prefix}-status`)

  /** Execute l'action sauf si les controles sont figes. */
  function act(action: () => void): void {
    if (!frozen) action()
  }

  function onScrub(event: Event & { currentTarget: HTMLInputElement }): void {
    if (frozen) {
      event.currentTarget.value = String(player.step)
      return
    }
    player.goto(Number(event.currentTarget.value))
  }

  function onSpeed(event: Event, s: (typeof SPEEDS)[number]): void {
    if (frozen) {
      event.preventDefault()
      return
    }
    player.setSpeed(s)
  }
</script>

<div class="player">
  <div
    class="controls"
    role="group"
    aria-label={t('ctl.group')}
    data-testid="{prefix}-controls"
    data-step={player.step}
    data-playing={player.playing}
    data-speed={player.speed}
    data-motion={motion}
  >
    <div class="row">
      <button
        type="button"
        class="ctl icon-only"
        data-testid="{prefix}-reset"
        aria-label={t('ctl.reset')}
        title={t('ctl.reset')}
        aria-disabled={frozenAttr}
        onclick={() => act(() => player.reset())}
      >
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
          <path d="M3 12a9 9 0 1 0 3-6.7" />
          <path d="M3 4v5h5" />
        </svg>
      </button>
      <button
        type="button"
        class="ctl"
        data-testid="{prefix}-prev"
        aria-disabled={player.atStart || frozen ? 'true' : undefined}
        onclick={() => act(() => player.prev())}
      >
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
          <path d="M15 5l-7 7 7 7" />
        </svg>
        {t('ctl.prev')}
      </button>
      <button
        type="button"
        class="ctl primary"
        data-testid="{prefix}-play"
        aria-disabled={frozenAttr}
        onclick={() => act(() => player.toggle())}
      >
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
          {#if player.playing}
            <path d="M9 5v14M15 5v14" />
          {:else if replay}
            <path d="M3 12a9 9 0 1 0 3-6.7" />
            <path d="M3 4v5h5" />
          {:else}
            <path d="M8 5l11 7-11 7z" />
          {/if}
        </svg>
        {primaryLabel}
      </button>
      <button
        type="button"
        class="ctl"
        data-testid="{prefix}-next"
        aria-disabled={player.atEnd || frozen ? 'true' : undefined}
        onclick={() => act(() => player.next())}
      >
        {t('ctl.next')}
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </div>

    <div class="row">
      <fieldset class="speed">
        <legend class="visually-hidden">{t('ctl.speed')}</legend>
        {#each SPEEDS as s (s)}
          <label class="segment" class:active={player.speed === s}>
            <input
              type="radio"
              name="{prefix}-speed"
              value={s}
              checked={player.speed === s}
              aria-disabled={frozenAttr}
              onclick={(e) => frozen && e.preventDefault()}
              onchange={(e) => onSpeed(e, s)}
              data-testid="{prefix}-speed-{s}"
            />
            {#if player.speed === s}
              <svg class="tick" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            {/if}
            {t(`ctl.speed.${s}`)}
          </label>
        {/each}
      </fieldset>
      <div class="scrub">
        <input
          type="range"
          min="0"
          max={Math.max(total - 1, 0)}
          step="1"
          value={player.step}
          aria-label={t('ctl.scrub')}
          aria-valuetext={positionLabel ?? t('ctl.step.text', { ...stepParams, title: stepTitle })}
          aria-disabled={frozenAttr}
          data-testid="{prefix}-scrub"
          oninput={onScrub}
        />
        <span class="count" data-testid="{prefix}-position">{positionLabel ?? t('ctl.step', stepParams)}</span>
      </div>
    </div>
  </div>

  <p class="visually-hidden" role="status" data-testid={statusTestid}>
    {#key player.eventSeq}{player.lastEvent === null ? '' : t(EVENT_MESSAGE[player.lastEvent])}{/key}
  </p>

  {#if motion === 'reduced'}
    <p class="reduced">{t('ctl.reduced')}</p>
  {/if}
</div>

<style>
  .player {
    margin: var(--space-md) 0;
  }
  .controls {
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-sm);
  }
  .ctl {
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
    text-align: center;
    cursor: pointer;
  }
  .ctl:hover {
    background: var(--panel);
  }
  .ctl.primary {
    border-color: var(--accent);
    background: var(--accent-soft);
    font-weight: var(--weight-semibold);
  }
  .ctl[aria-disabled='true'] {
    border-style: dashed;
    background: var(--panel);
    color: var(--text-muted);
    cursor: default;
  }
  .ctl svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .icon-only {
    padding: 0;
  }
  .speed {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs);
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  .segment {
    position: relative;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: var(--touch-min);
    min-height: var(--touch-min);
    padding: var(--space-xs) var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    cursor: pointer;
  }
  .segment:hover {
    background: var(--panel);
  }
  .segment.active {
    border-color: var(--accent);
    background: var(--accent-soft);
    /* Deuxieme repere que la couleur (WEB-08) : graisse et coche, comme OrderPicker et JointTable pour la graisse. */
    font-weight: var(--weight-semibold);
  }
  .tick {
    flex: none;
    margin-right: var(--space-xs);
    fill: none;
    stroke: currentColor;
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .segment input {
    position: absolute;
    /* Couvre aussi la bordure de 2 px : la cible tactile est la pastille entiere (44 px), pas sa boite interne. */
    inset: -2px;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .segment:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .scrub {
    display: flex;
    flex: 1 1 12rem;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-sm);
    min-width: 0;
  }
  .scrub input {
    flex: 1 1 8rem;
    min-width: 0;
    min-height: var(--touch-min);
    margin: 0;
    accent-color: var(--accent);
  }
  .count {
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .reduced {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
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
