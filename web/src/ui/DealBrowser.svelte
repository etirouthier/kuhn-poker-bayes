<script lang="ts">
  /**
   * Sous-section #match-donnes (EST-08, D-10) : les donnes du match dans l'ordre du tirage (numero 1 a N), `DEALS_PAGE_SIZE`
   * par page, avec les cartes, le coup de J1 (le meme pour les quatre J2 : nombres aleatoires communs) et le gain net de
   * chaque J2 (entier, `Frac signed`, jamais colore : le signe porte le sens). « Ouvrir la donne » ouvre `DealDetail` sous
   * la table, dans le flux ; une seule donne a la fois. La donne choisie (`mt.deal`) est celle du curseur de la courbe :
   * sa ligne est marquee, et ouvrir une donne place le curseur dessus et saute a sa page (une seule source, T-03-33).
   * La pagination suit celle de l'historique : aux bornes, le bouton reste actif pour le clavier (`aria-disabled`, jamais
   * `disabled`), ne fait rien et l'annonce dit la page.
   */
  import { STRATEGY_IDS } from '../core/match/script'
  import { Rational } from '../core/num/rational'
  import { announceEst } from '../state/estimation.svelte'
  import { locale, t } from '../state/locale.svelte'
  import {
    DEALS_PAGE_SIZE,
    chosenDeal,
    closeDeal,
    dealsPages,
    matchResult,
    mt,
    openDeal,
    openedDeal,
    setDealsPage,
  } from '../state/match.svelte'
  import DealDetail from './DealDetail.svelte'
  import Frac from './Frac.svelte'
  import { formatCount } from './format'

  const result = $derived(matchResult())
  const lang = $derived(locale.lang)
  const pages = $derived(dealsPages())
  const page = $derived(Math.min(Math.max(mt.page, 1), pages))
  const from = $derived((page - 1) * DEALS_PAGE_SIZE + 1)
  const to = $derived(Math.min(page * DEALS_PAGE_SIZE, result.play.scripts.length))
  const deal = $derived(chosenDeal())
  const opened = $derived(openedDeal())

  const rows = $derived.by(() => {
    const { scripts, plays, gains } = result.play
    const out = []
    for (let n = from; n <= to; n++) {
      const s = scripts[n - 1]!
      out.push({
        n,
        c1: s.c1,
        c2: s.c2,
        // J1 joue avant J2 et ne lit que son propre tirage : son coup est le meme pour les quatre J2.
        a1: plays.em[n - 1]!.a1,
        gains: STRATEGY_IDS.map((id) => ({ id, value: Rational.of(gains[id][n - 1]!) })),
      })
    }
    return out
  })

  function toggle(n: number): void {
    if (opened === n) closeDeal()
    else openDeal(n)
  }

  function announcePage(k: number): void {
    announceEst(t('est.hist.page', { k: formatCount(k, lang), p: formatCount(pages, lang) }))
  }
  function go(target: number): void {
    // Aux bornes : rien ne bouge, l'annonce redit la page courante.
    if (target >= 1 && target <= pages) setDealsPage(target)
    announcePage(Math.min(Math.max(target, 1), pages))
  }
</script>

