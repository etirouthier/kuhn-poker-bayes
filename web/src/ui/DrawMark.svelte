<script lang="ts">
  /**
   * Marque d'un tirage de regle (phase 5, D-05, D-13) : un ticket et les mots « tirage de l'agent ». Un tirage fait partie de
   * la regle d'un agent (le `u` de l'epsilon-glouton, la CPD de Thompson et les valeurs sous ce tirage) : ce n'est pas une
   * estimation, donc jamais une methode (`MethodBadge`). Forme et mot, jamais la couleur seule. Compacte (dans chaque nombre) :
   * icone 16 px + mot `visually-hidden`, comme la pastille de methode ; pleine (en-tete de colonne) : icone + mot visibles.
   */
  import { t } from '../state/locale.svelte'

  let { compact = false }: { compact?: boolean } = $props()

  const word = $derived(t('agents.draw.tag'))
</script>

<span class="mark" class:compact data-compact={compact ? 'true' : undefined}>
  <svg class="icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3 7a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a2 2 0 0 0 0 4v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a2 2 0 0 0 0-4z" />
    <path d="M14 7v10" stroke-dasharray="2 2" />
  </svg>
  <span class:visually-hidden={compact}>{word}</span>
</span>

<style>
  .mark {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
    box-sizing: border-box;
    padding: 2px var(--space-sm);
    border: 2px solid var(--text);
    border-radius: var(--radius-card);
    background: var(--panel);
    color: var(--text);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    font-style: normal;
    font-weight: var(--weight-regular);
    white-space: nowrap;
  }
  .compact {
    padding: 1px;
    border: 0;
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
