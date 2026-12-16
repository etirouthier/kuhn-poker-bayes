<script lang="ts">
  /**
   * Pastille de methode d'un nombre du posterior (D-10, LIVE-04) : comment le moteur l'a obtenu, pas son type.
   * Trois methodes, trois formes qui ne dependent jamais de la couleur : exact = bordure pleine + icone cible ;
   * approche (Gibbs) = bordure tiretee + icone de points disperses ; par tirages = bordure double + icone de de.
   * Pleine : icone + mot visibles. Compacte (dans chaque nombre) : icone 16 px + mot `visually-hidden`.
   */
  import type { Method } from '../core/posterior/constants'
  import { t } from '../state/locale.svelte'

  let { method, compact = false }: { method: Method; compact?: boolean } = $props()

  const word = $derived(t(`live.method.${method}`))
</script>

{#if compact}
  <span class="badge compact" data-method={method} data-compact="true">
    {@render icon()}
    <span class="visually-hidden">{word}</span>
  </span>
{:else}
  <span class="badge" data-testid="lv-method-badge" data-method={method}>
    {@render icon()}
    <span>{word}</span>
  </span>
{/if}

{#snippet icon()}
  <svg class="icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    {#if method === 'exact'}
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4" />
    {:else if method === 'gibbs'}
      <circle cx="6" cy="7" r="1.5" fill="currentColor" />
      <circle cx="16" cy="5" r="1.5" fill="currentColor" />
      <circle cx="11" cy="12" r="1.5" fill="currentColor" />
      <circle cx="19" cy="14" r="1.5" fill="currentColor" />
      <circle cx="5" cy="18" r="1.5" fill="currentColor" />
      <circle cx="14" cy="19" r="1.5" fill="currentColor" />
    {:else}
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <circle cx="9" cy="9" r="1.2" fill="currentColor" />
      <circle cx="15" cy="9" r="1.2" fill="currentColor" />
      <circle cx="9" cy="15" r="1.2" fill="currentColor" />
      <circle cx="15" cy="15" r="1.2" fill="currentColor" />
    {/if}
  </svg>
{/snippet}

<style>
  .badge {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
    box-sizing: border-box;
    padding: 2px var(--space-sm);
    border: 2px solid var(--text);
    border-radius: var(--radius-pill);
    color: var(--text);
    background: var(--panel);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    font-style: normal;
    font-weight: var(--weight-regular);
    white-space: nowrap;
  }
  /* Approche (Gibbs) : bordure tiretee. */
  .badge[data-method='gibbs'] {
    border-style: dashed;
  }
  /* Par tirages : bordure double, plus epaisse pour que les deux traits se distinguent. */
  .badge[data-method='sampled'] {
    border-style: double;
    border-width: 3px;
  }
  .compact {
    padding: 1px;
    vertical-align: middle;
  }
  .icon {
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
