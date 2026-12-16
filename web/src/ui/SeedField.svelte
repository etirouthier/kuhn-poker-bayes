<script lang="ts">
  /**
   * Champ de graine, partage par les modules 2 et 3 (WEB-05, D-13) : la graine est visible, copiable et rejouable. Le module
   * fournit son etat par props (`seed`, `onSeed`, `announce`, les cles de texte, les prefixes d'identifiant et de
   * `data-testid`) : ce composant ne lit aucun store de module. Le texte tape n'est lu qu'a la sortie du champ ou a Entree
   * (evenement `change`), jamais a chaque frappe. `parseSeed` (moteur) n'accepte qu'un entier decimal de 0 a SEED_MAX ; tout
   * autre texte laisse la graine precedente en place, le champ y revient (la graine active reste lisible),
   * `aria-invalid="true"` et `est.seed.invalid` le disent, et la zone de statut l'annonce.
   * « Nouveau tirage » (ou « Nouveau J1 ») tire la graine ici, dans le gestionnaire de clic, avec `crypto.getRandomValues` :
   * le moteur (`web/src/core`) ne tire jamais de hasard, seule l'interface le fait (purity.test.ts).
   * Verrou (D-19) : `locked` ou un `onSeed` qui rend `false` ne change rien, rend le champ a la graine active et annonce
   * `live.locked` ; `aria-disabled` sans `disabled`, pour que le champ reste focalisable et lisible.
   * Identifiants : le champ `{idPrefix}`, l'aide `{idPrefix}-hint`, l'erreur `{idPrefix}-error` ; `data-testid` :
   * `{testidPrefix}-seed`, `{testidPrefix}-seed-new`, `{testidPrefix}-seed-error`.
   */
  import { SEED_MAX, parseSeed } from '../core/rng'
  import type { MessageKey } from '../i18n/fr'
  import { t } from '../state/locale.svelte'

  let {
    seed,
    onSeed,
    testidPrefix,
    idPrefix,
    hintKey,
    newKey,
    changedKey,
    announce,
    locked = false,
  }: {
    /** Graine active du module : le champ la suit. */
    seed: number
    /** Ecrit la graine dans l'etat du module ; `false` = refusee (partie verrouillee), rien n'a change. */
    onSeed: (seed: number) => boolean | void
    testidPrefix: 'est' | 'lv'
    idPrefix: string
    hintKey: MessageKey
    newKey: MessageKey
    changedKey: MessageKey
    announce: (text: string) => void
    locked?: boolean
  } = $props()

  let invalid = $state(false)
  // Le champ affiche toujours la graine active : elle change ailleurs (remise a zero du module) et le champ la suit. Un texte
  // refuse ou normalise (« 0012 ») est remis a la main dans `input.value`, car le DOM garde ce que l'apprenant a tape.
  const shown = $derived(String(seed))

  /** Graine refusee par le verrou : le champ redevient la graine active et le verrou est annonce. */
  function refuse(input: HTMLInputElement | null): void {
    invalid = false
    if (input !== null) input.value = String(seed)
    announce(t('live.locked'))
  }

  function commit(event: Event): void {
    const input = event.currentTarget as HTMLInputElement
    if (locked) {
      refuse(input)
      return
    }
    const parsed = parseSeed(input.value)
    if (parsed === null) {
      // Le champ ne garde pas le texte refuse : la graine active (inchangee) redevient la valeur affichee.
      invalid = true
      input.value = String(seed)
      announce(t('est.seed.invalid', { max: String(SEED_MAX) }))
      return
    }
    if (onSeed(parsed) === false) {
      refuse(input)
      return
    }
    invalid = false
    // « 0012 » est accepte comme 12 : le champ affiche la graine active, pas la saisie.
    input.value = String(parsed)
    announce(t(changedKey, { seed: String(parsed) }))
  }

  function draw(): void {
    if (locked) {
      refuse(null)
      return
    }
    // Seul hasard non deterministe des modules : un entier de 32 bits non signes, donc dans 0..SEED_MAX.
    const drawn = crypto.getRandomValues(new Uint32Array(1))[0]!
    if (onSeed(drawn) === false) {
      refuse(null)
      return
    }
    invalid = false
    announce(t(changedKey, { seed: String(drawn) }))
  }
</script>

<div class="seed">
  <div class="line">
    <label class="label" for={idPrefix}>{t('est.seed.label')}</label>
    <input
      id={idPrefix}
      type="text"
      inputmode="numeric"
      autocomplete="off"
      spellcheck="false"
      data-testid="{testidPrefix}-seed"
      value={shown}
      aria-invalid={invalid ? 'true' : 'false'}
      aria-disabled={locked ? 'true' : undefined}
      aria-describedby={invalid ? `${idPrefix}-hint ${idPrefix}-error` : `${idPrefix}-hint`}
      onchange={commit}
    />
    <button
      type="button"
      class="draw"
      data-testid="{testidPrefix}-seed-new"
      aria-disabled={locked ? 'true' : undefined}
      onclick={draw}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="4" y="4" width="16" height="16" rx="3" />
        <circle cx="9" cy="9" r="1" fill="currentColor" />
        <circle cx="15" cy="15" r="1" fill="currentColor" />
        <circle cx="12" cy="12" r="1" fill="currentColor" />
      </svg>
      {t(newKey)}
    </button>
  </div>
  <p id="{idPrefix}-hint" class="hint">{t(hintKey)}</p>
  {#if invalid}
    <p id="{idPrefix}-error" class="error" data-testid="{testidPrefix}-seed-error">
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6M12 16.5v.5" />
      </svg>
      <span>{t('est.seed.invalid', { max: String(SEED_MAX) })}</span>
    </p>
  {/if}
</div>

<style>
  .seed {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-sm) var(--space-md);
  }
  .label {
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  input {
    box-sizing: border-box;
    width: 160px;
    max-width: 100%;
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-variant-numeric: tabular-nums;
  }
  input[aria-invalid='true'] {
    border-width: 2px;
    border-style: dashed;
  }
  .draw {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: var(--space-sm);
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .draw:hover {
    background: var(--panel);
  }
  /* Verrouille : bordure tiretee et fond neutre, en plus du texte `live.locked` (le sens ne tient pas a la couleur seule). */
  input[aria-disabled='true'],
  .draw[aria-disabled='true'] {
    border-style: dashed;
    background: var(--panel);
    color: var(--text-muted);
    cursor: default;
  }
  .hint,
  .error {
    margin: 0;
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
  }
  .hint {
    color: var(--text-muted);
  }
  .error {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
    color: var(--text);
  }
  .error svg {
    flex: none;
  }
</style>
