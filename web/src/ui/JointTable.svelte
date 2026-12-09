<script lang="ts">
  // Souche de l'etape RED (02-16) : les props sont celles du contrat, le rendu reste a ecrire.
  import type { A1, BayesTableResult } from '../core/kuhn/calculator'
  import type { JointLevel, JointLevelName } from '../core/kuhn/jointTable'
  import type { Card } from '../core/kuhn/network'
  import type { Rational } from '../core/num/rational'

  let {
    levels,
    stage,
    c2,
    a1,
    bayes,
    onstage,
  }: {
    levels: Record<JointLevelName, JointLevel>
    stage: JointLevelName
    c2: Card
    a1: A1
    bayes: BayesTableResult<Rational>
    onstage?: (stage: JointLevelName) => void
  } = $props()
</script>

<div data-stub={`${stage}-${c2}-${a1}-${bayes.ok}-${Object.keys(levels).length}-${onstage === undefined}`}></div>
