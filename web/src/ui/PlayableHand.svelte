<script lang="ts">
  /**
   * Section #main-jouable (D-01, D-20) : l'apprenant joue J2 contre le profil de J1 choisi plus bas.
   * Le tirage (carte de J1, carte de J2, action de J1, reponse de J1) vient du moteur (sample.ts) sur le
   * reseau du profil courant ; l'action de J2 est toujours celle de l'apprenant, jamais celle de la
   * strategie de Nash. La carte de J1 reste de dos tant que la main n'est pas finie et apres un abandon :
   * le DOM ne la porte qu'a l'abattage (T-01-26). Les nombres affiches (le gain) viennent du moteur, par Frac.
   * La graine est tiree ici, hors du coeur, et n'est pas affichee : la graine rejouable est WEB-05 (phase 3).
   */
  import { tick, untrack } from 'svelte'
  import { kuhnNetwork, legalA2, NASH_P2, type Card } from '../core/kuhn/network'
  import type { A1 } from '../core/kuhn/calculator'
  import type { A2, A3 } from '../core/kuhn/payoff'
  import { deal, observeA1, resolve, respondA3 } from '../core/kuhn/sample'
  import { RationalField } from '../core/num/field'
  import { Rational } from '../core/num/rational'
  import { mulberry32 } from '../core/rng'
  import { t } from '../state/locale.svelte'
  import { currentP1, scenario, setA1 } from '../state/scenario.svelte'
  import Frac from './Frac.svelte'

  type Hand = { c1: Card; c2: Card; a1: A1; a2: A2 | null; a3: A3 | null }

  // Un seul generateur pour toute la session ; la graine vient du navigateur, pas du coeur.
  const rng = mulberry32(crypto.getRandomValues(new Uint32Array(1))[0]!)

  // Reseau fige a la donne : la reponse de J1 suit le profil contre lequel la main a ete distribuee.
  let net = kuhnNetwork(RationalField, currentP1(), NASH_P2)

  function newHand(): Hand {
    net = kuhnNetwork(RationalField, currentP1(), NASH_P2)
    const { c1, c2 } = deal(net, rng)
    return { c1, c2, a1: observeA1(net, c1, rng), a2: null, a3: null }
  }

  let hand = $state<Hand>(newHand())
  let root: HTMLElement | undefined = $state()

  // Changer de profil (curseurs, bouton de profil) distribue une nouvelle main : la main affichee
  // correspond toujours au profil affiche.
  const cursorsKey = () => JSON.stringify(scenario.cursors)
  let lastKey = cursorsKey()
  $effect(() => {
    const key = cursorsKey()
    untrack(() => {
      if (key !== lastKey) {
        lastKey = key
        hand = newHand()
      }
    })
  })

  const outcome = $derived(
    hand.a2 !== null && hand.a3 !== null ? resolve(hand.c1, hand.c2, hand.a1, hand.a2, hand.a3) : null,
  )
  const profileName = $derived(t(`profile.${scenario.profile}.name`))
  const resultKey = $derived(
    outcome === null
      ? null
      : outcome.folder === 2
        ? ('hand.result.j2fold' as const)
        : outcome.folder === 1
          ? ('hand.result.j1fold' as const)
          : ('hand.result.showdown' as const),
  )

  function choose(a2: A2): void {
    if (hand.a2 !== null) return
    hand.a2 = a2
    hand.a3 = respondA3(net, hand.c1, hand.a1, a2, rng)
  }

  async function again(): Promise<void> {
    hand = newHand()
    await tick()
    root?.querySelector<HTMLElement>('[data-testid^="hand-a2-"]')?.focus()
  }

  function analyse(): void {
    scenario.c2 = hand.c2
    setA1(hand.a1)
  }
</script>

