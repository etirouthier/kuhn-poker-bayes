<script lang="ts">
  /**
   * Bulle d'un facteur (INF-04 : « chaque facteur consultable au clic ») : bloc dans le flux, jamais flottant.
   * Titre, type (badge et note, selon le `kind` de la trace seulement : une masse brute n'est jamais presentee comme
   * une loi, T-02-10), portee, taille (formule et nombre de cases), table, compte des cases a 0 et mention « constant »
   * lue dans `factor.constant` (calcule par Rational.eq dans le moteur, T-02-32), jamais sur des decimaux. Une table
   * entierement a 0 n'est pas neutre (elle annule le produit : l'observation est impossible) : elle a sa propre phrase.
   * Echap (focus dans la bulle) et le bouton Fermer appellent `onclose` ; c'est l'appelant qui rend le focus au facteur.
   */
  import type { FactorKind, TraceFactor } from '../core/bn/trace'
  import type { MessageKey } from '../i18n/fr'
  import { t } from '../state/locale.svelte'
  import FactorTable from './FactorTable.svelte'
  import { withSubscripts } from './notation'

  type Props = {
    factor: TraceFactor
    prefix: 've' | 'ct'
    onclose: () => void
  }
  let { factor, prefix, onclose }: Props = $props()

  const KIND = {
    cpd: { badge: 'fac.kind.cpd', note: 'fac.kind.cpd.note' },
    raw: { badge: 'fac.kind.raw', note: 'fac.kind.raw.note' },
    posterior: { badge: 'fac.kind.dist', note: 'fac.kind.dist.note' },
  } as const satisfies Record<FactorKind, { badge: MessageKey; note: MessageKey }>

  let showZeros = $state(false)

  const zeros = $derived(factor.size - factor.nonZero)
  const scope = $derived(factor.vars.map((v) => v.name).join(', '))
  // Formule de la taille, construite a partir des domaines de la trace : jamais ecrite dans un dictionnaire.
  const formula = $derived(
    factor.vars.map((v) => t('fac.size.var', { v: v.name, n: String(v.domain.length) })).join(' × '),
  )
  // « Facteur τ_1 » : le nom porte son indice en <sub>, le reste du texte vient du dictionnaire.
  const MARK = '\u0001'
  const titleAround = $derived(t('fac.bubble.title', { name: MARK }).split(MARK))
  const nameParts = $derived(withSubscripts(factor.name))

  function onkeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    onclose()
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  class="bubble"
  class:raw={factor.kind === 'raw'}
  id="{prefix}-bubble"
  data-testid="{prefix}-bubble"
  data-factor={factor.id}
  data-kind={factor.kind}
  role="group"
  aria-labelledby="{prefix}-bubble-title"
  {onkeydown}
>
  <span class="notch" aria-hidden="true"></span>
  <div class="head">
    <h4 id="{prefix}-bubble-title"
      >{titleAround[0]}{#each nameParts as part}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}{titleAround[1] ?? ''}</h4
    >
    <button type="button" class="close" data-testid="{prefix}-bubble-close" onclick={onclose}>
      {t('fac.bubble.close')}
    </button>
  </div>

  <p class="kind">
    <span class="badge badge-{factor.kind}"
      >{#if factor.kind === 'raw'}<span class="sigma" aria-hidden="true">Σ</span> {/if}{t(KIND[factor.kind].badge)}</span
    >
  </p>
  <p class="note" data-testid="{prefix}-bubble-note">{t(KIND[factor.kind].note)}</p>

  <p class="scope">{t('fac.bubble.scope', { scope })}</p>
  <p class="size">{t('fac.bubble.size', { formula, size: String(factor.size) })}</p>

  <FactorTable {factor} {showZeros} {prefix} />

  {#if zeros > 0}
    <div class="zeros">
      {#if !showZeros}
        <p>{t('fac.bubble.zeros', { count: String(zeros) })}</p>
      {/if}
      <button
        type="button"
        class="toggle"
        data-testid="{prefix}-bubble-zeros"
        aria-expanded={showZeros}
        aria-controls="{prefix}-bubble-table"
        onclick={() => (showZeros = !showZeros)}
      >
        {t(showZeros ? 'fac.bubble.hidezeros' : 'fac.bubble.showzeros')}
      </button>
    </div>
  {/if}

  {#if factor.nonZero === 0}
    <!-- Une table de zeros est « constante » pour le moteur, mais elle n'est pas neutre : elle annule le produit. -->
    <p class="constant" data-testid="{prefix}-bubble-allzero">{t('fac.bubble.allzero')}</p>
  {:else if factor.constant}
    <p class="constant" data-testid="{prefix}-bubble-constant">{t('fac.bubble.constant')}</p>
  {/if}
</div>

<style>
  .bubble {
    position: relative;
    box-sizing: border-box;
    min-width: 0;
    margin-top: var(--space-sm);
    padding: var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-card);
    background: var(--surface);
  }
  /* Une masse brute a la bordure tiretee, comme sa puce et sa table : le type ne repose pas sur la couleur. */
  .bubble.raw {
    border-style: dashed;
  }
  /* Cran triangulaire vers l'etagere, au-dessus de la bulle. */
  .notch {
    position: absolute;
    top: -10px;
    left: var(--space-lg);
    width: 0;
    height: 0;
    border-right: 10px solid transparent;
    border-bottom: 10px solid var(--border-strong);
    border-left: 10px solid transparent;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-sm);
  }
  h4 {
    min-width: 0;
    margin: 0;
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
    overflow-wrap: anywhere;
  }
  p {
    margin: var(--space-sm) 0 0;
    overflow-wrap: anywhere;
  }
  .close,
  .toggle {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: var(--touch-min);
    min-height: var(--touch-min);
    padding: var(--space-xs) var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .close:hover,
  .toggle:hover {
    background: var(--panel);
  }
  .badge {
    box-sizing: border-box;
    display: inline-block;
    padding: 0 var(--space-sm);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .badge-raw {
    border: 2px dashed var(--border-strong);
  }
  .badge-posterior {
    border: 2px solid var(--border-strong);
  }
  .note,
  .scope,
  .size,
  .zeros p {
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .bubble :global(.table) {
    margin-top: var(--space-sm);
  }
  .zeros {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-sm) var(--space-md);
    margin-top: var(--space-sm);
  }
  .zeros p {
    margin: 0;
  }
  .constant {
    font-size: var(--size-label);
    line-height: var(--lh-label);
    font-weight: var(--weight-semibold);
  }
</style>
