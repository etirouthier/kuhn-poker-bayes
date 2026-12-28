<script lang="ts">
  /**
   * Encart de visite guidee d'un module (WEB-09, D-15). Un `<section>` repliable en tete du module : ni modale, ni calque, ni
   * trappe de focus ; le bac a sable reste utilisable en dessous. L'etape affichee met en evidence un element reel de la page
   * (`data-tour-target="true"`, pose et retire ici, jamais un element insere a cote). Echap replie la visite et rend le focus a la
   * bascule ; aucune autre touche n'est capturee ; le focus reste sur le bouton clique a chaque changement d'etape.
   * Tout l'etat vient de `state/tour.svelte.ts` ; les textes viennent de `t()` (la visite survit a la bascule de langue).
   */
  import { onMount, tick } from 'svelte'
  import { targetId } from '../core/tour/steps'
  import type { TourModule } from '../core/tour/steps'
  import type { MessageKey } from '../i18n/fr'
  import { t } from '../state/locale.svelte'
  import { scenario } from '../state/scenario.svelte'
  import {
    closeTour,
    currentStep,
    dropStaleGuess,
    enterStep,
    finishTour,
    hasSavedSetting,
    markSeen,
    nextStep,
    prepareChanges,
    prevStep,
    questionNumbers,
    questionRefs,
    restoreTour,
    stepKey,
    stepsOf,
    toggleTour,
    tourLocked,
    tourStatus,
    tourView,
  } from '../state/tour.svelte'
  import GuessQuestion from './GuessQuestion.svelte'

  let { module }: { module: TourModule } = $props()

  const view = $derived(tourView[module])
  const steps = $derived(stepsOf(module))
  const step = $derived(currentStep(module))
  const isFirst = $derived(view.step === 0)
  const isLast = $derived(view.step === steps.length - 1)
  const target = $derived(targetId(step.target))
  const locked = $derived(tourLocked(module))
  /** L'etape qui regle la page annonce la liste des changements avant (D-18) ; une partie en cours ne regle rien. */
  // Module 2 sans donne a carte cachee : rien n'est regle, donc rien n'est annonce (la liste des changements est vide).
  const announcesPrep = $derived(step.prepares && !locked && prepareChanges(module) !== '')
  // Les noms de cartes de la question : ceux de la reponse calculee quand elle existe (la question ne change pas sous les yeux
  // de l'apprenant), sinon ceux de la page.
  const questionParams = $derived({
    ...Object.fromEntries(Object.entries(view.answer?.refs ?? questionRefs(module)).map(([name, key]) => [name, t(key)])),
    // Nombres de la question (module 3 : la main visee et le niveau des intervalles), formates dans la langue du lecteur.
    ...questionNumbers(module),
  })

  let toggleButton: HTMLButtonElement | undefined = $state()

  async function focusToggle(): Promise<void> {
    await tick()
    toggleButton?.focus()
  }

  function onToggle(): void {
    toggleTour(module)
  }

  function onNext(): void {
    if (isLast) {
      finishTour(module)
      void focusToggle()
    } else nextStep(module)
  }

  function onPrev(): void {
    prevStep(module)
  }

  /** Echap dans l'encart replie la visite et rend le focus a la bascule ; toute autre touche reste a la page. */
  function onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !view.open) return
    event.preventDefault()
    closeTour(module)
    void focusToggle()
  }

  // Une reponse calculee n'est gardee que tant que la page montre le meme calcul : sinon elle est retiree (le choix reste).
  $effect(() => {
    dropStaleGuess(module)
  })

  // Premiere venue : la visite s'ouvre sur l'etape qui prepare la page (le navigateur seulement ; le rendu serveur ne regle rien).
  onMount(() => {
    enterStep(module)
  })

  // La visite ouverte est notee comme vue (une seule ecriture d'un booleen, gardee dans le store).
  $effect(() => {
    if (view.open) markSeen(module)
  })

  // Surbrillance de l'element reel de l'etape : un seul element a la fois, retire au changement d'etape, au repli, a la fin et a la
  // destruction. Les valeurs du scenario sont lues pour relancer la recherche quand la cible apparait (l'esperance d'un coup
  // n'est rendue que si le calcul est possible).
  //
  // « Aller a » ne se rend que si la cible est dans la page (IN-B01) : un lien mort ne dit pas pourquoi il ne mene nulle part. Le rendu
  // serveur le garde (rien ne se mesure sans page) ; dans le navigateur, la presence est relue a chaque calcul et, quand la page
  // gagne ou perd la cible (un calcul qui se termine, un reglage impossible), par un observateur du DOM limite a une relecture toutes les 100 ms.
  let targetPresent = $state(true)
  let domTick = $state(0)
  $effect(() => {
    if (!view.open) return
    const doc = document
    let timer: ReturnType<typeof setTimeout> | null = null
    const observer = new MutationObserver(() => {
      if (timer !== null) return
      timer = setTimeout(() => {
        timer = null
        if ((doc.getElementById(target) !== null) !== targetPresent) domTick += 1
      }, 100)
    })
    observer.observe(doc.body, { childList: true, subtree: true })
    return () => {
      observer.disconnect()
      if (timer !== null) clearTimeout(timer)
    }
  })
  $effect(() => {
    if (!view.open) return
    void [scenario.c2, scenario.a1, scenario.profile, scenario.alphaK, domTick]
    const doc = document
    for (const stale of doc.querySelectorAll('[data-tour-target]')) stale.removeAttribute('data-tour-target')
    const element = doc.getElementById(target)
    element?.setAttribute('data-tour-target', 'true')
    targetPresent = element !== null
    return () => element?.removeAttribute('data-tour-target')
  })
