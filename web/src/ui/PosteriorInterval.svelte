<script lang="ts">
  /**
   * Seul rendu d'un intervalle du posterior (D-10, LIVE-04) : meme enveloppe que `PosteriorNumber` autour de
   * `FltInterval`. La methode vient du moteur avec les bornes. Une borne `null` (aucune donnee) rend « aucune donnee »
   * sans marque de methode.
   * `testidLo` et `testidHi` posent dans l'enveloppe deux `span` vides et `hidden` (data-testid, data-value,
   * data-method, data-kind="float") que les tests lisent : aucun texte ni nombre visible en double.
   */
  import { DIGITS_APPROX, DIGITS_EXACT, type Method } from '../core/posterior/constants'
  import Flt from './Flt.svelte'
  import FltInterval from './FltInterval.svelte'
  import MethodBadge from './MethodBadge.svelte'

  let {
    lo,
    hi,
    method,
    digits,
    testid,
    testidLo,
    testidHi,
  }: {
    lo: number | null
    hi: number | null
    method: Method
    digits?: number
    testid?: string
    testidLo?: string
    testidHi?: string
  } = $props()

  const shown = $derived(digits ?? (method === 'exact' ? DIGITS_EXACT : DIGITS_APPROX))
</script>

{#if lo === null || hi === null}
  <Flt value={null} {testid} />
{:else}
  <span class="post" data-source="posterior" data-method={method} data-kind="float" data-lo={String(lo)} data-hi={String(hi)} data-testid={testid}>
    <FltInterval {lo} {hi} digits={shown} />
    <MethodBadge {method} compact />
    {#if testidLo !== undefined}
      <span hidden data-testid={testidLo} data-value={String(lo)} data-method={method} data-kind="float"></span>
    {/if}
    {#if testidHi !== undefined}
      <span hidden data-testid={testidHi} data-value={String(hi)} data-method={method} data-kind="float"></span>
    {/if}
  </span>
{/if}

<style>
  .post {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
  }
</style>
