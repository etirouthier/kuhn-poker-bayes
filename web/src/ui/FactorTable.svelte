<script lang="ts">
  import type { TraceFactor } from '../core/bn/trace'
  let { factor, showZeros, prefix = 'fac' }: { factor: TraceFactor; showZeros: boolean; prefix?: string } = $props()
</script>

<div data-id={factor.id} data-zeros={showZeros} data-prefix={prefix}></div>
