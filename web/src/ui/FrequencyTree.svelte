<script lang="ts">
  // Souche de l'etape RED (02-16) : les props sont celles du contrat, le rendu reste a ecrire.
  import type { A1, BayesTableResult } from '../core/kuhn/calculator'
  import type { NaturalFrequencies } from '../core/kuhn/frequencies'
  import type { Card } from '../core/kuhn/network'
  import type { Rational } from '../core/num/rational'

  let {
    data,
    c2,
    a1,
    bayes,
  }: { data: NaturalFrequencies; c2: Card; a1: A1; bayes: BayesTableResult<Rational> } = $props()
</script>

<div data-stub={`${data.n}-${c2}-${a1}-${bayes.ok}`}></div>
