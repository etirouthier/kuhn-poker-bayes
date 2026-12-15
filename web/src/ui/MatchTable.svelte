<script lang="ts">
  /**
   * Sous-section #match-partie (EST-08) : les quatre J2 (prepare EM, prepare naif, Nash, oracle) jouent les memes donnes
   * neuves, tirees du flux du match de la graine (D-09, D-13). Pour chacun : l'esperance exacte par donne (fraction, badge
   * exact), la moyenne observee et son IC a 95 % (flottants, badge estimation), l'ecart a Nash observe et son IC apparie.
   * La valeur focale dit ce que rapporte l'estimation EM face a Nash, exactement. Rien n'est calcule ici : tout vient de
   * `matchResult()`. Le gain n'est jamais colore : le signe (+ ou −) porte le sens. Un exact n'est jamais aligne dans la
   * cellule d'un flottant : un filet vertical de 2 px separe la colonne exacte des colonnes flottantes.
   */
  import { Rational } from '../core/num/rational'
  import { MATCH_SIZES, STRATEGY_IDS, type StrategyId } from '../core/match/script'
  import { announceEst } from '../state/estimation.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { matchResult, mt, setMatchSize, type GapId } from '../state/match.svelte'
  import CiCell from './CiCell.svelte'
  import Flt from './Flt.svelte'
  import Frac from './Frac.svelte'
  import { formatCount } from './format'

  const result = $derived(matchResult())

  function pickSize(n: number): void {
    setMatchSize(n)
    announceEst(t('mt.status.match', { n: formatCount(n, locale.lang) }))
  }

  const isGap = (id: StrategyId): id is GapId => id !== 'nash'
</script>

