<script lang="ts">
  /**
   * Section #agents (phase 5, D-04) : les cinq agents d'apprentissage qui jouent J2 sur les memes donnes que l'apprenant.
   * La section porte ses trois sous-sections (#agents-why, #agents-gain, #agents-moyenne), les cinq regles dans l'ordre fixe
   * (jamais trie par gain ni par regret) et l'etat vide. Avant « Reveler J1 » (un seul indicateur, `live.revealed`, D-06 amende),
   * la section ne montre ni choix, ni valeur, ni gain d'agent, ni curseur de main : seulement les regles, les reglages et le
   * nombre de mains que les agents ont jouees (`agents.hidden.*`). `agentRecords` ne rend rien avant la revelation et ce composant
   * ne lit les donnees d'un agent que par lui (jamais `.nash`, ni la CPD de J1). Apres la revelation, chaque
   * carte montre la main, l'action jouee et le gain de la main choisie par le curseur partage (D-02, D-05), ou son arret sur une
   * erreur sans masquer les quatre autres ; `agents.lag` dit que les agents rattrapent les mains jouees.
   */
  import { AGENT_IDS } from '../core/agents/constants'
  import { agentRecords, agents, agentsStatus, exploreCount, learnerRegretSeries, shownHand } from '../state/agents.svelte'
  import { live } from '../state/live.svelte'
  import { cumulativeGains, gainSeries } from '../state/liveplay.svelte'
  import { locale, t } from '../state/locale.svelte'
  import AgentCard from './AgentCard.svelte'
  import AgentCurve from './AgentCurve.svelte'
  import AgentTable from './AgentTable.svelte'
  import AverageBand from './AverageBand.svelte'
  import AverageLegend from './AverageLegend.svelte'
  import AveragePanel from './AveragePanel.svelte'
  import AverageTable from './AverageTable.svelte'
  import { averageDomain } from './charts/averageBand'
  import { formatCount } from './format'
  import HandCursor from './HandCursor.svelte'
  import OracleNumber from './OracleNumber.svelte'
  import RevealPanel from './RevealPanel.svelte'
  import SeriesToggles from './SeriesToggles.svelte'

  const lang = $derived(locale.lang)
  /** Mains terminees a l'etape 2 (store en lecture seule). */
  const played = $derived(cumulativeGains().hands)
  /** Aucune main jouee : l'etat vide partage `agents.empty.*` (une seule fois, en tete de #agents-why). */
  const empty = $derived(played === 0)
  /** Vrai apres « Reveler J1 » : seul moment ou un choix, une valeur ou un gain d'agent peut etre rendu. */
  const revealed = $derived(live.revealed)
  /** Main montree : celle du curseur partage, sinon la derniere calculee. */
  const shown = $derived(shownHand())
  /** Decisions des agents a la main montree ; `null` avant la revelation (acces garde du store) ou sans main calculee. */
  const rows = $derived(agentRecords(shown))
  /** Les agents n'ont pas fini de jouer les mains terminees (un nombre de mains : il ne depend d'aucune carte cachee). */
  const lagging = $derived(played > agents.computed)
  /**
   * Bandeau plug-in contre bayesien (D-14) : les deux actions jouees a la main montree, lues dans les decisions des agents (le moteur a
   * deja applique la regle d'egalite commune : un desaccord est une vraie difference d'action). Absent tant qu'un des deux gloutons
   * n'a pas joue cette main (retard ou arret).
   */
  const plug = $derived(rows?.plugin?.played ?? null)
  const bayes = $derived(rows?.bayes?.played ?? null)
  /**
   * L'agent VOI rejoue ou rattrape : la file tourne et n'a pas fini les mains terminees. Seuls des comptes de mains (ceux de `agents.lag`,
   * deja visibles avant la revelation) : aucune decision d'agent. Apres un changement d'horizon, seul l'agent VOI est en retard, donc
   * `agents.computed` est sa progression ; a une main nouvelle, tous les agents calculent et le VOI, le plus lourd, le dit aussi.
   */
  const replay = $derived(agents.busy && agents.computed < played ? { done: agents.computed, total: played } : null)
  /** Votre regret cumule a la main du curseur (plan 05-11) : `learnerRegretSeries` rend `null` avant la revelation, donc rien n'est rendu. */
  const youRegret = $derived(learnerRegretSeries()?.[shown - 1])
  /**
   * Echelle verticale COMMUNE aux cinq petits multiples de la moyenne (la comparaison est le but) : le zero, la moyenne et les deux bandes
   * des cinq agents, et la courbe de l'apprenant quand elle est visible (en regret, `learnerRegretSeries` rend `null` avant la revelation).
   */
  const avgDomain = $derived.by((): [number, number] | null => {
    const r = agents.avg.result
    if (r === null) return null
    const series = agents.avg.metric === 'gain' ? gainSeries().you : learnerRegretSeries()
    return averageDomain(r, agents.avg.metric, series === null ? null : series.slice(0, r.hands))
  })
  /** Le regret de l'apprenant dans la moyenne est masque avant la revelation : un texte sous le premier graphique le dit. */
  const avgMasked = $derived(agents.avg.metric === 'regret' && !revealed)
