<script lang="ts">
  /**
   * Sous-section #est-historique (EST-02) : l'historique simule, vu du cote de J2, 25 donnes par page. Chaque ligne donne
   * le numero d'origine (de 1 a N, avec ou sans filtre), la carte de J2, la suite de coups et la carte de J1. Une carte
   * cachee se reconnait a l'icone (oeil barre) et au texte « cachee », jamais a la seule couleur ; l'interrupteur « vraie
   * carte » (desactive par defaut) ajoute la vraie carte sans retirer la mention « cachee » (T-03-29). Quand il est
   * desactive, la vraie carte n'est pas dans le DOM. Une donne cachee n'est jamais fusionnee avec une donne revelee de
   * memes coups : une ligne par donne.
   * Aucun nombre n'est calcule ici : l'historique, les filtres et les pages viennent du store du module. Les bornes de la
   * pagination restent focalisables (aria-disabled, jamais disabled) et annoncent le bord atteint, comme le lecteur.
   */
  import { HIST_FILTERS, HIST_PAGE_SIZE, announceEst, estView, estimation, filteredHands, histPage, histPageCount, histRows, selectHand, selectedHand, setHistFilter, setHistPage, setReveal, type HistFilter } from '../state/estimation.svelte'
  import type { HistoryHand } from '../core/learn/history'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount } from './format'

  const lang = $derived(locale.lang)
  const result = $derived(estimation())
  const total = $derived(result.history.hands.length)
  const hiddenTotal = $derived(result.history.hidden)
  const count = $derived(filteredHands().length)
  const page = $derived(histPage())
  const pages = $derived(histPageCount())
  const rows = $derived(histRows())
  const selectedN = $derived(selectedHand()?.n ?? null)
  const first = $derived(rows[0])
  const last = $derived(rows[rows.length - 1])

  // Le texte de la vraie carte est coupe autour de {card} : la carte est en gris, la mention « cachee » reste en texte normal.
  const SPLIT = '⁣'
  const trueParts = $derived(t('est.c1.hidden.true', { card: SPLIT }).split(SPLIT))

  const movesOf = (h: HistoryHand): string[] => [h.a1, h.a2, ...(h.a3 === null ? [] : [h.a3])].map((a) => t(`action.${a}`))

  /** Annonce d'une page : « Page k sur p », puis les numeros des donnes affichees (ou « aucune donne »). */
  function rangeText(): string {
    if (first === undefined || last === undefined) return t('est.hist.empty')
    return t('est.hist.range', { from: formatCount(first.n, lang), to: formatCount(last.n, lang) })
  }

  function pickFilter(filter: HistFilter): void {
    setHistFilter(filter)
    announceEst(rangeText())
  }

  function goTo(target: number): void {
    setHistPage(target)
    announceEst(`${t('est.hist.page', { k: formatCount(target, lang), p: formatCount(pages, lang) })} ${rangeText()}`)
  }

  function prev(): void {
    if (page <= 1) announceEst(t('ctl.at.start'))
    else goTo(page - 1)
  }

  function next(): void {
    if (page >= pages) announceEst(t('ctl.at.end'))
    else goTo(page + 1)
  }
</script>

