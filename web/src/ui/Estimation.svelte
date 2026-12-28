<script lang="ts">
  /**
   * Section #estimation (module 2) : estimer la CPD de J1 depuis un historique de donnes. L'etat vit dans le store du
   * module (estimation.svelte.ts), jamais dans celui du calculateur : changer un reglage ici ne bouge pas le scenario
   * de la phase 1, et inversement (D-03). Titre, texte d'introduction, navigation interne, puis les sous-sections ;
   * la comparaison naif / EM / vraie CPD, puis la courbe de l'EM. Aucun nombre n'est ecrit ici : tout vient du moteur.
   * La zone de statut est unique pour le module : elle annonce les recalculs (historique, graine) en pause de lecture.
   */
  import { emPlayer, estStatus, estimation, hiddenHands, selectedHand } from '../state/estimation.svelte'
  import { t } from '../state/locale.svelte'
  import EmCurve from './EmCurve.svelte'
  import EStepPanel from './EStepPanel.svelte'
  import EstimateTable from './EstimateTable.svelte'
  import GuidedTour from './GuidedTour.svelte'
  import HistoryBrowser from './HistoryBrowser.svelte'
  import RepetitionPlot from './RepetitionPlot.svelte'
  import SetupPanel from './SetupPanel.svelte'

  // L'etape E se calcule aux parametres de l'iteration que le lecteur EM affiche : elle suit le lecteur en direct.
  const emStep = $derived(estimation().em.trace[emPlayer.step])
</script>

<section id="estimation" aria-labelledby="est-title">
  <h2 id="est-title">{t('est.title')}</h2>
  <p class="lead">{t('est.lead')}</p>
  <GuidedTour module="m2" />
  <p class="nonbayes">{t('est.nonbayes')}</p>
  <nav aria-label={t('est.nav.aria')}>
    <a href="#est-reglages">{t('est.nav.setup')}</a>
    <a href="#est-historique">{t('est.nav.history')}</a>
    <a href="#est-comparaison">{t('est.nav.compare')}</a>
    <a href="#est-em">{t('est.nav.em')}</a>
    <a href="#est-etape-e">{t('est.nav.estep')}</a>
    <a href="#est-repetitions">{t('est.nav.reps')}</a>
  </nav>

  <SetupPanel />
  <HistoryBrowser />
  <EstimateTable />
  <EmCurve result={estimation().em} player={emPlayer} />
  <EStepPanel
    hand={selectedHand()}
    theta={emStep?.theta ?? null}
    phi={emStep?.phi ?? null}
    k={emStep?.k ?? 0}
    hiddenCount={hiddenHands().length}
    playing={emPlayer.playing}
  />
  <RepetitionPlot />

  <p class="status" role="status" data-testid="est-status">{estStatus.text}</p>
</section>

<style>
  section {
    margin-top: var(--space-xl);
    padding-top: var(--space-lg);
    border-top: 1px solid var(--border);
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
  .nonbayes {
    margin: 0 0 var(--space-md);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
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
