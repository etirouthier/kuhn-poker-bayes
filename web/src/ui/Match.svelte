<script lang="ts">
  /**
   * Section #match (module 2) : la reponse preparee de J2, puis (plans suivants) le match. Elle lit l'estimation du module
   * (graine, taille de l'historique) sans jamais la modifier : le rappel de graine est un texte et un lien vers les
   * reglages de #estimation, aucun champ n'est duplique (D-12, D-13). Elle ne lit pas le store du calculateur (D-03).
   * Titre, texte d'introduction, rappel, navigation interne, puis les sous-sections ; la table de meilleure
   * reponse, le match des quatre J2, la courbe du gain cumule et le parcours des donnes. Aucun nombre n'est ecrit ici : tout vient du moteur et du store.
   */
  import { untrack } from 'svelte'
  import { est } from '../state/estimation.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { matchKey, syncMatchKey } from '../state/match.svelte'
  import BestResponseTable from './BestResponseTable.svelte'
  import DealBrowser from './DealBrowser.svelte'
  import { formatCount } from './format'
  import GainCurve from './GainCurve.svelte'
  import MatchTable from './MatchTable.svelte'

  // Un autre match (graine, profil, reglages, taille) : la donne choisie, la donne ouverte et la page repartent de
  // l'ouverture. L'ecriture est hors suivi : l'effet ne depend que de la cle du match.
  $effect(() => {
    matchKey()
    untrack(() => {
      syncMatchKey()
    })
  })
</script>

<section id="match" aria-labelledby="mt-title">
  <h2 id="mt-title">{t('mt.title')}</h2>
  <p class="lead">{t('mt.lead')}</p>
  <p class="recap" data-testid="mt-recap">
    {t('mt.recap', { seed: formatCount(est.seed, locale.lang), n: formatCount(est.size, locale.lang) })}
    <a href="#est-reglages">{t('mt.recap.change')}</a>
  </p>
  <nav aria-label={t('mt.nav.aria')}>
    <a href="#match-reponse">{t('mt.nav.br')}</a>
    <a href="#match-partie">{t('mt.nav.play')}</a>
    <a href="#match-courbe">{t('mt.nav.curve')}</a>
    <a href="#match-donnes">{t('mt.nav.deals')}</a>
  </nav>

  <BestResponseTable />
  <MatchTable />
  <GainCurve />
  <DealBrowser />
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
  .recap {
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
  @media (min-width: 640px) {
    section {
      margin-top: var(--space-2xl);
    }
  }
</style>
