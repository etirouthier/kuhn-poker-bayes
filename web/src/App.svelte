<script lang="ts">
  import { RationalField } from './core/num/field'
  import { Rational } from './core/num/rational'
  import { NASH_P2, hiddenProbability, kuhnNetwork, nashP1 } from './core/kuhn/network'
  import { locale, setLocale, t } from './state/locale.svelte'
  import { scenario } from './state/scenario.svelte'
  import Calculator from './ui/Calculator.svelte'
  import Frac from './ui/Frac.svelte'

  // alpha = k / 12 sur la grille de Nash ; defaut k = 2, soit alpha = 1/6.
  const alpha = $derived(Rational.of(scenario.alphaK, 12))
  const hidden = $derived(hiddenProbability(kuhnNetwork(RationalField, nashP1(alpha), NASH_P2)))

  // La bascule de langue montre le nom de l'autre langue et ne touche jamais au scenario.
  const otherLang = $derived(locale.lang === 'fr' ? 'en' : 'fr')

  $effect(() => {
    document.documentElement.lang = locale.lang
    document.title = t('app.title')
  })
</script>

<header class="banner">
  <fieldset class="display">
    <legend class="visually-hidden">{t('display.group')}</legend>
    <label class="segment" class:active={scenario.display === 'fraction'}>
      <input type="radio" name="display" value="fraction" bind:group={scenario.display} data-testid="display-fraction" />
      {t('display.fraction')}
    </label>
    <label class="segment" class:active={scenario.display === 'decimal'}>
      <input type="radio" name="display" value="decimal" bind:group={scenario.display} data-testid="display-decimal" />
      {t('display.decimal')}
    </label>
  </fieldset>
  <button
    type="button"
    class="lang-toggle"
    data-testid="lang-toggle"
    lang={otherLang}
    aria-label={t('lang.toggle.aria')}
    onclick={() => setLocale(otherLang)}
  >
    {t('lang.toggle')}
  </button>
</header>

<main>
  <h1>{t('app.title')}</h1>
  <p>
    {t('app.hidden.sentence', { alpha: 'α' })}
    <strong data-testid="hidden-probability" data-value={hidden.toString()}><Frac value={hidden} /></strong>
  </p>
  <label class="alpha">
    {t('alpha.label', { alpha: 'α' })}
    <strong data-testid="alpha-label"><Frac value={alpha} /></strong>
    <input type="range" min="0" max="4" step="1" bind:value={scenario.alphaK} data-testid="alpha" />
  </label>
  <Calculator />
</main>

<style>
  .banner {
    position: sticky;
    top: 0;
    z-index: 1;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-sm);
    height: var(--banner-height);
    padding: 0 var(--space-md);
    background: var(--panel);
    border-bottom: 1px solid var(--border);
    font-weight: var(--weight-semibold);
  }
  .display {
    display: flex;
    gap: var(--space-xs);
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .segment {
    position: relative;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: var(--touch-min);
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    cursor: pointer;
  }
  .segment:hover {
    background: var(--panel);
  }
  .segment.active {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .segment input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .segment:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .lang-toggle {
    box-sizing: border-box;
    min-width: var(--touch-min);
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .lang-toggle:hover {
    background: var(--panel);
  }
  main {
    box-sizing: border-box;
    max-width: var(--content-max);
    margin: 0 auto;
    padding: 0 var(--space-md) var(--space-3xl);
    color: var(--text);
    font-family: var(--font-family);
    font-size: var(--size-body);
  }
  h1 {
    margin: var(--space-xl) 0 var(--space-md);
    font-size: var(--size-display);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .alpha {
    display: block;
    margin-block: var(--space-md);
    font-size: var(--size-label);
  }
  input[type='range'] {
    display: block;
    width: 100%;
    min-height: var(--touch-min);
    margin-top: var(--space-sm);
    accent-color: var(--accent);
  }
  @media (min-width: 640px) {
    .banner {
      padding: 0 var(--space-lg);
    }
    main {
      padding: 0 var(--space-lg) var(--space-3xl);
    }
  }
</style>
