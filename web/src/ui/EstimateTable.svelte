<script lang="ts">
  /**
   * Sous-section #est-comparaison (EST-03) : pour chacun des six parametres, la vraie valeur de J1, l'estimation
   * naive et l'estimation EM, le nombre de mains informatives du naif et le poids total de l'EM.
   * Exact ou flottant, selon le type de la valeur (jamais selon sa taille) : la vraie CPD est exacte (`Frac` de k/12,
   * sans passer par un flottant), les estimations et le poids sont des flottants (`Flt`). Un parametre sans donnee
   * (`null`) est rendu par `Flt` « aucune donnee », pour le naif comme pour l'EM : jamais un nombre, un zero ni la
   * valeur de depart de l'EM (D-06). Les effectifs sont des entiers localises.
   * Rien n'est calcule ici : tout vient de `estimation()` ; le resultat de l'EM est lu selon son `status`.
   */
  import type { Card } from '../core/kuhn/network'
  import type { Rational } from '../core/num/rational'
  import { PARAM_IDS, estimation, paramParts, type ParamId } from '../state/estimation.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount } from './format'
  import EstimatePlot from './EstimatePlot.svelte'
  import Flt from './Flt.svelte'
  import Frac from './Frac.svelte'
  import ImpossibleBlock from './ImpossibleBlock.svelte'
  import { withSubscripts } from './notation'

  const result = $derived(estimation())
  const emOk = $derived(result.em.status === 'ok')

  type Row = {
    id: ParamId
    symbol: ReturnType<typeof withSubscripts>
    labelKey: 'est.param.bet' | 'est.param.call'
    card: Card
    truth: Rational
    naive: number | null
    em: number | null
    informative: number
    weight: number | null
  }

  const rows = $derived(
    PARAM_IDS.map((id): Row => {
      const { kind, card } = paramParts(id)
      const sym = kind === 'bet' ? 'theta' : 'phi'
      const weights = result.em.weights
      return {
        id,
        symbol: withSubscripts(`${kind === 'bet' ? 'θ' : 'φ'}_${card}`),
        labelKey: kind === 'bet' ? 'est.param.bet' : 'est.param.call',
        card,
        truth: result.trueP1[kind][card],
        naive: result.naive[sym][card],
        em: result.em[sym][card],
        informative: result.informative[kind][card],
        weight: weights === null ? null : weights[kind][card][0] + weights[kind][card][1],
      }
    }),
  )

  // Une note par colonne, une seule fois sous la table (WR-01). Le naif manque de donnee des qu'aucune carte n'est
  // revelee pour le parametre ; l'EM, seulement si aucune main, meme cachee, ne le renseigne. La phrase « l'EM l'estime
  // quand meme » n'est ecrite que si l'EM donne un nombre pour chaque parametre sans donnee naive : sinon elle serait
  // fausse pour l'un d'eux. EM en echec : ni cette phrase ni la note EM (le bloc d'erreur ci-dessous explique).
  const naiveGaps = $derived(rows.filter((r) => r.naive === null))
  const emCoversNaiveGaps = $derived(emOk && naiveGaps.every((r) => r.em !== null))
  const hasEmGap = $derived(emOk && rows.some((r) => r.em === null))
</script>

