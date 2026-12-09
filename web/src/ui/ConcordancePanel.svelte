<script lang="ts">
  import type { A1 } from '../core/kuhn/calculator'
  import type { Concordance } from '../core/kuhn/concordance'
  import type { Card } from '../core/kuhn/network'

  let { data }: { data: Concordance; c2: Card; a1: A1 } = $props()
</script>

<div data-testid="concord">{data.methods.length}</div>
