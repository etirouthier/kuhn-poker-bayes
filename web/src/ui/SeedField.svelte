<script lang="ts">
  /**
   * Champ de graine du module 2 (WEB-05, D-13) : la graine est visible, copiable et rejouable. Le texte tape n'est lu qu'a
   * la sortie du champ ou a Entree (evenement `change`), jamais a chaque frappe. `parseSeed` (moteur) n'accepte qu'un
   * entier decimal de 0 a SEED_MAX ; tout autre texte laisse la graine precedente en place, le champ y revient (la graine
   * active reste lisible), `aria-invalid="true"` et `est.seed.invalid` le disent, et la zone de statut l'annonce.
   * « Nouveau tirage » tire la graine ici, dans le gestionnaire de clic, avec `crypto.getRandomValues` : le moteur
   * (`web/src/core`) ne tire jamais de hasard, seule l'interface le fait (purity.test.ts).
   */
  import { SEED_MAX, parseSeed } from '../core/rng'
  import { announceEst, est, setEstSeed } from '../state/estimation.svelte'
  import { t } from '../state/locale.svelte'

  let text = $state(String(est.seed))
  let invalid = $state(false)

  // La graine active peut changer ailleurs (remise a zero du module) : le champ la suit.
  $effect(() => {
    text = String(est.seed)
  })

  function commit(event: Event): void {
    const input = event.currentTarget as HTMLInputElement
    const seed = parseSeed(input.value)
    if (seed === null) {
      // Le champ ne garde pas le texte refuse : la graine active (inchangee) redevient la valeur affichee.
      invalid = true
      text = String(est.seed)
      input.value = text
      announceEst(t('est.seed.invalid', { max: String(SEED_MAX) }))
      return
    }
    invalid = false
    setEstSeed(seed)
    text = String(seed)
    // « 0012 » est accepte comme 12 : le champ affiche la graine active, pas la saisie.
    input.value = text
    announceEst(t('est.seed.changed', { seed: String(seed) }))
  }

  function draw(): void {
    // Seul hasard non deterministe du module : un entier de 32 bits non signes, donc dans 0..SEED_MAX.
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!
    invalid = false
    setEstSeed(seed)
    text = String(seed)
    announceEst(t('est.seed.changed', { seed: String(seed) }))
  }
</script>

<div class="seed">
  <div class="line">
    <label class="label" for="est-seed">{t('est.seed.label')}</label>
    <input
      id="est-seed"
      type="text"
      inputmode="numeric"
      autocomplete="off"
      spellcheck="false"
      data-testid="est-seed"
      value={text}
      aria-invalid={invalid ? 'true' : 'false'}
      aria-describedby={invalid ? 'est-seed-hint est-seed-error' : 'est-seed-hint'}
      onchange={commit}
    />
    <button type="button" class="draw" data-testid="est-seed-new" onclick={draw}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="4" y="4" width="16" height="16" rx="3" />
        <circle cx="9" cy="9" r="1" fill="currentColor" />
        <circle cx="15" cy="15" r="1" fill="currentColor" />
        <circle cx="12" cy="12" r="1" fill="currentColor" />
      </svg>
      {t('est.seed.new')}
    </button>
  </div>
  <p id="est-seed-hint" class="hint">{t('est.seed.hint')}</p>
  {#if invalid}
    <p id="est-seed-error" class="error" data-testid="est-seed-error">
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
