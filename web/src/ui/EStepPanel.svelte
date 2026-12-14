<script lang="ts">
  // Squelette (phase RED du plan 03-11, tache 2) : le panneau de l'etape E n'est pas encore ecrit.
  import type { HistoryHand } from '../core/learn/history'
  import type { Params } from '../core/learn/estimate'

  let { hand, theta, phi, k, hiddenCount }: { hand: HistoryHand | null; theta: Params | null; phi: Params | null; k: number; hiddenCount: number } = $props()
</script>

<section id="est-etape-e" data-k={k} data-hand={hand?.n} data-theta={theta === null} data-phi={phi === null} data-hidden-count={hiddenCount}></section>
