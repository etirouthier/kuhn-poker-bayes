<script lang="ts">
  /**
   * Sous-section #est-etape-e (EST-05) : l'etape E d'une main, c'est-a-dire ce que l'EM fait d'une donne dont la carte de
   * J1 est cachee. La donne est decoupee en ses completions (une par carte possible de J1) ; chacune recoit la
   * vraisemblance des seuls coups de J1, un poids (la probabilite de cette carte sachant les coups et les parametres) et
   * ce qu'elle ajoute aux comptes (theta puis phi). Les poids sont calcules par `eStepDetail` aux parametres de
   * l'iteration que le lecteur EM affiche : le parent passe l'etape courante de la trace, le panneau suit donc le lecteur
   * en direct. La ligne de total est la somme calculee par le moteur, jamais « 1 » ecrit ici (T-03-30).
   * Une main revelee n'a qu'une completion, de poids plein ; une main impossible aux parametres affiches est un bloc
   * dedie (ImpossibleBlock), sans poids ni division ; sans donne cachee, un bloc d'etat vide.
   * La barre de decoupage illustre les poids (largeurs proportionnelles, noms de carte en texte, aucun nombre) ; les
   * nombres sont dans la table. La donne affichee est celle du store (`selectedHand`), la meme que celle du bouton
   * « Etape E » de l'historique : une seule source.
   */
  import { eStepDetail, type EStepDetail, type EStepRow, type Params } from '../core/learn/estimate'
  import { observedHand, type HistoryHand } from '../core/learn/history'
  import { announceEst, hiddenHands, selectHand } from '../state/estimation.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount } from './format'
  import Flt from './Flt.svelte'
  import ImpossibleBlock from './ImpossibleBlock.svelte'
  import { withSubscripts } from './notation'

  type Props = {
    /** Donne affichee ; `null` quand l'historique n'a aucune donne cachee. */
    hand: HistoryHand | null
    /** Parametres de l'iteration affichee par le lecteur EM ; `null` si la trace n'a pas d'etape. */
    theta: Params | null
    phi: Params | null
    /** Numero de l'iteration affichee. */
    k: number
    /** Nombre de donnes cachees de l'historique. */
    hiddenCount: number
    /** Lecture automatique du lecteur EM en cours : l'annonce de l'iteration est alors muette (comme StepCaption). */
    playing?: boolean
  }
  let { hand, theta, phi, k, hiddenCount, playing = false }: Props = $props()

  const lang = $derived(locale.lang)
  const detail = $derived<EStepDetail | null>(
    hand === null ? null : theta === null || phi === null ? { ok: false, impossible: true } : eStepDetail(observedHand(hand), theta, phi),
  )
  const kind = $derived(hand === null ? 'none' : detail === null || !detail.ok ? 'impossible' : hand.revealed ? 'revealed' : 'hidden')

  // Parcours des donnes cachees : la position de la donne affichee parmi elles (ou entre deux d'entre elles si elle est revelee).
  const hidden = $derived(hiddenHands())
  const below = $derived.by(() => {
    if (hand === null) return 0
    let lo = 0
    let hi = hidden.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (hidden[mid]!.n < hand.n) lo = mid + 1
      else hi = mid
    }
    return lo
  })
  const prevTarget = $derived(below > 0 ? (hidden[below - 1] ?? null) : null)
  const nextTarget = $derived(hidden[below + (hand !== null && !hand.revealed ? 1 : 0)] ?? null)

  function go(target: HistoryHand | null, edge: 'ctl.at.start' | 'ctl.at.end'): void {
    if (target === null) announceEst(t(edge))
    else selectHand(target.n)
  }

  const moves = $derived(
    hand === null ? '' : [hand.a1, hand.a2, ...(hand.a3 === null ? [] : [hand.a3])].map((a) => t(`action.${a}`)).join(', '),
  )

  // Le symbole du parametre (theta_V...) porte son indice : la phrase est coupee autour de {param}.
  const SPLIT = '⁣'
  const addsParts = $derived(t('est.e.adds.item', { param: SPLIT, outcome: SPLIT }).split(SPLIT))
  const symbolOf = (a: EStepRow['adds'][number]) => withSubscripts(`${a.param === 'theta' ? 'θ' : 'φ'}_${a.card}`)
</script>

