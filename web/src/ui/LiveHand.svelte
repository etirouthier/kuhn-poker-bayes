<script lang="ts">
  /**
   * Sous-section #live-main (LIVE-05, LIVE-06, D-12 a D-14) : la main en cours de l'etape 2. Gabarit de `PlayableHand` (siege de J1
   * de dos, carte de J2, jeton d'action de J1) sans profil de J1 : il est cache. Deux `ActionValueCard` dans l'ordre de
   * `legalA2(a1)`, jamais triees ; choisir une action joue la main. Apres la decision : reponse de J1, resultat, gain net entier
   * (`Frac`) ; la carte de J1 n'est dans le DOM qu'a l'abattage, sinon `live.hand.c1.hidden` seul (T-04-23).
   * Aucun nombre maximal de mains : « Main suivante » n'est jamais desactivee par un plafond. Les nombres viennent du store.
   * Le focus passe sur « Main suivante » apres la decision, puis sur le premier bouton d'action a la main suivante.
   * « Reveler J1 » (`lv-reveal-play`) est le meme bouton que celui de l'etape 1 : la revelation survit au redemarrage de la partie.
   */
  import { tick } from 'svelte'
  import { Rational } from '../core/num/rational'
  import type { A2 } from '../core/kuhn/payoff'
  import { CREDIBLE_LEVEL } from '../core/posterior/constants'
  import { announceLive, live } from '../state/live.svelte'
  import { cumulativeGains, currentValues, decide, nextHand, play, postHands, restartGame } from '../state/liveplay.svelte'
  import { locale, t } from '../state/locale.svelte'
  import ActionIntervals from './ActionIntervals.svelte'
  import ActionValueCard from './ActionValueCard.svelte'
  import { formatCount, formatLevel } from './format'
  import Frac from './Frac.svelte'
  import RevealPanel from './RevealPanel.svelte'

  let root: HTMLElement | undefined = $state()

  const current = $derived(play.current)
  const last = $derived(play.last)
  const values = $derived(currentValues())
  const lang = $derived(locale.lang)
  /** Un calcul en erreur n'empeche pas de jouer : la decision ne depend pas des valeurs. */
  const ready = $derived(values !== null || play.error !== null)
  const deciding = $derived(play.phase === 'deciding')
  /**
   * Un calcul de l'etape 1 (saut du lecteur) encore en cours refuse la decision : la premiere decision fige le posterior de
   * depart, qui doit etre celui de la position affichee et non celui d'un calcul a moitie fait (CR-B01).
   */
  const blocked = $derived(live.busy)

  /** Le bouton refuse est presse : on dit pourquoi, avec le texte du calcul en cours (`live.busy`). */
  function refuse(): void {
    if (blocked) announceLive(t('live.busy', { k: formatCount(live.target, lang) }))
  }

  const resultKey = $derived.by(() => {
    if (last === null || current === null) return null
    if (current.a1 === 'mise' && last.a2 === 'couche') return 'hand.result.j2fold' as const
    if (last.a2 === 'mise' && last.a3 === 'couche') return 'hand.result.j1fold' as const
    return 'hand.result.showdown' as const
  })

  async function choose(a2: A2): Promise<void> {
    if (!deciding) return
    decide(a2)
    await tick()
    root?.querySelector<HTMLElement>('[data-testid="lv-next-hand"]')?.focus()
  }

  async function again(): Promise<void> {
    nextHand()
    await tick()
    root?.querySelector<HTMLElement>('[data-testid^="lv-a2-"]')?.focus()
  }

  // ---- Recommencer la partie : confirmation en ligne, sans boite modale (D-19, T-04-26) ----
  /** Nombre de mains terminees : « Recommencer » n'existe que si une partie est a perdre. */
  const played = $derived(cumulativeGains().hands)
  let confirming = $state(false)

  const focusOf = async (testid: string): Promise<void> => {
    await tick()
    root?.querySelector<HTMLElement>(`[data-testid="${testid}"]`)?.focus()
  }

  /** Ouvre la confirmation : le focus passe sur « Garder la partie », le choix sans danger, pour que Echap agisse tout de suite. */
  async function askRestart(): Promise<void> {
    confirming = true
    await focusOf('lv-restart-cancel')
  }

  /** Annule : la partie est intacte et le focus revient sur « Recommencer la partie ». */
  async function cancelRestart(): Promise<void> {
    confirming = false
    await focusOf('lv-restart')
  }

  /** Confirme : l'etape 2 repart de la main 1 (`restartGame` annonce `live.restart.done`) ; le focus va au premier bouton d'action. */
  async function confirmRestart(): Promise<void> {
    confirming = false
    restartGame()
    await tick()
    root?.querySelector<HTMLElement>('[data-testid^="lv-a2-"]')?.focus()
  }

  function onWindowKey(event: KeyboardEvent): void {
    if (confirming && event.key === 'Escape') {
      event.preventDefault()
      void cancelRestart()
    }
  }
