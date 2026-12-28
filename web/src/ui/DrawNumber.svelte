<script lang="ts">
  /**
   * Nombre de tirage de regle (phase 5, D-05, D-13) : le `u` de l'epsilon-glouton, une probabilite de la CPD tiree par Thompson
   * et les valeurs sous ce tirage. Pendant de `TruthNumber` : un `Flt` (« ≈ », italique) dans une enveloppe `data-source="draw"`
   * qui porte sa marque, le ticket et le texte masque « tirage de l'agent », dans le meme element. Ce n'est pas une estimation :
   * c'est le nombre que la regle de l'agent a tire, seul son affichage est arrondi ; jamais une methode, jamais `PosteriorNumber`.
   * Trois decimales par defaut, comme un nombre exact (le `u` se lit contre epsilon = 0,1 : deux decimales arrondiraient 0,1004 a 0,10).
   * Ce composant ne calcule rien.
   */
  import DrawMark from './DrawMark.svelte'
  import Flt from './Flt.svelte'

  let { value, digits = 3, testid }: { value: number; digits?: number; testid?: string } = $props()
</script>

<span class="draw" data-source="draw" data-value={String(value)} data-testid={testid}>
  <Flt {value} {digits} />
  <DrawMark compact />
</span>

<style>
  .draw {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
  }
</style>
