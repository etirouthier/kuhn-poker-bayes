<script lang="ts">
  /**
   * Etagere des facteurs vivants d'une etape (INF-04 : « chaque facteur consultable »). Elle est typee sur
   * ShelfTrace, que la trace d'elimination et celle de l'arbre de cliques satisfont toutes deux.
   * Tout vient de la trace : les elements sont les ids de `steps[step].alive` dans cet ordre, le type est le
   * `kind` du facteur, le role est lu dans `created` et `involved` de l'etape (T-02-30). Rien n'est calcule ici.
   * Le type et le role sont ecrits en texte ; le trait (tiretes = non normalise) et la bordure doublent le texte,
   * jamais l'inverse (WEB-08). Le plan 02-12 transforme chaque element en bouton qui ouvre la table du facteur.
   */
  import type { FactorKind, ShelfTrace } from '../core/bn/trace'
  import { t } from '../state/locale.svelte'
  import { withSubscripts } from './notation'

  type Props = {
    trace: ShelfTrace
    /** Etape courante, a partir de 0. */
    step: number
    /** Prefixe des data-testid : les deux animations partagent des ids de facteurs (`mass`, `post`). */
    prefix: 've' | 'ct'
  }
  let { trace, step, prefix }: Props = $props()

  type Role = 'created' | 'used'

  const KIND_KEY = {
    cpd: 'fac.kind.cpd',
    raw: 'fac.kind.raw',
    posterior: 'fac.kind.dist',
  } as const satisfies Record<FactorKind, 'fac.kind.cpd' | 'fac.kind.raw' | 'fac.kind.dist'>

  const current = $derived(trace.steps[Math.min(Math.max(step, 0), trace.steps.length - 1)])

  const chips = $derived(
    (current?.alive ?? []).map((id) => {
      const factor = trace.factors[id]
      if (factor === undefined) throw new Error(`FactorShelf : facteur absent de la trace : ${id}`)
      const role: Role | null = current!.created.includes(id) ? 'created' : current!.involved.includes(id) ? 'used' : null
      return { id, name: withSubscripts(factor.name), kind: factor.kind, role }
    }),
  )
</script>

<section class="shelf" data-testid="{prefix}-shelf" aria-labelledby="{prefix}-shelf-title">
  <h4 id="{prefix}-shelf-title">{t('fac.shelf.title')}</h4>
  {#if chips.length === 0}
    <p class="none">{t('fac.shelf.none')}</p>
  {:else}
    <ul>
      {#each chips as chip (chip.id)}
        <li
          class="chip"
          class:raw={chip.kind === 'raw'}
          class:marked={chip.role !== null}
          data-testid="{prefix}-chip-{chip.id}"
          data-kind={chip.kind}
          data-role={chip.role ?? undefined}
        >
          <span class="name">{#each chip.name as part}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}</span>
          <span class="badge badge-{chip.kind}">{#if chip.kind === 'raw'}<span class="sigma" aria-hidden="true">Σ</span> {/if}{t(KIND_KEY[chip.kind])}</span>
          {#if chip.role !== null}
            <span class="role">{t(chip.role === 'created' ? 'fac.role.created' : 'fac.role.used')}</span>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .shelf {
    min-width: 0;
  }
  h4 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .none {
    margin: 0;
    color: var(--text-muted);
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-sm);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .chip {
    box-sizing: border-box;
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs) var(--space-sm);
    min-width: 0;
    max-width: 100%;
    min-height: var(--touch-min);
    padding: var(--space-xs) var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    overflow-wrap: anywhere;
  }
  /* Non normalise : trait tirete et fond de panneau, en plus du texte du badge. */
  .chip.raw {
    border-style: dashed;
    background: var(--panel);
  }
  /* Cree ou utilise a cette etape : bordure d'accent, doublee par le texte du role. */
  .chip.marked {
    border-color: var(--accent);
  }
  .chip[data-role='created'] {
    animation: chip-in var(--motion-step) ease-out;
  }
  .name {
    min-width: 0;
    font-weight: var(--weight-semibold);
  }
  .badge {
    box-sizing: border-box;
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
  .role {
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    color: var(--text);
  }
  @keyframes chip-in {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
</style>
