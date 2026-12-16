<script lang="ts">
  /**
   * Section #apprentissage (module 3, etape 1) : un J1 tire au hasard et cache, que l'apprenant observe main apres main
   * pendant que le posterior des six parametres se met a jour. L'etat vit dans le store du module (live.svelte.ts),
   * jamais dans celui du calculateur, de l'estimation ni du match : changer un reglage ici ne bouge pas les modules 1 et 2.
   * Titre, texte d'introduction, navigation interne, reglages (#live-reglages : prior, table des lois a priori), lecteur des
   * mains, table du posterior (avec la methode et l'etat d'apprentissage de chaque parametre). Aucun nombre n'est ecrit ici : tout vient du moteur et du store.
   * La zone de statut est unique pour le module : elle annonce les changements de prior et de graine et les calculs arretes.
   */
  import { liveStatus } from '../state/live.svelte'
  import { t } from '../state/locale.svelte'
  import ObservationPlayer from './ObservationPlayer.svelte'
  import PosteriorTable from './PosteriorTable.svelte'
  import PriorPicker from './PriorPicker.svelte'
</script>

<section id="apprentissage" aria-labelledby="live-title">
  <h2 id="live-title">{t('live.title')}</h2>
  <p class="lead">{t('live.lead')}</p>
  <nav aria-label={t('live.nav.aria')}>
    <a href="#live-reglages">{t('live.nav.setup')}</a>
    <a href="#live-observation">{t('live.nav.obs')}</a>
  </nav>

  <section id="live-reglages" class="sub" aria-labelledby="live-setup-title" data-testid="lv-setup">
    <h3 id="live-setup-title">{t('live.setup.title')}</h3>
    <p class="lead">{t('live.truth.lead')}</p>
    <PriorPicker />
  </section>

  <ObservationPlayer />
  <PosteriorTable />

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
  }
</style>
