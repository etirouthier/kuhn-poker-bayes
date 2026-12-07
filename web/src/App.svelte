<script lang="ts">
  import { RationalField } from './core/num/field'
  import { Rational } from './core/num/rational'
  import { NASH_P2, hiddenProbability, kuhnNetwork, nashP1 } from './core/kuhn/network'

  // alpha = k / 12 sur la grille de Nash ; defaut k = 2, soit alpha = 1/6.
  let k = $state(2)
  const alpha = $derived(Rational.of(k, 12))
  const hidden = $derived(hiddenProbability(kuhnNetwork(RationalField, nashP1(alpha), NASH_P2)))
</script>

<main>
  <h1>Kuhn poker bayésien</h1>
  <p>
    Quand J1 et J2 jouent la stratégie de Nash, quelle est la probabilité que la carte de J1 reste cachée
    (personne ne va à l'abattage) ?
  </p>
  <label>
    Paramètre de bluff α de J1 : <strong data-testid="alpha-label">{alpha.toString()}</strong>
    <input type="range" min="0" max="4" step="1" bind:value={k} data-testid="alpha" />
  </label>
  <p>
    Probabilité de carte cachée :
    <strong data-testid="hidden-probability" data-value={hidden.toString()}>{hidden.toString()}</strong>
  </p>
</main>

<style>
  main {
    max-width: 40rem;
    margin: 0 auto;
    padding: var(--space-lg);
    color: var(--text);
    font-family: var(--font-family);
    font-size: var(--size-body);
  }
  label {
    display: block;
    margin-block: var(--space-md);
    font-size: var(--size-label);
  }
  input[type='range'] {
    display: block;
    width: 100%;
    margin-top: var(--space-sm);
    accent-color: var(--accent);
  }
</style>