</script>

<svelte:window onkeydown={onWindowKey} />

<div class="hand" data-testid="lv-hand" data-phase={play.phase} data-hand={play.hand} bind:this={root}>
  {#if current !== null}
    <p class="count" data-testid="lv-hand-count">
      {t('live.play.count', { k: formatCount(play.hand, lang), n: formatCount(postHands(), lang) })}
    </p>

    <div class="poker">
      <div class="felt">
        <div class="seat" role="group" aria-label={t('player.j1.long')}>
          <span class="seat-label">{t('hand.j1card')}</span>
          {#if last !== null && last.shownC1 !== null}
            <div
              class="face-card"
              role="img"
              aria-label={t(`card.${last.shownC1}.name`)}
              data-testid="lv-hand-c1"
              data-face="shown"
              data-card={last.shownC1}
            >
              <span class="glyph" aria-hidden="true">{t(`card.${last.shownC1}.short`)}</span>
              <span class="name" aria-hidden="true">{t(`card.${last.shownC1}.name`)}</span>
            </div>
          {:else}
            <div class="back" role="img" aria-label={t('hand.j1card.hidden')} data-testid="lv-hand-c1" data-face="hidden">
              <span class="mark" aria-hidden="true">?</span>
            </div>
          {/if}
        </div>

        <div class="center">
          <span class="chip" data-testid="lv-hand-a1" data-action={current.a1}>
            <svg class="token" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false">
              <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2" />
              <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2" />
            </svg>
            <span class="text">{t(`action.${current.a1}`)}</span>
          </span>
        </div>

        <div class="seat" role="group" aria-label={t('player.j2.long')}>
          <span class="seat-label">{t('hand.you')}</span>
          <div
            class="face-card"
            role="img"
            aria-label={t(`card.${current.c2}.name`)}
            data-testid="lv-hand-c2"
            data-card={current.c2}
          >
            <span class="glyph" aria-hidden="true">{t(`card.${current.c2}.short`)}</span>
            <span class="name" aria-hidden="true">{t(`card.${current.c2}.name`)}</span>
          </div>
        </div>
      </div>
    </div>

    <p class="step">{t('hand.a1', { action: t(`action.${current.a1}`) })}</p>
    <p class="def">{t('live.ev.def', { level: formatLevel(CREDIBLE_LEVEL, lang) })}</p>
    {#if values !== null}
      <p class="after" data-testid="lv-ev-after">{t('live.ev.after', { n: formatCount(play.valuesHands, lang) })}</p>
    {/if}
    <p class="step" id="lv-hand-choose">{t('hand.choose')}</p>

    <div
      class="cards"
      role="group"
      aria-labelledby="lv-hand-choose"
      aria-busy={play.busy ? 'true' : 'false'}
      data-testid="lv-ev-cards"
    >
      {#each current.legal as action (action)}
        <ActionValueCard
          {action}
          entry={values?.find((entry) => entry.action === action) ?? null}
          disabled={!deciding || !ready || blocked}
          onplay={choose}
          onrefuse={refuse}
        />
      {/each}
    </div>

    {#if deciding}
      <ActionIntervals legal={current.legal} entries={values} hand={play.hand} />
    {/if}

    {#if play.error !== null}
      <p class="error" role="alert" data-testid="lv-play-error">{t('live.err.compute', { k: formatCount(play.error.hand, lang) })}</p>
    {/if}

    {#if last !== null && resultKey !== null}
      {#if last.a3 !== null}
        <p class="step" data-testid="lv-hand-reply">{t('hand.reply', { action: t(`action.${last.a3}`) })}</p>
      {/if}
      <div class="result" data-testid="lv-hand-result" data-j2={last.j2}>
        <p class="outcome">{t(resultKey)}</p>
        <p class="gain">
          {t('hand.gain')}
          <span data-testid="lv-hand-gain" data-kind="exact" data-value={String(last.j2)}>
            <Frac value={Rational.of(last.j2)} signed />
          </span>
        </p>
        {#if last.shownC1 === null}
          <p class="hidden-note">{t('live.hand.c1.hidden')}</p>
        {/if}
      </div>
      <div class="row">
        <button type="button" class="btn primary" data-testid="lv-next-hand" onclick={again}>{t('live.play.next')}</button>
      </div>
    {/if}

    <!-- « Reveler J1 » (D-14) : meme etat que celui de l'etape 1 ; 32 px avant « Recommencer la partie » (24 px au moins). -->
    <div class="reveal-slot"><RevealPanel testid="lv-reveal-play" /></div>

    {#if played > 0}
      {#if confirming}
        <div class="restart" role="group" aria-labelledby="lv-restart-warn" data-testid="lv-restart-box">
          <p class="warn" id="lv-restart-warn">{t('live.restart.warn')}</p>
          <p class="warn also" data-testid="lv-restart-also">{t('agents.restart.also')}</p>
          <div class="row">
            <button type="button" class="btn destructive" data-testid="lv-restart-confirm" onclick={confirmRestart}>
              <svg class="cross" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
              {t('live.restart.confirm', { k: formatCount(played, lang) })}
            </button>
            <button type="button" class="btn" data-testid="lv-restart-cancel" onclick={cancelRestart}>{t('live.restart.cancel')}</button>
          </div>
        </div>
      {:else}
        <div class="restart">
          <button type="button" class="btn" data-testid="lv-restart" onclick={askRestart}>{t('live.restart')}</button>
        </div>
      {/if}
    {/if}
  {/if}
</div>

<style>
  .hand {
    margin-top: var(--space-md);
  }
  .count {
    margin: 0 0 var(--space-md);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .poker {
    max-width: 560px;
  }
  .felt {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-lg);
    width: 100%;
    padding: var(--space-lg);
    background: var(--felt);
    border: 2px solid var(--felt-border);
    border-radius: var(--radius-felt);
  }
  .seat {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-sm);
  }
  .seat-label {
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .center {
    display: flex;
    justify-content: center;
  }
  /* Dos de carte : hachures diagonales de 2 px tous les 8 px, « ? » sur disque blanc (comme PlayableHand). */
  .back {
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 64px;
    height: 96px;
    background: repeating-linear-gradient(45deg, var(--surface) 0 6px, var(--border-strong) 6px 8px);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-card);
  }
  .mark {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: var(--surface);
    color: var(--text-muted);
    font-size: var(--size-display);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .face-card {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 64px;
    height: 96px;
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-card);
    background: var(--surface);
    color: var(--text);
  }
  .glyph {
    font-size: var(--size-display);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .name {
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  /* Pastille de l'action de J1 : non interactive. */
  .chip {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-sm);
    min-width: 96px;
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
  }
  .chip .text {
    font-weight: var(--weight-semibold);
  }
  .step {
    margin: var(--space-md) 0 var(--space-xs);
  }
  .def,
  .after {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .cards {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-md);
    margin-top: var(--space-sm);
  }
  .error {
    margin: var(--space-md) 0 0;
    padding: var(--space-sm) var(--space-md);
    border: 2px solid var(--warning-border);
    border-radius: var(--radius-card);
    background: var(--warning-soft);
  }
  .result {
    margin-top: var(--space-md);
  }
  .result p {
    margin: 0 0 var(--space-xs);
  }
  .outcome {
    font-weight: var(--weight-semibold);
  }
  .gain {
    font-size: var(--size-heading);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .hidden-note {
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-md);
    margin-top: var(--space-md);
  }
  .btn {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 96px;
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    text-align: center;
    cursor: pointer;
  }
  /* Seul usage du jeton --destructive de la page : la confirmation d'un redemarrage qui perd la partie. */
  .btn.destructive {
    gap: var(--space-sm);
    border-color: var(--destructive);
    color: var(--destructive);
  }
  .cross {
    flex: none;
  }
  .restart {
    margin-top: var(--space-lg);
  }
  /* Marge basse de 32 px : elle l'emporte sur les 24 px du haut de `.restart` et garde le bouton de revelation a l'ecart. */
  .reveal-slot {
    margin-bottom: var(--space-xl);
  }
  .warn {
    margin: 0;
  }
  .warn.also {
    margin-top: var(--space-xs);
  }
  .btn.primary {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--surface);
    font-weight: var(--weight-semibold);
  }
  .btn:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  @media (max-width: 479px) {
    .back,
    .face-card {
      width: 56px;
      height: 84px;
    }
  }
</style>
