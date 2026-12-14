<script lang="ts">
  /**
   * Pastilles de profil de J1 (radios en grille), sans etat propre : l'ordre, le nom du groupe radio, les data-testid, les
   * libelles et l'action de choix viennent des props. Extraite du selecteur de la phase 1 (ProfilePicker) pour que le
   * module 2 rende la meme grille sur son propre etat (D-03) sans changer le rendu ni les data-testid de la phase 1.
   * `tag` ajoute un texte court dans la pastille (jamais la couleur seule) ; `why` est la phrase du profil actif.
   */
  import type { ProfileName } from '../core/kuhn/presets'

  let {
    profiles,
    selected,
    name,
    legend,
    testid,
    label,
    tag,
    why,
    onSelect,
  }: {
    profiles: readonly ProfileName[]
    selected: ProfileName
    /** Nom du groupe radio : deux grilles sur la meme page ne partagent jamais le leur. */
    name: string
    legend: string
    testid: (profile: ProfileName) => string
    label: (profile: ProfileName) => string
    tag?: (profile: ProfileName) => string | null
    /** Phrase du profil actif, lue en pause de lecture quand le profil change. */
    why?: string
    onSelect: (profile: ProfileName) => void
  } = $props()
</script>

<fieldset class="profiles">
  <legend>{legend}</legend>
  <div class="pills">
    {#each profiles as profile (profile)}
      {@const extra = tag?.(profile) ?? null}
      <label class="pill" class:checked={selected === profile}>
        <input
          type="radio"
          {name}
          value={profile}
          checked={selected === profile}
          data-testid={testid(profile)}
          onchange={() => onSelect(profile)}
        />
        <span>{label(profile)}</span>{#if extra !== null}<span class="tag">{extra}</span>{/if}</label>
    {/each}
  </div>
  {#if why !== undefined}
    <p class="why" aria-live="polite">{why}</p>
  {/if}
</fieldset>

<style>
  .profiles {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
    margin-bottom: var(--space-sm);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .pills {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-sm);
  }
  .pill {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    cursor: pointer;
  }
  .pill:hover {
    background: var(--panel);
  }
  .pill.checked {
    padding: 0 calc(var(--space-md) - 1px);
    border: 2px solid var(--accent);
    background: var(--accent-soft);
    font-weight: var(--weight-semibold);
  }
  .pill input {
    flex: none;
    margin: 0;
    accent-color: var(--accent);
  }
  .pill:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .tag {
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .why {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  @media (min-width: 640px) {
    .pills {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
