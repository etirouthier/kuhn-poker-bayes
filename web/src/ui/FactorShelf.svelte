<script lang="ts">
  /**
   * Etagere des facteurs vivants d'une etape (INF-04 : « chaque facteur consultable »). Elle est typee sur
   * ShelfTrace, que la trace d'elimination et celle de l'arbre de cliques satisfont toutes deux.
   * Tout vient de la trace : les elements sont les ids de `steps[step].alive` dans cet ordre, le type est le
   * `kind` du facteur, le role est lu dans `created` et `involved` de l'etape (T-02-30). Rien n'est calcule ici.
   * Le type et le role sont ecrits en texte ; le trait (tiretes = non normalise) et la bordure doublent le texte,
   * jamais l'inverse (WEB-08).
   * Chaque facteur est un bouton natif (INF-04, « consultable au clic ») : clic ou Entree ouvre ou ferme sa bulle
   * (`ontoggle`, `aria-expanded`, `aria-controls`), Echap sur le facteur ouvert la ferme, et survol ou focus
   * annoncent l'id du facteur (`onhover`) pour mettre sa portee en evidence sur la figure ; la sortie de la souris
   * ne retire pas le focus du clavier, et inversement. Sans ces rappels, l'etagere
   * reste une simple liste de boutons inertes.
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
    /** Id du facteur dont la bulle est ouverte, ou null. */
    open?: string | null
    /** Clic ou Entree sur un facteur : l'appelant ouvre sa bulle, ou la ferme si c'est deja la sienne. */
    ontoggle?: (id: string) => void
    /** Id du facteur survole ou focalise ; null a la sortie. L'appelant en tire la portee sur l'etape courante. */
    onhover?: (id: string | null) => void
  }
  let { trace, step, prefix, open = null, ontoggle, onhover }: Props = $props()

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
      const vars = factor.vars.map((v) => v.name)
      return { id, name: withSubscripts(factor.name), plain: factor.name, vars, size: factor.size, kind: factor.kind, role }
    }),
  )
</script>

<section class="shelf" data-testid="{prefix}-shelf" aria-labelledby="{prefix}-shelf-title">
  <h4 id="{prefix}-shelf-title">{t('fac.shelf.title')}</h4>
  <p class="hint">{t('fac.shelf.hint')}</p>
  {#if chips.length === 0}
    <p class="none">{t('fac.shelf.none')}</p>
  {:else}
    <ul>
      {#each chips as chip (chip.id)}
        <li>
          <button
            type="button"
            class="chip"
            class:raw={chip.kind === 'raw'}
            class:marked={chip.role !== null}
            id="{prefix}-chip-{chip.id}"
            data-testid="{prefix}-chip-{chip.id}"
            data-kind={chip.kind}
            data-role={chip.role ?? undefined}
            aria-expanded={open === chip.id}
            aria-controls="{prefix}-bubble"
            aria-label={[
              t('fac.chip.aria', {
                name: chip.plain,
                scope: chip.vars.join(', '),
                size: String(chip.size),
                kind: t(KIND_KEY[chip.kind]),
              }),
              // Le role ecrit sur la pastille fait partie du nom accessible (WCAG 2.5.3, label in name).
              ...(chip.role === null ? [] : [t(chip.role === 'created' ? 'fac.role.created' : 'fac.role.used')]),
            ].join(', ')}
            onclick={() => ontoggle?.(chip.id)}
            onkeydown={(event) => {
              if (event.key === 'Escape' && open === chip.id) ontoggle?.(chip.id)
            }}
            onmouseenter={() => onhover?.(chip.id)}
            onmouseleave={(event) => onhover?.(event.currentTarget === document.activeElement ? chip.id : null)}
            onfocus={() => onhover?.(chip.id)}
            onblur={(event) => onhover?.(event.currentTarget.matches(':hover') ? chip.id : null)}
          >
            <span class="name">{#each chip.name as part}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}</span>
            <span class="badge badge-{chip.kind}">{#if chip.kind === 'raw'}<span class="sigma" aria-hidden="true">Σ</span> {/if}{t(KIND_KEY[chip.kind])}</span>
            {#if chip.role !== null}
              <span class="role">{t(chip.role === 'created' ? 'fac.role.created' : 'fac.role.used')}</span>
            {/if}
          </button>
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
  .hint {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-label);
    line-height: var(--lh-label);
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
  li {
    display: flex;
    min-width: 0;
    max-width: 100%;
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
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    overflow-wrap: anywhere;
  }
  .chip:hover {
    background: var(--panel);
  }
  /* Facteur dont la bulle est ouverte : bordure pleine d'accent, doublee par aria-expanded et par la bulle elle-meme. */
  .chip[aria-expanded='true'] {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  /* Non normalise : trait tirete et fond de panneau, en plus du texte du badge. */
  .chip.raw {
    border-style: dashed;
    background: var(--panel);
  }
  .chip.raw[aria-expanded='true'] {
    background: var(--accent-soft);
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
