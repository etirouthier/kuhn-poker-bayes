<script lang="ts">
  /**
   * Vraie valeur tiree de J1 (D-03, D-22), revelee a la demande. Ce n'est pas une estimation : c'est le nombre qui
   * a servi a jouer J1, seul son affichage est arrondi. Rendue par `Flt` (« ≈ », 3 decimales) sous un badge texte
   * dedie `live.truth.kind`, jamais par `PosteriorNumber` (pas de methode) ni par `Frac` (pas une fraction exacte).
   */
  import { DIGITS_EXACT } from '../core/posterior/constants'
  import { t } from '../state/locale.svelte'
  import Flt from './Flt.svelte'

  let { value, testid }: { value: number; testid?: string } = $props()
</script>

<span class="truth" data-source="truth" data-value={String(value)} data-testid={testid}>
  <Flt {value} digits={DIGITS_EXACT} />
  <span class="kind">{t('live.truth.kind')}</span>
</span>

<style>
  .truth {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs);
  }
  .kind {
    box-sizing: border-box;
    padding: 2px var(--space-sm);
    border: 2px solid var(--text);
    border-radius: var(--radius-card);
    background: var(--panel);
    color: var(--text);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    font-style: normal;
  }
</style>
