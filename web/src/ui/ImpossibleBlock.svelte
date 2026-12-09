<script lang="ts">
  /**
   * Bloc « Observation impossible », partage par le calculateur et la concordance : un avertissement explicite a la
   * place d'un posterior, jamais une loi de repli (D-05, WEB-07). Le titre est celui de la phase 1 ; le corps et le
   * data-testid sont propres a chaque sous-section.
   */
  import { t } from '../state/locale.svelte'

  let { testid, body }: { testid: string; body: string } = $props()
</script>

<div class="impossible" role="status" data-testid={testid}>
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
    <path d="M12 3L2 20h20L12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
    <path d="M12 10v4M12 17.5v.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
  </svg>
  <div>
    <p class="title">{t('bayes.impossible.title')}</p>
    <p class="body">{body}</p>
  </div>
</div>

<style>
  .impossible {
    display: flex;
    gap: var(--space-md);
    align-items: flex-start;
    margin-top: var(--space-md);
    padding: var(--space-md);
    background: var(--warning-soft);
    border: 2px solid var(--warning-border);
    border-radius: var(--radius-card);
    color: var(--warning);
  }
  .impossible svg {
    flex: none;
  }
  .impossible p {
    margin: 0;
  }
  .title {
    font-weight: var(--weight-semibold);
    color: var(--warning);
  }
  .body {
    color: var(--text);
  }
</style>
