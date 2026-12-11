<script lang="ts">
  /**
   * Loi jointe des cartes (C1 x C2) a trois niveaux d'evidence (INF-08) : aucune, l'action de J1, l'action de J1 et la
   * carte de J2. Les neuf cases restent toujours visibles : une case a 0 dit pourquoi, par un texte et une icone
   * distincts (meme carte : la diagonale ; ecartee : l'evidence l'exclut), jamais par une seule teinte. Chaque nombre
   * vient du moteur (jointLevels) et passe par Frac ; les totaux de ligne et de colonne sont ceux de JointLevel, la
   * comparaison au posterior du calculateur est Rational.eq. Un niveau impossible n'est jamais renormalise : ses cases
   * restent a 0, sans total, et un bloc explicite en tient lieu (D-05).
   */
  import type { A1, BayesTableResult } from '../core/kuhn/calculator'
  import { JOINT_LEVELS, type JointLevel, type JointLevelName } from '../core/kuhn/jointTable'
  import { CARDS, type Card } from '../core/kuhn/network'
  import type { Rational } from '../core/num/rational'
  import type { MessageKey } from '../i18n/fr'
  import { t } from '../state/locale.svelte'
  import Frac from './Frac.svelte'
  import ImpossibleBlock from './ImpossibleBlock.svelte'

  let {
    levels,
    stage,
    c2,
    a1,
    bayes,
    onstage,
  }: {
    levels: Record<JointLevelName, JointLevel>
    stage: JointLevelName
    c2: Card
    a1: A1
    bayes: BayesTableResult<Rational>
    onstage?: (stage: JointLevelName) => void
  } = $props()

  const STAGE_LABEL = {
    none: 'jt.stage.none',
    a1: 'jt.stage.a1',
    all: 'jt.stage.all',
  } as const satisfies Record<JointLevelName, MessageKey>

  const level = $derived(levels[stage])
  const withCard = $derived(stage === 'all')

  const caption = $derived(
    stage === 'none'
      ? t('jt.caption.none')
      : stage === 'a1'
        ? t('jt.caption.a1', { a1: t(`action.${a1}`) })
        : t('jt.caption.all', { a1: t(`action.${a1}`), c2: t(`card.${c2}.name`) }),
  )

  // Cartes de J1 pour lesquelles la table de Bayes du calculateur a une ligne : toutes sauf la carte de J2.
  const bayesCards = $derived(new Set<Card>(bayes.rows.map((row) => row.card)))

  /** Le total de la ligne est-il le posterior de la table de Bayes ? Egalite exacte du moteur ; un ecart reste visible. */
  function equalToBayes(card: Card): boolean {
    if (!bayes.ok) return false
    const row = bayes.rows.find((r) => r.card === card)
    return row !== undefined && level.rowTotals[card].eq(row.posterior)
  }
</script>

