<script lang="ts">
  /**
   * Carte d'un agent (phase 5, D-11 a D-13) : son nom, sa regle et son reglage. Le reglage est fixe pour l'epsilon-glouton
   * (epsilon affiche, avec la note de son flux aleatoire), l'horizon pour l'agent valeur de l'information (le nom n'apparait
   * jamais sans lui dans la meme carte), « aucun reglage » sinon. Avant « Reveler J1 », aucune donnee d'agent n'est rendue :
   * Agents.svelte ne passe ni `record` ni `error`. Apres, `record` (la decision de l'agent a la main affichee, rendue par
   * `agentRecords`) donne la main de J2, l'action jouee et le gain de la main ; l'action jouee decrit ce que l'agent a fait, ce
   * n'est pas une recommandation : ni gras, ni couleur, ni fond (D-05, T-05-36). Le snippet optionnel `children` est rendu entre
   * la ligne de la main et son gain : les plans suivants y posent le panneau « pourquoi cette action ».
   */
  import type { Snippet } from 'svelte'
  import { AGENT_BASE_GREEDY, AGENT_EPS, type AgentId, type VoiHorizon } from '../core/agents/constants'
  import { Rational } from '../core/num/rational'
  import type { AgentHandRecord } from '../state/agents.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { decimalSeparator, formatCount, messageParts } from './format'
  import Frac from './Frac.svelte'

  let {
    agent,
    horizon,
    record = null,
    error = null,
    children,
  }: {
    agent: AgentId
    horizon: VoiHorizon
    /** Decision de l'agent a la main affichee ; `null` avant la revelation, ou si l'agent n'a pas (encore) joue cette main. */
    record?: AgentHandRecord | null
    /** Agent arrete sur une erreur a la main `k` (de 1) ; ses donnees ne sont pas rendues, les autres cartes continuent. */
    error?: { k: number } | null
    children?: Snippet
  } = $props()

  const lang = $derived(locale.lang)
  /** Nom court de la regle gloutonne a laquelle l'epsilon-glouton revient hors exploration. */
  const base = $derived(t(`agents.a.${AGENT_BASE_GREEDY}.short`))
  const nameId = $derived(`agent-${agent}-name`)
  /**
   * Epsilon est un reglage exact, pas une estimation : il s'ecrit tel quel (« 0,1 ») avec le separateur de la langue, sans « ≈ »
   * (le marqueur `Flt` est reserve aux flottants calcules, et aucun nombre n'est formate ici par `formatFloat`).
   */
  const eps = $derived(String(AGENT_EPS).replace('.', decimalSeparator(lang)))
  /** Numero de la main (de 1) : `record.k` part de 0. */
  const handNumber = $derived(record === null ? 0 : record.k + 1)
  const handLine = $derived(
    record === null
      ? ''
      : t('agents.why.hand', {
          k: formatCount(handNumber, lang),
          c2: t(`card.${record.c2}.name`),
          moves: t(`action.${record.a1}`),
        }),
  )
  const gainParts = $derived(messageParts(t('agents.hand.gain'), ['gain']))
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
  {#if error !== null}
    <p class="err" data-testid={`ag-err-${agent}`}>{t('agents.err.agent', { k: formatCount(error.k, lang) })}</p>
  {:else if record !== null}
    <div class="hand" data-testid={`ag-hand-${agent}`} data-hand={handNumber}>
      <p class="line">{handLine}</p>
      <p class="played" data-testid={`ag-played-${agent}`} data-action={record.played}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        <span>« {t(`action.${record.played}`)} » {t('agents.played')}</span>
      </p>
      {#if children}
        <div class="extra">{@render children()}</div>
      {/if}
      <p class="gain" data-testid={`ag-gain-${agent}`}>
        {#each gainParts as part}{#if 'slot' in part}<Frac value={Rational.of(record.gain)} signed />{:else}{part.text}{/if}{/each}
      </p>
    </div>
  {:else if children}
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
  .hand {
    margin-top: var(--space-sm);
  }
  .hand p {
    margin: 0 0 var(--space-xs);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  /* L'action jouee decrit ce que l'agent a fait : ni gras, ni couleur, ni fond (D-05). */
  .played {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
  }
  .played svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .err {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
</style>
