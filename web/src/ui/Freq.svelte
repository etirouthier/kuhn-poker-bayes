<script lang="ts">
  // Souche de l'etape RED (02-16) : les props sont celles du contrat, le rendu reste a ecrire.
  import type { Count } from '../core/kuhn/frequencies'

  let { count, label, testid }: { count: Count; label: string; testid: string } = $props()
</script>

<span data-stub={`${testid}-${label}-${count.approx}`}></span>