{#snippet equalMark(equal: boolean)}
  {#if equal}
    <span class="sym">=</span>
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    <span>{t('cc.equal.yes')}</span>
  {:else}
    <span class="sym">≠</span>
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
      <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
    </svg>
    <span>{t('cc.equal.no')}</span>
  {/if}
{/snippet}

<div class="joint" data-testid="jt" data-stage={stage}>
  <fieldset class="stage">
    <legend>{t('jt.stage.group')}</legend>
    <div class="pills" role="radiogroup" aria-label={t('jt.stage.group')}>
      {#each JOINT_LEVELS as s (s)}
        <label class="segment" class:active={stage === s}>
          <input
            type="radio"
            name="jt-stage"
            value={s}
            checked={stage === s}
            onchange={() => onstage?.(s)}
            data-testid="jt-stage-{s}"
          />
          {t(STAGE_LABEL[s])}
        </label>
      {/each}
    </div>
  </fieldset>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="scroll" role="region" tabindex="0" aria-labelledby="jt-caption">
    <table data-testid="jt-table">
      <caption id="jt-caption">{caption}</caption>
      <thead>
        <tr>
          <th scope="col" rowspan="2" class="first">{t('jt.row')}</th>
          <th scope="colgroup" colspan={CARDS.length}>{t('jt.col')}</th>
          {#if !level.impossible}
            <th scope="col" rowspan="2" class="margin">{t('jt.total')}</th>
          {/if}
        </tr>
        <tr>
          {#each CARDS as col (col)}
            <th scope="col" class:obs={withCard && col === c2} class:obs-head={withCard && col === c2}>
              {t(`card.${col}.name`)}
              {#if withCard && col === c2}<span class="who">{t('jt.col.mark')}</span>{/if}
            </th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each CARDS as row (row)}
          <tr>
            <th scope="row" class="first">{t(`card.${row}.name`)}</th>
            {#each CARDS as col (col)}
              {@const kind = level.kinds[row][col]}
              <td
                class={kind}
                class:obs={withCard && col === c2}
                data-testid="jt-cell-{row}-{col}"
                data-kind={kind}
                data-value={level.cells[row][col].toString()}
                title={kind === 'same' ? t('jt.cell.same') : kind === 'out' ? t('jt.cell.out') : undefined}
              >
                <Frac value={level.cells[row][col]} />
                {#if kind === 'same'}
                  <span class="why">
                    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
                      <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
                    </svg>
                    <span>{t('jt.cell.same.short')}</span>
                  </span>
                {:else if kind === 'out'}
                  <span class="why">
                    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
                      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.5" />
                      <path d="M6.5 17.5l11-11" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
                    </svg>
                    <span>{t('jt.cell.out.short')}</span>
                  </span>
                {/if}
              </td>
            {/each}
            {#if !level.impossible}
              <td class="margin" data-testid="jt-total-row-{row}">
                <Frac value={level.rowTotals[row]} />
                {#if withCard && bayesCards.has(row)}
                  {@const equal = equalToBayes(row)}
                  <span class="mark" class:bad={!equal} data-equal={equal}>{@render equalMark(equal)}</span>
                {/if}
              </td>
            {/if}
          </tr>
        {/each}
      </tbody>
      {#if !level.impossible}
        <tfoot>
          <tr>
            <th scope="row" class="first">{t('jt.total')}</th>
            {#each CARDS as col (col)}
              <td class="margin" class:obs={withCard && col === c2} class:obs-foot={withCard && col === c2} data-testid="jt-total-col-{col}">
                <Frac value={level.colTotals[col]} />
              </td>
            {/each}
            <td class="margin" data-testid="jt-total"><Frac value={level.total} /></td>
          </tr>
        </tfoot>
      {/if}
    </table>
  </div>

  {#if level.impossible}
    <ImpossibleBlock testid="jt-impossible" body={t('fq.impossible')} />
  {:else}
    <p class="kind" data-testid="jt-badge">{t('fac.kind.dist')}</p>
    {#if withCard}
      <p class="note">{t('jt.link')}</p>
    {/if}
  {/if}
</div>

<style>
  .stage {
    min-width: 0;
    margin: 0 0 var(--space-md);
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
  .scroll {
    max-width: 100%;
    overflow-x: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    background: var(--surface);
  }
  caption {
    padding-bottom: var(--space-sm);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    font-weight: var(--weight-regular);
    text-align: left;
    color: var(--text-muted);
  }
  th,
  td {
    padding: var(--space-sm);
    border-bottom: 1px solid var(--border);
    text-align: center;
    vertical-align: middle;
    font-weight: var(--weight-regular);
  }
  thead th {
    background: var(--panel);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .first {
    text-align: left;
  }
  tbody th,
  tfoot th {
    font-weight: var(--weight-semibold);
    font-size: var(--size-label);
  }
  .margin {
    background: var(--panel);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
  }
  thead .margin {
    font-size: var(--size-label);
  }
  .who {
    display: block;
    font-weight: var(--weight-regular);
  }
  /* La colonne de la carte de J2 est entouree d'un trait de 2 px (pas de teinte), avec le mot « J2 » dans l'en-tete. */
  .obs {
    border-left: 2px solid var(--border-strong);
    border-right: 2px solid var(--border-strong);
  }
  .obs-head {
    border-top: 2px solid var(--border-strong);
  }
  .obs-foot {
    border-bottom: 2px solid var(--border-strong);
  }
  .why {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs);
    align-items: center;
    justify-content: center;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .why svg {
    flex: none;
  }
  .mark {
    display: inline-flex;
    gap: var(--space-xs);
    align-items: center;
    padding: 0 var(--space-sm);
    border-radius: var(--radius-card);
    background: var(--success-soft);
    color: var(--success);
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    white-space: nowrap;
  }
  .mark.bad {
    background: var(--warning-soft);
    color: var(--warning);
  }
  .mark svg {
    vertical-align: middle;
  }
  .sym {
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
  }
  .kind {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    font-weight: var(--weight-semibold);
  }
  .note {
    margin: var(--space-xs) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  @media (min-width: 480px) {
    th,
    td {
      padding: var(--space-sm) var(--space-md);
    }
    .pills {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