<section id="match-partie" class="sub" aria-labelledby="mt-play-title">
  <h3 id="mt-play-title">{t('mt.play.title')}</h3>
  <p class="lead">{t('mt.play.lead')}</p>

  <div class="focal" data-testid="mt-focal" role="status" aria-live="polite" data-value={result.focal.toString()} data-nothing={result.nothing ? 'true' : 'false'}>
    <p class="focal-title">{t('mt.focal.title')}</p>
    {#if result.nothing}
      <p class="nothing">{t('mt.nothing')}</p>
      <!-- Rien a exploiter : la focale est <= 0. Nulle, elle passe au petit style ; negative, c'est une perte face a Nash,
           aussi visible qu'un gain le serait (IN-05). -->
      <p class={result.focal.isZero() ? 'focal-small' : 'focal-value'} data-testid="mt-focal-value"><Frac value={result.focal} signed /></p>
    {:else}
      <p class="focal-value" data-testid="mt-focal-value"><Frac value={result.focal} signed /></p>
    {/if}
    {#if result.focal.cmp(Rational.ZERO) < 0}
      <p class="focal-neg" data-testid="mt-focal-neg">{t('mt.focal.neg')}</p>
    {/if}
    <p class="focal-desc">{t('mt.focal.desc')}</p>
  </div>

  <fieldset class="sizes">
    <legend>{t('mt.size.group')}</legend>
    <div class="pills" role="radiogroup" aria-label={t('mt.size.group')}>
      {#each MATCH_SIZES as n (n)}
        <label class="pill" class:checked={mt.size === n}>
          <input
            type="radio"
            name="mt-size"
            value={n}
            checked={mt.size === n}
            data-testid="mt-size-{n}"
            onchange={() => pickSize(n)}
          />
          <span>{t('mt.size.option', { n: formatCount(n, locale.lang) })}</span>
        </label>
      {/each}
    </div>
  </fieldset>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="scroll" role="region" tabindex="0" aria-labelledby="mt-play-title">
    <table data-testid="mt-table">
      <caption>{t('mt.table.caption')}</caption>
      <thead>
        <tr>
          <th scope="col" class="first">{t('mt.col.strategy')}</th>
          <th scope="col">
            <span class="col-name">{t('mt.col.exact')}</span>
            <span class="badge exact"><span aria-hidden="true">=</span> {t('est.kind.exact')}</span>
          </th>
          <th scope="col" class="rule">
            <span class="col-name">{t('mt.col.mean')}</span>
            <span class="badge float"><span aria-hidden="true">≈</span> {t('est.kind.float')}</span>
          </th>
          <th scope="col">
            <span class="col-name">{t('mt.col.ci')}</span>
            <span class="badge float"><span aria-hidden="true">≈</span> {t('est.kind.float')}</span>
          </th>
          <th scope="col">
            <span class="col-name">{t('mt.col.gap')}</span>
            <span class="badge float"><span aria-hidden="true">≈</span> {t('est.kind.float')}</span>
          </th>
          <th scope="col">
            <span class="col-name">{t('mt.col.gapci')}</span>
            <span class="badge float"><span aria-hidden="true">≈</span> {t('est.kind.float')}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {#each STRATEGY_IDS as id (id)}
          <tr data-testid="mt-row-{id}" class:focal-row={id === 'em'}>
            <th scope="row" class="first">
              <span class="name">{t(`mt.s.${id}`)}</span>
              {#if id === 'oracle'}
                <span class="desc">{t('mt.s.oracle.desc')}</span>
              {:else if id === 'nash'}
                <span class="desc">{t('mt.s.nash.ref')}</span>
              {/if}
            </th>
            <td>
              <span data-testid="mt-exact-{id}" data-kind="exact" data-value={result.exact[id].toString()}>
                <Frac value={result.exact[id]} signed />
              </span>
            </td>
            <td class="rule">
              <Flt value={result.summaries[id].mean} signed testid="mt-mean-{id}" />
            </td>
            <td>
              <CiCell summary={result.summaries[id]} testid="mt-ci-{id}" />
            </td>
            {#if isGap(id)}
              <td>
                <Flt value={result.gaps[id].mean} signed testid="mt-gap-{id}" />
              </td>
              <td>
                <CiCell summary={result.gaps[id]} testid="mt-gapci-{id}" />
              </td>
            {:else}
              <td><span data-testid="mt-gap-{id}" data-kind="reference">{t('mt.s.nash.ref')}</span></td>
              <td></td>
            {/if}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <p class="note" data-testid="mt-exact-note">{t('mt.exact.note')}</p>
  <p class="note" data-testid="mt-ci-note">{t('mt.ci.note')}</p>
  <p class="note" data-testid="mt-float-note">{t('est.kind.float.note')}</p>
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
  /* Valeur focale : lue en premier. Fond de panneau et poids de police, jamais la couleur seule ; le gain n'est pas colore. */
  .focal {
    margin: 0 0 var(--space-lg);
    padding: var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  .focal p {
    margin: 0;
  }
  .focal-title {
    font-weight: var(--weight-semibold);
  }
  .focal-value {
    margin-top: var(--space-xs);
    font-size: var(--size-display);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .focal-small {
    margin-top: var(--space-xs);
    font-size: var(--size-body);
    font-weight: var(--weight-regular);
  }
  .nothing {
    margin-top: var(--space-xs);
  }
  .focal-neg {
    margin-top: var(--space-xs);
    font-weight: var(--weight-semibold);
  }
  .focal-desc {
    margin-top: var(--space-sm);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .sizes {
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
  .pill input {
    flex: none;
    margin: 0;
    accent-color: var(--accent);
  }
  .pill:has(input:focus-visible) {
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
  tbody th {
    font-weight: var(--weight-semibold);
  }
  /* Premiere colonne collante : la strategie reste lisible quand la table defile (390 px). */
  .first {
    position: sticky;
    left: 0;
    background: var(--surface);
  }
  thead .first {
    background: var(--panel);
  }
  .focal-row .first {
    background: var(--panel);
  }
  .focal-row td {
    background: var(--panel);
  }
  /* Filet vertical de 2 px entre la colonne exacte et les colonnes flottantes : un exact n'est jamais aligne avec un flottant. */
  .rule {
    border-left: 2px solid var(--border-strong);
  }
  .col-name {
    display: block;
  }
  .name {
    display: block;
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .desc {
    display: block;
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  /* Badges de type : exact et flottant se distinguent sans la couleur (bordure pleine ou pointillee, « = » ou « ≈ »). */
  .badge {
    display: inline-block;
    margin-top: var(--space-xs);
    padding: 0 var(--space-sm);
    border-radius: var(--radius-pill);
    background: var(--surface);
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    white-space: nowrap;
  }
  .badge.exact {
    border: 1px solid var(--border-strong);
  }
  .badge.float {
    border: 2px dotted var(--border-strong);
  }
  .note {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  @media (min-width: 640px) {
    .sub {
      margin-top: var(--space-2xl);
    }
  }
</style>
