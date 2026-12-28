<script lang="ts">
  /**
   * Nombre d'une moyenne par simulation sur de nombreux J1 (phase 5, LIVE-09, D-10, D-13) : la moyenne, une borne de l'intervalle de la
   * moyenne ou un centile de la dispersion. Ce n'est ni un nombre exact ni une valeur du posterior d'un agent : c'est une estimation
   * obtenue sur des J1 tires au hasard, donc toujours marquee « par tirages » (`sampled`, bordure double et des), jamais exacte.
   * Rendu par `Flt` (« ≈ », 2 decimales) dans une enveloppe qui porte sa nature, sa methode et sa valeur, avec la pastille compacte de
   * `MethodBadge`. Modele : `PosteriorNumber`, dont il se distingue par sa nature (`simulation`, pas `posterior`) : la garde statique du
   * plan 05-13 les compte separement. `null` (moins de deux J1 : aucun intervalle ni centile) : « aucune donnee », sans marque, jamais 0.
   * Ce composant ne calcule rien ; il n'est monte que par les composants de la moyenne.
   */
  import { DIGITS_APPROX } from '../core/posterior/constants'
  import Flt from './Flt.svelte'
  import MethodBadge from './MethodBadge.svelte'

  let {
    value,
    digits = DIGITS_APPROX,
    signed = false,
    testid,
  }: {
    value: number | null
    digits?: number
    signed?: boolean
    testid?: string
  } = $props()
</script>

{#if value === null}
  <Flt value={null} {testid} />
{:else}
  <span class="sim" data-source="simulation" data-method="sampled" data-value={String(value)} data-kind="float" data-testid={testid}>
    <Flt {value} {digits} {signed} />
    <MethodBadge method="sampled" compact />
  </span>
{/if}

<style>
  .sim {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
  }
</style>
