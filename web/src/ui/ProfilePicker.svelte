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
  import CursorGrid from './CursorGrid.svelte'
  import Frac from './Frac.svelte'
  import ProfileGrid from './ProfileGrid.svelte'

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

  /** Les six curseurs de J1 dans l'ordre de la phase 1 : pour chaque carte, mise puis suit. */
  const cells = $derived(
    CARDS.flatMap((card) =>
      (['bet', 'call'] as const).map((kind) => ({
        kind,
        card,
        label: t(kind === 'bet' ? 'cursor.bet' : 'cursor.call', {
          short: t(`card.${card}.short`),
          name: t(`card.${card}.name`),
        }),
        value: scenario.cursors[kind][card],
        testid: `cursor-${kind}-${card}`,
      })),
    ),
  )

  function read(event: Event): number {
    return Number((event.currentTarget as HTMLInputElement).value)
  }
</script>

<div class="picker">
  <ProfileGrid
    profiles={PROFILES}
    selected={scenario.profile}
    name="profile"
    legend={t('profile.title')}
    testid={(p) => `profile-${p}`}
    label={(p) => t(`profile.${p}.name`)}
    why={t(`profile.${scenario.profile}.why`)}
    onSelect={selectProfile}
  />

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

  <CursorGrid
    legend={t('cursor.group')}
    {cells}
    max={CURSOR_DEN}
    onInput={(kind, card, k) => setCursor(kind as 'bet' | 'call', card, k)}
    {valueText}
  />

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
  .alpha {
    display: block;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .alpha-text {
    display: block;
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
</style>
