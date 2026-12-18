<script lang="ts">
  /**
   * Carte d'un parametre de J1 (LIVE-04, D-08) : son nom, la densite du posterior a la main affichee (etage du haut) et,
   * sauf en mode compact, la bande moyenne/intervalle au fil des mains (etage du bas) avec son equivalent accessible : une
   * table repliable de toutes les mains de 0 a la position, chaque nombre marque de sa methode (`PosteriorNumber`) et
   * une colonne de methode. Repliee par defaut (`aria-expanded`), dans une region defilante de 320 px a en-tete collant.
   * Rien n'est calcule ici : les nombres viennent du moteur par la serie et le resultat que la grille transmet.
   * Plan 04-14 : `testidPrefix` (`lv-s2` pour l'instance compacte de l'etape 2) prefixe chaque `id` et chaque `data-testid` ;
   * `bands` force la bande et sa table meme en mode compact (derriere la bascule de l'etape 2).
   */
  import { untrack } from 'svelte'
  import type { ParamName } from '../core/match/prepared'
  import type { PosteriorResult } from '../core/posterior/posterior'
  import type { BandPoint } from '../state/live.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount } from './format'
  import MethodBadge from './MethodBadge.svelte'
  import { withSubscripts } from './notation'
  import PosteriorBand from './PosteriorBand.svelte'
  import PosteriorDensity from './PosteriorDensity.svelte'
  import PosteriorNumber from './PosteriorNumber.svelte'

  let {
    param,
    result,
    series,
    compact = false,
    position,
    tableOpen = false,
    testidPrefix = 'lv',
    bands,
    stageStart,
    failed = false,
  }: {
    param: ParamName
    result: PosteriorResult | null
    series: readonly BandPoint[]
    /** Densite seule, sans bande ni table (posterior compact de l'etape 2). */
    compact?: boolean
    /** Main affichee ; par defaut le nombre de mains du posterior montre. */
    position?: number
    /** Etat initial de la table des mains (replie par defaut). */
    tableOpen?: boolean
    /** Prefixe des `data-testid` et des `id` : `lv-s2` pour l'instance compacte de l'etape 2 (aucun doublon dans la page). */
    testidPrefix?: 'lv' | 'lv-s2'
    /** Montrer la bande et sa table ; par defaut, tout sauf en mode compact (l'etape 2 les montre derriere sa bascule). */
    bands?: boolean
    /** Debut de l'etape 2 sur l'axe des mains, transmis a la bande. */
    stageStart?: number
    /** Le calcul du posterior a echoue : l'erreur remplace « calcul en cours » (WR-B04). */
    failed?: boolean
  } = $props()

  const lang = $derived(locale.lang)
  const [symbolLetter, card] = $derived(param.split('_') as ['theta' | 'phi', 'V' | 'D' | 'R'])
  const kind = $derived(symbolLetter === 'theta' ? 'bet' : 'call')
  const symbolParts = $derived(withSubscripts(`${symbolLetter === 'theta' ? 'θ' : 'φ'}_${card}`))
  const symbolText = $derived(symbolParts.map((p) => p.text).join(''))
  const at = $derived(position ?? result?.hands ?? series.at(-1)?.k ?? 0)

  let open = $state(untrack(() => tableOpen))
  const regionId = $derived(`${testidPrefix}-band-table-${param}`)
  const showBands = $derived(bands ?? !compact)
</script>

<article class="card" data-testid="{testidPrefix}-card-{param}" aria-labelledby="{testidPrefix}-card-{param}-title">
  <h4 id="{testidPrefix}-card-{param}-title">
    <span class="symbol">{#each symbolParts as part}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}</span>
    <span class="label">{t(kind === 'bet' ? 'est.param.bet' : 'est.param.call', { card: t(`card.${card}.name`) })}</span>
  </h4>

  <PosteriorDensity {param} {result} position={at} {testidPrefix} {failed} />

  {#if showBands}
    <PosteriorBand {param} {series} position={at} {testidPrefix} {stageStart} />

    <button
      type="button"
      class="toggle"
      data-testid="{testidPrefix}-band-table-toggle-{param}"
      aria-expanded={open}
      aria-controls={regionId}
      onclick={() => (open = !open)}
    >
      {t(open ? 'live.band.table.hide' : 'live.band.table.show')}
    </button>
    {#if open}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class="scroll" id={regionId} role="region" tabindex="0" aria-label={t('live.band.table.caption', { param: symbolText })}>
        <table data-testid={regionId}>
          <caption>{t('live.band.table.caption', { param: symbolText })}</caption>
          <thead>
            <tr>
              <th scope="col">{t('live.col.hand')}</th>
              <th scope="col">{t('live.col.method')}</th>
              <th scope="col">{t('live.col.mean')}</th>
              <th scope="col">{t('live.col.lo')}</th>
              <th scope="col">{t('live.col.hi')}</th>
              <th scope="col">{t('live.col.width')}</th>
            </tr>
          </thead>
          <tbody>
            {#each series as p (p.k)}
              <tr data-testid="{testidPrefix}-band-row-{param}-{p.k}" aria-current={p.k === at ? 'step' : undefined}>
                <th scope="row">{formatCount(p.k, lang)}</th>
                <td><MethodBadge method={p.method} compact /></td>
                <td><PosteriorNumber value={p.mean} method={p.method} /></td>
                <td><PosteriorNumber value={p.lo} method={p.method} /></td>
                <td><PosteriorNumber value={p.hi} method={p.method} /></td>
                <td><PosteriorNumber value={p.width} method={p.method} /></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  {/if}
</article>

<style>
  .card {
    min-width: 0;
    padding: var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  h4 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .symbol {
    margin-right: var(--space-xs);
  }
  .label {
    font-weight: var(--weight-regular);
  }
  .toggle {
    box-sizing: border-box;
    min-height: var(--touch-min);
    padding: var(--space-xs) var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .toggle:hover {
    background: var(--panel);
  }
  .toggle:focus-visible,
  .scroll:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  /* `position: relative` : le texte masque des badges compacts (`.visually-hidden`, absolu) reste ancre dans la region qui
     defile, jamais au bord de la table hors de l'ecran. */
  .scroll {
    position: relative;
    max-height: 320px;
    max-width: 100%;
    margin-top: var(--space-sm);
    overflow: auto;
    background: var(--surface);
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  caption {
    padding: var(--space-xs) var(--space-sm);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
    text-align: left;
  }
  th,
  td {
    padding: var(--space-xs) var(--space-sm);
    border-bottom: 1px solid var(--border);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    text-align: left;
    vertical-align: top;
  }
  thead th {
    position: sticky;
    top: 0;
    background: var(--panel);
    font-weight: var(--weight-semibold);
  }
  tr[aria-current='step'] th,
  tr[aria-current='step'] td {
    background: var(--accent-soft);
  }
</style>
