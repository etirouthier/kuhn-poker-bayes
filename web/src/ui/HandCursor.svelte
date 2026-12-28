<script lang="ts">
  /**
   * Curseur de main des agents (phase 5, LIVE-08) : un curseur natif (champ de type range) de 0 au nombre de mains que tous les agents
   * ont calculees, 44 px, sans lecture automatique. Les trois instances (`ag-scrub-why`, `ag-scrub-gain`, `ag-scrub-avg`, plans
   * 05-14, 05-11 et 05-12) lisent et ecrivent le MEME etat du store (`shownHand`, `setCursor`) : en deplacer une deplace les
   * autres. Modele : le curseur `lv-gain-scrub` de `LiveGainCurve.svelte`.
   *
   * La plage s'arrete aux mains calculees (`agents.computed`) : un agent en retard ne laisse pas choisir une main qu'il n'a pas
   * jouee. Le curseur de la moyenne (`ag-scrub-avg`) passe `max` : la moyenne a son propre nombre de mains (`result.hands`, plafonne a
   * 200), independant de l'avance des agents (un rejeu du VOI remet `agents.computed` a 0 sans toucher la moyenne), et la plage
   * est celle de la table qu'il commande. Le zero n'est pas une main : la butee gauche choisit la main 1 (le store n'accepte que 1..n) et le curseur y est
   * ramene. Le curseur n'est monte qu'apres « Reveler J1 » (par `Agents.svelte`) : il n'ecrit ni ne montre aucune donnee d'agent.
   */
  import { agents, setCursor, shownHand } from '../state/agents.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount } from './format'

  let { testid, max = undefined }: { testid: 'ag-scrub-why' | 'ag-scrub-gain' | 'ag-scrub-avg'; max?: number } = $props()

  const lang = $derived(locale.lang)
  /** La borne droite : les mains calculees par tous les agents encore actifs, ou le nombre de mains de la moyenne (`max`). */
  const total = $derived(max ?? agents.computed)
  /** Main montree, ramenee dans la plage (un agent peut avoir une main d'avance sur les autres) ; la main 1 au moins quand il y en a. */
  const at = $derived(Math.min(Math.max(shownHand(), total > 0 ? 1 : 0), total))
  const atText = $derived(total === 0 ? t('agents.cursor.none') : t('agents.cursor.at', { k: formatCount(at, lang), n: formatCount(total, lang) }))

  function onScrub(event: Event & { currentTarget: HTMLInputElement }): void {
    const picked = Math.max(1, Math.min(Number(event.currentTarget.value), total))
    // La butee gauche (0) revient sur la main 1 : le champ ne doit pas rester sur une position que le store refuse.
    event.currentTarget.value = String(picked)
    setCursor(picked)
  }
</script>

<div class="scrub">
  <input
    type="range"
    min="0"
    max={total}
    step="1"
    value={at}
    aria-label={t('agents.cursor.label')}
    aria-valuetext={atText}
    data-testid={testid}
    oninput={onScrub}
  />
  <p class="at" data-testid={`${testid}-at`}>{atText}</p>
</div>

<style>
  .scrub {
    margin: 0 0 var(--space-md);
  }
  .scrub input {
    box-sizing: border-box;
    display: block;
    width: 100%;
    min-height: var(--touch-min);
    margin: 0;
    accent-color: var(--accent);
  }
  .at {
    margin: var(--space-xs) 0 0;
    font-weight: var(--weight-semibold);
  }
</style>
