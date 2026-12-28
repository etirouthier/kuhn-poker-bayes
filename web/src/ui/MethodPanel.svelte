<script lang="ts">
  /**
   * Panneau de methode (D-07, D-10, LIVE-04) : comment le posterior de la main affichee a ete calcule. La pastille pleine
   * dit « exact » ou « approche (Gibbs) » ; une ligne par etat donne la precision (mains et composantes du melange en
   * exact ; chaines, tirages et echauffement en Gibbs, puis le diagnostic : le R-hat scinde maximal sur les six
   * parametres et son seuil, et un avertissement neutre, icone + texte, au-dessus du seuil). Les nombres restent affiches.
   * La bascule exact -> Gibbs est expliquee des qu'elle est atteinte dans les mains calculees (`live.switch.line`) et
   * annoncee une seule fois dans la zone de statut quand la main affichee la franchit ; revenir avant la remet a « exact ».
   * Aucun nombre n'est ecrit ici hors des composants de rendu : les compteurs viennent du moteur, le R-hat est un
   * `PosteriorNumber`, le seuil est un texte produit par le store.
   * Plan 04-14 : l'instance compacte de l'etape 2 passe `testidPrefix` (`lv-s2`), `result` et `hands` (le posterior de toutes les
   * mains vues, `{k}` des lignes de methode) ; elle n'a ni la ligne de bascule ni l'annonce de bascule, propres au lecteur.
   */
  import { untrack } from 'svelte'
  import { DIAG_MAX, EXACT_BUDGET } from '../core/posterior/constants'
  import type { PosteriorResult } from '../core/posterior/posterior'
  import { PARAM_IDS } from '../core/posterior/priors'
  import {
    diagThresholdText,
    live,
    livePlayer,
    noteShownPosition,
    posteriorAtPosition,
    switchPosition,
  } from '../state/live.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount, messageParts } from './format'
  import MethodBadge from './MethodBadge.svelte'
  import PosteriorNumber from './PosteriorNumber.svelte'

  /** Nom du diagnostic : le R-chapeau scinde, le meme symbole que l'en-tete de la table (le catalogue de textes est ferme). */
  const DIAG_NAME = 'R̂'

  let {
    testidPrefix = 'lv',
    result: resultProp,
    hands,
  }: {
    /** Prefixe des `data-testid` et des `id` : `lv` (etape 1) ou `lv-s2` (posterior compact de l'etape 2). */
    testidPrefix?: 'lv' | 'lv-s2'
    /** Posterior decrit ; `undefined` : celui de la main affichee par le lecteur de l'etape 1 ; `null` : calcul en cours. */
    result?: PosteriorResult | null
    /** Nombre de mains du posterior decrit (`{k}` des lignes de methode) ; par defaut, la position du lecteur de l'etape 1. */
    hands?: number
  } = $props()

  /** Instance de l'etape 2 : le posterior vient de l'appelant, la ligne de bascule (propre au lecteur de l'etape 1) n'a pas de sens. */
  const external = $derived(resultProp !== undefined)
  const lang = $derived(locale.lang)
  const k = $derived(hands ?? livePlayer.step)
  const result = $derived(resultProp === undefined ? posteriorAtPosition(k) : resultProp)
  const bascule = $derived(switchPosition())
  const diagMax = $derived.by((): number | null => {
    const diag = result?.diag
    return diag == null ? null : Math.max(...PARAM_IDS.map((p) => diag[p]))
  })
  const high = $derived(diagMax !== null && diagMax > DIAG_MAX)
  const count = (n: number): string => formatCount(n, lang)

  const exactLine = $derived(
    result?.method === 'exact' && result.components !== null
      ? t('live.method.exact.line', { k: count(k), m: count(result.components), budget: count(EXACT_BUDGET) })
      : '',
  )
  const gibbsLine = $derived(
    result?.method === 'gibbs' && result.chains !== null && result.iters !== null && result.burn !== null
      ? t('live.method.gibbs.line', { k: count(k), chains: count(result.chains), iters: count(result.iters), burn: count(result.burn) })
      : '',
  )
  const diagParts = $derived(
    messageParts(t('live.method.diag', { name: DIAG_NAME, thr: diagThresholdText(lang) }), ['value']),
  )
  const switchLine = $derived(
    bascule !== null
      ? t('live.switch.line', { last: count(bascule - 1), first: count(bascule), budget: count(EXACT_BUDGET) })
      : t('live.switch.none', { k: count(live.computed) }),
  )

  // Franchir la bascule en affichage : une annonce par situation, jamais a chaque main ni a chaque lot de calcul.
  $effect(() => {
    const shown = livePlayer.step
    void switchPosition()
    if (external) return
    untrack(() => noteShownPosition(shown))
  })
</script>

<!-- Cible de la visite du module 3 : l'instance de l'etape 1 seulement (l'instance compacte `lv-s2` n'en porte pas). -->
<div
  class="panel"
  role="group"
  aria-labelledby="{testidPrefix}-method-title"
  data-testid="{testidPrefix}-method-panel"
  data-tour={testidPrefix === 'lv' ? 'method' : undefined}
  id={testidPrefix === 'lv' ? 'tour-target-method' : undefined}
>
  <h4 id="{testidPrefix}-method-title">{t('live.method.group')}</h4>
  {#if result !== null}
    <p class="badge"><MethodBadge method={result.method} /></p>
    {#if result.method === 'exact'}
      <p data-testid="{testidPrefix}-method-line" data-method="exact">{exactLine}</p>
    {:else if result.method === 'gibbs'}
      <p data-testid="{testidPrefix}-method-line" data-method="gibbs">{gibbsLine}</p>
      <p data-testid="{testidPrefix}-method-diag" data-high={high ? 'true' : 'false'}>
        {#each diagParts as part}{#if 'slot' in part}<PosteriorNumber value={diagMax} method="gibbs" testid="{testidPrefix}-method-diag-value" />{:else}{part.text}{/if}{/each}
      </p>
      {#if high}
        <p class="high" data-testid="{testidPrefix}-method-diag-high">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
            <path d="M12 3L2 20h20L12 3z" />
            <path d="M12 10v4M12 17.5v.01" />
          </svg>
          <span>{t('live.method.diag.high')}</span>
        </p>
      {/if}
    {/if}
  {/if}
  {#if !external}
    <p class="switch" data-testid="{testidPrefix}-switch-line" data-switch={bascule === null ? '' : String(bascule)}>{switchLine}</p>
  {/if}

  <ul class="legend">
    <li>{t('live.method.exact.long')}</li>
    <li>{t('live.method.gibbs.long')}</li>
  </ul>
  <p class="note" data-testid="{testidPrefix}-method-kind-note">{t('live.kind.note')}</p>
</div>

<style>
  .panel {
    padding: var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  h4 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  p {
    margin: 0 0 var(--space-sm);
  }
  .badge {
    margin-bottom: var(--space-sm);
  }
  .high {
    display: flex;
    align-items: flex-start;
    gap: var(--space-sm);
    font-weight: var(--weight-semibold);
  }
  .high svg {
    flex: none;
    margin-top: 2px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .legend {
    margin: var(--space-md) 0 var(--space-sm);
    padding-left: var(--space-md);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .legend li {
    margin-bottom: var(--space-xs);
  }
  .note {
    margin: 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
</style>
