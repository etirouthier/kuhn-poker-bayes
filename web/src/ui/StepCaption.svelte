<script lang="ts">
  /**
   * Legende d'etape (point focal) : position, titre court, phrase. La zone est annoncee (`polite`) quand
   * l'apprenant avance a la main et muette (`off`) pendant la lecture automatique, pour ne pas lire une phrase a
   * chaque tick ; la zone de statut des controles annonce seulement lecture, pause et fin (WEB-06).
   * Aucun nombre du jeu ici : le titre et la phrase arrivent deja traduits.
   */
  import { t } from '../state/locale.svelte'

  type Props = {
    prefix: 've' | 'ct'
    /** Etape courante, a partir de 0. */
    step: number
    total: number
    playing: boolean
    /** Nature de l'etape (pour les tests et le style), telle que donnee par la trace. */
    kind?: string
    title: string
    caption: string
  }
  let { prefix, step, total, playing, kind = '', title, caption }: Props = $props()
</script>

<div
  class="caption"
  data-testid="{prefix}-caption"
  data-step={step}
  data-kind={kind === '' ? undefined : kind}
  aria-live={playing ? 'off' : 'polite'}
>
  <p class="count">{t('ctl.step', { k: String(step + 1), n: String(total) })}</p>
  <p class="caption-title" id="{prefix}-caption-title">{title}</p>
  <p class="caption-text">{caption}</p>
</div>

<style>
  .caption {
    box-sizing: border-box;
    min-height: var(--touch-min);
    padding: var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--surface);
    overflow-wrap: anywhere;
  }
  .caption p {
    margin: 0 0 var(--space-xs);
  }
  .count {
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .caption-title {
    font-weight: var(--weight-semibold);
  }
</style>
