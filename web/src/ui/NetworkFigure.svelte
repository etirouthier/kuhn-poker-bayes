<script lang="ts">
  /**
   * Section #reseau (D-02) : le reseau bayesien du Kuhn poker (figure statique `NetworkGraph`, dessinee depuis
   * PARENTS), puis la definition de la CPD de J1 (θ, φ) et ses valeurs pour le profil actif, via Frac (WEB-04).
   * La mise en page de la figure vit dans graphLayout.ts.
   */
  import { CARDS } from '../core/kuhn/network'
  import { t } from '../state/locale.svelte'
  import { currentP1, scenario } from '../state/scenario.svelte'
  import Frac from './Frac.svelte'
  import NetworkGraph from './NetworkGraph.svelte'

  const p1 = $derived(currentP1())
  const profileName = $derived(t(`profile.${scenario.profile}.name` as 'profile.nash.name'))

  /** « θ_c » -> θ avec indice : les indices sont rendus en <sub>. */
  function withSubscripts(text: string): { text: string; sub: boolean }[] {
    return text
      .split(/(_[A-Za-z])/)
      .filter((part) => part !== '')
      .map((part) => (/^_[A-Za-z]$/.test(part) ? { text: part.slice(1), sub: true } : { text: part, sub: false }))
  }
</script>

<section id="reseau" aria-labelledby="reseau-title">
  <h2 id="reseau-title">{t('net.title')}</h2>
  <p class="lead">{t('net.lead')}</p>

  <NetworkGraph />
  <p class="legend">{t('net.legend.hidden')}</p>

  <p class="def">{#each withSubscripts(t('net.theta')) as part}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}</p>
  <p class="def">{#each withSubscripts(t('net.phi')) as part}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}</p>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="scroll" role="region" tabindex="0" aria-labelledby="net-table-caption">
    <table data-testid="cpd-table">
      <caption id="net-table-caption">{t('net.table.caption', { profile: profileName })}</caption>
      <thead>
        <tr>
          <th scope="col" class="first">{t('bayes.card')}</th>
          <th scope="col">θ</th>
          <th scope="col">φ</th>
        </tr>
      </thead>
      <tbody>
        {#each CARDS as card (card)}
          <tr data-testid={`cpd-row-${card}`}>
            <th scope="row" class="first">{t(`card.${card}.name`)}</th>
            <td><Frac value={p1.bet[card]} /></td>
            <td><Frac value={p1.call[card]} /></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <p class="more"><a href="#inference">{t('net.more')}</a></p>
</section>

<style>
  section {
    margin-top: var(--space-xl);
  }
  h2 {
    margin: 0 0 var(--space-md);
    font-size: var(--size-heading);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .lead {
    margin: 0 0 var(--space-md);
  }
  .legend {
    margin: var(--space-sm) 0 var(--space-md);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .def {
    margin: 0 0 var(--space-sm);
  }
  .scroll {
    max-width: 560px;
    margin-top: var(--space-md);
    overflow-x: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    background: var(--surface);
  }
  caption {
    padding-bottom: var(--space-sm);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    text-align: left;
    color: var(--text-muted);
  }
  th,
  td {
    padding: var(--space-sm);
    border-bottom: 1px solid var(--border);
    text-align: center;
    vertical-align: middle;
    font-weight: var(--weight-regular);
  }
  thead th {
    background: var(--panel);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .first {
    text-align: left;
  }
  tbody th {
    font-weight: var(--weight-regular);
  }
  .more {
    margin: var(--space-md) 0 0;
  }
  .more a {
    display: inline-flex;
    align-items: center;
    min-height: var(--touch-min);
    color: var(--accent);
    text-decoration: underline;
  }
  @media (min-width: 640px) {
    section {
      margin-top: var(--space-2xl);
    }
  }
</style>
