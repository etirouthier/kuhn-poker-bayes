<script lang="ts">
  import type { AgentHandRecord } from '../state/agents.svelte'

  let { agent, record, open = false }: { agent: 'eps' | 'ts'; record: AgentHandRecord; open?: boolean } = $props()
  void agent
  void record
  void open
</script>
