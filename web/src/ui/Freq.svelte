<script lang="ts">
  /**
   * Un effectif des fréquences naturelles (INF-09). Le moteur fournit l'effectif exact, son arrondi et le drapeau
   * `approx` (vrai si et seulement si l'effectif n'est pas entier) : ce composant n'arrondit rien et ne decide pas de
   * « ≈ », il lit `count`. Un effectif entier est un texte simple. Un effectif non entier est un bouton de 44 px
   * « ≈ 28 » (aria-expanded) : au clic il montre la fraction exacte par Frac (qui suit la bascule fraction/decimal),
   * un second clic revient a l'arrondi. data-value garde la chaine exacte dans les deux cas.
   */
  import type { Count } from '../core/kuhn/frequencies'
  import { locale, t } from '../state/locale.svelte'
  import Frac from './Frac.svelte'
  import { formatCount } from './format'

  let { count, label, testid }: { count: Count; label: string; testid: string } = $props()

  let open = $state(false)
  const rounded = $derived(formatCount(count.rounded, locale.lang))
</script>

{#if count.approx}
  <button
    type="button"
    class="count approx"
    data-testid={testid}
    data-value={count.exact.toString()}
    aria-expanded={open}
    aria-label={open ? undefined : t('fq.count.show', { label })}
    onclick={() => (open = !open)}
  >
    {#if open}
      <Frac value={count.exact} />
      <span class="visually-hidden">{t('fq.count.hide', { label })}</span>
    {:else}
      <span aria-hidden="true">≈ {rounded}</span>
    {/if}
  </button>
{:else}
  <span class="count whole" data-testid={testid} data-value={count.exact.toString()}>{rounded}</span>
{/if}

<style>
  .count {
    font-variant-numeric: tabular-nums;
    font-weight: var(--weight-semibold);
  }
  .whole {
    display: inline-flex;
    align-items: center;
    min-height: var(--touch-min);
  }
  .approx {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: var(--touch-min);
    min-height: var(--touch-min);
    padding: 0 var(--space-sm);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font-family: inherit;
    font-size: inherit;
    cursor: pointer;
  }
  .approx:hover {
    background: var(--panel);
  }
  .approx[aria-expanded='true'] {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .approx:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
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
