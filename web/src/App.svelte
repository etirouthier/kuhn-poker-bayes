<script lang="ts">
  import { locale, setLocale, t } from './state/locale.svelte'
  import { scenario } from './state/scenario.svelte'
  import Agents from './ui/Agents.svelte'
  import Calculator from './ui/Calculator.svelte'
  import Estimation from './ui/Estimation.svelte'
  import Inference from './ui/Inference.svelte'
  import Live from './ui/Live.svelte'
  import LivePlay from './ui/LivePlay.svelte'
  import Match from './ui/Match.svelte'
  import NetworkFigure from './ui/NetworkFigure.svelte'
  import PlayableHand from './ui/PlayableHand.svelte'
  import Rules from './ui/Rules.svelte'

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
  <nav aria-label={t('nav.aria')}>
    <a href="#regles">{t('nav.rules')}</a>
    <a href="#main-jouable">{t('nav.hand')}</a>
    <a href="#reseau">{t('nav.network')}</a>
    <a href="#calculateur">{t('nav.calculator')}</a>
    <a href="#inference">{t('nav.inference')}</a>
    <a href="#estimation">{t('nav.estimation')}</a>
    <a href="#match">{t('nav.match')}</a>
    <a href="#apprentissage">{t('nav.live')}</a>
    <a href="#jouer-j2">{t('nav.liveplay')}</a>
    <a href="#agents">{t('nav.agents')}</a>
  </nav>
  <Rules />
  <PlayableHand />
  <NetworkFigure />
  <Calculator />
  <Inference />
  <Estimation />
  <Match />
  <Live />
  <LivePlay />
  <Agents />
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
    /* Couvre aussi la bordure de 2 px : la cible tactile est la pastille entiere (44 px), pas sa boite interne. */
    inset: -2px;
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
  nav {
    display: flex;
    flex-wrap: wrap;
    column-gap: var(--space-lg);
  }
  nav a {
    display: inline-flex;
    align-items: center;
    min-height: var(--touch-min);
    color: var(--accent);
    text-decoration: underline;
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
