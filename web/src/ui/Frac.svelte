<script lang="ts">
  /**
   * Seul composant qui rend un nombre du moteur (WEB-07). Le mode d'affichage ne change que le
   * rendu : data-value garde la chaine exacte du moteur. Une decimale non exacte porte « ≈ ».
   * `signed` (« + » devant un gain positif) est reserve aux gains, jamais aux probabilites.
   */
  import type { Rational } from '../core/num/rational'
  import { locale, t } from '../state/locale.svelte'
  import { scenario } from '../state/scenario.svelte'
  import { formatDecimal, formatFraction } from './format'

  let { value, signed = false }: { value: Rational; signed?: boolean } = $props()

  const display = $derived(scenario.display)
  const negative = $derived(value.n < 0n)
  const plus = $derived(signed && value.n > 0n)
  const fraction = $derived(formatFraction(value))
  const decimal = $derived(formatDecimal(value, locale.lang))

  // Texte lu par un lecteur d'ecran : valeur absolue, puis « environ », puis signe.
  const spoken = $derived.by(() => {
    const abs = negative ? value.neg() : value
    let x: string
    let approx = false
    if (display === 'fraction') {
      const f = formatFraction(abs)
      x = f.den === null ? f.num : t('frac.over', { n: f.num, d: f.den })
    } else {
      const d = formatDecimal(abs, locale.lang)
      x = d.text
      approx = d.approx
    }
    if (approx) x = t('frac.approx', { x })
    if (negative) return t('frac.minus', { x })
    return plus ? t('frac.plus', { x }) : x
  })
</script>

<span class="frac" role="math" aria-label={spoken} data-value={value.toString()} data-display={display}>
  <span class="visual" aria-hidden="true">
    {#if display === 'fraction'}
      {#if fraction.sign !== ''}<span class="sign">{fraction.sign}</span>{/if}
      {#if plus}<span class="sign">+</span>{/if}
      {#if fraction.den === null}
        <span>{fraction.num}</span>
      {:else}
        <span class="stack"><span class="num">{fraction.num}</span><span class="den">{fraction.den}</span></span>
      {/if}
    {:else}
      {decimal.approx ? '≈ ' : ''}{plus ? '+' : ''}{decimal.text}
    {/if}
  </span>
</span>

<style>
  .frac {
    display: inline-block;
    white-space: nowrap;
    line-height: var(--lh-heading);
    vertical-align: middle;
    font-variant-numeric: tabular-nums;
  }
  .visual {
    display: inline-flex;
    align-items: center;
  }
  .stack {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    margin-inline: var(--space-xs);
  }
  .den {
    border-top: 1px solid currentColor;
    align-self: stretch;
    text-align: center;
  }
  .num {
    text-align: center;
  }
</style>
