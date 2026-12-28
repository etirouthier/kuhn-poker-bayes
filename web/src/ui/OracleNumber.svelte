<script lang="ts">
  /**
   * Nombre calcule sous la VRAIE CPD de J1 (phase 5, D-07) : le regret d'une main ou cumule, le gain espere de l'oracle. Ce n'est pas
   * une estimation (aucune methode, aucun intervalle) : c'est une esperance exacte sous la vraie CPD, seul son affichage est arrondi.
   * Rendu par `Flt` (« ≈ », 3 decimales) sous le badge texte `agents.regret.kind`, jamais par `PosteriorNumber` (pas de methode) ni
   * par `Frac` (pas une fraction exacte). Modele : `TruthNumber`. Le composant n'est monte qu'apres « Reveler J1 » : les appelants
   * ne lui donnent une valeur que si le store garde (`regretSeries`, `learnerRegretSeries`, `oracleGainSeries`) en rend une.
   */
  import { DIGITS_EXACT } from '../core/posterior/constants'
  import { t } from '../state/locale.svelte'
  import Flt from './Flt.svelte'

  let { value, digits = DIGITS_EXACT, testid }: { value: number; digits?: number; testid?: string } = $props()
</script>

<span class="oracle" data-source="oracle" data-value={String(value)} data-testid={testid}>
  <Flt {value} {digits} />
  <span class="kind">{t('agents.regret.kind')}</span>
</span>

<style>
  .oracle {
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
