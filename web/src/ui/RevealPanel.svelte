<script lang="ts">
  /**
   * « Reveler J1 » (D-03, D-14, LIVE-01) : un bouton neutre, trois emplacements (`lv-reveal-obs` dans #live-observation,
   * `lv-reveal-play` dans #live-main, `lv-reveal-agents` dans #agents-gain), un seul etat (`live.revealed`). Aucune confirmation : l'apprenant clique quand il
   * veut. Une fois J1 revele, le bouton cede la place au texte `live.reveal.done`, sous le meme `data-testid` ; la
   * revelation reste jusqu'a une nouvelle graine. Le texte n'est PAS un `role="status"` : les deux emplacements le montrent a la
   * fois et la zone de statut du module (`revealLive` l'y annonce) le dit deja, une seule fois (WR-B03). Le bouton est separe des controles voisins de 24 px
   * au moins (un clic accidentel gacherait le jeu) : la marge est portee par la boite, pas par les voisins.
   * Le bouton disparait a la revelation : le focus passe sur le texte qui prend sa place (`tabindex="-1"`, jamais un arret de
   * tabulation), pour qu'un apprenant au clavier ne reparte pas du haut de la page.
   */
  import { tick } from 'svelte'
  import { live, revealLive } from '../state/live.svelte'
  import { t } from '../state/locale.svelte'

  let { testid }: { testid: 'lv-reveal-obs' | 'lv-reveal-play' | 'lv-reveal-agents' } = $props()
  let done: HTMLElement | undefined = $state()

  async function reveal(): Promise<void> {
    revealLive()
    await tick()
    done?.focus()
  }
</script>

<div class="reveal">
  {#if live.revealed}
    <p class="done" tabindex="-1" bind:this={done} data-testid={testid}>{t('live.reveal.done')}</p>
  {:else}
    <button type="button" class="btn" data-testid={testid} onclick={() => void reveal()}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
      {t('live.reveal.run')}
    </button>
  {/if}
</div>

<style>
  .reveal {
    margin: var(--space-lg) 0 0;
  }
  .btn {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-sm);
    min-width: var(--touch-min);
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .btn:hover {
    background: var(--panel);
  }
  .btn:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .btn svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .done {
    margin: 0;
    padding: var(--space-sm) var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-card);
    background: var(--panel);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
</style>
