<script lang="ts">
  /**
   * Sous-section #est-reglages (EST-01) : l'experience du module 2. Le bloc J1 choisit le vrai J1 (six pastilles de profil,
   * six curseurs au douzieme) ; chaque reglage s'ecrit dans le store du module (estimation.svelte.ts), jamais dans celui du
   * calculateur (D-03), et la table de comparaison se recalcule aussitot. Toucher un curseur bascule le profil sur « libre ».
   * Les grilles (ProfileGrid, CursorGrid) sont celles du selecteur de la phase 1, branchees ici sur l'etat du module 2.
   */
  import { CARDS, type Card } from '../core/kuhn/network'
  import { CURSOR_DEN, type ProfileName } from '../core/kuhn/presets'
  import { Rational } from '../core/num/rational'
  import { EST_PROFILE_ORDER, announceEst, est, setEstJ1Cursor, setEstProfile } from '../state/estimation.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { scenario } from '../state/scenario.svelte'
  import CursorGrid from './CursorGrid.svelte'
  import { formatCount, formatDecimal, formatFraction } from './format'
  import ProfileGrid from './ProfileGrid.svelte'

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

  /** Tout reglage recalcule l'historique : la zone de statut du module l'annonce une fois, en pause de lecture. */
  function announceHistory(): void {
    announceEst(t('est.status.history', { n: formatCount(est.size, locale.lang) }))
  }

  const j1Cells = $derived(
    CARDS.flatMap((card) =>
      (['bet', 'call'] as const).map((kind) => ({
        kind,
        card,
        label: t(kind === 'bet' ? 'est.j1.bet' : 'est.j1.call', { name: t(`card.${card}.name`) }),
        value: est.j1[kind][card],
        testid: `est-j1-${kind}-${card}`,
      })),
    ),
  )

  function selectProfile(profile: ProfileName): void {
    setEstProfile(profile)
    announceHistory()
  }

  function setJ1(kind: string, card: Card, k: number): void {
    setEstJ1Cursor(kind as 'bet' | 'call', card, k)
    announceHistory()
  }
</script>

<section id="est-reglages" class="sub" aria-labelledby="est-setup-title">
  <h3 id="est-setup-title">{t('est.setup.title')}</h3>
  <div class="panel">
    <div class="columns">
      <div class="block" data-testid="est-j1-block">
        <h4>{t('est.j1.title')}</h4>
        <p class="lead">{t('est.j1.lead')}</p>
        <ProfileGrid
          profiles={EST_PROFILE_ORDER}
          selected={est.profile}
          name="est-profile"
          legend={t('profile.title')}
          testid={(p) => `est-profile-${p}`}
          label={(p) => t(`profile.${p}.name`)}
          tag={(p) => (p === 'nash' ? t('est.j1.nash.tag') : null)}
          why={t(`profile.${est.profile}.why`)}
          onSelect={selectProfile}
        />
        <CursorGrid legend={t('est.j1.group')} cells={j1Cells} max={CURSOR_DEN} onInput={setJ1} {valueText} />
      </div>
    </div>
  </div>
</section>

<style>
  .sub {
    margin-top: var(--space-xl);
    padding-top: var(--space-lg);
    border-top: 1px solid var(--border);
  }
  h3 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  h4 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .panel {
    padding: var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  .columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-xl);
  }
  .block {
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
    min-width: 0;
  }
  .lead {
    margin: 0;
  }
  @media (min-width: 960px) {
    .columns {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    }
  }
</style>
