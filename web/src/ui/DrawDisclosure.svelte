<script lang="ts">
  /**
   * Divulgation du tirage de la main (phase 5, D-12) pour les deux agents qui tirent : l'epsilon-glouton montre son tirage `u`
   * compare a epsilon et, quand le tirage est declenche, l'action tiree au hasard ; Thompson montre la CPD qu'il a tiree dans son
   * posterior (six probabilites) puis joue comme si elle etait vraie. Repliee par defaut : le tirage n'est rendu qu'une fois ouverte
   * (`aria-expanded`, bouton de 44 px). Chaque nombre est un `DrawNumber` (ticket) : un tirage fait partie de la regle, ce n'est pas
   * une estimation, et `agents.draw.note` le dit. Le composant ne lit que la decision de la main (`record`, rendue par `agentRecords`
   * apres la revelation) : jamais le store, ni une carte de J1. `open` fixe l'etat initial (les tests de rendu serveur).
   */
  import { untrack } from 'svelte'
  import { AGENT_EPS } from '../core/agents/constants'
  import { CARDS } from '../core/kuhn/network'
  import type { AgentHandRecord } from '../state/agents.svelte'
  import { locale, t } from '../state/locale.svelte'
  import DrawNumber from './DrawNumber.svelte'
  import { decimalSeparator, distinguishingDigits, formatCount, messageParts } from './format'
  import { withSubscripts } from './notation'

  let { agent, record, open: initiallyOpen = false }: { agent: 'eps' | 'ts'; record: AgentHandRecord; open?: boolean } = $props()

  let open = $state(untrack(() => initiallyOpen))

  const lang = $derived(locale.lang)
  const regionId = $derived(`ag-draw-${agent}-body`)
  const handNumber = $derived(record.k + 1)
  /** Epsilon est un reglage exact : il s'ecrit tel quel, avec le separateur de la langue (comme dans la carte). */
  const eps = $derived(String(AGENT_EPS).replace('.', decimalSeparator(lang)))
  const draw = $derived(record.draw)
  /** Decimales du tirage compare a epsilon : assez pour dire de quel cote il tombe (IN-B03). */
  const uDigits = $derived(draw !== null && draw.kind === 'eps' ? distinguishingDigits([draw.uEps, AGENT_EPS], 3) : 3)
  /** Le tirage d'epsilon a declenche le coup au hasard : seulement alors l'action jouee est celle que le tirage a designee. */
  const triggered = $derived(draw !== null && draw.kind === 'eps' && draw.uEps < AGENT_EPS)
  const epsParts = $derived(messageParts(t('agents.draw.eps', { eps }), ['u']))
  /** Les six probabilites de la CPD tiree, dans l'ordre : theta_V, theta_D, theta_R, phi_V, phi_D, phi_R. */
  const rows = $derived(
    (['theta', 'phi'] as const).flatMap((letter) =>
      CARDS.map((card) => ({
        id: `${letter}_${card}`,
        letter,
        card,
        symbol: withSubscripts(`${letter === 'theta' ? 'θ' : 'φ'}_${card}`),
      })),
    ),
  )
</script>

<div class="draw">
  <button
    type="button"
    class="toggle"
    data-testid={`ag-draw-toggle-${agent}`}
    aria-expanded={open}
    aria-controls={open && draw !== null ? regionId : undefined}
    onclick={() => (open = !open)}
  >
    {t(open ? 'agents.draw.hide' : 'agents.draw.show')}
  </button>
  {#if open && draw !== null}
    <div class="body" id={regionId} data-testid={`ag-draw-${agent}`}>
      {#if draw.kind === 'eps' && agent === 'eps'}
        <p>
          {#each epsParts as part}{#if 'slot' in part}<DrawNumber value={draw.uEps} digits={uDigits} testid="ag-draw-eps-u" />{:else}{part.text}{/if}{/each}
        </p>
        {#if triggered}
          <p data-testid="ag-draw-eps-act">{t('agents.draw.eps.act', { action: t(`action.${record.played}`) })}</p>
        {/if}
      {:else if draw.kind === 'ts' && agent === 'ts'}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="scroll" role="region" tabindex="0" aria-labelledby={`${regionId}-caption`}>
          <table data-testid="ag-draw-ts-table">
            <caption id={`${regionId}-caption`}>{t('agents.draw.ts.caption', { k: formatCount(handNumber, lang) })}</caption>
            <thead>
              <tr>
                <th scope="col">{t('est.col.param')}</th>
                <th scope="col">{t('agents.draw.tag')}</th>
              </tr>
            </thead>
            <tbody>
              {#each rows as row (row.id)}
                <tr>
                  <th scope="row">
                    <span class="symbol">{#each row.symbol as part}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}</span>
                    <span class="label">{t(row.letter === 'theta' ? 'est.param.bet' : 'est.param.call', { card: t(`card.${row.card}.name`) })}</span>
                  </th>
                  <td>
                    <DrawNumber value={row.letter === 'theta' ? draw.theta[row.card] : draw.phi[row.card]} testid={`ag-draw-ts-${row.id}`} />
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
      <p class="note">{t('agents.draw.note')}</p>
    </div>
  {/if}
</div>

<style>
  .draw {
    margin-top: var(--space-sm);
  }
  .toggle {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .toggle:hover {
    background: var(--panel);
  }
  .toggle:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .body {
    margin-top: var(--space-sm);
  }
  .body p {
    margin: 0 0 var(--space-xs);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .note {
    color: var(--text-muted);
  }
  /* Contenant des `visually-hidden` (position absolue) des badges et des tickets : sans lui, leur 1 px hors table agrandit la page (390 px, plan 05-13). */
  .scroll {
    position: relative;
    box-sizing: border-box;
    max-width: 100%;
    overflow-x: auto;
    margin: var(--space-xs) 0;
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
  tbody th {
    position: sticky;
    left: 0;
    background: var(--panel);
  }
  .label {
    margin-left: var(--space-xs);
    color: var(--text-muted);
  }
</style>
