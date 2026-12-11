<script lang="ts">
  /**
   * Choix de l'ordre d'elimination (INF-05) : trois pastilles radio (data-testid ve-order-topo, ve-order-inverse,
   * ve-order-libre : topologique, inverse, libre) et, en mode libre,
   * la liste des variables avec des boutons monter et descendre (jamais de glisser-deposer). Les sequences des ordres
   * nommes viennent du moteur (namedOrders, via le store) ; ce composant n'en ecrit aucune. Une sequence libre n'evolue
   * que par echange de deux voisins, donc c'est toujours une permutation : aucun etat invalide (T-02-13).
   * Monter en tete ou descendre en queue porte aria-disabled (jamais `disabled`) et annonce la borne au lieu d'echouer
   * en silence. Les annonces de deplacement ont leur propre zone de statut : celle du lecteur est reecrite par la remise
   * a zero automatique qui suit chaque changement d'ordre et effacerait la phrase.
   */
  import { tick } from 'svelte'
  import type { MessageKey } from '../i18n/fr'
  import { moveFree, setOrderMode, veOrder, veOrderMode, type OrderMode } from '../state/inference.svelte'
  import { t } from '../state/locale.svelte'

  const MODES = ['topo', 'inverse', 'libre'] as const satisfies readonly OrderMode[]
  const MODE_LABEL = {
    topo: 've.order.topo',
    inverse: 've.order.inverse',
    libre: 've.order.libre',
  } as const satisfies Record<OrderMode, MessageKey>

  const mode = $derived(veOrderMode())
  const order = $derived(veOrder())
  const sequence = $derived(order.join(' → '))

  // Annonce de la derniere action sur la liste : `seq` recree le noeud, donc la phrase est relue meme repetee.
  type Notice = { seq: number; kind: 'moved' | 'top' | 'bottom' | null; v: string; rank: number }
  let notice = $state<Notice>({ seq: 0, kind: null, v: '', rank: 0 })

  const announcement = $derived(
    notice.kind === 'moved'
      ? t('ve.order.moved', { v: notice.v, rank: String(notice.rank) })
      : notice.kind === 'top'
        ? t('ve.order.at.top', { v: notice.v })
        : notice.kind === 'bottom'
          ? t('ve.order.at.bottom', { v: notice.v })
          : '',
  )

  async function move(index: number, dir: -1 | 1): Promise<void> {
    const v = order[index]!
    if (moveFree(index, dir)) {
      notice = { seq: notice.seq + 1, kind: 'moved', v, rank: index + dir + 1 }
      // Le bouton change de ligne : le focus suit la variable deplacee, sur le meme sens.
      await tick()
      document.getElementById(`ve-order-${dir < 0 ? 'up' : 'down'}-${v}`)?.focus()
    } else {
      notice = { seq: notice.seq + 1, kind: dir < 0 ? 'top' : 'bottom', v, rank: 0 }
    }
  }
</script>

<fieldset class="order" data-testid="ve-order" data-mode={mode}>
  <legend>{t('ve.order.title')}</legend>

  <div class="pills" role="radiogroup" aria-label={t('ve.order.group')}>
    {#each MODES as m (m)}
      <label class="segment" class:active={mode === m}>
        <input
          type="radio"
          name="ve-order"
          value={m}
          checked={mode === m}
          onchange={() => setOrderMode(m)}
          data-testid="ve-order-{m}"
        />
        {t(MODE_LABEL[m])}
      </label>
    {/each}
  </div>

  <p class="hint">{t('ve.order.hint')}</p>
  <p class="current" data-testid="ve-order-current">{t('ve.order.current', { order: sequence })}</p>

  {#if mode === 'libre'}
    <ol class="free" data-testid="ve-order-list">
      {#each order as v, index (v)}
        <li data-testid="ve-order-item-{v}">
          <span class="var">{v}</span>
          <button
            type="button"
            class="move"
            id="ve-order-up-{v}"
            data-testid="ve-order-up-{v}"
            aria-label={t('ve.order.up', { v })}
            aria-disabled={index === 0 ? 'true' : undefined}
            onclick={() => void move(index, -1)}
          >
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
              <path d="M6 15l6-6 6 6" />
            </svg>
          </button>
          <button
            type="button"
            class="move"
            id="ve-order-down-{v}"
            data-testid="ve-order-down-{v}"
            aria-label={t('ve.order.down', { v })}
            aria-disabled={index === order.length - 1 ? 'true' : undefined}
            onclick={() => void move(index, 1)}
          >
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </li>
      {/each}
    </ol>
  {/if}

  <p class="visually-hidden" role="status" data-testid="ve-order-status">
    {#key notice.seq}{announcement}{/key}
  </p>
</fieldset>

<style>
  .order {
    min-width: 0;
    margin: var(--space-md) 0 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
    margin-bottom: var(--space-sm);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .pills {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-sm);
  }
  .segment {
    position: relative;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: var(--touch-min);
    padding: var(--space-xs) var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    text-align: center;
    cursor: pointer;
  }
  .segment:hover {
    background: var(--panel);
  }
  .segment.active {
    border-color: var(--accent);
    background: var(--accent-soft);
    font-weight: var(--weight-semibold);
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
  .hint {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .current {
    margin: var(--space-xs) 0 0;
    font-weight: var(--weight-semibold);
  }
  .free {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    margin: var(--space-sm) 0 0;
    padding: 0 0 0 var(--space-lg);
  }
  .free li {
    display: list-item;
    padding-left: var(--space-xs);
  }
  .free li::marker {
    font-weight: var(--weight-semibold);
  }
  .var {
    display: inline-block;
    min-width: 2.5rem;
    font-weight: var(--weight-semibold);
    vertical-align: middle;
  }
  .move {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--touch-min);
    height: var(--touch-min);
    margin-right: var(--space-xs);
    padding: 0;
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    vertical-align: middle;
    cursor: pointer;
  }
  .move:hover {
    background: var(--panel);
  }
  .move[aria-disabled='true'] {
    border-style: dashed;
    background: var(--panel);
    color: var(--text-muted);
    cursor: default;
  }
  .move:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .move svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  @media (min-width: 480px) {
    .pills {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
