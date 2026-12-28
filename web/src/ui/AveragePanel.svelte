<script lang="ts">
  /**
   * Panneau de la moyenne sur de nombreux J1 (phase 5, LIVE-09, D-09 amende) : l'apprenant choisit la grandeur affichee, lance le calcul,
   * le suit et peut l'arreter. La moyenne ne se lance JAMAIS seule : le bouton `ag-avg-run` est `aria-disabled` (jamais `disabled`, il
   * garde le focus) tant qu'aucune main d'etape 2 n'est jouee et pendant un calcul, avec `agents.avg.need` pour dire pourquoi. Le calcul
   * se fait par lots (store `agents.svelte.ts`) : le panneau porte `aria-busy`, une `<progress>` determinee et le bouton d'arret recoit
   * le focus au lancement ; a la fin ou a l'arret le focus revient sur `ag-avg-run` (sauf si l'apprenant l'a deja deplace ailleurs).
   *
   * Le panneau ne lit que le store (`agents.avg`, `runAverage`, `cancelAverage`, `setAvgMetric`) : la moyenne ne depend pas du J1 de
   * l'apprenant et se montre avant comme apres « Reveler J1 ».
   */
  import { tick } from 'svelte'
  import { AVG_J1_COUNT, AVG_MAX_HANDS } from '../core/agents/constants'
  import { agents, averageReady, avgStale, cancelAverage, runAverage, setAvgMetric, type AvgMetric } from '../state/agents.svelte'
  import { live } from '../state/live.svelte'
  import { cumulativeGains } from '../state/liveplay.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount } from './format'

  const lang = $derived(locale.lang)
  const running = $derived(agents.avg.status === 'running')
  /** Mains d'etape 2 jouees par l'apprenant : sans aucune, il n'y a rien a moyenner. */
  const played = $derived(cumulativeGains().hands)
  const blocked = $derived(played === 0 || running)
  const hasResult = $derived(agents.avg.result !== null)
  const metric = $derived(agents.avg.metric)
  const setting = $derived(agents.avg.setting)
  /** Numero du J1 en cours (de 1) : les etapes sont jouees J1 par J1, `hands` etapes chacun. */
  const current = $derived.by(() => {
    const n = setting?.n ?? AVG_J1_COUNT
    const hands = Math.max(setting?.hands ?? 1, 1)
    return Math.min(Math.floor(agents.avg.done / hands) + 1, n)
  })

  const result = $derived(agents.avg.result)
  /**
   * Provenance, peremption et enonce du prior, lus TOUS dans `agents.avg.setting` (le reglage du calcul) : jamais le prior courant, qui
   * peut avoir change depuis. Une moyenne d'un autre reglage n'est jamais montree sans le dire (T-05-31), et jamais effacee ni recalculee.
   */
  const stale = $derived(avgStale())
  const staleHands = $derived(setting === null ? 0 : Math.max(played - setting.played, 0))
  const anyStale = $derived(stale.hands || stale.horizon || stale.prior || stale.position)

  const METRICS: readonly AvgMetric[] = ['gain', 'regret']

  let runButton: HTMLButtonElement | undefined = $state()
  let cancelButton: HTMLButtonElement | undefined = $state()

  /**
   * Lance le calcul : le focus passe sur « Arreter » au lancement et revient sur « Calculer » a la fin, sauf si l'apprenant l'a deja
   * deplace ailleurs. Un lancement refuse (aucune main, calcul deja en cours) ne change rien.
   */
  async function start(): Promise<void> {
    if (blocked) return
    if (!runAverage()) return
    await tick()
    cancelButton?.focus()
    await averageReady()
    await tick()
    const active = document.activeElement
    if (active === null || active === document.body || active === cancelButton) runButton?.focus()
  }

  /** Arrete le calcul : les resultats partiels restent affiches, le bouton d'arret disparait, le focus revient sur « Calculer ». */
  async function stop(): Promise<void> {
    cancelAverage()
    await tick()
    runButton?.focus()
  }
</script>

