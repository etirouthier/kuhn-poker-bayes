<script lang="ts">
  /**
   * Grille de curseurs au douzieme, sans etat propre : chaque cellule porte son libelle, sa valeur entiere k (0 a `max`) et
   * son data-testid ; `onInput` recoit le type, la carte et le nouveau k. La fraction k/max est affichee par Frac (exact).
   * Extraite du selecteur de la phase 1 (ProfilePicker) pour que le module 2 la reutilise pour J1 et J2 sur son propre
   * etat (D-03), sans changer le rendu de la phase 1. Le curseur n'ecrit rien : la validation (hors grille) est celle du store.
   */
  import type { Card } from '../core/kuhn/network'
  import { Rational } from '../core/num/rational'
  import Frac from './Frac.svelte'

  type Cell = { kind: string; card: Card; label: string; value: number; testid: string }

  let {
    legend,
    cells,
    max,
    onInput,
    valueText,
  }: {
    /** Nom accessible du groupe de curseurs. */
    legend: string
    cells: readonly Cell[]
    max: number
    onInput: (kind: string, card: Card, k: number) => void
    /** Texte lu par un lecteur d'ecran pour la valeur k (meme regle que Frac : fraction ou decimale). */
    valueText: (k: number) => string
  } = $props()

  function read(event: Event): number {
    return Number((event.currentTarget as HTMLInputElement).value)
  }
</script>

<div class="cursors" role="group" aria-label={legend}>
  {#each cells as cell (cell.testid)}
    <label class="cell">
      <span class="cell-label">{cell.label}</span>
      <input
        type="range"
        min="0"
        {max}
        step="1"
        value={cell.value}
        data-testid={cell.testid}
        aria-valuetext={valueText(cell.value)}
        oninput={(event) => onInput(cell.kind, cell.card, read(event))}
      />
      <Frac value={Rational.of(cell.value, max)} />
    </label>
  {/each}
</div>

<style>
  .cursors {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-md) var(--space-sm);
  }
  .cell {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    min-width: 0;
    max-width: 172px;
  }
  .cell-label {
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
  }
  @media (min-width: 480px) {
    .cell {
      max-width: none;
    }
  }
  input[type='range'] {
    box-sizing: border-box;
    display: block;
    width: 100%;
    height: var(--touch-min);
    margin: 0;
    accent-color: var(--accent);
  }
</style>
