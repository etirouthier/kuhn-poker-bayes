<script lang="ts">
  /**
   * Rapport de revelation (D-03, D-22, LIVE-02) : apres le clic sur « Reveler J1 », ce que la vraie CPD dit du posterior
   * de la main affichee. Dans l'ordre : la main (`live.reveal.at`), une phrase par parametre (`live.reveal.in` ou
   * `live.reveal.out`, une cle par etat, jamais une phrase conditionnelle unique), `live.reveal.since` quand elle est
   * vraie, le compte, le texte d'attente propre au prior, la mise en garde du bord et la note sur la vraie valeur.
   *
   * Les nombres des phrases sont des composants, jamais du texte compose : `{true}` est un `TruthNumber`, `{interval}` un
   * `PosteriorInterval` (avec la methode du posterior affiche) ; `messageParts` place chaque composant a son emplacement.
   * Le verdict (dans / hors de l'intervalle, depuis quelle main) vient de `revealSummary`, jamais de la copie.
   *
   * Aucune phrase ne promet la couverture pour ce J1 (D-22) : `live.reveal.expect.spec` ne s'affiche qu'avec le prior
   * « Loi de generation » (la couverture moyenne est mesuree par `posterior-calibration.test.ts`) ; avec les deux autres
   * priors, `live.reveal.expect.other` ne promet rien. `{miss}` = 100 x (1 - CREDIBLE_LEVEL), calcule, rendu par `formatCount`.
   */
  import { CREDIBLE_LEVEL } from '../core/posterior/constants'
  import { PARAM_IDS } from '../core/posterior/priors'
  import { revealSummary } from '../core/posterior/reveal'
  import { bandSeries, live, livePlayer, posteriorAtPosition, revealedJ1 } from '../state/live.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount, formatLevel, messageParts } from './format'
  import { withSubscripts } from './notation'
  import PosteriorInterval from './PosteriorInterval.svelte'
  import TruthNumber from './TruthNumber.svelte'

  /** Les emplacements de composants ; `{level}` est du texte, deja pose par `t`. */
  const SLOTS = ['param', 'true', 'interval'] as const

  const lang = $derived(locale.lang)
  const k = $derived(livePlayer.step)
  const result = $derived(posteriorAtPosition(k))
  const j1 = $derived(revealedJ1())
  const summary = $derived(j1 !== null && result !== null ? revealSummary(result, j1, (param) => bandSeries(param, k)) : null)

  const level = $derived(formatLevel(CREDIBLE_LEVEL, lang))
  const miss = $derived(formatCount(Math.round(100 * (1 - CREDIBLE_LEVEL)), lang))
  /** Seul le prior « Loi de generation » est celui qui a tire J1 : seul lui peut parler de couverture moyenne. */
  const wellSpecified = $derived(live.prior === 'spec')

  const rows = $derived(
    PARAM_IDS.map((id) => {
      const [symbol, card] = id.split('_') as ['theta' | 'phi', string]
      return { id, symbol: withSubscripts(`${symbol === 'theta' ? 'θ' : 'φ'}_${card}`) }
    }),
  )
</script>

{#if summary !== null && result !== null}
  <div class="report" role="region" aria-labelledby="lv-reveal-title" data-testid="lv-reveal-report">
    <h4 id="lv-reveal-title">{t('live.reveal.title')}</h4>
    <p data-testid="lv-reveal-at">{t('live.reveal.at', { n: formatCount(k, lang) })}</p>

    <ul class="params">
      {#each rows as row (row.id)}
        {@const v = summary.params[row.id]}
        <li data-testid={`lv-reveal-sentence-${row.id}`} data-inside={String(v.inside)}>
          {#each messageParts(t(v.inside ? 'live.reveal.in' : 'live.reveal.out', { level }), SLOTS) as part}
            {#if 'slot' in part}
              {#if part.slot === 'param'}
                <span class="symbol">{#each row.symbol as piece}{#if piece.sub}<sub>{piece.text}</sub>{:else}{piece.text}{/if}{/each}</span>
              {:else if part.slot === 'true'}
                <TruthNumber value={v.truth} />
              {:else if part.slot === 'interval'}
                <PosteriorInterval lo={v.lo} hi={v.hi} method={result.method} />
              {/if}
            {:else}{part.text}{/if}
          {/each}
          {#if v.since !== null}
            <span class="since" data-testid={`lv-reveal-since-${row.id}`}>
              {t('live.reveal.since', { k: formatCount(v.since, lang) })}
            </span>
          {/if}
        </li>
      {/each}
    </ul>

    <p class="count" data-testid="lv-reveal-count" data-count={summary.count}>
      {t('live.reveal.count', { k: formatCount(summary.count, lang), n: formatCount(PARAM_IDS.length, lang), level })}
    </p>
    {#if wellSpecified}
      <p data-testid="lv-reveal-expect-spec">{t('live.reveal.expect.spec', { level, miss })}</p>
    {:else}
      <p data-testid="lv-reveal-expect-other">{t('live.reveal.expect.other', { level, miss })}</p>
    {/if}
    <p data-testid="lv-reveal-edge">{t('live.reveal.edge')}</p>
    <p class="note" data-testid="lv-reveal-kind-note">{t('live.truth.kind.note')}</p>
  </div>
{/if}

<style>
  .report {
    margin-top: var(--space-xl);
    padding: var(--space-md);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  h4 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  p {
    margin: 0 0 var(--space-sm);
  }
  .params {
    margin: 0 0 var(--space-sm);
    padding: 0;
    list-style: none;
  }
  .params li {
    margin: 0 0 var(--space-sm);
  }
  .symbol {
    font-weight: var(--weight-semibold);
  }
  .since {
    display: block;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .count {
    font-weight: var(--weight-semibold);
  }
  .note {
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
</style>
