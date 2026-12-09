<script lang="ts">
  import type { TraceFactor } from '../core/bn/trace'
  let { factor, prefix, onclose }: { factor: TraceFactor; prefix: 've' | 'ct'; onclose: () => void } = $props()
</script>

<div data-id={factor.id} data-prefix={prefix} role="presentation" onclick={onclose}></div>
