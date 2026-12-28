<script lang="ts">
  /**
   * « Devinez avant de voir » (WEB-09, D-16) : une question a choix multiple dont la bonne reponse est CALCULEE par le moteur
   * (`state/tour.svelte.ts`), jamais ecrite d'avance. Options natives dans l'ordre fixe de `TOUR_OPTIONS`, aucune pre-cochee ;
   * « Voir le calcul » reste `aria-disabled` tant qu'aucune option n'est cochee (et, au module 3, tant que les deux posteriors lus ne
   * sont pas calcules : le texte du calcul en cours le dit) ; apres le calcul, les options sont verrouillees,
   * chacune porte son texte (« Votre reponse », « Bonne reponse », avec une icone : jamais la couleur seule), puis la justification
   * rend les nombres exacts par `Frac` et les flottants calcules (log-vraisemblances du module 2) par `Flt`, avec leur « ≈ ». Ni score, ni serie, ni classement. Tout l'etat vient du store ; la reponse (`answer`)
   * est nulle tant que la devinette n'est pas verifiee.
   */
  import { TOUR_M3_HANDS, TOUR_OPTIONS } from '../core/tour/steps'
  import type { TourModule } from '../core/tour/steps'
  import type { MessageKey } from '../i18n/fr'
  import { locale, t } from '../state/locale.svelte'
  import {
    acceptedOptions,
    answerReady,
    checkGuess,
    chooseOption,
    guessVerdict,
    retryGuess,
    tourView,
    type TourAnswer,
  } from '../state/tour.svelte'
  import { formatCount, messageParts } from './format'
  import Flt from './Flt.svelte'
  import Frac from './Frac.svelte'

  type Props = {
    module: TourModule
    questionKey: MessageKey
    /** Parametres de la question, deja en texte (noms de cartes de la langue active). */
    questionParams: Record<string, string>
    answer: TourAnswer | null
  }
  let { module, questionKey, questionParams, answer }: Props = $props()

  const view = $derived(tourView[module])
  const options = $derived(TOUR_OPTIONS[module])
  const accepted = $derived(answer === null ? [] : acceptedOptions(answer))
  const verdict = $derived(guessVerdict(module))
  const picked = $derived(view.choice !== null)
  // Module 3 : le calcul n'est offert que quand les deux posteriors de la page sont calcules.
  const computable = $derived(answerReady(module))
  const ready = $derived(picked && computable)

  /** Texte de la justification : les parametres de nom de carte ou d'action traduits, les nombres laisses a `Frac`. */
  const slots = $derived(answer === null ? [] : [...Object.keys(answer.rationals), ...Object.keys(answer.floats ?? {})])
  const justification = $derived(
    answer === null
      ? []
      : messageParts(
          t(answer.key, {
            ...answer.params,
            ...Object.fromEntries(Object.entries(answer.refs).map(([name, key]) => [name, t(key)])),
          }),
          slots,
        ),
  )

  function onChange(event: Event & { currentTarget: HTMLInputElement }, id: string): void {
    // Une devinette verifiee est verrouillee : le radio revient sur la valeur du store.
    if (!chooseOption(module, id)) event.currentTarget.checked = view.choice === id
  }
</script>

