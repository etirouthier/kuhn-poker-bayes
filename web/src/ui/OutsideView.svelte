<script lang="ts">
  /**
   * Point de vue exterieur (INF-03) : un observateur voit les coups des deux joueurs, aucune carte, et se demande si J2
   * gagne. Les coups observes (A2, A3) et les six curseurs de J2 vivent dans le store du scenario ; ce composant ne fait
   * que les brancher. La probabilite, les masses et le gagnant de chaque cas viennent du moteur (outsideView, via
   * outside()) : aucun nombre n'est calcule ici. La carte de J2 du calculateur n'est jamais lue (out.note.c2).
   * La colonne P(A2 | C2, A1) montre la CPD de J2 entrer dans le calcul. Les masses sont brutes (badge « non normalise »),
   * la seule valeur normalisee est le resultat. Une sequence de masse totale nulle n'a pas de probabilite : un bloc
   * explicite remplace le resultat et le detail, jamais 0, 1/2 ni NaN (D-15) ; curseurs et jetons restent actifs.
   */
  import { CARDS, legalA2, legalA3, type Card } from '../core/kuhn/network'
  import type { OutsideRow } from '../core/kuhn/outside'
  import type { A2 } from '../core/kuhn/payoff'
  import { CURSOR_DEN, isNashP2 } from '../core/kuhn/presets'
  import { Rational } from '../core/num/rational'
  import { observedMoves, outside } from '../state/inference.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { resetP2Nash, scenario, setA2, setA3, setP2Cursor } from '../state/scenario.svelte'
  import { formatDecimal, formatFraction } from './format'
  import Frac from './Frac.svelte'
  import ImpossibleBlock from './ImpossibleBlock.svelte'

  const view = $derived(outside())
  const moves = $derived(observedMoves())
  const a2Options = $derived(legalA2(scenario.a1) as readonly A2[])
  const a3Options = $derived(legalA3(scenario.a1, moves.a2))
  const isNash = $derived(isNashP2(scenario.p2))
  const folded = $derived(moves.a2 === 'couche')

  /** Un cas de cartes : la ou les branches (deux quand la reponse de J1 est possible et non observee). */
  type Group = { key: string; c1: Card; c2: Card; rows: OutsideRow[] }
  const groups = $derived.by(() => {
    const out: Group[] = []
    for (const row of view.rows) {
      const key = `${row.c1}-${row.c2}`
      const last = out[out.length - 1]
      if (last !== undefined && last.key === key) last.rows.push(row)
      else out.push({ key, c1: row.c1, c2: row.c2, rows: [row] })
    }
    return out
  })
  // Colonnes avant la masse : cartes, P(C1, C2), P(A1 | C1), P(A2 | C2, A1), puis P(A3 | ...) quand A3 est legale.
  const beforeMass = $derived(view.a3Legal ? 5 : 4)

  /** Texte lu par un lecteur d'ecran pour un curseur : meme regle que Frac (fraction ou decimale). */
  function valueText(k: number): string {
    const value = Rational.of(k, CURSOR_DEN)
    if (scenario.display === 'fraction') {
      const f = formatFraction(value)
      return f.den === null ? f.num : t('frac.over', { n: f.num, d: f.den })
    }
    const d = formatDecimal(value, locale.lang)
    return d.approx ? t('frac.approx', { x: d.text }) : d.text
  }

  function read(event: Event): number {
    return Number((event.currentTarget as HTMLInputElement).value)
  }

  const reasonKey = (reason: OutsideRow['reason']) =>
    reason === 'showdown' ? 'tree.showdown' : reason === 'fold.j1' ? 'tree.fold.j1' : 'out.reason.fold.j2'
</script>

