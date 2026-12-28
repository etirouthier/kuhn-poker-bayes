<script lang="ts">
  /**
   * Table du posterior a la main affichee (LIVE-03, LIVE-04, LIVE-10, D-16, D-21) : pour chacun des six parametres, la
   * moyenne a priori (une fraction exacte, `Frac`), la moyenne et l'intervalle a posteriori et la largeur (flottants
   * marques de leur methode par `PosteriorNumber` / `PosteriorInterval`), l'etat d'apprentissage et ses deux effectifs.
   * Le diagnostic de Gibbs n'apparait qu'en etat approche. Rien n'est calcule ici : tout vient du store ; une position
   * pas encore calculee n'est jamais remplacee par le posterior d'une autre (« calcul en cours »).
   * Region defilante positionnee (le texte masque des badges y reste ancre), premiere colonne collante.
   * Apres la revelation de J1 (D-03, plan 04-13), deux colonnes s'ajoutent : la vraie valeur (`TruthNumber`) et « dans
   * l'intervalle » (coche ou croix et « oui » / « non », decide par `revealSummary`, bornes incluses). Avant, aucune valeur
   * de la vraie CPD n'est dans le DOM : `revealedJ1()` rend `null` et les deux colonnes ne sont pas rendues.
   * Plan 04-14 : l'instance compacte de l'etape 2 passe `testidPrefix` (`lv-s2`), `scope="play"`, `learn` (l'etat calcule sur les
   * seules mains de la partie), `result` et `hands` (le posterior de toutes les mains vues) ; sans ces props, rien ne change.
   */
  import type { Card } from '../core/kuhn/network'
  import type { ParamName } from '../core/match/prepared'
  import type { LearnState } from '../core/posterior/learning'
  import type { PosteriorResult } from '../core/posterior/posterior'
  import { CREDIBLE_LEVEL } from '../core/posterior/constants'
  import { PARAM_IDS, priorMean } from '../core/posterior/priors'
  import { revealSummary, truthOf } from '../core/posterior/reveal'
  import { live, learningAt, livePlayer, posteriorAtPosition, revealedJ1 } from '../state/live.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount, formatLevel } from './format'
  import Frac from './Frac.svelte'
  import MethodBadge from './MethodBadge.svelte'
  import { withSubscripts } from './notation'
  import PosteriorInterval from './PosteriorInterval.svelte'
  import PosteriorNumber from './PosteriorNumber.svelte'
  import TruthNumber from './TruthNumber.svelte'

  /** Nom du diagnostic de Gibbs : le R-chapeau scinde, un par parametre. */
  const DIAG_NAME = 'R̂'

  let {
    testidPrefix = 'lv',
    learn: learnProp,
    scope = 'obs',
    result: resultProp,
    hands,
    failed = false,
  }: {
    /** Prefixe des `data-testid` : `lv` (etape 1) ou `lv-s2` (posterior compact de l'etape 2). */
    testidPrefix?: 'lv' | 'lv-s2'
    /** Etat d'apprentissage des six parametres ; par defaut, celui des mains de l'etape 1 a la position affichee. */
    learn?: Record<ParamName, LearnState>
    /** Etendue de l'indicateur d'apprentissage : les mains de l'etape 1 (`obs`) ou celles de la partie (`play`). */
    scope?: 'obs' | 'play'
    /** Posterior montre ; `undefined` : celui de la main affichee par le lecteur de l'etape 1 ; `null` : calcul en cours. */
    result?: PosteriorResult | null
    /** Nombre de mains du posterior montre ; par defaut, la position du lecteur de l'etape 1. */
    hands?: number
    /** Le calcul du posterior a echoue : l'erreur remplace « calcul en cours » dans les cellules (WR-B04). */
    failed?: boolean
  } = $props()

  const k = $derived(hands ?? livePlayer.step)
  const result = $derived(resultProp === undefined ? posteriorAtPosition(k) : resultProp)
  const learn = $derived(learnProp ?? learningAt(k))
  const level = $derived(formatLevel(CREDIBLE_LEVEL, locale.lang))
  const kk = $derived(formatCount(k, locale.lang))

  function split(id: (typeof PARAM_IDS)[number]): { kind: 'bet' | 'call'; card: Card; symbol: ReturnType<typeof withSubscripts> } {
    const [symbol, card] = id.split('_') as ['theta' | 'phi', Card]
    return { kind: symbol === 'theta' ? 'bet' : 'call', card, symbol: withSubscripts(`${symbol === 'theta' ? 'θ' : 'φ'}_${card}`) }
  }

  /** Verdict de la revelation sur le posterior de la main affichee ; `null` avant la revelation ou tant que la main n'est pas calculee. */
  const j1 = $derived(revealedJ1())
  const verdict = $derived(j1 !== null && result !== null ? revealSummary(result, j1) : null)

  const rows = $derived(
    PARAM_IDS.map((id) => ({ id, ...split(id), prior: priorMean(live.prior, id), learn: learn[id] })),
  )
  const unfed = $derived(rows.filter((r) => r.learn.state === 'unfed'))
  const symbolText = (parts: ReturnType<typeof withSubscripts>): string => parts.map((p) => p.text).join('')