<section id="est-comparaison" class="sub" aria-labelledby="est-cmp-title" data-tour="compare">
  <h3 id="est-cmp-title">{t('est.cmp.title')}</h3>
  <p class="lead">{t('est.cmp.lead')}</p>

  <!-- Table a gauche, graphique a droite des 960 px (7fr / 5fr) ; une colonne en dessous, la table d'abord. -->
  <div class="layout">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="scroll" role="region" tabindex="0" aria-labelledby="est-cmp-title">
      <table data-testid="est-cmp-table">
        <caption>{t('est.cmp.caption')}</caption>
        <thead>
          <tr>
            <th scope="col" class="first">{t('est.col.param')}</th>
            <th scope="col">
              <span class="col-name">{t('est.col.true')}</span>
              <span class="badge exact"><span aria-hidden="true">=</span> {t('est.kind.exact')}</span>
            </th>
            <th scope="col">
              <span class="col-name">{t('est.col.naive')}</span>
              <span class="badge float"><span aria-hidden="true">≈</span> {t('est.kind.float')}</span>
            </th>
            <th scope="col" class="focal">
              <span class="col-name">{t('est.col.em')}</span>
              <span class="badge float"><span aria-hidden="true">≈</span> {t('est.kind.float')}</span>
            </th>
            <th scope="col">{t('est.col.nnaive')}</th>
            <th scope="col">
              <span class="col-name">{t('est.col.wem')}</span>
              <span class="badge float"><span aria-hidden="true">≈</span> {t('est.kind.float')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {#each rows as row (row.id)}
            <tr data-testid={`est-cmp-row-${row.id}`}>
              <th scope="row" class="first">
                <span class="symbol">{#each row.symbol as part}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}</span>
                <span class="label">{t(row.labelKey, { card: t(`card.${row.card}.name`) })}</span>
              </th>
              <td>
                <span data-testid={`est-cmp-${row.id}-true`} data-kind="exact" data-value={row.truth.toString()}>
                  <Frac value={row.truth} />
                </span>
              </td>
              <td>
                <Flt value={row.naive} testid={`est-cmp-${row.id}-naive`} />
              </td>
              <td class="focal">
                {#if emOk}
                  <Flt value={row.em} testid={`est-cmp-${row.id}-em`} />
                {:else}
                  <span data-kind="failed" data-testid={`est-cmp-${row.id}-em`}><span aria-hidden="true">—</span><span class="visually-hidden">{t('est.em.failed.cell')}</span></span>
                {/if}
              </td>
              <td>
                <span data-testid={`est-cmp-${row.id}-n`}>{formatCount(row.informative, locale.lang)}</span>
              </td>
              <td>
                {#if emOk}
                  <Flt value={row.weight} testid={`est-cmp-${row.id}-w`} />
                {:else}
                  <span data-kind="failed" data-testid={`est-cmp-${row.id}-w`}><span aria-hidden="true">—</span><span class="visually-hidden">{t('est.em.failed.cell')}</span></span>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <EstimatePlot />
  </div>

  {#if result.em.status === 'impossible'}
    <ImpossibleBlock testid="est-cmp-em-failed" body={t('est.em.error', { k: formatCount(result.em.failedAt ?? 0, locale.lang) })} />
  {:else if result.em.status === 'bug'}
    <div class="bug" role="alert" data-testid="est-cmp-em-failed">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M12 3L2 20h20L12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
        <path d="M12 10v4M12 17.5v.01" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      </svg>
      <p>{t('est.em.bug')}</p>
    </div>
  {/if}

  <p class="note">{t('est.col.def')}</p>
  <p class="note" data-testid="est-cmp-float-note">{t('est.kind.float.note')}</p>
  {#if naiveGaps.length > 0}
    <p class="note" data-testid="est-cmp-nodata-naive">
      {t('est.nodata.naive')}{#if emCoversNaiveGaps}{' '}{t('est.nodata.naive.em')}{/if}
    </p>
  {/if}
  {#if hasEmGap}
    <p class="note" data-testid="est-cmp-nodata-note">{t('est.nodata.long')}</p>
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
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-md) var(--space-xl);
    align-items: start;
  }
  /* `position: relative` : le texte masque des cellules EM en echec (`.visually-hidden`, absolu) est ancre ici, dans la
     region qui defile, jamais au bord droit de la table hors de l'ecran (5cee604). */
  .scroll {
    position: relative;
    max-width: 100%;
    overflow-x: auto;
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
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
  /* Premiere colonne collante : le nom du parametre reste lisible quand la table defile (390 px). */
  .first {
    position: sticky;
    left: 0;
    background: var(--surface);
  }
  thead .first {
    background: var(--panel);
  }
  .focal {
    font-weight: var(--weight-semibold);
  }
  .col-name {
    display: block;
  }
  .symbol {
    display: block;
  }
  .label {
    display: block;
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  /* Badges de type : la distinction exact / flottant ne repose ni sur la couleur ni sur le seul « ≈ » (bordure pleine ou pointillee). */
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
  .bug {
    display: flex;
    gap: var(--space-md);
    align-items: flex-start;
    margin-top: var(--space-md);
    padding: var(--space-md);
    background: var(--warning-soft);
    border: 2px solid var(--warning-border);
    border-radius: var(--radius-card);
    color: var(--warning);
  }
  .bug svg {
    flex: none;
  }
  .bug p {
    margin: 0;
    color: var(--text);
  }
  @media (min-width: 640px) {
    .sub {
      margin-top: var(--space-2xl);
    }
  }
  @media (min-width: 960px) {
    .layout {
      grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    }
  }
</style>