<div class="outside">
  <h4>{t('out.moves.title')}</h4>
  <p class="a1">{t('out.a1', { action: t(`action.${scenario.a1}`) })}</p>

  <fieldset>
    <legend>{t('out.a2.group')}</legend>
    <div class="tokens">
      {#each a2Options as action (action)}
        {@const selected = moves.a2 === action}
        <button
          type="button"
          class="chip"
          class:selected
          aria-pressed={selected}
          data-testid={`out-a2-${action}`}
          onclick={() => setA2(action)}
        >
          <span class="text">{t(`action.${action}`)}</span>
          {#if selected}
            <svg class="tick" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
              <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          {/if}
        </button>
      {/each}
    </div>
  </fieldset>

  {#if a3Options.length > 0}
    <fieldset>
      <legend>{t('out.a3.group')}</legend>
      <div class="tokens">
        {#each [null, ...a3Options] as action (action ?? 'none')}
          {@const selected = moves.a3 === action}
          <button
            type="button"
            class="chip"
            class:selected
            aria-pressed={selected}
            data-testid={`out-a3-${action ?? 'none'}`}
            onclick={() => setA3(action)}
          >
            <span class="text">{action === null ? t('out.a3.none') : t(`action.${action}`)}</span>
            {#if selected}
              <svg class="tick" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
                <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            {/if}
          </button>
        {/each}
      </div>
    </fieldset>
  {/if}

  <p class="note">{t('out.note.c2')}</p>

  <h4>{t('out.p2.title')}</h4>
  <p class="lead">{t('out.p2.lead')}</p>
  <fieldset class="p2">
    <legend class="visually-hidden">{t('out.p2.group')}</legend>
    <div class="cursors">
      {#each CARDS as card (card)}
        {#each ['call', 'bet'] as const as kind (kind)}
          {@const k = scenario.p2[kind][card]}
          <label class="cell">
            <span class="cell-label">{t(kind === 'call' ? 'out.p2.call' : 'out.p2.bet', { name: t(`card.${card}.name`) })}</span>
            <input
              type="range"
              min="0"
              max={CURSOR_DEN}
              step="1"
              value={k}
              data-testid={kind === 'call' ? `p2-call-${card}` : `p2-bet-${card}`}
              aria-valuetext={valueText(k)}
              oninput={(event) => setP2Cursor(kind, card, read(event))}
            />
            <Frac value={Rational.of(k, CURSOR_DEN)} />
          </label>
        {/each}
      {/each}
    </div>
    <div class="nash-row">
      <button type="button" class="reset" data-testid="out-p2-nash" onclick={resetP2Nash}>{t('out.p2.nash')}</button>
      {#if isNash}
        <span class="is-nash">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
            <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          {t('out.p2.isnash')}
        </span>
      {/if}
    </div>
  </fieldset>

  {#if view.pWin === null}
    <ImpossibleBlock testid="out-impossible" body={t('out.impossible')} />
  {:else}
    <div class="result" role="status" aria-live="polite">
      <p class="result-title">{t('out.result.title')} <span class="given">{t('out.result.given')}</span></p>
      <p class="win" data-testid="out-win" data-value={view.pWin.toString()}><Frac value={view.pWin} /></p>
      {#if folded}<p class="fold">{t('out.fold.note')}</p>{/if}
    </div>

    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="scroll" role="region" tabindex="0" aria-labelledby="out-caption">
      <table data-testid="out-table">
        <caption id="out-caption">{t('out.table.caption')}</caption>
        <thead>
          <tr>
            <th scope="col" class="first">{t('out.col.cards')}</th>
            <th scope="col"><span class="notation">P(C1, C2)</span></th>
            <th scope="col"><span class="notation">P(A1 | C1)</span></th>
            <th scope="col">
              <span class="notation">P(A2 | C2, A1)</span>
              <span class="sub">{t('out.col.p2cpd')}</span>
            </th>
            {#if view.a3Legal}
              <th scope="col"><span class="notation">P(A3 | C1, A1, A2)</span></th>
            {/if}
            <th scope="col">
              {t('out.col.mass')}
              <span class="badge"><span class="sigma" aria-hidden="true">Σ</span> {t('fac.kind.raw')}</span>
            </th>
            <th scope="col">{t('out.col.winner')}</th>
          </tr>
        </thead>
        <tbody>
          {#each groups as group (group.key)}
            <tr data-testid={`out-row-${group.c1}-${group.c2}`}>
              <th scope="row" class="first">{t(`card.${group.c1}.name`)}, {t(`card.${group.c2}.name`)}</th>
              <td><Frac value={group.rows[0]!.pCards} /></td>
              <td><Frac value={group.rows[0]!.pA1} /></td>
              <td><Frac value={group.rows[0]!.pA2} /></td>
              {#if view.a3Legal}
                <td>
                  {#each group.rows as row (row.a3)}
                    <div class="branch">
                      {#if group.rows.length > 1 && row.a3 !== null}
                        <span class="branch-label">{t(`ev.branch.${row.a3}`)}</span>
                      {/if}
                      {#if row.pA3 !== null}<Frac value={row.pA3} />{/if}
                    </div>
                  {/each}
                </td>
              {/if}
              <td>
                {#each group.rows as row (row.a3)}
                  <div class="branch">
                    {#if group.rows.length > 1 && row.a3 !== null}
                      <span class="branch-label">{t(`ev.branch.${row.a3}`)}</span>
                    {/if}
                    <Frac value={row.mass} />
                  </div>
                {/each}
              </td>
              <td class="winner">
                {#each group.rows as row (row.a3)}
                  <div class="branch">
                    {#if group.rows.length > 1 && row.a3 !== null}
                      <span class="branch-label">{t(`ev.branch.${row.a3}`)}</span>
                    {/if}
                    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
                      {#if row.winner === 'j2'}
                        <circle cx="12" cy="12" r="8" fill="currentColor" stroke="currentColor" stroke-width="2" />
                      {:else}
                        <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2" />
                      {/if}
                    </svg>
                    <span class="who">{t(row.winner === 'j2' ? 'out.win.j2' : 'out.win.j1')}</span>
                    <span class="reason">({t(reasonKey(row.reason))})</span>
                  </div>
                {/each}
              </td>
            </tr>
          {/each}
        </tbody>
        <tfoot>
          <tr class="total">
            <th scope="row" colspan={beforeMass} class="first">
              {t('out.sum.j2')} <span class="badge"><span class="sigma" aria-hidden="true">Σ</span> {t('fac.kind.raw')}</span>
            </th>
            <td><span data-testid="out-sum-j2" data-value={view.winMass.toString()}><Frac value={view.winMass} /></span></td>
            <td></td>
          </tr>
          <tr class="total">
            <th scope="row" colspan={beforeMass} class="first">
              {t('out.sum.total')} <span class="badge"><span class="sigma" aria-hidden="true">Σ</span> {t('fac.kind.raw')}</span>
            </th>
            <td><span data-testid="out-sum-total" data-value={view.z.toString()}><Frac value={view.z} /></span></td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>
    <p class="ratio" data-testid="out-sum-ratio" data-value={view.pWin.toString()}>
      {t('out.sum.ratio')} <Frac value={view.pWin} />
    </p>
  {/if}
</div>

<style>
  .outside {
    margin-top: var(--space-md);
  }
  h4 {
    margin: var(--space-md) 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .a1,
  .lead {
    margin: 0 0 var(--space-sm);
  }
  .note {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  fieldset {
    min-width: 0;
    margin: 0 0 var(--space-sm);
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
  .tokens {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-md);
  }

  /* Jetons : bordure 1 px au repos, 3 px choisie (le padding compense), coche et graisse : jamais la couleur seule. */
  .chip {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-sm);
    min-width: 96px;
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .chip:hover {
    background: var(--panel);
  }
  .chip.selected {
    padding: 0 calc(var(--space-md) - 2px);
    border: 3px solid var(--accent);
    background: var(--accent-soft);
    font-weight: var(--weight-semibold);
  }
  .tick {
    flex: none;
    margin-left: calc(var(--space-xs) * -1);
    color: var(--accent);
  }

  .cursors {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-md) var(--space-sm);
    max-width: 560px;
  }
  .cell {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    min-width: 0;
    max-width: 172px;
  }
  .cell-label {
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  @media (min-width: 480px) {
    .cell {
      max-width: none;
    }
  }
  input[type='range'] {
    box-sizing: border-box;
    display: block;
    width: 100%;
    height: var(--touch-min);
    margin: 0;
    accent-color: var(--accent);
  }
  .nash-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-md);
    margin-top: var(--space-md);
  }
  .reset {
    box-sizing: border-box;
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .reset:hover {
    background: var(--panel);
  }
  .is-nash {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
    color: var(--success);
  }

  .result {
    margin-top: var(--space-lg);
    padding: var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  .result p {
    margin: 0;
  }
  .result-title {
    font-weight: var(--weight-semibold);
  }
  .given {
    font-weight: var(--weight-regular);
    color: var(--text-muted);
  }
  .win {
    margin-top: var(--space-xs);
    font-size: var(--size-display);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .fold {
    margin-top: var(--space-xs);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }

  .scroll {
    max-width: 100%;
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
  .notation,
  .sub {
    display: block;
    font-weight: var(--weight-regular);
    white-space: nowrap;
  }
  .sub {
    color: var(--text-muted);
  }
  .first {
    text-align: left;
  }
  tbody th {
    font-weight: var(--weight-regular);
  }
  .branch {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-xs) var(--space-sm);
    align-items: center;
    justify-content: center;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .branch + .branch {
    margin-top: var(--space-xs);
    padding-top: var(--space-xs);
    border-top: 1px dashed var(--border);
  }
  .branch-label,
  .reason {
    color: var(--text-muted);
  }
  .winner .who {
    font-weight: var(--weight-semibold);
  }
  .badge {
    display: inline-block;
    padding: 0 var(--space-sm);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    white-space: nowrap;
  }
  .total th,
  .total td {
    background: var(--panel);
    font-weight: var(--weight-semibold);
  }
  .ratio {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  @media (min-width: 480px) {
    th,
    td {
      padding: var(--space-sm) var(--space-md);
    }
  }
</style>
