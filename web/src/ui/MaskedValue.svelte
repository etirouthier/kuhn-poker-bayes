<script lang="ts">
  /**
   * Valeur masquee avant « Reveler J1 » (phase 5, D-06 amende, D-07) : ce qui se mesure contre la vraie CPD de J1, ici le regret de
   * l'apprenant dans la moyenne. Un oeil barre et le mot traduit ; JAMAIS de nombre, ni de `data-value`, ni de largeur qui trahisse la
   * valeur : le composant n'a aucune prop de valeur, il ne peut donc rien divulguer. La marque de cette nature est l'icone et le mot,
   * comme celle de `OracleNumber` est son badge texte.
   */
  import { t } from '../state/locale.svelte'

  let { testid }: { testid?: string } = $props()
</script>

<span class="masked" data-source="masked" data-testid={testid}>
  <svg class="icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    <path d="M4 4l16 16" />
  </svg>
  <span>{t('agents.masked.short')}</span>
</span>

<style>
  .masked {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
    color: var(--text-muted);
    font-weight: var(--weight-regular);
  }
  .icon {
    flex: none;
  }
</style>
