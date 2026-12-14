<script lang="ts">
  /**
   * Seul composant qui rend un flottant du module 2, pendant de `Frac` (qui reste le seul rendu d'un exact).
   * « ≈ » toujours en prefixe, italique, `data-kind="float"` : la distinction exact / flottant repose sur le
   * composant et l'italique, jamais sur la couleur. Ne lit pas la bascule fraction / decimal du bandeau.
   * `null` = pas de donnee (D-06) : tiret cercle + « aucune donnee », jamais un nombre. NaN et ±Infinity
   * levent une RangeError au rendu : ils ne s'affichent jamais.
   */
  import { locale, t } from '../state/locale.svelte'
  import { formatFloat, formatSci } from './format'

  let {
    value,
    digits = 3,
    signed = false,
    kind = 'plain',
    testid,
  }: {
    value: number | null
    digits?: number
    signed?: boolean
    kind?: 'plain' | 'loglik' | 'sci'
    testid?: string
  } = $props()

  const view = $derived.by(() => {
    if (value === null) return null
    if (!Number.isFinite(value)) throw new RangeError(`Flt: non-finite value ${String(value)}`)
    // `loglik` se rend comme `plain` : seul `digits`, fourni par l'appelant, change.
    if (kind === 'sci') {
      const sci = formatSci(value, locale.lang, digits)
      const negative = sci.coefficient.startsWith('−')
      const abs = negative ? sci.coefficient.slice(1) : sci.coefficient
      return { sci, text: '', negative, plus: signed && value > 0, abs: `${abs} × 10^${sci.exponent}` }
    }
    const text = formatFloat(value, digits, locale.lang, signed)
    const negative = text.startsWith('−')
    const plus = text.startsWith('+')
    return { sci: null, text, negative, plus, abs: negative || plus ? text.slice(1) : text }
  })

  // Texte lu par un lecteur d'ecran : « environ » toujours, comme pour Frac en decimale.
  const spoken = $derived.by(() => {
    if (view === null) return ''
    const x = t('frac.approx', { x: view.abs })
    if (view.negative) return t('frac.minus', { x })
    return view.plus ? t('frac.plus', { x }) : x
  })
</script>

{#if view === null}
  <span class="flt none" data-kind="none" data-testid={testid}>
    <svg class="icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12h8" />
    </svg>
    <span>{t('est.nodata')}</span>
  </span>
{:else}
  <span class="flt" role="math" aria-label={spoken} data-kind="float" data-value={String(value)} data-testid={testid}>
    <span aria-hidden="true">
      {#if view.sci === null}≈ {view.text}{:else}≈ {view.plus ? '+' : ''}{view.sci.coefficient} × 10<sup>{view.sci.exponent}</sup>{/if}
    </span>
  </span>
{/if}

<style>
  .flt {
    display: inline-block;
    white-space: nowrap;
    line-height: var(--lh-heading);
    font-variant-numeric: tabular-nums;
  }
  .flt[data-kind='float'] {
    font-style: italic;
  }
  .flt :global(sup) {
    font-size: var(--size-label);
    line-height: 0;
  }
  .none {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
  }
</style>