</script>

<!-- Cible de la visite du module 3 : l'instance de l'etape 1 seulement (l'instance compacte `lv-s2` n'en porte pas, un id est unique). -->
<div
  class="block"
  aria-busy={live.busy ? 'true' : 'false'}
  data-tour={testidPrefix === 'lv' ? 'posterior' : undefined}
  id={testidPrefix === 'lv' ? 'tour-target-posterior' : undefined}
>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="scroll" role="region" tabindex="0" aria-label={t('live.table.caption', { k: kk })}>
    <table data-testid="{testidPrefix}-post-table">
      <caption>{t('live.table.caption', { k: kk })}</caption>
      <thead>
        <tr>
          <th scope="col" class="first">{t('est.col.param')}</th>
          <th scope="col">
            <span class="col-name">{t('live.col.priormean')}</span>
            <span class="badge exact"><span aria-hidden="true">=</span> {t('est.kind.exact')}</span>
          </th>
          <th scope="col" class="focal">
            <span class="col-name">{t('live.col.postmean')}</span>
            <span class="badge float"><span aria-hidden="true">≈</span> {t('est.kind.float')}</span>
            {#if result !== null}<MethodBadge method={result.method} />{/if}
          </th>
          <th scope="col">
            <span class="col-name">{t('live.col.interval', { level })}</span>
            <span class="badge float"><span aria-hidden="true">≈</span> {t('est.kind.float')}</span>
            {#if result !== null}<MethodBadge method={result.method} />{/if}
          </th>
          <th scope="col">
            <span class="col-name">{t('live.col.width')}</span>
            <span class="badge float"><span aria-hidden="true">≈</span> {t('est.kind.float')}</span>
            {#if result !== null}<MethodBadge method={result.method} />{/if}
          </th>
          {#if j1 !== null}
            <th scope="col">{t('live.col.truth')}</th>
            <th scope="col">{t('live.col.inside')}</th>
          {/if}
          <th scope="col">{t('live.col.learn')}</th>
          {#if result !== null && result.diag !== null}
            <th scope="col">
              <span class="col-name">{t('live.col.diag', { name: DIAG_NAME })}</span>
              <span class="badge float"><span aria-hidden="true">≈</span> {t('est.kind.float')}</span>
              <MethodBadge method={result.method} />
            </th>
          {/if}
        </tr>
      </thead>
      <tbody>
        {#each rows as row (row.id)}
          {@const p = result?.params[row.id] ?? null}
          <tr data-testid={`${testidPrefix}-post-row-${row.id}`}>
            <th scope="row" class="first">
              <span class="symbol">{#each row.symbol as part}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}</span>
              <span class="label">{t(row.kind === 'bet' ? 'est.param.bet' : 'est.param.call', { card: t(`card.${row.card}.name`) })}</span>
            </th>
            <td>
              <span data-testid={`${testidPrefix}-prior-${row.id}-mean`} data-kind="exact" data-value={row.prior.toString()}>
                <Frac value={row.prior} />
              </span>
            </td>
            {#if result === null || p === null}
              <td colspan="3" class="busy">{failed ? t('live.err.compute', { k: kk }) : t('live.busy', { k: kk })}</td>
            {:else}
              <td class="focal">
                <PosteriorNumber value={p.mean} method={result.method} testid={`${testidPrefix}-post-${row.id}-mean`} />
              </td>
              <td>
                <PosteriorInterval
                  lo={p.lo}
                  hi={p.hi}
                  method={result.method}
                  testidLo={`${testidPrefix}-post-${row.id}-lo`}
                  testidHi={`${testidPrefix}-post-${row.id}-hi`}
                />
              </td>
              <td>
                <PosteriorNumber value={p.width} method={result.method} testid={`${testidPrefix}-post-${row.id}-width`} />
              </td>
            {/if}
            {#if j1 !== null}
              {@const v = verdict?.params[row.id] ?? null}
              <td>
                <TruthNumber value={truthOf(j1, row.id)} testid={`${testidPrefix}-post-${row.id}-truth`} />
              </td>
              <td data-testid={`${testidPrefix}-post-${row.id}-inside`} data-inside={v === null ? undefined : String(v.inside)}>
                {#if v !== null}
                  <span class="state">
                    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
                      {#if v.inside}
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      {:else}
                        <path d="M6 6l12 12M18 6L6 18" />
                      {/if}
                    </svg>
                    <span>{t(v.inside ? 'live.inside.yes' : 'live.inside.no')}</span>
                  </span>
                {/if}
              </td>
            {/if}
            <td data-testid={`${testidPrefix}-learn-${row.id}`} data-state={row.learn.state}>
              <span class="state">
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
                  {#if row.learn.state === 'always' || row.learn.state === 'fed'}
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  {:else if row.learn.state === 'pending'}
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  {:else}
                    <circle cx="12" cy="12" r="9" />
                    <path d="M5.6 5.6l12.8 12.8" />
                  {/if}
                </svg>
                <span>{t(`live.learn.${row.learn.state}`)}</span>
              </span>
              <span class="counts">{t('live.learn.counts', { shown: formatCount(row.learn.shown, locale.lang), hidden: formatCount(row.learn.hidden, locale.lang) })}</span>
            </td>
            {#if result !== null && result.diag !== null}
              <td>
                <PosteriorNumber value={result.diag[row.id]} method={result.method} testid={`${testidPrefix}-post-${row.id}-diag`} />
              </td>
            {/if}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <p class="note" data-testid="{testidPrefix}-learn-scope">{t(scope === 'play' ? 'live.learn.scope.play' : 'live.learn.scope.obs')}</p>
  <p class="note">{t('live.learn.rule')}</p>
  {#each unfed as row (row.id)}
    <p class="note" data-testid={`${testidPrefix}-unfed-${row.id}`}>
      {t('live.learn.unfed.long', {
        param: symbolText(row.symbol),
        k: formatCount(row.learn.occasions, locale.lang),
        name: t(`card.${row.card}.name`),
      })}
    </p>
  {/each}
</div>

<style>
  .block {
    margin-top: var(--space-lg);
  }
  /* `position: relative` : le texte masque des badges compacts (`.visually-hidden`, absolu) reste ancre dans la region qui
     defile, jamais au bord droit de la table hors de l'ecran. */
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
  /* Badges de type : exact (bordure pleine) ou flottant (pointille) ; la distinction ne repose ni sur la couleur ni sur « ≈ » seul. */
  .badge {
    display: inline-block;
    margin: var(--space-xs) var(--space-xs) 0 0;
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
  .state {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
  }
  .state svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .counts {
    display: block;
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .busy {
    color: var(--text-muted);
  }
  .note {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
</style>
