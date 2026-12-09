<script lang="ts">
  /**
   * Table de poker stylisee (D-04) : l'apprenant choisit la carte de J2 et l'action observee de J1.
   * La carte de J1 reste de dos : le calculateur n'en montre que la loi a posteriori.
   * Un clic assigne scenario.c2 ou passe par setA1 (qui remet les coups observes de l'exterieur a leur defaut).
   * La selection ne repose jamais sur la couleur seule : bordure epaissie, coche, libelle en gras.
   */
  import { CARDS } from '../core/kuhn/network'
  import { t } from '../state/locale.svelte'
  import { scenario, setA1 } from '../state/scenario.svelte'

  const ACTIONS = ['mise', 'check'] as const

  const cardName = $derived(t(`card.${scenario.c2}.name`))
  const actionName = $derived(t(`action.${scenario.a1}`))
</script>

<div class="poker">
  <div class="felt">
    <div class="seat">
      <span class="seat-label">{t('table.j1')}</span>
      <div class="back" role="img" aria-label={t('table.j1card.aria')} data-testid="j1-card" data-face="hidden">
        <span class="mark" aria-hidden="true">?</span>
      </div>
    </div>

    <div class="center" role="group" aria-labelledby="poker-action-legend">
      <span class="legend" id="poker-action-legend">{t('calc.pick.action')}</span>
      <div class="row">
        {#each ACTIONS as action (action)}
          {@const selected = scenario.a1 === action}
          <button
            type="button"
            class="chip"
            class:selected
            aria-pressed={selected}
            data-testid={`a1-${action}`}
            onclick={() => setA1(action)}
          >
            <svg class="token" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false">
              <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2" />
              <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2" />
            </svg>
            <span class="text">{t(`action.${action}`)}</span>
            {#if selected}
              <svg class="tick" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
                <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            {/if}
          </button>
        {/each}
      </div>
    </div>

    <div class="seat">
      <span class="seat-label">{t('table.j2')}</span>
      <div class="row cards" role="group" aria-label={t('calc.pick.card')}>
        {#each CARDS as card (card)}
          {@const selected = scenario.c2 === card}
          <button
            type="button"
            class="face"
            class:selected
            aria-pressed={selected}
            aria-label={t(`card.${card}.name`)}
            data-testid={`c2-${card}`}
            onclick={() => (scenario.c2 = card)}
          >
            <span class="glyph" aria-hidden="true">{t(`card.${card}.short`)}</span>
            <span class="name" aria-hidden="true">{t(`card.${card}.name`)}</span>
            {#if selected}
              <svg class="tick" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
                <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            {/if}
          </button>
        {/each}
      </div>
    </div>
  </div>

  <p class="situation">{t('calc.situation', { card: cardName, action: actionName })}</p>
  <p class="decision">{t(scenario.a1 === 'mise' ? 'calc.decision.mise' : 'calc.decision.check')}</p>
</div>

<style>
  .poker {
    max-width: 560px;
  }
  .felt {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-lg);
    width: 100%;
    padding: var(--space-lg);
    background: var(--felt);
    border: 2px solid var(--felt-border);
    border-radius: var(--radius-felt);
  }
  .seat {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-sm);
  }
  .seat-label,
  .legend {
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .center {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-sm);
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-md);
  }

  /* Dos de carte : hachures diagonales de 2 px tous les 8 px, « ? » sur disque blanc. */
  .back {
    display: flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 64px;
    height: 96px;
    background: repeating-linear-gradient(45deg, var(--surface) 0 6px, var(--border-strong) 6px 8px);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-card);
  }
  .mark {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: var(--surface);
    color: var(--text-muted);
    font-size: var(--size-display);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }

  /* Cartes-boutons et jetons : bordure 1 px au repos, 3 px choisie (le padding compense). */
  .face,
  .chip {
    position: relative;
    box-sizing: border-box;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .face:hover,
  .chip:hover {
    background: var(--panel);
  }
  .face.selected,
  .chip.selected {
    border: 3px solid var(--accent);
    background: var(--accent-soft);
  }
  .face {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 64px;
    height: 96px;
    padding: 2px 0;
    border-radius: var(--radius-card);
  }
  .face.selected {
    padding: 0;
  }
  .glyph {
    font-size: var(--size-display);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .name {
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-sm);
    min-width: 96px;
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border-radius: var(--radius-pill);
  }
  .chip.selected {
    padding: 0 calc(var(--space-md) - 2px);
  }
  .selected .text,
  .selected .name {
    font-weight: var(--weight-semibold);
  }
  .tick {
    flex: none;
    color: var(--accent);
  }
  .face .tick {
    position: absolute;
    top: 2px;
    right: 2px;
  }
  .chip .tick {
    margin-left: calc(var(--space-xs) * -1);
  }

  .situation {
    margin: var(--space-md) 0 var(--space-xs);
  }
  .decision {
    margin: 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }

  @media (max-width: 479px) {
    .back,
    .face {
      width: 56px;
      height: 84px;
    }
  }
</style>
