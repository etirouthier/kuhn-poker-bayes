<script lang="ts">
  /**
   * Section #agents (phase 5, D-04) : les cinq agents d'apprentissage qui jouent J2 sur les memes donnes que l'apprenant.
   * Ce plan pose la section, ses trois sous-sections (#agents-why, #agents-gain, #agents-moyenne), les cinq regles dans l'ordre
   * fixe (jamais trie par gain ni par regret) et l'etat vide. Aucun nombre d'agent n'est rendu ici : avant « Reveler J1 », la
   * section ne montre ni choix, ni valeur, ni gain d'agent (D-06 amende), et les plans suivants n'ecrivent que des nombres
   * derriere la revelation. Le seul store lu est celui de l'etape 2, en lecture seule, pour savoir si une main a ete jouee.
   */
  import { AGENT_EPS, AGENT_IDS, VOI_DEFAULT_HORIZON } from '../core/agents/constants'
  import { cumulativeGains } from '../state/liveplay.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount, formatFloat } from './format'

  const lang = $derived(locale.lang)
  /** Aucune main jouee a l'etape 2 : l'etat vide partage `agents.empty.*` (une seule fois, en tete de #agents-why). */
  const played = $derived(cumulativeGains().hands)
  const empty = $derived(played === 0)
  /** Nom court de la regle gloutonne a laquelle l'epsilon-glouton revient hors exploration. */
  const base = $derived(t('agents.a.bayes.short'))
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
    {/if}
    <div class="cards">
      {#each AGENT_IDS as agent (agent)}
        <article class="card" aria-labelledby={`agent-${agent}-name`} data-testid={`ag-card-${agent}`} data-agent={agent}>
          <h4 id={`agent-${agent}-name`}>{t(`agents.a.${agent}.name`)}</h4>
          <p class="rule">{t(`agents.a.${agent}.rule`, { base, h: formatCount(VOI_DEFAULT_HORIZON, lang) })}</p>
          <div class="setting" data-testid={`ag-setting-${agent}`}>
            {#if agent === 'eps'}
              <p>{t('agents.eps.fixed', { eps: formatFloat(AGENT_EPS, 1, lang) })}</p>
              <p class="note">{t('agents.eps.note')}</p>
            {:else if agent === 'voi'}
              <p class="label">{t('agents.horizon.group')}</p>
              <p data-testid="ag-horizon-voi">{t('agents.horizon.option', { h: formatCount(VOI_DEFAULT_HORIZON, lang) })}</p>
            {:else}
              <p>{t('agents.setting.none')}</p>
            {/if}
          </div>
        </article>
      {/each}
    </div>
  </section>

  <section id="agents-gain" class="sub" aria-labelledby="agents-gain-title" data-testid="ag-gain">
    <h3 id="agents-gain-title">{t('agents.gain.title')}</h3>
  </section>

  <section id="agents-moyenne" class="sub" aria-labelledby="agents-avg-title" data-testid="ag-avg">
    <h3 id="agents-avg-title">{t('agents.avg.title')}</h3>
  </section>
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
  .cards {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-auto-flow: row;
    gap: var(--space-md);
  }
  .card {
    box-sizing: border-box;
    padding: var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  .card h4 {
    margin: 0 0 var(--space-xs);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .rule {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .setting p {
    margin: 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .setting .label {
    color: var(--text-muted);
  }
  .setting .note {
    margin-top: var(--space-xs);
    color: var(--text-muted);
  }
  @media (min-width: 640px) {
    #agents {
      margin-top: var(--space-2xl);
    }
  }
  @media (min-width: 960px) {
    .cards {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
