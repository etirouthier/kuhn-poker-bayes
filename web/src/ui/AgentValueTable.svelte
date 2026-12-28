<script lang="ts">
  /**
   * Table des valeurs d'un agent a la main affichee (phase 5, LIVE-08, D-05) : pour chaque action legale de J2, les valeurs que
   * l'agent a calculees selon SA regle. Plug-in : valeur a la moyenne du posterior ; bayesien : valeur predictive ; epsilon-glouton :
   * valeur de sa regle gloutonne ; Thompson : valeur sous le tirage ; VOI : valeur immediate, bonus d'information et total.
   *
   * Lignes dans l'ordre de `legalA2` (celui de `record.entries`), jamais triees par valeur : la table decrit, elle ne recommande
   * pas. La ligne de l'action jouee porte une bordure gauche de 3 px et le mot « jouee par l'agent » avec une coche, sans gras, sans
   * couleur, sans fond (la bordure s'ecrit par l'attribut `data-played`, aucune classe de mise en avant). Chaque valeur issue du
   * posterior de l'agent est un `PosteriorNumber` de la methode de l'agent a cette main (`record.method`) ; les valeurs de Thompson
   * sont des tirages (`DrawNumber`, ticket). Une valeur absente est « aucune donnee », jamais 0. Rendu seulement apres la revelation :
   * `record` vient de `agentRecords`, que le store garde.
   *
   * Methode des colonnes d'un VOI : `record.method` est celle de la decision, `sampled` quand le bonus est estime. La valeur
   * immediate d'un VOI y est donc marquee `sampled` meme si le posterior sous-jacent est exact : la marque ne promet jamais plus de
   * precision que celle de la decision.
   */
  import { AGENT_BASE_GREEDY, type AgentId, type VoiHorizon } from '../core/agents/constants'
  import type { AgentHandRecord } from '../state/agents.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount } from './format'
  import DrawMark from './DrawMark.svelte'
  import DrawNumber from './DrawNumber.svelte'
  import MethodBadge from './MethodBadge.svelte'
  import PosteriorNumber from './PosteriorNumber.svelte'

  let { agent, record, horizon }: { agent: AgentId; record: AgentHandRecord; horizon: VoiHorizon } = $props()

  type Col = 'value' | 'now' | 'bonus' | 'total'

  const lang = $derived(locale.lang)
  const cols: readonly Col[] = $derived(agent === 'voi' ? ['now', 'bonus', 'total'] : ['value'])
  const base = $derived(t(`agents.a.${AGENT_BASE_GREEDY}.short`))
  const handNumber = $derived(record.k + 1)
  const captionId = $derived(`ag-vals-${agent}-caption`)

  function heading(col: Col): string {
    if (col === 'now') return t('agents.val.voi.now')
    if (col === 'bonus') return t('agents.val.voi.bonus')
    if (col === 'total') return t('agents.val.voi.total')
    if (agent === 'eps') return t('agents.val.base', { base })
    return t(`agents.val.${agent}` as 'agents.val.plugin' | 'agents.val.bayes' | 'agents.val.ts')
  }

  /** La valeur d'une cellule ; `null` quand le moteur n'en a pas (jamais remplacee par 0). */
  function cell(entry: AgentHandRecord['entries'][number], col: Col): number | null {
    if (col === 'bonus') return entry.bonus
    if (col === 'total') return entry.total
    return entry.value
  }

  /** Nom de l'agent dans la legende : le VOI ne s'ecrit jamais sans son horizon (D-11). */
  const caption = $derived(
    t('agents.val.caption', {
      agent: agent === 'voi' ? `${t('agents.a.voi.name')} (${t('agents.horizon.option', { h: formatCount(horizon, lang) })})` : t(`agents.a.${agent}.name`),
      k: formatCount(handNumber, lang),
    }),
  )
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="scroll" role="region" tabindex="0" aria-labelledby={captionId}>
  <table data-testid={`ag-vals-${agent}`}>
    <caption id={captionId}>{caption}</caption>
    <thead>
      <tr>
        <th scope="col" class="first">{t('agents.col.action')}</th>
        {#each cols as col (col)}
          <th scope="col">
            <span class="head">{heading(col)}</span>
            {#if agent === 'ts'}
              <DrawMark />
            {:else}
              <MethodBadge method={record.method} />
            {/if}
          </th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each record.entries as entry (entry.action)}
        {@const played = entry.action === record.played}
        <tr data-testid={`ag-vrow-${agent}-${entry.action}`} data-played={played ? 'true' : undefined}>
          <th scope="row" class="first">
            <span class="act">{t(`action.${entry.action}`)}</span>
            {#if played}
              <span class="tag" data-testid={`ag-vplayed-${agent}-${entry.action}`}>
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                <span>{t('agents.played')}</span>
              </span>
            {/if}
          </th>
          {#each cols as col (col)}
            {@const testid = `ag-val-${agent}-${entry.action}-${col}`}
            <td>
              {#if agent === 'ts'}
                <DrawNumber value={entry.value} {testid} />
              {:else}
                <PosteriorNumber value={cell(entry, col)} method={record.method} signed={col !== 'bonus'} {testid} />
              {/if}
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  /* Contenant des `visually-hidden` (position absolue) des badges et des tickets : sans lui, leur 1 px hors table agrandit la page (390 px, plan 05-13). */
  .scroll {
    position: relative;
    box-sizing: border-box;
    max-width: 100%;
    overflow-x: auto;
    margin: var(--space-sm) 0;
  }
  .scroll:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  table {
    border-collapse: separate;
    border-spacing: 0;
    width: 100%;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  caption {
    padding: 0 0 var(--space-xs);
    text-align: left;
    color: var(--text-muted);
  }
  th,
  td {
    padding: var(--space-xs) var(--space-sm);
    border-bottom: 1px solid var(--border);
    text-align: left;
    vertical-align: top;
    font-weight: var(--weight-regular);
  }
  td {
    white-space: nowrap;
  }
  thead th {
    border-bottom-color: var(--border-strong);
  }
  .head {
    display: block;
    margin-bottom: var(--space-xs);
  }
  /* Premiere colonne collante : au doigt, a 390 px, l'action reste lisible quand la table defile. */
  .first {
    position: sticky;
    left: 0;
    z-index: 1;
    background: var(--panel);
    border-left: 3px solid transparent;
  }
  /* L'action jouee decrit ce que l'agent a fait : une bordure, ni gras, ni couleur, ni fond (D-05). */
  tr[data-played='true'] > .first {
    border-left-color: var(--text);
  }
  .tag {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
  }
  .tag svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
