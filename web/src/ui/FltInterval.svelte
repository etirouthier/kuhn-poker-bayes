<script lang="ts">
  /**
   * Intervalle de flottants « ≈ [a ; b] » (IC du match et des repetitions, EST-08), meme rendu que `Flt` :
   * une seule marque « ≈ » devant le crochet, italique, `data-kind="float"`, jamais de fraction. Une borne non
   * finie leve une RangeError au rendu : un intervalle sans donnee n'est pas dessine, il n'est pas rempli.
   */
  import { locale, t } from '../state/locale.svelte'
  import { formatFloat } from './format'

  let {
    lo,
    hi,
    digits = 3,
    testid,
  }: {
    lo: number
    hi: number
    digits?: number
    testid?: string
  } = $props()

  const NBSP = '\u00a0'

  const text = $derived.by(() => {
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
      throw new RangeError(`FltInterval: non-finite bound [${String(lo)}, ${String(hi)}]`)
    }
    // Typographie francaise : espace insecable devant le point-virgule ; l'anglais n'en met pas.
    const sep = locale.lang === 'fr' ? `${NBSP}; ` : '; '
    return `[${formatFloat(lo, digits, locale.lang)}${sep}${formatFloat(hi, digits, locale.lang)}]`
  })
</script>

<span
  class="flt"
  role="math"
  aria-label={t('frac.approx', { x: text })}
  data-kind="float"
  data-lo={String(lo)}
  data-hi={String(hi)}
  data-testid={testid}
>
  <span aria-hidden="true">≈ {text}</span>
</span>

<style>
  .flt {
    display: inline-block;
    white-space: nowrap;
    line-height: var(--lh-heading);
    font-style: italic;
    font-variant-numeric: tabular-nums;
  }
</style>