<section id="main-jouable" aria-labelledby="main-jouable-title" bind:this={root}>
  <h2 id="main-jouable-title">{t('hand.title')}</h2>
  <p class="intro">{t('hand.intro')}</p>
  <p class="profile">
    {t('hand.profile', { profile: profileName })}
    <a href="#calculateur">{t('hand.profile.change')}</a>
  </p>

  <div class="poker">
    <div class="felt">
      <div class="seat" role="group" aria-label={t('player.j1.long')}>
        <span class="seat-label">{t('hand.j1card')}</span>
        {#if outcome !== null && outcome.revealedC1 !== null}
          {@const shown = outcome.revealedC1}
          <div
            class="face-card"
            role="img"
            aria-label={t(`card.${shown}.name`)}
            data-testid="hand-c1"
            data-face="shown"
            data-card={shown}
          >
            <span class="glyph" aria-hidden="true">{t(`card.${shown}.short`)}</span>
            <span class="name" aria-hidden="true">{t(`card.${shown}.name`)}</span>
          </div>
        {:else}
          <div class="back" role="img" aria-label={t('hand.j1card.hidden')} data-testid="hand-c1" data-face="hidden">
            <span class="mark" aria-hidden="true">?</span>
          </div>
        {/if}
      </div>

      <div class="center">
        <span class="chip" data-testid="hand-a1" data-action={hand.a1}>
          <svg class="token" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2" />
            <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2" />
          </svg>
          <span class="text">{t(`action.${hand.a1}`)}</span>
        </span>
      </div>

      <div class="seat" role="group" aria-label={t('player.j2.long')}>
        <span class="seat-label">{t('hand.you')}</span>
        <div
          class="face-card"
          role="img"
          aria-label={t(`card.${hand.c2}.name`)}
          data-testid="hand-c2"
          data-card={hand.c2}
        >
          <span class="glyph" aria-hidden="true">{t(`card.${hand.c2}.short`)}</span>
          <span class="name" aria-hidden="true">{t(`card.${hand.c2}.name`)}</span>
        </div>
      </div>
    </div>
  </div>

  <p class="step">{t('hand.a1', { action: t(`action.${hand.a1}`) })}</p>
  <p class="step" id="hand-choose">{t('hand.choose')}</p>
  <div class="row" role="group" aria-labelledby="hand-choose">
    {#each legalA2(hand.a1) as action (action)}
      <button
        type="button"
        class="btn"
        class:chosen={hand.a2 === action}
        aria-pressed={hand.a2 === action}
        aria-disabled={hand.a2 !== null}
        data-testid={`hand-a2-${action}`}
        onclick={() => choose(action)}
      >
        {t(`action.${action}`)}
      </button>
    {/each}
  </div>
  {#if hand.a3 !== null && hand.a3 !== 'aucun'}
    <p class="step">{t('hand.reply', { action: t(`action.${hand.a3}`) })}</p>
  {/if}

  <div
    class="result"
    role="status"
    aria-live="polite"
    data-testid="hand-result"
    data-folder={outcome?.folder}
    data-j2={outcome?.j2}
  >
    {#if outcome !== null && resultKey !== null}
      <p class="outcome">{t(resultKey)}</p>
      <p class="gain">{t('hand.gain')} <Frac value={Rational.of(outcome.j2)} signed /></p>
      {#if outcome.revealedC1 === null}
        <p class="hidden-note">{t('hand.hidden')}</p>
      {/if}
    {/if}
  </div>

  {#if outcome !== null}
    <div class="row actions">
      <a href="#calculateur" class="btn primary" data-testid="hand-analyse" onclick={analyse}>{t('hand.analyse')}</a>
      <button type="button" class="btn" data-testid="hand-new" onclick={again}>{t('hand.new')}</button>
    </div>
  {/if}
</section>

<style>
  section {
    margin-top: var(--space-xl);
  }
  h2 {
    margin: 0 0 var(--space-md);
    font-size: var(--size-heading);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .intro {
    margin: 0 0 var(--space-sm);
  }
  .profile {
    margin: 0 0 var(--space-md);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .profile a {
    display: inline-flex;
    align-items: center;
    min-height: var(--touch-min);
    margin-left: var(--space-sm);
    color: var(--accent);
    text-decoration: underline;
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

  /* Dos de carte : hachures diagonales de 2 px tous les 8 px, « ? » sur disque blanc (comme PokerTable). */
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
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-md);
    margin-top: var(--space-sm);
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
    text-decoration: none;
    cursor: pointer;
  }
  .btn:hover {
    background: var(--panel);
  }
  .btn.chosen {
    border: 3px solid var(--accent);
    background: var(--accent-soft);
    padding: 0 calc(var(--space-md) - 2px);
    font-weight: var(--weight-semibold);
  }
  .btn[aria-disabled='true'] {
    cursor: default;
  }
  .btn[aria-disabled='true']:not(.chosen):hover {
    background: var(--surface);
  }
  .btn.primary {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--surface);
    font-weight: var(--weight-semibold);
  }
  .btn.primary:hover {
    background: var(--accent);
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
  .actions {
    margin-top: var(--space-md);
  }

  @media (min-width: 640px) {
    section {
      margin-top: var(--space-2xl);
    }
  }
  @media (max-width: 479px) {
    .back,
    .face-card {
      width: 56px;
      height: 84px;
    }
  }
</style>