<section id="match-donnes" class="sub" aria-labelledby="mt-deals-title">
  <h3 id="mt-deals-title">{t('mt.deals.title')}</h3>
  <p class="lead">{t('mt.deals.lead')}</p>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="scroll" role="region" tabindex="0" aria-labelledby="mt-deals-title">
    <table data-testid="mt-deals-table" data-page={page}>
      <caption>{t('mt.deals.caption')}</caption>
      <thead>
        <tr>
          <th scope="col" class="first">{t('est.col.n')}</th>
          <th scope="col">{t('est.col.c1')}</th>
          <th scope="col">{t('est.col.c2')}</th>
          <th scope="col">{t('mt.br.col.a1')}</th>
          {#each STRATEGY_IDS as id (id)}
            <th scope="col">{t(`mt.s.${id}`)}</th>
          {/each}
          <th scope="col"><span class="visually-hidden">{t('mt.deals.open.label')}</span></th>
        </tr>
      </thead>
      <tbody>
        {#each rows as row (row.n)}
          {@const selected = row.n === deal}
          <tr data-testid="mt-deal-row-{row.n}" class:selected aria-current={selected ? 'true' : undefined}>
            <th scope="row" class="first">
              <span class="num">{formatCount(row.n, lang)}</span>
              {#if selected}<span class="mark" data-testid="mt-deal-selected">{t('est.hist.selected')}</span>{/if}
            </th>
            <td>{t(`card.${row.c1}.name`)}</td>
            <td>{t(`card.${row.c2}.name`)}</td>
            <td>{t(`action.${row.a1}`)}</td>
            {#each row.gains as g (g.id)}
              <td>
                <span data-testid="mt-deal-gain-{row.n}-{g.id}" data-kind="exact" data-value={g.value.toString()}><Frac value={g.value} signed /></span>
              </td>
            {/each}
            <td>
              <button
                type="button"
                class="open"
                id="mt-deals-open-{row.n}"
                data-testid="mt-deals-open-{row.n}"
                aria-expanded={opened === row.n}
                aria-controls="mt-deal-detail-region"
                aria-label={t('mt.deals.open', { n: formatCount(row.n, lang) })}
                onclick={() => toggle(row.n)}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
                  <path d={opened === row.n ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span>{t('mt.deals.open.label')}</span>
              </button>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <div class="pager">
    <button
      type="button"
      class="page"
      class:bound={page <= 1}
      data-testid="mt-deals-prev"
      aria-disabled={page <= 1}
      onclick={() => go(page - 1)}
    >{t('est.hist.prev')}</button>
    <p class="range" data-testid="mt-deals-range" data-page={page} data-pages={pages}>
      {t('est.hist.range', { from: formatCount(from, lang), to: formatCount(to, lang) })}
      <span class="sep" aria-hidden="true">·</span>
      {t('est.hist.page', { k: formatCount(page, lang), p: formatCount(pages, lang) })}
    </p>
    <button
      type="button"
      class="page"
      class:bound={page >= pages}
      data-testid="mt-deals-next"
      aria-disabled={page >= pages}
      onclick={() => go(page + 1)}
    >{t('est.hist.next')}</button>
  </div>

  {#if opened !== null}
    <DealDetail n={opened} />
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
  /* `position: relative` : le libelle masque de la derniere colonne (`.visually-hidden`, absolu) est ancre ici. Sans
     bloc conteneur positionne, il resterait ancre au bloc initial, a sa position statique (le bord droit de la table,
     ~530 px) : il echappe alors a ce defilement et elargit la page. */
  .scroll {
    position: relative;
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
    vertical-align: middle;
  }
  thead th {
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
    background: var(--surface);
  }
  thead .first {
    background: var(--panel);
  }
  /* Donne choisie : fond d'accent doux, bordure gauche de 3 px et le mot « affichee » ; jamais la couleur seule. */
  tr.selected td,
  tr.selected .first {
    background: var(--accent-soft);
  }
  tr.selected .first {
    border-left: 3px solid var(--accent);
  }
  .num,
  .mark {
    display: block;
  }
  .mark {
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .open,
  .page {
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
    white-space: nowrap;
    cursor: pointer;
  }
  .open:hover,
  .page:hover {
    background: var(--panel);
  }
  .open[aria-expanded='true'] {
    border-color: var(--accent);
    background: var(--accent-soft);
    font-weight: var(--weight-semibold);
  }
  /* Borne : fond de panneau et bordure pointillee ; le bouton reste focalisable (aria-disabled). */
  .page.bound {
    border-style: dotted;
    background: var(--panel);
    cursor: default;
  }
  .pager {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-sm) var(--space-md);
    margin-top: var(--space-md);
  }
  .range {
    margin: 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .sep {
    padding: 0 var(--space-xs);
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
