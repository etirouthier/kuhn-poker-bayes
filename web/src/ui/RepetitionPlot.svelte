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
    repPoints,
    repRecords,
    repStale,
    repStats,
    repTruth,
    runRepetitions,
    setRepN,
    setRepParam,
  } from '../state/repetitions.svelte'
  import { UNIT_TICKS, linearScale, tickLabel } from './charts/scale'
  import { jitter } from './charts/jitter'
  import Marker from './charts/Marker.svelte'
  import Flt from './Flt.svelte'
  import FltInterval from './FltInterval.svelte'
  import Frac from './Frac.svelte'
  import { formatCount } from './format'
  import { withSubscripts } from './notation'

  const lang = $derived(locale.lang)
  const running = $derived(rep.status === 'running')
  const stats = $derived(repStats())
  const computed = $derived(repRecords().length)
  const stale = $derived(repStale())
  const sizesText = $derived(REPETITION_SIZES.map((n) => formatCount(n, lang)).join(', '))
  const METHODS = ['naive', 'em'] as const
  type Method = (typeof METHODS)[number]

  // ---- Geometrie du nuage de points (viewBox 360 x 288, marge gauche 48, marge basse 28) ----
  const LEFT = 48
  const RIGHT = 344
  const TOP = 22
  const BAND = 38
  const GROUP_GAP = 6
  const GROUP = 2 * BAND + GROUP_GAP
  const AXIS = TOP + 3 * GROUP - GROUP_GAP + 2
  /** Les points d'une bande tiennent dans les 24 premiers pixels ; la ligne moyenne / ecart-type est a 33 px du haut. */
  const POINT_TOP = 4
  const POINT_SPAN = 20
  const STAT_Y = 33
  const sx = linearScale([0, 1], [LEFT, RIGHT])

  const truth = $derived(repTruth(rep.param))
  const truthX = $derived(truth === null ? null : sx(truth.toNumber()))
  const truthAnchor = $derived(truthX === null ? 'middle' : truthX < LEFT + 24 ? 'start' : truthX > RIGHT - 24 ? 'end' : 'middle')
  const markOpacity = $derived(stale ? 0.3 : 0.6)
  const statOpacity = $derived(stale ? 0.3 : 1)

  type Band = {
    key: string
    size: number
    method: Method
    top: number
    points: { index: number; x: number; y: number }[]
    mean: number | null
    lo: number | null
    hi: number | null
    /** La barre de ± un ecart-type depasse 0 (ou 1) : elle est coupee a la borne et ce bout reste ouvert, sans butee. */
    loOpen: boolean
    hiOpen: boolean
  }
  /** Bandes du nuage : trois groupes (un par taille) de deux bandes, naif au-dessus, EM en dessous. */
  const bands = $derived.by((): Band[] => {
    const out: Band[] = []
    REPETITION_SIZES.forEach((size, g) => {
      METHODS.forEach((method, m) => {
        const top = TOP + g * GROUP + m * BAND
        const s = stats[size]![method]
        const low = s.mean === null || s.sd === null ? null : s.mean - s.sd
        const high = s.mean === null || s.sd === null ? null : s.mean + s.sd
        out.push({
          key: `${size}-${method}`,
          size,
          method,
          top,
          points: repPoints(size, method, rep.param).map((p) => ({ index: p.index, x: sx(p.value), y: top + POINT_TOP + jitter(p.index) * POINT_SPAN })),
          mean: s.mean === null ? null : sx(s.mean),
          // Barre de ± un ecart-type, coupee a [0, 1] ; rien sous deux estimations. Un bout coupe n'a pas de butee (IN-09) :
          // la barre n'est alors plus symetrique, et la note `est.rep.sd.clamped` le dit.
          lo: low === null ? null : sx(Math.max(0, low)),
          hi: high === null ? null : sx(Math.min(1, high)),
          loOpen: low !== null && low < 0,
          hiOpen: high !== null && high > 1,
        })
      })
    })
    return out
  })
  const anyClamped = $derived(bands.some((b) => b.loOpen || b.hiOpen))

  /** Etiquette d'un groupe, sur deux lignes (le nombre, puis le mot) pour tenir dans la marge de 48 px. */
  function groupLabel(size: number): [string, string] {
    const label = t('est.rep.size', { n: formatCount(size, lang) })
    const cut = label.lastIndexOf(' ')
    return cut < 0 ? [label, ''] : [label.slice(0, cut), label.slice(cut + 1)]
  }

  /** Repetitions sans donnee pour le parametre, par bande : un EM qui n'a pas abouti n'en fait pas partie (phrase a part). */
  const noDataLines = $derived(
    REPETITION_SIZES.flatMap((size) =>
      METHODS.map((method) => ({
        size,
        method,
        k: stats[size]![method].noData - (method === 'em' ? stats[size]!.emFailed : 0),
      })),
    ).filter((line) => line.k >= 1),
  )

  // ---- Lecture calculee : les nombres de la table aux tailles extremes, puis la vraie valeur ----
  const MARK = '⁣' // U+2063 : emplacement d'un nombre, remplace par son composant (Flt, ou Frac pour la vraie valeur)
  const READING_KEYS = ['nsd1', 'nsd3', 'nm1', 'nm3', 'esd1', 'esd3', 'em1', 'em3', 'true'] as const
  const readingParts = $derived(
    t('est.rep.reading', Object.fromEntries(READING_KEYS.map((k) => [k, `${MARK}${k}${MARK}`]))).split(/⁣(\w+)⁣/),
  )
  const reading = $derived.by((): Record<string, { value: number | null; count: number }> => {
    const a = stats[REPETITION_SIZES[0]]!
    const b = stats[REPETITION_SIZES[2]]!
    const of = (s: { sd: number | null; mean: number | null; count: number }, f: 'sd' | 'mean') => ({ value: s[f], count: s.count })
    return {
      nsd1: of(a.naive, 'sd'),
      nsd3: of(b.naive, 'sd'),
      nm1: of(a.naive, 'mean'),
      nm3: of(b.naive, 'mean'),
      esd1: of(a.em, 'sd'),
      esd3: of(b.em, 'sd'),
      em1: of(a.em, 'mean'),
      em3: of(b.em, 'mean'),
    }
  })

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
   * l'apprenant l'a deja deplace ailleurs. Un second clic pendant un calcul est ignore par le store. Un calcul qui echoue
   * est annonce par le store (est.rep.error) ; ici l'erreur est journalisee, jamais laissee en promesse rejetee, et le
   * focus revient quand meme sur « Repeter » (IN-07).
   */
  async function start(): Promise<void> {
    if (running) return
    const finished = runRepetitions().catch((error: unknown) => {
      console.error(error)
    })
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

        <div class="layout">
        <div class="left">
          <p class="visually-hidden" id="est-rep-alt">
            {t('est.rep.chart.alt', { param: symbolOf(rep.param as ParamId) })}{#if anyClamped}{' '}{t('est.rep.sd.clamped')}{/if}
          </p>
          <svg viewBox="0 0 360 288" role="img" aria-labelledby="est-rep-title est-rep-alt" data-testid="est-rep-plot">
            <rect x="0" y="0" width="360" height="288" rx="8" class="bg" />
            {#each UNIT_TICKS as v (v)}
              <line x1={sx(v)} x2={sx(v)} y1={TOP - 4} y2={AXIS} class="grid" />
              <text x={sx(v)} y={AXIS + 16} class="tick" text-anchor="middle">{tickLabel(v, lang)}</text>
            {/each}
            <line x1={LEFT} x2={RIGHT} y1={AXIS} y2={AXIS} class="axis" />

            {#each REPETITION_SIZES as size, g (size)}
              {@const label = groupLabel(size)}
              <text x={LEFT - 6} y={TOP + g * GROUP + 32} class="tick" text-anchor="end">{label[0]}</text>
              {#if label[1] !== ''}
                <text x={LEFT - 6} y={TOP + g * GROUP + 50} class="tick" text-anchor="end">{label[1]}</text>
              {/if}
            {/each}

            {#each bands as band (band.key)}
              <g data-testid="est-rep-points-{band.key}">
                {#each band.points as p (p.index)}
                  <Marker shape={band.method === 'naive' ? 'square' : 'disc'} x={p.x} y={p.y} opacity={markOpacity} />
                {/each}
              </g>
              <g data-testid="est-rep-stat-{band.key}">
                {#if band.mean !== null}
                  {#if band.lo !== null && band.hi !== null}
                    <g opacity={statOpacity} class="sd" data-lo-open={band.loOpen ? 'true' : 'false'} data-hi-open={band.hiOpen ? 'true' : 'false'}>
                      <line x1={band.lo} x2={band.hi} y1={band.top + STAT_Y} y2={band.top + STAT_Y} />
                      {#if !band.loOpen}
                        <line x1={band.lo} x2={band.lo} y1={band.top + STAT_Y - 3} y2={band.top + STAT_Y + 3} />
                      {/if}
                      {#if !band.hiOpen}
                        <line x1={band.hi} x2={band.hi} y1={band.top + STAT_Y - 3} y2={band.top + STAT_Y + 3} />
                      {/if}
                    </g>
                  {/if}
                  <Marker shape="triangle" x={band.mean} y={band.top + STAT_Y} opacity={statOpacity} />
                {/if}
              </g>
            {/each}

            {#if truthX !== null}
              <line x1={truthX} x2={truthX} y1={TOP - 6} y2={AXIS} class="truth" data-testid="est-rep-truth" />
              <text x={truthX + (truthAnchor === 'start' ? 4 : truthAnchor === 'end' ? -4 : 0)} y="14" class="mark" text-anchor={truthAnchor}>{t('est.rep.mark.true')}</text>
            {/if}
          </svg>

          <ul class="legend" data-testid="est-rep-legend">
            <li>
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><Marker shape="square" x={8} y={8} /></svg>
              {t('est.mark.naive')}
            </li>
            <li>
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><Marker shape="disc" x={8} y={8} /></svg>
              {t('est.mark.em')}
            </li>
            <li>
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><line x1="8" x2="8" y1="1" y2="15" class="truth" /></svg>
              {t('est.rep.mark.true')}
            </li>
            <li>
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><Marker shape="triangle" x={8} y={8} /></svg>
              {t('est.rep.mark.mean')}
            </li>
            <li>
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                <g class="sd"><line x1="2" x2="14" y1="8" y2="8" /><line x1="2" x2="2" y1="5" y2="11" /><line x1="14" x2="14" y1="5" y2="11" /></g>
              </svg>
              {t('est.rep.mark.sd')}
            </li>
          </ul>
          {#if anyClamped}
            <p class="plain" data-testid="est-rep-sd-clamped">{t('est.rep.sd.clamped')}</p>
          {/if}

          {#each noDataLines as line (`${line.size}-${line.method}`)}
            <p class="plain" data-testid="est-rep-nodata-{line.size}-{line.method}">
              <span class="who">{t('est.rep.size', { n: formatCount(line.size, lang) })}, {t(line.method === 'naive' ? 'est.mark.naive' : 'est.mark.em')}</span>
              {t('est.rep.nodata', { k: formatCount(line.k, lang) })}
            </p>
          {/each}
        </div>

        <div class="right">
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
              {t('est.rep.notconverged', {
                size: formatCount(size, lang),
                k: formatCount(z.notConverged, lang),
                n: formatCount(computed, lang),
                max: formatCount(EM_MAX_ITERATIONS, lang),
              })}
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
        </div>
        </div>

        <div class="reading" data-testid="est-rep-reading">
          <p>{#each readingParts as part, i}{#if i % 2 === 0}{part}{:else if part === 'true'}<span data-testid="est-rep-reading-true">{#if truth !== null}<Frac value={truth} />{/if}</span>{:else}{@render num(reading[part]!.value, reading[part]!.count, false, `est-rep-reading-${part}`)}{/if}{/each}</p>
          <p class="hint">{t('est.rep.hint')}</p>
        </div>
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
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    column-gap: var(--space-xl);
    row-gap: var(--space-md);
  }
  .left,
  .right {
    min-width: 0;
  }
  svg[data-testid='est-rep-plot'] {
    display: block;
    width: 100%;
    max-width: 560px;
    height: auto;
  }
  .bg {
    fill: var(--panel);
  }
  .grid {
    stroke: var(--border);
    stroke-width: 1;
  }
  .axis {
    stroke: var(--border-strong);
    stroke-width: 1;
  }
  .tick {
    fill: var(--text-muted);
    font-size: var(--size-label);
  }
  /* Ligne de la vraie valeur : 2 px, couleur de texte, jamais l'accent (l'accent marque la selection, pas une serie). */
  .truth {
    stroke: var(--text);
    stroke-width: 2;
  }
  .sd line {
    stroke: var(--text-muted);
    stroke-width: 2;
  }
  .mark {
    fill: var(--text);
    font-size: 14px;
    font-weight: 600;
    paint-order: stroke;
    stroke: var(--panel);
    stroke-width: 3px;
  }
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs) var(--space-md);
    margin: var(--space-sm) 0 0;
    padding: 0;
    list-style: none;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .legend li {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
  }
  .legend .truth,
  .legend .sd line {
    stroke-width: 2;
  }
  .who {
    font-weight: var(--weight-semibold);
  }
  .reading {
    margin-top: var(--space-lg);
  }
  .reading p {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-regular);
    line-height: var(--lh-body);
  }
  .reading .hint {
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
  /* A partir de 960 px : nuage de points a gauche, table a droite. */
  @media (min-width: 960px) {
    .layout {
      grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    }
  }
</style>