</script>

<!-- Echap est ecoute sur l'encart seulement (le clavier des boutons enfants remonte ici) : la section n'est pas un controle. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
  class="tour"
  aria-labelledby="tour-title-{module}"
  data-testid="tour-{module}"
  data-open={view.open}
  data-step={step.id}
  onkeydown={onKeydown}
>
  <div class="head">
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" class="compass">
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" />
    </svg>
    <h3 id="tour-title-{module}">{t('tour.title', { module: t(`tour.${module}.name`) })}</h3>
    {#if view.open}
      <span class="count" data-testid="tour-step-{module}">{t('tour.step', { k: String(view.step + 1), n: String(steps.length) })}</span>
    {/if}
    <button
      type="button"
      class="ctl toggle"
      data-testid="tour-toggle-{module}"
      aria-expanded={view.open}
      aria-controls="tour-body-{module}"
      bind:this={toggleButton}
      onclick={onToggle}
    >
      {t(view.open ? 'tour.toggle.hide' : 'tour.toggle.show')}
    </button>
  </div>

  <div id="tour-body-{module}" class="body" hidden={!view.open}>
    {#if view.open}
      {#if locked}
        <p class="locked" data-testid="tour-locked-top-{module}">{t('tour.locked')}</p>
      {/if}
      {#if announcesPrep}
        <p class="prep" data-testid="tour-prep-notice-{module}">{t('tour.prep.notice', { changes: prepareChanges(module) })}</p>
      {/if}
      <h4 data-testid="tour-step-title-{module}">{t(stepKey(module, step, 'title'))}</h4>
      {#if !step.question}
        <p class="text" data-testid="tour-text-{module}">{t(stepKey(module, step, 'text'))}</p>
      {:else if locked}
        <p class="text" data-testid="tour-locked-{module}">{t('tour.guess.locked')}</p>
      {:else}
        <GuessQuestion {module} questionKey={`tour.${module}.q` as MessageKey} {questionParams} answer={view.answer} />
      {/if}

      {#if targetPresent}
        <a class="ctl goto" href="#{target}" data-testid="tour-goto-{module}">
          {t('tour.goto', { target: t(stepKey(module, step, 'target')) })}
        </a>
      {/if}

      <div class="nav">
        <button
          type="button"
          class="ctl"
          data-testid="tour-prev-{module}"
          aria-disabled={isFirst ? 'true' : undefined}
          onclick={onPrev}
        >
          {t('tour.prev')}
        </button>
        <button type="button" class="ctl primary" data-testid="tour-next-{module}" onclick={onNext}>
          {t(isLast ? 'tour.finish' : 'tour.next')}
        </button>
        {#if hasSavedSetting(module)}
          <button type="button" class="ctl" data-testid="tour-restore-{module}" onclick={() => restoreTour(module)}>
            {t('tour.prep.restore')}
          </button>
        {/if}
      </div>
    {/if}
  </div>

  <p class="visually-hidden" role="status" data-testid="tour-status-{module}">{tourStatus[module]}</p>

  {#if view.open}
    <p class="privacy">{t('tour.privacy')}</p>
  {/if}
</section>

<style>
  .tour {
    box-sizing: border-box;
    margin: 0 0 var(--space-lg);
    padding: var(--space-md);
    background: var(--surface);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-card);
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-sm);
  }
  .compass {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  h3 {
    margin: 0;
    min-width: 0;
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .count {
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .toggle {
    margin-left: auto;
  }
  h4 {
    margin: var(--space-md) 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .text,
  .locked {
    margin: 0 0 var(--space-sm);
  }
  .prep {
    margin: var(--space-md) 0 0;
    padding: var(--space-sm) var(--space-md);
    background: var(--panel);
    border: 1px dashed var(--border-strong);
    border-radius: var(--radius-card);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .nav {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-sm);
    margin-top: var(--space-md);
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
  .ctl.primary {
    border-color: var(--accent);
    background: var(--accent-soft);
    font-weight: var(--weight-semibold);
  }
  .ctl[aria-disabled='true'] {
    border-style: dashed;
    background: var(--panel);
    color: var(--text-muted);
    cursor: default;
  }
  .goto {
    margin-top: var(--space-xs);
    border-color: transparent;
    background: transparent;
    color: var(--accent);
    text-decoration: underline;
    justify-content: flex-start;
  }
  .privacy {
    margin: var(--space-md) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  /* Surbrillance de l'element reel de l'etape (WEB-09, D-15) : la marge de 16 px de la page absorbe decalage 4 px + trait 3 px a 390 px. */
  :global([data-tour-target='true']) {
    outline: 3px dashed var(--accent);
    outline-offset: 4px;
  }
  /* Les ancres de la visite ne passent pas sous le bandeau collant (60 px + 16 px). */
  :global([data-tour]) {
    scroll-margin-top: 76px;
  }
</style>
