<script lang="ts">
  /**
   * Choix de l'horizon de l'agent valeur de l'information (phase 5, D-11, T-05-23) : trois pastilles radio, 10, 50 et 200 mains
   * (`VOI_HORIZONS`), jamais un champ de saisie : aucune valeur hors de la liste ne peut etre ecrite. Le groupe lit l'horizon du
   * store (`agents.horizon`) et l'ecrit par `setHorizon`, qui fait rejouer l'agent VOI depuis la premiere main sans toucher aux
   * donnees ni aux quatre autres agents. Utilisable avant « Reveler J1 » : il ne change ni n'affiche aucune donnee d'agent.
   * Modele des pastilles : `.segment` de `App.svelte` (cible de 44 px, bordure 2 px, coche marquee par la bordure et le fond).
   */
  import { VOI_HORIZONS } from '../core/agents/constants'
  import { agents, setHorizon } from '../state/agents.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount } from './format'

  const lang = $derived(locale.lang)
</script>

<fieldset class="horizon" data-testid="ag-horizon">
  <legend>{t('agents.horizon.group')}</legend>
  <div class="options">
    {#each VOI_HORIZONS as h (h)}
      <label class="segment" class:active={agents.horizon === h}>
        <input
          type="radio"
          name="ag-horizon"
          value={h}
          checked={agents.horizon === h}
          data-testid={`ag-horizon-${h}`}
          onchange={() => setHorizon(h)}
        />
        {t('agents.horizon.option', { h: formatCount(h, lang) })}
      </label>
    {/each}
  </div>
  <p class="note">{t('agents.horizon.note')}</p>
</fieldset>

<style>
  .horizon {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
    margin-bottom: var(--space-xs);
    color: var(--text-muted);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .options {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-sm);
  }
  .segment {
    position: relative;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: var(--touch-min);
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    font-size: var(--size-label);
    cursor: pointer;
  }
  .segment:hover {
    background: var(--panel);
  }
  .segment.active {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .segment input {
    position: absolute;
    /* Couvre aussi la bordure de 2 px : la cible tactile est la pastille entiere (44 px), pas sa boite interne. */
    inset: -2px;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .segment:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .note {
    margin: var(--space-xs) 0 0;
    color: var(--text-muted);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
</style>
