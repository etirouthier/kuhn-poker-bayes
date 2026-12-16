<script lang="ts">
  /**
   * Seul rendu d'un nombre du posterior (D-10, LIVE-04) : un `Flt` (« ≈ », italique) dans une enveloppe
   * `data-source="posterior"` qui porte la methode et sa pastille compacte. La methode est une prop fournie avec
   * le nombre par le moteur, jamais deduite de l'etape affichee : une approximation n'est pas presentee comme exacte.
   * Decimales de D-23 : 3 pour un nombre exact, 2 pour Gibbs et pour les tirages, surchargeables par `digits`.
   * `null` = aucune donnee : « aucune donnee » sans marque de methode, jamais 0 ni NaN. Ce composant ne calcule rien.
   */
  import { DIGITS_APPROX, DIGITS_EXACT, type Method } from '../core/posterior/constants'
  import Flt from './Flt.svelte'
  import MethodBadge from './MethodBadge.svelte'

  let {
    value,
    method,
    digits,
    signed = false,
    testid,
  }: {
    value: number | null
    method: Method
    digits?: number
    signed?: boolean
    testid?: string
  } = $props()

  const shown = $derived(digits ?? (method === 'exact' ? DIGITS_EXACT : DIGITS_APPROX))
</script>

{#if value === null}
  <Flt value={null} {testid} />
{:else}
  <span class="post" data-source="posterior" data-method={method} data-value={String(value)} data-kind="float" data-testid={testid}>
    <Flt {value} digits={shown} {signed} />
    <MethodBadge {method} compact />
  </span>
{/if}

<style>
  .post {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
  }
</style>
