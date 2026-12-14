<script lang="ts">
  /**
   * Sous-section #est-repetitions (EST-06, D-14) : l'apprenant choisit le nombre de repetitions et le parametre affiche,
   * puis lance le calcul. Rien n'est calcule avant le clic et rien n'est relance tout seul : changer J1, le J2 de
   * l'historique ou la graine rend les resultats perimes (bandeau, jamais d'effacement). Le calcul se fait par lots
   * interruptibles (state/repetitions.svelte.ts) ; la region des resultats porte `aria-busy` pendant ce temps, et la zone de
   * statut du module n'annonce que le debut, la fin et l'annulation. Un seul calcul a la fois : `est-rep-run` est
   * `aria-disabled` (jamais `disabled`, il garde le focus) pendant un calcul.
   * La table donne, pour chaque taille d'historique et chaque methode, les statistiques des repetitions qui ont une
   * estimation (effectif, moyenne, ecart-type, biais et son IC) ; tout nombre passe par `Flt`, `FltInterval` ou `Frac`.
   * Un EM qui n'a pas abouti n'est jamais presente comme « aucune donnee » : il a sa propre phrase. La non-convergence est
   * comptee sans alarme (D-15).
   */
  import { tick } from 'svelte'
  import { EM_MAX_ITERATIONS } from '../core/learn/estimate'
  import { REPETITIONS, REPETITION_SIZES } from '../core/learn/repetitions'
  import { PARAM_IDS, paramParts, type ParamId } from '../state/estimation.svelte'
  import { locale, t } from '../state/locale.svelte'
  import {
    cancelRepetitions,
    rep,
    repRecords,
    repStale,
    repStats,
    runRepetitions,
    setRepN,
    setRepParam,
  } from '../state/repetitions.svelte'
  import Flt from './Flt.svelte'
  import FltInterval from './FltInterval.svelte'
  import { formatCount } from './format'
  import { withSubscripts } from './notation'

  const lang = $derived(locale.lang)
  const running = $derived(rep.status === 'running')
  const stats = $derived(repStats())
  const computed = $derived(repRecords().length)
  const stale = $derived(repStale())
  const sizesText = $derived(REPETITION_SIZES.map((n) => formatCount(n, lang)).join(', '))
  const METHODS = ['naive', 'em'] as const

  const symbolOf = (id: ParamId): string => `${paramParts(id).kind === 'bet' ? 'θ' : 'φ'}${paramParts(id).card}`
  const describe = (id: ParamId): string => {
    const { kind, card } = paramParts(id)
    return t(kind === 'bet' ? 'est.param.bet' : 'est.param.call', { card: t(`card.${card}.name`) })
  }
  const isPhi = $derived(paramParts(rep.param as ParamId).kind === 'call')

  let runButton: HTMLButtonElement | undefined = $state()
  let cancelButton: HTMLButtonElement | undefined = $state()

  /**
   * Lance le calcul : le focus passe sur « Arreter » au lancement et revient sur « Repeter » a la fin, sauf si
   * l'apprenant l'a deja deplace ailleurs. Un second clic pendant un calcul est ignore par le store.
   */
  async function start(): Promise<void> {
    if (running) return
    const finished = runRepetitions()
    await tick()
    cancelButton?.focus()
    await finished
    await tick()
    const active = document.activeElement
    if (active === null || active === document.body || active === cancelButton) runButton?.focus()
  }

  const pickParam = (id: ParamId): void => setRepParam(id)
  const pickN = (n: number): void => setRepN(n)
</script>

