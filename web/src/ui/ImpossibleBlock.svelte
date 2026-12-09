<script lang="ts">
  let { testid, body }: { testid: string; body: string } = $props()
</script>

<div data-testid={testid}>{body}</div>
