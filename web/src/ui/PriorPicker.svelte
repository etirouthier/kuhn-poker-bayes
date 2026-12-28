<script lang="ts">
  /**
   * Choix du prior du module 3 (LIVE-02, D-02, D-17) : exactement trois pastilles radio, dans l'ordre du moteur
   * (`PRIOR_IDS` : loi de generation, uniforme, trop confiant et decale), puis la table des lois a priori des six
   * parametres. Aucun prior libre par curseurs : l'idee est differee (D-02). Les (a, b) et les moyennes a priori viennent de
   * `PRIORS` et de `priorMean` : aucune valeur n'est ecrite dans un texte (D-17), et la moyenne est une fraction exacte (`Frac`).
   * Changer de prior garde J1 et les mains et ramene le lecteur a la main 0 (le store annonce `live.prior.changed`, le
   * lecteur `ctl.reset.auto`). Partie verrouillee (D-19) : `aria-disabled`, aucun effet au clic, `live.locked` annonce ;
   * le clic est annule, la pastille cochee reste celle du prior actif.
   * Region defilante positionnee, premiere colonne collante : la table tient sur 390 px sans faire defiler la page.
   */
  import type { Card } from '../core/kuhn/network'
  import { PARAM_IDS, PRIORS, PRIOR_IDS, priorMean, priorStrength, type PriorId } from '../core/posterior/priors'
  import { announceLive, live, setLivePrior } from '../state/live.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { formatCount } from './format'
  import Frac from './Frac.svelte'
  import { withSubscripts } from './notation'

  function split(id: (typeof PARAM_IDS)[number]): { kind: 'bet' | 'call'; card: Card; symbol: ReturnType<typeof withSubscripts> } {
    const [symbol, card] = id.split('_') as ['theta' | 'phi', Card]
    return { kind: symbol === 'theta' ? 'bet' : 'call', card, symbol: withSubscripts(`${symbol === 'theta' ? 'θ' : 'φ'}_${card}`) }
  }

  const rows = $derived(
    PARAM_IDS.map((id) => ({
      id,
      ...split(id),
      beta: PRIORS[live.prior][id],
      mean: priorMean(live.prior, id),
      strength: priorStrength(live.prior, id),
    })),
  )

  /** Phrase du prior coche ; la Beta de « Uniforme » se lit du moteur, jamais d'un texte. */
  const why = $derived.by(() => {
    const { a, b } = PRIORS.flat.theta_V
    return t(`live.prior.${live.prior}.why`, { a: String(a), b: String(b) })
  })

  /** Un clic pendant la partie est annule : la pastille cochee reste celle du prior actif. */
  function guard(event: Event): void {
    if (!live.locked) return
    event.preventDefault()
    announceLive(t('live.locked'))
  }

  function pick(id: PriorId): void {
    if (!setLivePrior(id)) announceLive(t('live.locked'))
  }
</script>

<div class="picker" data-tour="prior" id="tour-target-prior">
  <fieldset class="priors" aria-disabled={live.locked ? 'true' : undefined}>
    <legend>{t('live.prior.group')}</legend>
    <div class="pills">
      {#each PRIOR_IDS as id (id)}
        <label class="pill" class:checked={live.prior === id} class:locked={live.locked}>
          <input
            type="radio"
            name="lv-prior"
            value={id}
            checked={live.prior === id}
            aria-disabled={live.locked ? 'true' : undefined}
            data-testid="lv-prior-{id}"
            onclick={guard}
            onchange={() => pick(id)}
          />
          <span>{t(`live.prior.${id}`)}</span>
        </label>
      {/each}
    </div>
    <p class="why" data-testid="lv-prior-why">{why}</p>
  </fieldset>

  <div class="block">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="scroll" role="region" tabindex="0" aria-label={t('live.prior.table.caption')}>
      <table data-testid="lv-prior-table" data-prior={live.prior}>
        <caption>{t('live.prior.table.caption')}</caption>
        <thead>
          <tr>
            <th scope="col" class="first">{t('est.col.param')}</th>
            <th scope="col">{t('live.col.prior')}</th>
            <th scope="col">
              <span class="col-name">{t('live.col.priormean')}</span>
              <span class="badge exact"><span aria-hidden="true">=</span> {t('est.kind.exact')}</span>
            </th>
            <th scope="col">{t('live.col.strength')}</th>
          </tr>
        </thead>
        <tbody>
          {#each rows as row (row.id)}
            <tr data-testid="lv-prior-row-{row.id}">
              <th scope="row" class="first">
                <span class="symbol">{#each row.symbol as part}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}</span>
                <span class="label">{t(row.kind === 'bet' ? 'est.param.bet' : 'est.param.call', { card: t(`card.${row.card}.name`) })}</span>
              </th>
              <td data-testid="lv-prior-law-{row.id}" data-a={row.beta.a} data-b={row.beta.b}>
                {t('live.beta', { a: String(row.beta.a), b: String(row.beta.b) })}
              </td>
              <td>
                <span data-testid="lv-prior-law-{row.id}-mean" data-kind="exact" data-value={row.mean.toString()}>
                  <Frac value={row.mean} />
                </span>
              </td>
              <td data-testid="lv-prior-law-{row.id}-strength">{formatCount(row.strength, locale.lang)}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <p class="note">{t('live.prior.note')}</p>
  </div>
</div>

<style>
  .picker {
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
    margin-bottom: var(--space-md);
  }
  .priors {
    min-width: 0;
    margin: 0;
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
  .pills {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-sm);
  }
  .pill {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    cursor: pointer;
  }
  .pill:hover {
    background: var(--panel);
  }
  .pill.checked {
    padding: 0 calc(var(--space-md) - 1px);
    border: 2px solid var(--accent);
    background: var(--accent-soft);
    font-weight: var(--weight-semibold);
  }
  /* Verrouille : bordure tiretee et curseur par defaut, en plus du texte `live.locked` (le sens ne tient pas a la couleur). */
  .pill.locked {
    border-style: dashed;
    cursor: default;
  }
  .pill input {
    flex: none;
    margin: 0;
    accent-color: var(--accent);
  }
  .pill:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .why {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  /* `position: relative` : tout texte masque reste ancre dans la region qui defile, jamais au bord de la table. */
  .scroll {
    position: relative;
    max-width: 100%;
    overflow-x: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  caption {
    padding: 0 0 var(--space-xs);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
    text-align: left;
  }
  th,
  td {
    padding: var(--space-sm);
    border-bottom: 1px solid var(--border);
    text-align: left;
    vertical-align: top;
    font-variant-numeric: tabular-nums;
  }
  thead th {
    background: var(--panel);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  tbody th {
    font-weight: var(--weight-semibold);
  }
  /* Premiere colonne collante : le nom du parametre reste lisible quand la table defile (390 px). */
  .first {
    position: sticky;
    left: 0;
    background: var(--surface);
  }
  thead .first {
    background: var(--panel);
  }
  .col-name {
    display: block;
  }
  .symbol {
    display: block;
  }
  .label {
    display: block;
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .badge {
    display: inline-block;
    margin: var(--space-xs) var(--space-xs) 0 0;
    padding: 0 var(--space-sm);
    border-radius: var(--radius-pill);
    background: var(--surface);
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
    white-space: nowrap;
  }
  .badge.exact {
    border: 1px solid var(--border-strong);
  }
  .note {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  @media (min-width: 640px) {
    .pills {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
