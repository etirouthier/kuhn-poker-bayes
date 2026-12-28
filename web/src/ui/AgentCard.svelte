<script lang="ts">
  /**
   * Carte d'un agent (phase 5, D-11 a D-13) : son nom, sa regle et son reglage. Le reglage est fixe pour l'epsilon-glouton
   * (epsilon affiche, avec la note de son flux aleatoire), l'horizon pour l'agent valeur de l'information (le nom n'apparait
   * jamais sans lui dans la meme carte), « aucun reglage » sinon. Aucun nombre d'agent n'est rendu ici. Le snippet optionnel
   * `children` est rendu sous le reglage : les plans suivants y posent le panneau « pourquoi cette action ».
   */
  import type { Snippet } from 'svelte'
  import { AGENT_BASE_GREEDY, AGENT_EPS, type AgentId, type VoiHorizon } from '../core/agents/constants'
  import { locale, t } from '../state/locale.svelte'
  import { decimalSeparator, formatCount } from './format'

  let { agent, horizon, children }: { agent: AgentId; horizon: VoiHorizon; children?: Snippet } = $props()

  const lang = $derived(locale.lang)
  /** Nom court de la regle gloutonne a laquelle l'epsilon-glouton revient hors exploration. */
  const base = $derived(t(`agents.a.${AGENT_BASE_GREEDY}.short`))
  const nameId = $derived(`agent-${agent}-name`)
  /**
   * Epsilon est un reglage exact, pas une estimation : il s'ecrit tel quel (« 0,1 ») avec le separateur de la langue, sans « ≈ »
   * (le marqueur `Flt` est reserve aux flottants calcules, et aucun nombre n'est formate ici par `formatFloat`).
   */
  const eps = $derived(String(AGENT_EPS).replace('.', decimalSeparator(lang)))
</script>

<article class="card" aria-labelledby={nameId} data-testid={`ag-card-${agent}`} data-agent={agent}>
  <h4 id={nameId}>{t(`agents.a.${agent}.name`)}</h4>
  <p class="rule">{t(`agents.a.${agent}.rule`, { base, h: formatCount(horizon, lang) })}</p>
  <div class="setting" data-testid={`ag-setting-${agent}`}>
    {#if agent === 'eps'}
      <p>{t('agents.eps.fixed', { eps })}</p>
      <p class="note">{t('agents.eps.note')}</p>
    {:else if agent === 'voi'}
      <p class="label">{t('agents.horizon.group')}</p>
      <p data-testid="ag-horizon-voi">{t('agents.horizon.option', { h: formatCount(horizon, lang) })}</p>
    {:else}
      <p>{t('agents.setting.none')}</p>
    {/if}
  </div>
  {#if children}
    <div class="extra">{@render children()}</div>
  {/if}
</article>

<style>
  .card {
    box-sizing: border-box;
    min-width: 0;
    padding: var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  h4 {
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
  .extra {
    margin-top: var(--space-sm);
  }
</style>