<section id="est-repetitions" class="sub" aria-labelledby="est-rep-title">
  <h3 id="est-rep-title">{t('est.rep.title')}</h3>
  <p class="lead">{t('est.rep.lead')}</p>

  <div class="settings">
    <fieldset>
      <legend>{t('est.rep.n.group')}</legend>
      <div class="pills" role="radiogroup" aria-label={t('est.rep.n.group')}>
        {#each REPETITIONS as n (n)}
          <label class="pill" class:checked={rep.n === n}>
            <input type="radio" name="est-rep-n" value={n} checked={rep.n === n} data-testid="est-rep-n-{n}" onchange={() => pickN(n)} />
            <span>{t('est.rep.n.option', { n: formatCount(n, lang) })}</span>
          </label>
        {/each}
      </div>
    </fieldset>

    <fieldset>
      <legend>{t('est.rep.param.group')}</legend>
      <div class="pills" role="radiogroup" aria-label={t('est.rep.param.group')}>
        {#each PARAM_IDS as id (id)}
          <label class="pill" class:checked={rep.param === id}>
            <input
              type="radio"
              name="est-rep-param"
              value={id}
              checked={rep.param === id}
              data-testid="est-rep-param-{id}"
              onchange={() => pickParam(id)}
            />
            <span aria-hidden="true">{#each withSubscripts(`${paramParts(id).kind === 'bet' ? 'θ' : 'φ'}_${paramParts(id).card}`) as piece}{#if piece.sub}<sub>{piece.text}</sub>{:else}{piece.text}{/if}{/each}</span>
            <span class="visually-hidden">{symbolOf(id)}, {describe(id)}</span>
          </label>
        {/each}
      </div>
    </fieldset>
  </div>

  <p class="sizes">{t('est.rep.sizes', { sizes: sizesText })}</p>

  <div class="actions">
    <button type="button" class="primary" data-testid="est-rep-run" aria-disabled={running ? 'true' : undefined} bind:this={runButton} onclick={start}>
      {t('est.rep.run')}
    </button>
    {#if running}
      <button type="button" class="secondary" data-testid="est-rep-cancel" bind:this={cancelButton} onclick={cancelRepetitions}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
          <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
        {t('est.rep.cancel')}
      </button>
      <div class="progress">
        <progress data-testid="est-rep-progress" value={rep.done} max={rep.total} aria-labelledby="est-rep-progress-text"></progress>
        <span id="est-rep-progress-text">{t('est.rep.progress', { k: formatCount(rep.done, lang), n: formatCount(rep.total, lang) })}</span>
      </div>
    {/if}
  </div>

  {#if rep.status === 'empty'}
    <div class="empty" data-testid="est-rep-empty">
      <p class="empty-title">{t('est.rep.empty.title')}</p>
      <p>{t('est.rep.empty.body')}</p>
    </div>
  {:else}
    {#if stale}
      <p class="stale" data-testid="est-rep-stale">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2" />
          <path d="M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span>{t('est.rep.stale')}</span>
      </p>
    {/if}
    {#if rep.status === 'cancelled'}
      <p class="outcome" data-testid="est-rep-cancelled">{t('est.rep.cancelled', { k: formatCount(rep.done, lang), n: formatCount(rep.total, lang) })}</p>
    {/if}

    <div class="results" aria-busy={running ? 'true' : 'false'} data-testid="est-rep-results">
      {#if computed > 0}
        {#snippet num(value: number | null, count: number, signed: boolean, testid: string)}
          {#if value !== null}
            <Flt {value} {signed} {testid} />
          {:else if count === 0}
            <Flt value={null} {testid} />
          {:else}
            <span data-testid={testid}>{t('est.hist.na')}</span>
          {/if}
        {/snippet}

        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="scroll" role="region" tabindex="0" aria-labelledby="est-rep-title">
          <table data-testid="est-rep-table">
            <caption>{t('est.rep.table.caption', { param: symbolOf(rep.param as ParamId) })}</caption>
            <thead>
              <tr>
                <th scope="col" class="first">{t('est.rep.col.size')}</th>
                <th scope="col">{t('est.rep.col.method')}</th>
                <th scope="col">{t('est.rep.col.count')}</th>
                <th scope="col" class="rule">
                  <span class="col-name">{t('est.rep.col.mean')}</span>
                  <span class="badge float"><span aria-hidden="true">≈</span> {t('est.kind.float')}</span>
                </th>
                <th scope="col">
                  <span class="col-name">{t('est.rep.col.sd')}</span>
                  <span class="badge float"><span aria-hidden="true">≈</span> {t('est.kind.float')}</span>
                </th>
                <th scope="col">
                  <span class="col-name">{t('est.rep.col.bias')}</span>
                  <span class="badge float"><span aria-hidden="true">≈</span> {t('est.kind.float')}</span>
                </th>
                <th scope="col">
                  <span class="col-name">{t('est.rep.col.ci')}</span>
                  <span class="badge float"><span aria-hidden="true">≈</span> {t('est.kind.float')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {#each REPETITION_SIZES as size (size)}
                {#each METHODS as method (method)}
                  {@const s = stats[size]![method]}
                  {@const id = `${size}-${method}`}
                  <tr data-testid="est-rep-row-{id}">
                    <th scope="row" class="first">{formatCount(size, lang)}</th>
                    <td>{t(method === 'naive' ? 'est.mark.naive' : 'est.mark.em')}</td>
                    <td data-testid="est-rep-count-{id}">{formatCount(s.count, lang)}</td>
                    <td class="rule">{@render num(s.mean, s.count, false, `est-rep-mean-${id}`)}</td>
                    <td>{@render num(s.sd, s.count, false, `est-rep-sd-${id}`)}</td>
                    <td>{@render num(s.bias, s.count, true, `est-rep-bias-${id}`)}</td>
                    <td>
                      {#if s.biasCi !== null}
                        <FltInterval lo={s.biasCi.lo} hi={s.biasCi.hi} testid="est-rep-ci-{id}" />
                      {:else if s.degenerate}
                        <span data-testid="est-rep-ci-{id}">{t('mt.ci.degenerate')}</span>
                      {:else if s.count === 0}
                        <Flt value={null} testid="est-rep-ci-{id}" />
                      {:else}
                        <span data-testid="est-rep-ci-{id}">{t('est.hist.na')}</span>
                      {/if}
                    </td>
                  </tr>
                {/each}
              {/each}
            </tbody>
          </table>
        </div>
        <p class="note">{t('est.rep.ci.note')}</p>
        <p class="note">{t('est.kind.float.note')}</p>

        {#each REPETITION_SIZES as size (size)}
          {@const z = stats[size]!}
          {#if z.notConverged >= 1}
            <p class="plain" data-testid="est-rep-notconverged-{size}">
              {t('est.rep.notconverged', { k: formatCount(z.notConverged, lang), n: formatCount(computed, lang), max: formatCount(EM_MAX_ITERATIONS, lang) })}
            </p>
          {/if}
          {#if z.emFailed >= 1}
            <p class="plain" data-testid="est-rep-emfailed-{size}">
              {t('est.rep.emfailed', { n: formatCount(size, lang), k: formatCount(z.emFailed, lang) })}
            </p>
          {/if}
        {/each}
        {#if isPhi}
          <p class="plain" data-testid="est-rep-naive-phi">{t('est.rep.naive.phi')}</p>
        {/if}
      {/if}
    </div>
  {/if}
</section>

<style>
  .sub {
    margin-top: var(--space-xl);
    padding-top: var(--space-lg);
    border-top: 1px solid var(--border);
  }
  h3 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .lead {
    margin: 0 0 var(--space-md);
  }
  .settings {
    display: flex;
    flex-wrap: wrap;
    column-gap: var(--space-xl);
    row-gap: var(--space-md);
  }
  fieldset {
    min-width: 0;
    margin: 0 0 var(--space-md);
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
  .sizes {
    margin: 0 0 var(--space-md);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-md);
    margin-bottom: var(--space-md);
  }
  button {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: var(--space-sm);
    min-height: var(--touch-min);
    padding: 0 var(--space-lg);
    border-radius: var(--radius-card);
    font: inherit;
    font-weight: var(--weight-semibold);
    cursor: pointer;
  }
  .primary {
    border: 2px solid var(--accent);
    background: var(--accent);
    color: var(--surface);
  }
  .primary[aria-disabled='true'] {
    border-color: var(--border-strong);
    background: var(--panel);
    color: var(--text-muted);
    cursor: not-allowed;
  }
  .secondary {
    border: 2px solid var(--border-strong);
    background: var(--surface);
    color: var(--text);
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
  .empty {
    padding: var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  .empty p {
    margin: 0;
  }
  .empty-title {
    font-weight: var(--weight-semibold);
  }
  .stale {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    margin: 0 0 var(--space-md);
    padding: var(--space-sm) var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-card);
    background: var(--panel);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .stale svg {
    flex: none;
  }
  .outcome {
    margin: 0 0 var(--space-md);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .scroll {
    max-width: 100%;
    overflow-x: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  caption {
    padding: 0 0 var(--space-xs);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
    text-align: left;
  }
  th,
  td {
    padding: var(--space-sm);
    border-bottom: 1px solid var(--border);
    text-align: left;
    vertical-align: top;
  }
  thead th {
    background: var(--panel);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  tbody th {
    font-weight: var(--weight-semibold);
  }
  .first {
    position: sticky;
    left: 0;
    background: var(--surface);
  }
  thead .first {
    background: var(--panel);
  }
  /* Filet vertical de 2 px entre les colonnes de comptes et les colonnes flottantes. */
  .rule {
    border-left: 2px solid var(--border-strong);
  }
  .col-name {
    display: block;
  }
  .badge {
    display: inline-block;
    margin-top: var(--space-xs);
    padding: 0 var(--space-sm);
    border: 2px dotted var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    white-space: nowrap;
  }
  .note {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  /* Phrases sans alarme (D-15) : couleur de texte ordinaire, aucune icone d'avertissement. */
  .plain {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    color: var(--text);
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
    border: 0;
  }
  @media (min-width: 640px) {
    .sub {
      margin-top: var(--space-2xl);
    }
  }
</style>
