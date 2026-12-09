<script lang="ts">
  /**
   * Table d'un facteur de la trace (INF-04, D-05) : une ligne par case, dans l'ordre ligne-majeur du moteur (variables
   * en ordre canonique, la derniere varie le plus vite), donc dans l'ordre de `factor.cells`, la meme table que
   * celle validee case par case contre la reference au plan 02-03. Rien n'est recalcule : chaque valeur passe par Frac.
   * Par defaut seules les cases non nulles sont listees ; le compte des cases a 0 et la taille sont dits par la bulle.
   * Le type (`kind`) pilote la marque : trait tirete et fond de panneau pour une masse brute, et une ligne de total
   * (masse totale d'un facteur brut, total calcule d'une loi). Une CPD n'a pas de ligne de total.
   */
  import type { TraceFactor } from '../core/bn/trace'
  import { CARDS } from '../core/kuhn/network'
  import type { MessageKey } from '../i18n/fr'
  import { t } from '../state/locale.svelte'
  import Frac from './Frac.svelte'
  import { withSubscripts } from './notation'

  type Props = {
    factor: TraceFactor
    /** Liste aussi les cases a 0. */
    showZeros: boolean
    /** Prefixe des id et des data-testid (la bulle passe `ve` ou `ct`). */
    prefix?: string
  }
  let { factor, showZeros, prefix = 'fac' }: Props = $props()

  /** Carte -> nom court, « aucun » -> val.aucun, sinon une action. Le jeu de valeurs vient du domaine de la variable. */
  function label(value: string): string {
    if ((CARDS as readonly string[]).includes(value)) return t(`card.${value}.short` as MessageKey)
    if (value === 'aucun') return t('val.aucun')
    return t(`action.${value}` as MessageKey)
  }

  const rows = $derived.by(() => {
    const { vars, cells } = factor
    const out: { k: number; values: string[]; cell: (typeof cells)[number] }[] = []
    cells.forEach((cell, k) => {
      if (!showZeros && cell.isZero()) return
      // Indice ligne-majeur -> valeur de chaque variable : la derniere variable varie le plus vite.
      const values = new Array<string>(vars.length)
      let rest = k
      for (let i = vars.length - 1; i >= 0; i -= 1) {
        const domain = vars[i]!.domain
        values[i] = domain[rest % domain.length]!
        rest = Math.floor(rest / domain.length)
      }
      out.push({ k, values, cell })
    })
    return out
  })

  // « Table du facteur τ_1 » : le nom porte son indice en <sub>, le reste du texte vient du dictionnaire.
  const MARK = '\u0001'
  const captionAround = $derived(t('fac.table.caption', { name: MARK }).split(MARK))
  const nameParts = $derived(withSubscripts(factor.name))
</script>

<div class="table" class:raw={factor.kind === 'raw'} data-kind={factor.kind}>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="scroll" id="{prefix}-bubble-table" role="region" tabindex="0" aria-labelledby="{prefix}-table-caption">
    <table>
      <caption id="{prefix}-table-caption"
        >{captionAround[0]}{#each nameParts as part}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}{captionAround[1] ?? ''}</caption
      >
      <thead>
        <tr>
          {#each factor.vars as v (v.name)}
            <th scope="col" class="var">{v.name}</th>
          {/each}
          <th scope="col" class="value">{t('fac.bubble.value')}</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as row (row.k)}
          <tr>
            {#each row.values as value, i (factor.vars[i]!.name)}
              <td class="var">{label(value)}</td>
            {/each}
            <td class="value"><Frac value={row.cell} /></td>
          </tr>
        {/each}
      </tbody>
      {#if factor.kind !== 'cpd'}
        <tfoot>
          <tr class="total" data-testid="{prefix}-bubble-total">
            <th scope="row" colspan={Math.max(factor.vars.length, 1)} class="var"
              >{t(factor.kind === 'raw' ? 'fac.bubble.mass' : 'fac.bubble.total')}</th
            >
            <td class="value"><Frac value={factor.total} /></td>
          </tr>
        </tfoot>
      {/if}
    </table>
  </div>
</div>

<style>
  /* Une masse brute est entouree du trait tirete et posee sur le fond de panneau : le type se lit aussi sans couleur. */
  .table {
    box-sizing: border-box;
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--surface);
    overflow: hidden;
  }
  .table.raw {
    border: 2px dashed var(--border-strong);
    background: var(--panel);
  }
  /* Hauteur maximale 320 px : la table defile dans sa propre region, jamais la page. */
  .scroll {
    max-width: 100%;
    max-height: 320px;
    overflow: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  caption {
    padding: var(--space-sm);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    text-align: left;
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }
  th,
  td {
    padding: var(--space-sm);
    border-bottom: 1px solid var(--border);
    vertical-align: middle;
    font-weight: var(--weight-regular);
    font-size: var(--size-body);
    line-height: var(--lh-body);
  }
  thead th {
    position: sticky;
    top: 0;
    background: var(--panel);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
    text-align: left;
  }
  .raw thead th {
    background: var(--surface);
  }
  td.var {
    text-align: left;
  }
  .value {
    text-align: center;
  }
  .total th,
  .total td {
    position: sticky;
    bottom: 0;
    background: var(--panel);
    font-weight: var(--weight-semibold);
    text-align: left;
  }
  .total td {
    text-align: center;
  }
  .raw .total th,
  .raw .total td {
    background: var(--surface);
  }
</style>
