<script lang="ts">
  /**
   * Choix de la CPD de J1 (D-08, D-09, INF-01) : six profils, curseur alpha (Nash seulement) et six
   * curseurs au pas de 1/12. Toute la logique (placement des curseurs, bascule en « Libre », refus des
   * valeurs hors grille) vit dans le store du scenario (plan 01-18) ; ce composant ne fait que le brancher.
   * La probabilite de carte cachee est recalculee par le moteur pour le profil actif (Pitfall 6) :
   * aucun pourcentage n'est ecrit en dur, et la phrase nomme le profil.
   */
  import { CARDS, NASH_P2, hiddenProbability, kuhnNetwork } from '../core/kuhn/network'
  import { CURSOR_DEN, ALPHA_MAX_K, type ProfileName } from '../core/kuhn/presets'
  import { RationalField } from '../core/num/field'
  import { Rational } from '../core/num/rational'
  import { locale, t } from '../state/locale.svelte'
  import { currentP1, scenario, selectProfile, setAlpha, setCursor } from '../state/scenario.svelte'
  import { formatDecimal, formatFraction } from './format'
  import Frac from './Frac.svelte'

  const PROFILES = ['nash', 'bluffeur', 'passif', 'trop_prudent', 'collant', 'libre'] as const satisfies readonly ProfileName[]

  const alpha = $derived(Rational.of(scenario.alphaK, CURSOR_DEN))
  const profileName = $derived(t(`profile.${scenario.profile}.name`))
  const hidden = $derived(hiddenProbability(kuhnNetwork(RationalField, currentP1(), NASH_P2)))

  /** Texte lu par un lecteur d'ecran pour un curseur : meme regle que Frac (fraction ou decimale). */
  function valueText(k: number): string {
    const value = Rational.of(k, CURSOR_DEN)
    if (scenario.display === 'fraction') {
      const f = formatFraction(value)
      return f.den === null ? f.num : t('frac.over', { n: f.num, d: f.den })
    }
    const d = formatDecimal(value, locale.lang)
    return d.approx ? t('frac.approx', { x: d.text }) : d.text
  }

  function read(event: Event): number {
    return Number((event.currentTarget as HTMLInputElement).value)
  }
</script>

<div class="picker">
  <fieldset class="profiles">
    <legend>{t('profile.title')}</legend>
    <div class="pills">
      {#each PROFILES as name (name)}
        <label class="pill" class:checked={scenario.profile === name}>
          <input
            type="radio"
            name="profile"
            value={name}
            checked={scenario.profile === name}
            data-testid="profile-{name}"
            onchange={() => selectProfile(name)}
          />
          <span>{t(`profile.${name}.name`)}</span>
        </label>
      {/each}
    </div>
    <p class="why" aria-live="polite">{t(`profile.${scenario.profile}.why`)}</p>
  </fieldset>

  {#if scenario.profile === 'nash'}
    <label class="alpha">
      <span class="alpha-text">{t('profile.alpha')} <Frac value={alpha} /></span>
      <input
        type="range"
        min="0"
        max={ALPHA_MAX_K}
        step="1"
        value={scenario.alphaK}
        data-testid="alpha"
        aria-valuetext={valueText(scenario.alphaK)}
        oninput={(event) => setAlpha(read(event))}
      />
    </label>
  {/if}

  <div class="cursors" role="group" aria-label={t('cursor.group')}>
    {#each CARDS as card (card)}
      {#each ['bet', 'call'] as const as kind (kind)}
        {@const k = scenario.cursors[kind][card]}
        <label class="cell">
          <span class="cell-label">
            {t(kind === 'bet' ? 'cursor.bet' : 'cursor.call', {
              short: t(`card.${card}.short`),
              name: t(`card.${card}.name`),
            })}
          </span>
          <input
            type="range"
            min="0"
            max={CURSOR_DEN}
            step="1"
            value={k}
            data-testid="cursor-{kind}-{card}"
            aria-valuetext={valueText(k)}
            oninput={(event) => setCursor(kind, card, read(event))}
          />
          <Frac value={Rational.of(k, CURSOR_DEN)} />
        </label>
      {/each}
    {/each}
  </div>

  <p class="hidden-line">
    {t('profile.hidden', { profile: profileName })}
    <strong data-testid="hidden-probability" data-value={hidden.toString()}><Frac value={hidden} /></strong>
  </p>
</div>

<style>
  .picker {
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
    margin-top: var(--space-lg);
    max-width: 560px;
  }
  .profiles {
    min-width: 0;
    margin: 0;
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
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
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
  .why {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .alpha {
    display: block;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .alpha-text {
    display: block;
  }
  .cursors {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-md) var(--space-sm);
  }
  .cell {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    min-width: 0;
    max-width: 172px;
  }
  .cell-label {
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
  }
  @media (min-width: 480px) {
    .cell {
      max-width: none;
    }
  }
  input[type='range'] {
    box-sizing: border-box;
    display: block;
    width: 100%;
    height: var(--touch-min);
    margin: 0;
    accent-color: var(--accent);
  }
  .hidden-line {
    margin: 0;
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
  }
  @media (min-width: 640px) {
    .pills {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
