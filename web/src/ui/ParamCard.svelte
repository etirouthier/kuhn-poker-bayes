<script lang="ts">
  /**
   * Carte d'un parametre de J1 (LIVE-04, D-08) : son nom et la densite du posterior a la main affichee (etage du haut).
   * Rien n'est calcule ici : les nombres viennent du moteur par le resultat que la grille transmet.
   */
  import type { ParamName } from '../core/match/prepared'
  import type { PosteriorResult } from '../core/posterior/posterior'
    import { t } from '../state/locale.svelte'
  import { withSubscripts } from './notation'
  import PosteriorDensity from './PosteriorDensity.svelte'

  let {
    param,
    result,
    position,
  }: {
    param: ParamName
    result: PosteriorResult | null
    /** Main affichee ; par defaut le nombre de mains du posterior montre. */
    position?: number
  } = $props()

  const [symbolLetter, card] = $derived(param.split('_') as ['theta' | 'phi', 'V' | 'D' | 'R'])
  const kind = $derived(symbolLetter === 'theta' ? 'bet' : 'call')
  const symbolParts = $derived(withSubscripts(`${symbolLetter === 'theta' ? 'θ' : 'φ'}_${card}`))
  const at = $derived(position ?? result?.hands ?? 0)
</script>

<article class="card" data-testid="lv-card-{param}" aria-labelledby="lv-card-{param}-title">
  <h4 id="lv-card-{param}-title">
    <span class="symbol">{#each symbolParts as part}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}</span>
    <span class="label">{t(kind === 'bet' ? 'est.param.bet' : 'est.param.call', { card: t(`card.${card}.name`) })}</span>
  </h4>

  <PosteriorDensity {param} {result} position={at} />
</article>

<style>
  .card {
    min-width: 0;
    padding: var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  h4 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .symbol {
    margin-right: var(--space-xs);
  }
  .label {
    font-weight: var(--weight-regular);
  }
</style>