<div class="panel" data-testid="ag-avg-panel" aria-busy={running ? 'true' : undefined}>
  <p class="lead" data-testid="ag-avg-lead">
    {t('agents.avg.lead', {
      n: formatCount(AVG_J1_COUNT, lang),
      obs: formatCount(live.position, lang),
      play: formatCount(Math.min(played, AVG_MAX_HANDS), lang),
    })}
  </p>

  <fieldset class="metric">
    <legend>{t('agents.avg.metric.group')}</legend>
    <div class="pills" role="radiogroup" aria-label={t('agents.avg.metric.group')}>
      {#each METRICS as m (m)}
        <label class="pill" class:checked={metric === m}>
          <input type="radio" name="ag-avg-metric" value={m} checked={metric === m} data-testid="ag-avg-metric-{m}" onchange={() => setAvgMetric(m)} />
          <span>{t(`agents.avg.metric.${m}`)}</span>
        </label>
      {/each}
    </div>
  </fieldset>

  <div class="actions">
    <button
      type="button"
      class="neutral"
      data-testid="ag-avg-run"
      aria-disabled={blocked ? 'true' : undefined}
      aria-describedby={played === 0 ? 'ag-avg-need' : undefined}
      bind:this={runButton}
      onclick={start}
    >
      {hasResult ? t('agents.avg.rerun') : t('agents.avg.run', { n: formatCount(AVG_J1_COUNT, lang) })}
    </button>
    {#if running}
      <button type="button" class="neutral" data-testid="ag-avg-cancel" bind:this={cancelButton} onclick={stop}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
          <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
        {t('est.rep.cancel')}
      </button>
      <div class="progress">
        <progress data-testid="ag-avg-progress" value={agents.avg.done} max={agents.avg.total} aria-labelledby="ag-avg-progress-text"></progress>
        <span id="ag-avg-progress-text">
          {t('agents.avg.running', { k: formatCount(current, lang), n: formatCount(setting?.n ?? AVG_J1_COUNT, lang) })}
        </span>
      </div>
    {/if}
  </div>

  {#if played === 0}
    <p class="need" id="ag-avg-need" data-testid="ag-avg-need">{t('agents.avg.need')}</p>
  {/if}

  {#if agents.avg.status === 'done'}
    <p class="outcome" data-testid="ag-avg-done" role="status">{t('agents.avg.done', { n: formatCount(result?.j1Done ?? 0, lang) })}</p>
  {/if}
  {#if agents.avg.status === 'stopped'}
    <!-- Arret : les J1 termines seulement, etiquetes comme partiels (A-10) ; sous un J1, aucune courbe n'est tracee. -->
    <p class="outcome" data-testid="ag-avg-stopped" role="status">
      {t('agents.avg.stopped', { k: formatCount(result?.j1Done ?? 0, lang), n: formatCount(setting?.n ?? AVG_J1_COUNT, lang) })}
    </p>
  {/if}
  {#if agents.avg.error !== null}
    <p class="outcome" data-testid="ag-avg-error" role="status">{t('agents.err.avg')}</p>
  {/if}

  {#if setting !== null}
    {#if result !== null}
      <p class="at" data-testid="ag-avg-at">
        {t('agents.avg.at', {
          n: formatCount(result.j1Done, lang),
          k: formatCount(setting.hands, lang),
          prior: t(`live.prior.${setting.prior}`),
          h: formatCount(setting.horizon, lang),
        })}
      </p>
    {/if}
    <p class="prior" data-testid="ag-avg-prior" data-prior={setting.prior}>
      {setting.prior === 'spec' ? t('agents.avg.prior.spec') : t('agents.avg.prior.other')}
    </p>
    {#if agents.avg.capped}
      <p class="capped" data-testid="ag-avg-capped">
        {t('agents.avg.capped', { m: formatCount(AVG_MAX_HANDS, lang), n: formatCount(setting.played, lang) })}
      </p>
    {/if}
  {/if}

  {#if anyStale}
    <!-- Une information, pas une alerte : icone et texte neutres sur `--panel`, une phrase par drapeau, les courbes restent affichees. -->
    <div class="stale" data-testid="ag-avg-stale">
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2" />
        <path d="M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <div>
        {#if stale.hands}<p>{t('agents.avg.stale.hands', { k: formatCount(staleHands, lang) })}</p>{/if}
        {#if stale.horizon}<p>{t('agents.avg.stale.horizon')}</p>{/if}
        {#if stale.prior || stale.position}<p>{t('agents.avg.stale.start')}</p>{/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .panel {
    margin-bottom: var(--space-md);
  }
  .lead {
    margin: 0 0 var(--space-md);
  }
  .metric {
    margin: 0 0 var(--space-md);
    padding: 0;
    border: 0;
    min-width: 0;
  }
  legend {
    padding: 0;
    margin-bottom: var(--space-sm);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .pills {
    display: flex;
    flex-wrap: wrap;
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
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-md);
    margin-bottom: var(--space-md);
  }
  /* Aucun bouton d'agent n'est primaire : fond `--surface`, bordure 2 px `--border-strong`. */
  button {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: var(--space-sm);
    min-height: var(--touch-min);
    padding: 0 var(--space-lg);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-card);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-weight: var(--weight-semibold);
    cursor: pointer;
  }
  button[aria-disabled='true'] {
    background: var(--panel);
    color: var(--text-muted);
    cursor: not-allowed;
  }
  button:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .progress {
    display: flex;
    flex: 1 1 200px;
    flex-direction: column;
    gap: var(--space-xs);
    min-width: 160px;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  progress {
    width: 100%;
    height: 8px;
    border: 0;
    border-radius: 4px;
    overflow: hidden;
    accent-color: var(--accent);
    background: var(--panel);
  }
  .need,
  .outcome,
  .at,
  .prior,
  .capped {
    margin: 0 0 var(--space-md);
  }
  .prior,
  .capped {
    color: var(--text-muted);
  }
  .stale {
    display: flex;
    align-items: flex-start;
    gap: var(--space-sm);
    margin: 0 0 var(--space-md);
    padding: var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  .stale svg {
    flex: none;
    margin-top: 2px;
  }
  .stale p {
    margin: 0;
  }
  .stale p + p {
    margin-top: var(--space-xs);
  }
</style>
