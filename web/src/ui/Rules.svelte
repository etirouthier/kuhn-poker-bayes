<script lang="ts">
  /**
   * Section #regles (D-01) : les regles du Kuhn poker en six phrases, l'information cachee en une
   * phrase, puis l'arbre de jeu complet. Aucun nombre du jeu n'est ecrit ici : les gains de l'arbre
   * viennent du moteur (GameTree).
   */
  import { t } from '../state/locale.svelte'
  import GameTree from './GameTree.svelte'
</script>

<section id="regles" aria-labelledby="regles-title">
  <h2 id="regles-title">{t('rules.title')}</h2>
  <ul>
    <li>{t('rules.cards')}</li>
    <li>{t('rules.ante')}</li>
    <li>{t('rules.j1')}</li>
    <li>{t('rules.after.bet')}</li>
    <li>{t('rules.after.check')}</li>
    <li>{t('rules.showdown')}</li>
  </ul>
  <p class="hidden">{t('rules.hidden')}</p>
  <GameTree />
</section>

<style>
  section {
    margin-top: var(--space-xl);
  }
  h2 {
    margin: 0 0 var(--space-md);
    font-size: var(--size-heading);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  ul {
    margin: 0 0 var(--space-md);
    padding-left: var(--space-lg);
  }
  li {
    margin-bottom: var(--space-xs);
  }
  .hidden {
    margin: 0;
    font-weight: var(--weight-semibold);
  }
  @media (min-width: 640px) {
    section {
      margin-top: var(--space-2xl);
    }
  }
</style>
