<script lang="ts">
  /**
   * Main courante de l'etape 1, telle que J2 la voit (LIVE-01, D-11) : la carte de J2, la suite de coups et la carte de J1
   * seulement si elle est montrée. Une main dont la carte de J1 est cachee n'affiche qu'une icone d'oeil barre et le texte
   * `live.hand.c1.hidden` : ni la carte, ni la repartition des cartes possibles, ni interrupteur « vraie carte ». Le type
   * `ObservedHand` n'a pas de champ `c1` sur une main cachee, donc ce composant ne peut pas la lire ; il ne pose sur le DOM
   * aucun attribut, aucune classe ni aucune etiquette qui depende de la carte de J1.
   * La suite de coups est construite ici avec les mots `action.*`, jamais ecrite dans un dictionnaire.
   */
  import type { ObservedHand } from '../core/posterior/stats'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount } from './format'

  let { hand, k }: { hand: ObservedHand; k: number } = $props()

  const moves = $derived(
    [hand.a1, hand.a2, hand.a3]
      .filter((a): a is NonNullable<typeof a> => a !== null)
      .map((a) => t(`action.${a}`))
      .join(' › '),
  )
</script>

<div class="hand" data-testid="lv-obs-hand">
  <h4>{t('live.hand.title', { k: formatCount(k, locale.lang) })}</h4>
  <p class="moves">{t('live.hand.moves', { c2: t(`card.${hand.c2}.name`), moves })}</p>
  {#if hand.shown}
    <p class="c1">{t('live.hand.c1.shown', { card: t(`card.${hand.c1}.name`) })}</p>
  {:else}
    <p class="c1 masked">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M2 12s3.6-7 10-7c2 0 3.8.7 5.3 1.6M22 12s-3.6 7-10 7c-2 0-3.8-.7-5.3-1.6" />
        <circle cx="12" cy="12" r="3" />
        <path d="M3 3l18 18" />
      </svg>
      <span>{t('live.hand.c1.hidden')}</span>
    </p>
  {/if}
</div>

<style>
  .hand {
    padding: var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  h4 {
    margin: 0 0 var(--space-xs);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  p {
    margin: 0;
  }
  .c1 {
    margin-top: var(--space-xs);
  }
  .masked {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    color: var(--text-muted);
  }
  svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