<fieldset class="guess" data-testid="tour-guess-{module}" data-checked={view.checked}>
  <legend>{t('tour.guess.legend')}</legend>
  <p class="question">{t(questionKey, questionParams)}</p>

  <div class="options">
    {#each options as id (id)}
      {@const chosen = view.choice === id}
      {@const right = view.checked && accepted.includes(id)}
      <label class="option" class:chosen class:right>
        <input
          type="radio"
          name="tour-{module}-guess"
          value={id}
          checked={chosen}
          data-testid="tour-option-{module}-{id}"
          aria-disabled={view.checked ? 'true' : undefined}
          onclick={(e) => view.checked && e.preventDefault()}
          onchange={(e) => onChange(e, id)}
        />
        <span class="text">{t(`tour.${module}.o.${id}` as MessageKey)}</span>
        {#if view.checked && (chosen || right)}
          <span class="marks">
            {#if chosen}
              <span class="mark" data-testid="tour-yours-{module}-{id}">
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
                  {#if right}
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  {:else}
                    <path d="M6 6l12 12M18 6L6 18" />
                  {/if}
                </svg>
                {t('tour.guess.yours')}
              </span>
            {/if}
            {#if right}
              <span class="mark" data-testid="tour-right-{module}-{id}">
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                {t('tour.guess.right')}
              </span>
            {/if}
          </span>
        {/if}
      </label>
    {/each}
  </div>

  <!-- Une seule annonce : la phrase du verdict. Zone toujours presente (vide avant le calcul) pour que l'annonce soit lue. -->
  <p class="verdict" role="status" data-testid="tour-guess-result-{module}">
    {#if verdict !== null}{t(verdict === 'match' ? 'tour.guess.match' : 'tour.guess.miss')}{/if}
  </p>

  {#if answer !== null}
    <p class="answer" data-testid="tour-guess-answer-{module}">
      {#each justification as part, i (i)}
        {#if 'slot' in part}{#if answer.floats !== undefined && part.slot in answer.floats}<Flt value={answer.floats[part.slot]!} digits={2} kind="loglik" />{:else}<Frac value={answer.rationals[part.slot]!} />{/if}{:else}{part.text}{/if}
      {/each}
    </p>
  {/if}

  <div class="actions">
    {#if view.checked}
      <button type="button" class="ctl" data-testid="tour-retry-{module}" onclick={() => retryGuess(module)}>
        {t('tour.guess.retry')}
      </button>
    {:else}
      <button
        type="button"
        class="ctl"
        data-testid="tour-check-{module}"
        aria-disabled={ready ? undefined : 'true'}
        aria-describedby={ready ? undefined : `tour-pick-${module}`}
        onclick={() => checkGuess(module)}
      >
        {t('tour.guess.check')}
      </button>
      {#if !ready}
        <span class="hint" id="tour-pick-{module}">
          {picked ? t('live.busy', { k: formatCount(TOUR_M3_HANDS, locale.lang) }) : t('tour.guess.pick')}
        </span>
      {/if}
    {/if}
  </div>
</fieldset>

<style>
  .guess {
    margin: var(--space-md) 0 0;
    padding: 0;
    min-width: 0;
    border: 0;
  }
  legend {
    padding: 0;
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .question {
    margin: var(--space-xs) 0 var(--space-sm);
  }
  .options {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
  }
  .option {
    position: relative;
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs) var(--space-sm);
    min-height: var(--touch-min);
    padding: var(--space-xs) var(--space-md);
    border: 2px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--surface);
    cursor: pointer;
  }
  .option:hover {
    background: var(--panel);
  }
  /* Option cochee : trait de 2 px accent, fond doux et graisse (la couleur n'est jamais seule). */
  .option.chosen {
    border-color: var(--accent);
    background: var(--accent-soft);
    font-weight: var(--weight-semibold);
  }
  .option:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .option input {
    flex: none;
    width: 20px;
    height: 20px;
    margin: 0;
    accent-color: var(--accent);
  }
  .option input[aria-disabled='true'] {
    cursor: default;
  }
  .text {
    flex: 1 1 12rem;
    min-width: 0;
  }
  .marks {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs) var(--space-md);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    font-weight: var(--weight-semibold);
  }
  .mark {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
  }
  .mark svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .verdict {
    margin: var(--space-sm) 0 0;
    font-weight: var(--weight-semibold);
  }
  .verdict:empty {
    display: none;
  }
  .answer {
    margin: var(--space-xs) 0 0;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-sm);
    margin-top: var(--space-sm);
  }
  .ctl {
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
    text-align: center;
    cursor: pointer;
  }
  .ctl:hover {
    background: var(--panel);
  }
  .ctl[aria-disabled='true'] {
    border-style: dashed;
    background: var(--panel);
    color: var(--text-muted);
    cursor: default;
  }
  .hint {
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
</style>
