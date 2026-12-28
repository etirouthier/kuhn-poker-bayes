<script lang="ts">
  /**
   * Section #calculateur : saisies (table de poker) et resultats (table de Bayes, puis verdict et
   * esperances de J2 dans EvTable). Le choix du profil de J1 (ProfilePicker) vient dans .calc-inputs, apres
   * PokerTable ; la CPD de J1 est celle des curseurs du scenario (currentP1), en rationnels (INF-01).
   * Aucune valeur de toute la partie (D-14). Le scenario est lu ici, jamais ecrit.
   * La visite guidee du module 1 (WEB-09) ouvre la section, sous le lead ; `.calc-inputs` en est la premiere cible (`data-tour`).
   */
  import { actionValues, bayesTable, bestResponse } from '../core/kuhn/calculator'
  import { kuhnNetwork, NASH_P2 } from '../core/kuhn/network'
  import { RationalField } from '../core/num/field'
  import { t } from '../state/locale.svelte'
  import { currentP1, scenario } from '../state/scenario.svelte'
  import BayesTable from './BayesTable.svelte'
  import EvTable from './EvTable.svelte'
  import GuidedTour from './GuidedTour.svelte'
  import PokerTable from './PokerTable.svelte'
  import ProfilePicker from './ProfilePicker.svelte'

  const net = $derived(kuhnNetwork(RationalField, currentP1(), NASH_P2))
  const table = $derived(bayesTable(net, scenario.c2, scenario.a1))
  const decision = $derived(actionValues(RationalField, net, scenario.c2, scenario.a1))
  const best = $derived(decision.ok ? bestResponse(decision.values) : null)
</script>

<section id="calculateur" aria-labelledby="calculateur-title">
  <h2 id="calculateur-title">{t('calc.title')}</h2>
  <p class="lead">{t('calc.lead')}</p>
  <GuidedTour module="m1" />
  <div class="layout">
    <div class="calc-inputs" data-tour="calculator" id="tour-target-calculator">
      <PokerTable />
      <ProfilePicker />
    </div>
    <div class="calc-results">
      <BayesTable {table} action={scenario.a1} />
      {#if decision.ok && best !== null}
        <EvTable values={decision.values} {best} />
      {/if}
    </div>
  </div>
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
  .lead {
    margin: 0 0 var(--space-lg);
  }
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-xl);
  }
  .calc-inputs,
  .calc-results {
    min-width: 0;
  }
  @media (min-width: 640px) {
    section {
      margin-top: var(--space-2xl);
    }
  }
  @media (min-width: 960px) {
    .layout {
      grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    }
  }
</style>