<section id="est-historique" class="sub" aria-labelledby="est-hist-title" data-tour="history">
  <h3 id="est-hist-title">{t('est.hist.title')}</h3>
  <p class="lead">{t('est.hist.lead')}</p>
  <p class="summary" data-testid="est-hist-summary" data-hidden={hiddenTotal} data-total={total}>
    {t('est.hist.summary', { hidden: formatCount(hiddenTotal, lang), n: formatCount(total, lang) })}
  </p>

  <div class="tools">
    <fieldset class="filters">
      <legend>{t('est.hist.filter.group')}</legend>
      <div class="pills" role="radiogroup" aria-label={t('est.hist.filter.group')}>
        {#each HIST_FILTERS as filter (filter)}
          <label class="pill" class:checked={estView.filter === filter}>
            <input
              type="radio"
              name="est-hist-filter"
              value={filter}
              checked={estView.filter === filter}
              data-testid="est-hist-filter-{filter}"
              onchange={() => pickFilter(filter)}
            />
            <span>{t(`est.hist.filter.${filter}`)}</span>
          </label>
        {/each}
      </div>
    </fieldset>

    <label class="switch">
      <input
        type="checkbox"
        role="switch"
        checked={estView.reveal}
        data-testid="est-hist-reveal"
        onchange={(event) => setReveal(event.currentTarget.checked)}
      />
      <span>{t('est.hist.reveal')}</span>
    </label>
  </div>

  {#if rows.length === 0}
    <p class="empty" data-testid="est-hist-empty">{t('est.hist.empty')}</p>
  {:else}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="scroll" role="region" tabindex="0" aria-labelledby="est-hist-title">
      <table data-testid="est-hist-table" data-rows={rows.length}>
        <caption>{t('est.hist.caption')}</caption>
        <thead>
          <tr>
            <th scope="col" class="first">{t('est.col.n')}</th>
            <th scope="col">{t('est.col.c2')}</th>
            <th scope="col">{t('est.col.moves')}</th>
            <th scope="col">{t('est.col.c1')}</th>
            <th scope="col">{t('est.col.estep')}</th>
          </tr>
        </thead>
        <tbody>
          {#each rows as h (h.n)}
            {@const moves = movesOf(h)}
            {@const selected = h.n === selectedN}
            <tr data-testid="est-hist-row-{h.n}" data-hidden={!h.revealed} class:selected aria-current={selected ? 'true' : undefined}>
              <th scope="row" class="first">{formatCount(h.n, lang)}</th>
              <td>{t(`card.${h.c2}.name`)}</td>
              <td>
                <span aria-hidden="true">{moves.join(' › ')}</span>
                <span class="visually-hidden">{t('est.moves.aria', { moves: moves.join(', ') })}</span>
              </td>
              <td class="c1" class:concealed={!h.revealed} data-testid="est-hist-c1-{h.n}" data-hidden={!h.revealed}>
                {#if h.revealed}
                  {t(`card.${h.c1}.name`)}
                {:else}
                  <span class="concealed-label">
                    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                      <circle cx="12" cy="12" r="3" />
                      <path d="M3 3l18 18" />
                    </svg>
                    {#if estView.reveal}
                      <span>{trueParts[0]}<span class="true-card">{t(`card.${h.c1}.name`)}</span>{trueParts[1] ?? ''}</span>
                    {:else}
                      <span>{t('est.c1.hidden')}</span>
                    {/if}
                  </span>
                {/if}
              </td>
              <td class="estep">
                {#if h.revealed}
                  <span aria-hidden="true">—</span>
                  <span class="visually-hidden">{t('est.hist.na')}</span>
                {:else}
                  <a
                    class="estep-link"
                    href="#est-etape-e"
                    data-testid="est-hist-estep-{h.n}"
                    aria-label={t('est.hist.estep', { n: formatCount(h.n, lang) })}
                    onclick={() => selectHand(h.n)}
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M12 5v14M6 13l6 6 6-6" />
                    </svg>
                    {t('est.col.estep')}
                  </a>
                  {#if selected}<span class="selected-mark">{t('est.hist.selected')}</span>{/if}
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}

  <div class="pager">
    <button type="button" class="pg" data-testid="est-hist-prev" aria-disabled={page <= 1 ? 'true' : undefined} onclick={prev}>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" /></svg>
      {t('est.hist.prev')}
    </button>
    <p class="where" data-testid="est-hist-page" data-page={page} data-pages={pages} data-count={count} data-page-size={HIST_PAGE_SIZE}>
      <span>{t('est.hist.page', { k: formatCount(page, lang), p: formatCount(pages, lang) })}</span>
      {#if first !== undefined && last !== undefined}<span class="range">{rangeText()}</span>{/if}
    </p>
    <button type="button" class="pg" data-testid="est-hist-next" aria-disabled={page >= pages ? 'true' : undefined} onclick={next}>
      {t('est.hist.next')}
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7" /></svg>
    </button>
  </div>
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
  .summary {
    margin: 0 0 var(--space-md);
    font-size: var(--size-body);
    font-weight: var(--weight-regular);
    line-height: var(--lh-body);
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-md) var(--space-xl);
    margin-bottom: var(--space-md);
  }
  .filters {
    min-width: 0;
    margin: 0;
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
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-sm);
  }
  .pill {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    cursor: pointer;
  }
  .pill:hover {
    background: var(--panel);
  }
  .pill.checked {
    padding: 0 calc(var(--space-md) - 1px);
    border: 2px solid var(--accent);
    background: var(--accent-soft);
    font-weight: var(--weight-semibold);
  }
  .pill input,
  .switch input {
    flex: none;
    margin: 0;
    accent-color: var(--accent);
  }
  .pill:has(input:focus-visible),
  .switch:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .switch {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    min-height: var(--touch-min);
    cursor: pointer;
  }
  .switch input {
    width: 20px;
    height: 20px;
  }
  /* `position: relative` : les textes masques des cellules (`.visually-hidden`, absolus) sont ancres a cette region et
     defilent avec elle, au lieu de rester ancres au bloc initial et d'elargir la page (cf. DealBrowser). */
  .scroll {
    position: relative;
    max-width: 100%;
    max-height: 640px;
    overflow: auto;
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
    vertical-align: middle;
  }
  thead th {
    position: sticky;
    top: 0;
    z-index: 2;
    background: var(--panel);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  tbody th {
    font-weight: var(--weight-semibold);
  }
  /* Premiere colonne collante : le numero de donne reste lisible quand la table defile (390 px). */
  .first {
    position: sticky;
    left: 0;
    z-index: 1;
    background: var(--surface);
  }
  thead .first {
    z-index: 3;
    background: var(--panel);
  }
  td {
    background: var(--surface);
  }
  /* Carte cachee : fond --panel, mais l'information est dans l'icone et le texte, jamais dans la seule teinte. */
  td.concealed {
    background: var(--panel);
  }
  .concealed-label {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
  }
  .concealed-label svg {
    flex: none;
  }
  .true-card {
    color: var(--text-muted);
  }
  /* Ligne choisie pour l'etape E : fond, bordure gauche de 3 px et texte « affichee ». */
  tr.selected th,
  tr.selected td {
    background: var(--accent-soft);
  }
  tr.selected th.first {
    box-shadow: inset 3px 0 0 var(--accent);
  }
  .selected-mark {
    margin-left: var(--space-sm);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .estep-link {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--accent);
    text-decoration: underline;
  }
  .estep-link:hover {
    background: var(--panel);
  }
  .empty {
    margin: 0;
    padding: var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .pager {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-sm) var(--space-md);
    margin-top: var(--space-md);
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
  .where {
    display: flex;
    flex-direction: column;
    margin: 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .range {
    color: var(--text-muted);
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
  @media (min-width: 640px) {
    .sub {
      margin-top: var(--space-2xl);
    }
  }
</style>
