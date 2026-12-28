<script lang="ts">
  /**
   * Section #apprentissage (module 3, etape 1) : un J1 tire au hasard et cache, que l'apprenant observe main apres main
   * pendant que le posterior des six parametres se met a jour. L'etat vit dans le store du module (live.svelte.ts),
   * jamais dans celui du calculateur, de l'estimation ni du match : changer un reglage ici ne bouge pas les modules 1 et 2.
   * Titre, texte d'introduction, navigation interne, reglages (#live-reglages : prior, table des lois a priori), lecteur des
   * mains, panneau de methode et bascule exact -> Gibbs, six cartes (densite a la main affichee, bande au fil des mains),
   * table du posterior (avec la methode et l'etat d'apprentissage de chaque parametre) ; apres « Reveler J1 » (bouton du lecteur),
   * le rapport de revelation sous la table. Aucun nombre n'est ecrit ici : tout vient du moteur et du store.
   * L'encart de visite guidee (`tour-m3`) est le premier element sous le texte d'introduction (WEB-09, D-15).
   * La zone de statut est unique pour le module : elle annonce les changements de prior et de graine et les calculs arretes.
   */
  import { announceLive, live, liveStatus, setLiveSeed } from '../state/live.svelte'
  import { t } from '../state/locale.svelte'
  import GuidedTour from './GuidedTour.svelte'
  import MethodPanel from './MethodPanel.svelte'
  import ObservationPlayer from './ObservationPlayer.svelte'
  import PosteriorBoard from './PosteriorBoard.svelte'
  import PosteriorTable from './PosteriorTable.svelte'
  import PriorPicker from './PriorPicker.svelte'
  import RevealReport from './RevealReport.svelte'
  import SeedField from './SeedField.svelte'
</script>

<section id="apprentissage" aria-labelledby="live-title">
  <h2 id="live-title">{t('live.title')}</h2>
  <p class="lead">{t('live.lead')}</p>
  <GuidedTour module="m3" />
  <nav aria-label={t('live.nav.aria')}>
    <a href="#live-reglages">{t('live.nav.setup')}</a>
    <a href="#live-observation">{t('live.nav.obs')}</a>
  </nav>

  <section id="live-reglages" class="sub" aria-labelledby="live-setup-title" data-testid="lv-setup">
    <h3 id="live-setup-title">{t('live.setup.title')}</h3>
    <p class="lead">{t('live.truth.lead')}</p>
    <PriorPicker />
    <SeedField
      seed={live.seed}
      onSeed={setLiveSeed}
      testidPrefix="lv"
      idPrefix="lv-seed"
      hintKey="live.seed.hint"
      newKey="live.seed.new"
      changedKey="live.seed.changed"
      announce={announceLive}
      locked={live.locked}
    />
    {#if live.locked}
      <p class="locked" data-testid="lv-setup-locked">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
          <rect x="5" y="11" width="14" height="9" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
        <span>{t('live.locked')}</span>
      </p>
    {/if}
  </section>

  <!-- Rangee du haut a partir de 960 px : le lecteur et la main courante (5fr) a cote du panneau de methode (7fr). -->
  <div class="row">
    <ObservationPlayer />
    <div class="aside"><MethodPanel /></div>
  </div>
  <PosteriorBoard />
  <PosteriorTable />
  <RevealReport />

  <p class="status" role="status" data-testid="lv-status">{liveStatus.text}</p>
</section>

<style>
  section {
    margin-top: var(--space-xl);
    padding-top: var(--space-lg);
    border-top: 1px solid var(--border);
    scroll-margin-top: 76px;
  }
  h2 {
    margin: 0 0 var(--space-md);
    font-size: var(--size-heading);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .lead {
    margin: 0 0 var(--space-md);
  }
  .sub {
    margin-top: var(--space-xl);
    padding-top: var(--space-lg);
    border-top: 1px solid var(--border);
    scroll-margin-top: 76px;
  }
  h3 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .locked {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    margin: var(--space-md) 0 0;
    padding: var(--space-sm) var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-card);
    background: var(--panel);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .locked svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  /* Une colonne sous 960 px (le panneau suit le lecteur) ; au-dela, lecteur (5fr) et panneau (7fr) cote a cote. */
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
  .aside {
    margin-top: var(--space-xl);
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    column-gap: var(--space-lg);
    margin-bottom: var(--space-md);
  }
  a {
    color: var(--accent);
    text-decoration: underline;
  }
  nav a {
    display: inline-flex;
    align-items: center;
    min-height: var(--touch-min);
  }
  .status {
    min-height: 1.4em;
    margin: var(--space-md) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  @media (min-width: 640px) {
    section {
      margin-top: var(--space-2xl);
    }
    .aside {
      margin-top: var(--space-2xl);
    }
  }
  @media (min-width: 960px) {
    .row {
      grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
      column-gap: var(--space-xl);
      align-items: start;
    }
    /* Meme filet et meme retrait que la sous-section du lecteur, pour que les deux colonnes partent de la meme ligne. */
    .aside {
      padding-top: var(--space-lg);
      border-top: 1px solid var(--border);
    }
  }
</style>