<section id="est-etape-e" class="sub" aria-labelledby="est-e-title" data-testid="est-e-panel" data-state={kind} data-n={hand?.n} data-k={k}>
  <h3 id="est-e-title">{t('est.e.title')}</h3>
  <p class="lead">{t('est.e.lead')}</p>

  {#if hand === null}
    <div class="none" data-testid="est-e-none">
      <p class="none-title">{t('est.e.none.title')}</p>
      <p class="none-body">{t('est.e.none.body')}</p>
    </div>
  {:else}
    {#if hiddenCount > 0}
      <div class="chooser" role="group" aria-label={t('est.e.group')}>
        <button type="button" class="pg" data-testid="est-e-prev" aria-disabled={prevTarget === null ? 'true' : undefined} onclick={() => go(prevTarget, 'ctl.at.start')}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" /></svg>
          {t('est.e.prev')}
        </button>
        {#if !hand.revealed}
          <p class="which" data-testid="est-e-which">{t('est.e.which', { i: formatCount(below + 1, lang), m: formatCount(hiddenCount, lang), n: formatCount(hand.n, lang) })}</p>
        {/if}
        <button type="button" class="pg" data-testid="est-e-next" aria-disabled={nextTarget === null ? 'true' : undefined} onclick={() => go(nextTarget, 'ctl.at.end')}>
          {t('est.e.next')}
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
    {/if}

    <p class="recall" data-testid="est-e-moves">{t('est.e.moves', { c2: t(`card.${hand.c2}.name`), moves })}</p>
    <p class="iter" data-testid="est-e-iter" aria-live={playing ? 'off' : 'polite'}>{t('est.e.iter', { k: formatCount(k, lang) })}</p>

    {#if detail !== null && detail.ok}
      <div class="split" data-testid="est-e-bar" aria-hidden="true">
        <div class="names">
          {#each detail.rows as row, i (row.c1)}
            <span class="name" class:end={i === detail.rows.length - 1 && i > 0} style:flex-grow={row.weight}>{t(`card.${row.c1}.name`)}</span>
          {/each}
        </div>
        <div class="segments">
          {#each detail.rows as row, i (row.c1)}
            <span class="segment" class:hatched={i > 0} style:flex-grow={row.weight}></span>
          {/each}
        </div>
      </div>

      <div class="scroll">
        <table data-testid="est-e-table">
          <caption>{t('est.e.caption', { n: formatCount(hand.n, lang) })}</caption>
          <thead>
            <tr>
              <th scope="col">{t('est.e.col.completion')}</th>
              <th scope="col">{t('est.e.col.like')}</th>
              <th scope="col">{t('est.e.col.weight')}</th>
              <th scope="col">{t('est.e.col.adds')}</th>
            </tr>
          </thead>
          <tbody>
            {#each detail.rows as row (row.c1)}
              <tr data-testid="est-e-row-{row.c1}">
                <th scope="row">{t('est.e.completion', { card: t(`card.${row.c1}.name`) })}</th>
                <td><Flt value={row.likelihood} testid="est-e-like-{row.c1}" /></td>
                <td class="weight"><Flt value={row.weight} testid="est-e-weight-{row.c1}" /></td>
                <td>
                  <ul class="adds">
                    {#each row.adds as add (add.param)}
                      <li>{addsParts[0]}<span class="symbol">{#each symbolOf(add) as piece}{#if piece.sub}<sub>{piece.text}</sub>{:else}{piece.text}{/if}{/each}</span>{addsParts[1] ?? ''}{t(`action.${add.outcome}`)}{addsParts[2] ?? ''}</li>
                    {/each}
                  </ul>
                </td>
              </tr>
            {/each}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{t('est.e.total')}</th>
              <td></td>
              <td class="weight"><Flt value={detail.total} testid="est-e-total" /></td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>
      {#if hand.revealed}
        <p class="note" data-testid="est-e-revealed">{t('est.e.revealed')}</p>
      {/if}
      <p class="note">{t('est.e.total.note')}</p>
    {:else}
      <ImpossibleBlock testid="est-e-impossible" body={t('est.e.impossible')} />
    {/if}
  {/if}
</section>

<style>
  .sub {
    margin-top: var(--space-xl);
    padding-top: var(--space-lg);
    border-top: 1px solid var(--border);
  }
  h3 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .lead {
    margin: 0 0 var(--space-md);
  }
  .none {
    padding: var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .none p {
    margin: 0;
  }
  .none-title {
    font-weight: var(--weight-semibold);
  }
  .chooser {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-sm) var(--space-md);
    margin-bottom: var(--space-md);
  }
  .which {
    margin: 0;
    font-weight: var(--weight-semibold);
  }
  .pg {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .pg:hover {
    background: var(--panel);
  }
  .pg svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .pg[aria-disabled='true'] {
    border-style: dashed;
    background: var(--panel);
    color: var(--text-muted);
    cursor: default;
  }
  .recall,
  .iter {
    margin: 0 0 var(--space-xs);
  }
  .iter {
    margin-bottom: var(--space-md);
    color: var(--text-muted);
  }
  /* Barre de decoupage : largeurs proportionnelles aux poids ; le nom de chaque carte est en texte au-dessus de son segment. */
  .split {
    margin-bottom: var(--space-md);
  }
  .names,
  .segments {
    display: flex;
  }
  .name {
    flex-basis: auto;
    flex-shrink: 1;
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
    white-space: nowrap;
  }
  .name.end {
    text-align: right;
  }
  .segments {
    height: 8px;
    border-radius: 4px;
    background: var(--panel);
    overflow: hidden;
  }
  .segment {
    flex-basis: 0;
    flex-shrink: 1;
    min-width: 0;
    background: var(--text);
  }
  .segment.hatched {
    background: repeating-linear-gradient(45deg, var(--text-muted) 0 2px, transparent 2px 6px);
  }
  .scroll {
    max-width: 100%;
    overflow-x: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  caption {
    padding: 0 0 var(--space-xs);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
    text-align: left;
  }
  th,
  td {
    padding: var(--space-sm);
    border-bottom: 1px solid var(--border);
    text-align: left;
    vertical-align: top;
  }
  thead th {
    background: var(--panel);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  tbody th,
  tfoot th {
    font-weight: var(--weight-semibold);
  }
  /* Le poids est le point focal de la table : 16/600. */
  .weight {
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
  }
  tfoot th,
  tfoot td {
    border-top: 2px solid var(--border-strong);
  }
  .adds {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .note {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
</style>