</script>

<section id="agents" aria-labelledby="agents-title">
  <h2 id="agents-title">{t('agents.title')}</h2>
  <p class="lead">{t('agents.lead')}</p>
  <p class="after">{t('agents.after', { k: formatCount(played + 1, lang) })}</p>
  <nav aria-label={t('agents.nav.aria')}>
    <a href="#agents-why">{t('agents.nav.why')}</a>
    <a href="#agents-gain">{t('agents.nav.gain')}</a>
    <a href="#agents-moyenne">{t('agents.nav.avg')}</a>
  </nav>

  <section id="agents-why" class="sub" aria-labelledby="agents-why-title" data-testid="ag-why">
    <h3 id="agents-why-title">{t('agents.nav.why')}</h3>
    {#if empty}
      <div class="empty" data-testid="ag-empty">
        <h4>{t('agents.empty.title')}</h4>
        <p>{t('agents.empty.body')}</p>
      </div>
    {:else}
      {#if revealed && agents.computed >= 1}
        <HandCursor testid="ag-scrub-why" />
      {/if}
      {#if plug !== null && bayes !== null}
        <p class="diff" data-testid="ag-diff" data-diff={plug === bayes ? 'same' : 'differ'}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.01" /></svg>
          <span>
            {#if plug === bayes}{t('agents.diff.same')}{:else}{t('agents.diff.banner', { a1: t(`action.${plug}`), a2: t(`action.${bayes}`) })}{/if}
          </span>
        </p>
      {/if}
      {#if lagging}
        <p class="lag" data-testid="ag-lag">{t('agents.lag', { k: formatCount(agents.computed, lang), n: formatCount(played, lang) })}</p>
      {/if}
      {#if !revealed}
        <div class="masked" data-testid="ag-hidden">
          <h4>{t('agents.hidden.title')}</h4>
          <p>{t('agents.hidden.body', { n: formatCount(agents.computed, lang) })}</p>
        </div>
      {/if}
    {/if}
    <div class="cards">
      {#each AGENT_IDS as agent (agent)}
        <!-- Un agent arrete sur une erreur le dit dans sa carte, apres la revelation seulement : son arret depend de ce qu'il a observe. -->
        {@const failed = agents.errors[agent]}
        <AgentCard
          {agent}
          horizon={agents.horizon}
          record={rows?.[agent] ?? null}
          error={revealed && failed !== undefined ? failed : null}
          exploreCount={exploreCount(agent, shown)}
          busy={agent === 'voi' ? replay : null}
        />
      {/each}
    </div>
    {#if rows !== null}
      <!-- La definition du coup d'exploration, une seule fois pour les cinq cartes (LIVE-07). -->
      <p class="def" data-testid="ag-explore-def">{t('agents.explore.def')}</p>
    {/if}
  </section>

  <section id="agents-gain" class="sub" aria-labelledby="agents-gain-title" data-testid="ag-gain">
    <h3 id="agents-gain-title">{t('agents.gain.title')}</h3>
    <div class="reveal" data-testid="ag-reveal">
      {#if !revealed}
        <p class="hint">{t('agents.reveal.hint')}</p>
      {/if}
      <RevealPanel testid="lv-reveal-agents" />
    </div>
    {#if revealed}
      <p class="lead" data-testid="ag-gain-lead">{t('agents.gain.lead')}</p>
      {#if agents.computed >= 1}
        <HandCursor testid="ag-scrub-gain" />
        <SeriesToggles />
        <div class="gain-layout">
          <div class="gain-left" data-testid="ag-gain-left">
            <AgentCurve metric="gain" />
            <AgentCurve metric="regret" />
          </div>
          <div class="gain-right">
            <!-- Votre regret a la main du curseur : une valeur focale annoncee poliment, jamais coloree. -->
            <div class="focal" role="status" aria-live="polite" data-testid="ag-regret-you">
              <span class="focal-label">{t('agents.regret.you')}</span>
              {#if youRegret !== undefined}
                <span class="focal-value"><OracleNumber value={youRegret} testid="ag-regret-you-value" /></span>
              {/if}
            </div>
            <AgentTable />
          </div>
        </div>
      {:else}
        <p class="none" data-testid="ag-gain-none">{t('agents.cursor.none')}</p>
      {/if}
    {/if}
  </section>

  <section id="agents-moyenne" class="sub" aria-labelledby="agents-avg-title" data-testid="ag-avg">
    <h3 id="agents-avg-title">{t('agents.avg.title')}</h3>
    <!-- La moyenne ne depend pas du J1 de l'apprenant (D-06 amende) : visible avant comme apres « Reveler J1 ». -->
    <AveragePanel />
    {#if agents.avg.result !== null && avgDomain !== null}
      <HandCursor testid="ag-scrub-avg" max={agents.avg.result.hands} />
      <AverageTable />
      <div class="avg-grid" data-testid="ag-avg-grid">
        {#each AGENT_IDS as agent, i (agent)}
          <div class="avg-cell">
            <AverageBand {agent} yDomain={avgDomain} />
            {#if i === 0 && avgMasked}
              <p class="avg-masked" data-testid="ag-avg-reveal">{t('agents.masked.reveal')}</p>
            {/if}
          </div>
        {/each}
      </div>
      <AverageLegend />
    {/if}
  </section>

  <p class="visually-hidden" role="status" aria-live="polite" data-testid="ag-status">{agentsStatus.text}</p>
</section>

<style>
  section {
    margin-top: var(--space-xl);
  }
  #agents {
    padding-top: var(--space-lg);
    border-top: 1px solid var(--border);
    scroll-margin-top: 76px;
  }
  h2 {
    margin: 0 0 var(--space-md);
    font-size: var(--size-heading);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  h3 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .lead,
  .after {
    margin: 0 0 var(--space-md);
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    column-gap: var(--space-lg);
    margin-bottom: var(--space-md);
  }
  a {
    color: var(--accent);
    text-decoration: underline;
  }
  nav a {
    display: inline-flex;
    align-items: center;
    min-height: var(--touch-min);
  }
  .sub {
    padding-top: var(--space-lg);
    border-top: 1px solid var(--border);
    scroll-margin-top: 76px;
  }
  .empty {
    margin-bottom: var(--space-md);
    padding: var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  .empty h4 {
    margin: 0 0 var(--space-xs);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .empty p {
    margin: 0;
  }
  .masked {
    margin-bottom: var(--space-md);
    padding: var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  .masked h4 {
    margin: 0 0 var(--space-xs);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .masked p,
  .lag,
  .hint {
    margin: 0 0 var(--space-md);
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .masked p {
    margin: 0;
  }
  /* Une information, pas une alerte : panneau neutre, icone et texte, ni accent ni couleur d'etat. */
  .diff {
    display: flex;
    align-items: flex-start;
    gap: var(--space-sm);
    margin: 0 0 var(--space-md);
    padding: var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  .diff svg {
    flex: none;
    margin-top: 2px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .def {
    margin: var(--space-md) 0 0;
    color: var(--text-muted);
  }
  .gain-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    column-gap: var(--space-xl);
    row-gap: var(--space-md);
  }
  .gain-left,
  .gain-right {
    min-width: 0;
  }
  .none {
    margin: 0;
  }
  /* Valeur focale : « Votre regret cumule » en Display 28/600 sur --panel, jamais coloree (le regret n'est ni bon ni mauvais en soi). */
  .focal {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    margin-bottom: var(--space-md);
    padding: var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  .focal-label {
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .focal-value {
    font-size: var(--size-display);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .avg-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-auto-flow: row;
    column-gap: var(--space-xl);
    margin-bottom: var(--space-md);
  }
  .avg-cell {
    min-width: 0;
  }
  .avg-masked {
    margin: calc(-1 * var(--space-xs)) 0 var(--space-md);
    color: var(--text-muted);
  }
  .cards {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-auto-flow: row;
    gap: var(--space-md);
  }
  @media (min-width: 640px) {
    #agents {
      margin-top: var(--space-2xl);
    }
  }
  @media (min-width: 960px) {
    .gain-layout {
      grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    }
    .avg-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .cards {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
