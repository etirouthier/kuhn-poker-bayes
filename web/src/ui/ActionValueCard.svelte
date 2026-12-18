<script lang="ts">
  /**
   * Carte d'une action de J2 (LIVE-06, D-13, D-18, D-20) : le mot de l'action, sa valeur moyenne et son intervalle a 95 %
   * selon le posterior d'avant la main, puis le bouton qui la joue. Les deux cartes d'une decision ont la meme forme : meme
   * balise, memes classes, meme ordre de champs, meme bouton neutre. Rien ne distingue une action des autres : ni marque, ni
   * poids, ni fond, ni accent, ni tri, ni mot de comparaison. Les nombres ne sont pas cliquables ; seul le bouton joue.
   * Valeur constante (elle ne depend pas de la strategie de J1) : un entier exact `Frac` et `live.ev.const`, sans intervalle
   * ni marque de methode. Valeur non calculee (`entry` nul) : « aucune donnee », jamais 0.
   * Tout nombre vient de l'entree du moteur ; aucun n'est ecrit ici.
   */
  import { CREDIBLE_LEVEL } from '../core/posterior/constants'
  import type { A2 } from '../core/kuhn/payoff'
  import type { ActionValueEntry } from '../core/posterior/actionValue'
  import { locale, t } from '../state/locale.svelte'
  import { formatLevel } from './format'
  import Frac from './Frac.svelte'
  import PosteriorInterval from './PosteriorInterval.svelte'
  import PosteriorNumber from './PosteriorNumber.svelte'

  let {
    action,
    entry,
    disabled,
    onplay,
    onrefuse,
  }: {
    action: A2
    entry: ActionValueEntry | null
    disabled: boolean
    onplay: (action: A2) => void
    /** Appele quand le bouton est presse alors qu'il est refuse (`aria-disabled`) : le parent dit pourquoi. */
    onrefuse?: () => void
  } = $props()

  const level = $derived(formatLevel(CREDIBLE_LEVEL, locale.lang))
  const word = $derived(t(`action.${action}`))
</script>

<article class="card" data-testid="lv-ev-{action}" data-action={action} aria-labelledby="lv-ev-{action}-title">
  <h4 id="lv-ev-{action}-title">{word}</h4>
  <p class="row">
    <span class="label">{t('live.ev.mean')}</span>
    <span class="value">
      {#if entry === null}
        <PosteriorNumber value={null} method="sampled" testid="lv-ev-{action}-mean" />
      {:else if entry.kind === 'constant'}
        <span data-testid="lv-ev-{action}-mean" data-kind="exact" data-value={entry.value.toString()}>
          <Frac value={entry.value} signed />
        </span>
      {:else}
        <PosteriorNumber value={entry.mean} method={entry.method} signed testid="lv-ev-{action}-mean" />
      {/if}
    </span>
  </p>
  <p class="row">
    <span class="label">{entry === null || entry.kind === 'posterior' ? t('live.ev.interval', { level }) : ''}</span>
    <span class="value">
      {#if entry === null}
        <PosteriorInterval lo={null} hi={null} method="sampled" testid="lv-ev-{action}-interval" />
      {:else if entry.kind === 'constant'}
        {t('live.ev.const')}
      {:else}
        <PosteriorInterval
          lo={entry.lo}
          hi={entry.hi}
          method={entry.method}
          testidLo="lv-ev-{action}-lo"
          testidHi="lv-ev-{action}-hi"
        />
      {/if}
    </span>
  </p>
  <button
    type="button"
    class="btn"
    data-testid="lv-a2-{action}"
    aria-disabled={disabled ? 'true' : undefined}
    onclick={() => {
      if (!disabled) onplay(action)
      else onrefuse?.()
    }}
  >
    {t('live.ev.play', { action: word })}
  </button>
</article>

<style>
  .card {
    box-sizing: border-box;
    display: flex;
    flex: 1 1 220px;
    flex-direction: column;
    gap: var(--space-sm);
    min-width: 0;
    padding: var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  h4 {
    margin: 0;
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .row {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    margin: 0;
  }
  .label {
    min-height: 1.4em;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .value {
    font-size: var(--size-body);
    line-height: var(--lh-body);
    overflow-wrap: anywhere;
  }
  .btn {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-top: auto;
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
  .btn:hover {
    background: var(--panel);
  }
  .btn[aria-disabled='true'] {
    border-style: dashed;
    color: var(--text-muted);
    cursor: default;
  }
  .btn[aria-disabled='true']:hover {
    background: var(--surface);
  }
  .btn:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
</style>
