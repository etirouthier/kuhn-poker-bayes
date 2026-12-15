<script lang="ts">
  /**
   * Sous-section #match-reponse (EST-07) : pour chacune des six situations de J2 (sa carte et le premier coup de J1),
   * l'action de meilleure reponse des quatre J2 : prepare avec l'EM, prepare avec le naif, Nash, oracle.
   * Aucune decision n'est prise ici : tout vient de `prepared()` (plan 03-03), c'est-a-dire de `bestResponse` du
   * calculateur applique a l'estimation convertie exactement. Une egalite est exacte (« indifferent » + tirage 1/2) ;
   * une marge non nulle sous 1/1000 se dit `mt.br.near` au lieu d'un « ≈ 0,000 » ; sinon la marge est un flottant (`Flt`) pour
   * les colonnes preparees et une fraction exacte (`Frac`) pour l'oracle. « † » marque une decision qui depend d'un
   * parametre sans donnee (valeur de depart 1/2, jamais une estimation, D-06) ; « ‡ » une situation impossible sous
   * l'estimation, ou J2 joue Nash (D-16). Le texte de « ‡ » depend de la vraie CPD (probabilite exacte de la situation,
   * `truthReaches`, WR-02) : si elle atteint la situation, c'est un manque de l'estimation (`mt.br.fallback`) ; sinon ce
   * J1 ne l'atteint jamais (`mt.br.unreachable`), ce qui est toujours le cas de l'oracle. Les marques sont des glyphes
   * suivis de leur texte : jamais la couleur seule.
   */
  import type { A1 } from '../core/kuhn/calculator'
  import { NASH_P2, legalA2 } from '../core/kuhn/network'
  import type { A2 } from '../core/kuhn/payoff'
  import { SITUATIONS, type SituationDecision } from '../core/match/prepared'
  import { Rational } from '../core/num/rational'
  import { estimation } from '../state/estimation.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { prepared } from '../state/match.svelte'
  import { formatCount } from './format'
  import Flt from './Flt.svelte'
  import Frac from './Frac.svelte'

  type Kind = 'em' | 'naive' | 'oracle'

  const set = $derived(prepared())
  const emStatus = $derived(estimation().em.status)
  const emFailedAt = $derived(estimation().em.failedAt ?? 0)
  const emOk = $derived(emStatus === 'ok')

  const word = (action: string) => t(`action.${action as 'mise'}`)
  /** Premier coup de J2 dans la situation : suit apres une mise, mise apres un check. */
  const firstMove = (a1: A1): A2 => (a1 === 'mise' ? 'suit' : 'mise')
  const nashP = (c2: 'V' | 'D' | 'R', a1: A1): Rational => (a1 === 'mise' ? NASH_P2.call : NASH_P2.bet)[c2]
  /**
   * Cellule Nash, lue dans la CPD de Nash (jamais ecrite en dur, WR-05) : « strategie mixte » seulement si 0 < p < 1, avec
   * la probabilite du premier coup ; sinon Nash joue une action pure dans cette situation, nommee avec sa probabilite 1
   * (p = 1 : le premier coup ; p = 0 : l'autre action legale).
   */
  const nashCell = (c2: 'V' | 'D' | 'R', a1: A1): { mixed: boolean; action: A2; p: Rational } => {
    const p = nashP(c2, a1)
    const first = firstMove(a1)
    if (p.cmp(Rational.ZERO) > 0 && p.cmp(Rational.ONE) < 0) return { mixed: true, action: first, p }
    const action = p.isZero() ? legalA2(a1).find((a) => a !== first)! : first
    return { mixed: false, action, p: Rational.ONE }
  }

  // Les marques et leurs notes : une seule note sous la table, quelle que soit la cellule qui les porte.
  const cells = $derived([...set.em.situations, ...set.naive.situations, ...set.oracle.situations])
  const hasStart = $derived(cells.some((s) => s.dependsOnStart))
  /** La vraie CPD de J1 atteint-elle la situation (probabilite exacte non nulle) ? */
  const reaches = (s: SituationDecision): boolean =>
    set.truthReaches[SITUATIONS.findIndex((x) => x.c2 === s.c2 && x.a1 === s.a1)] === true
  const hasFallback = $derived(cells.some((s) => s.impossible && reaches(s)))
  const hasUnreachable = $derived(cells.some((s) => s.impossible && !reaches(s)))

  const situationOf = (kind: Kind, i: number): SituationDecision => set[kind].situations[i]!
</script>

{#snippet icon(action: string)}
  <svg class="icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
    {#if action === 'mise'}
      <path d="M12 5v14M5 12h14" />
    {:else if action === 'check'}
      <path d="M5 12h14" />
    {:else if action === 'suit'}
      <path d="M5 12h13M13 7l5 5-5 5" />
    {:else}
      <path d="M6 6l12 12M18 6L6 18" />
    {/if}
  </svg>
{/snippet}

{#snippet decision(s: SituationDecision, kind: Kind)}
  <div class="decision">
    {#if s.impossible}
      <span class="mark" aria-hidden="true">‡</span>
      <span class="mark-text">{t(reaches(s) ? 'mt.br.fallback' : 'mt.br.unreachable')}</span>
      <span class="nash-move">
        {@render icon(firstMove(s.a1))}
        {t('mt.br.nash.cell', { action: word(firstMove(s.a1)) })}
        <Frac value={s.p} />
      </span>
    {:else if s.tie}
      <span class="tie-word">{t('mt.br.tie')}</span>
      <span class="draw">
        {t('mt.br.tie.draw', { actions: s.actions.map(word).join(' / ') })}
      </span>
      <span class="draw-list">
        {#each s.actions as action, i (action)}
          <span class="draw-item">
            {@render icon(action)}
            {word(action)}
            <Frac value={i === 0 ? s.p : Rational.ONE.sub(s.p)} />
          </span>
        {/each}
      </span>
    {:else}
      <span class="action-word">
        {@render icon(s.actions[0]!)}
        {word(s.actions[0]!)}
      </span>
    {/if}
    {#if s.dependsOnStart}
      <span class="mark" aria-hidden="true">†</span>
      <span class="mark-text">{t('mt.br.start')}</span>
    {/if}
  </div>
  {#if !s.impossible && !s.tie && s.margin !== null}
    <div class="margin" data-testid={`mt-br-${s.c2}-${s.a1}-${kind}-margin`}>
      {#if s.near}
        <!-- Le texte dit deja « marge » : pas de libelle devant, et aucun nombre (« ≈ 0,000 » serait trompeur). -->
        <span class="near" data-near="true">{t('mt.br.near')}</span>
      {:else}
        <span class="margin-label">{t('mt.br.margin')}</span>
        {#if kind === 'oracle'}
          <span data-kind="exact" data-value={s.margin.toString()}><Frac value={s.margin} /></span>
        {:else}
          <Flt value={s.margin.toNumber()} />
        {/if}
      {/if}
    </div>
  {/if}
{/snippet}

{#snippet cell(kind: Kind, i: number)}
  {@const s = situationOf(kind, i)}
  {#if kind === 'em' && !emOk}
    <!-- EM en echec : ses parametres sont ceux de la derniere iteration, pas une estimation ; aucune decision n'en est tiree. -->
    <td class="focal" data-testid={`mt-br-${s.c2}-${s.a1}-em`} data-action="" data-tie="false" data-start="false" data-fallback="false" data-failed="true">
      <span data-kind="failed">—</span>
    </td>
  {:else}
    <td
      class:focal={kind === 'em'}
      data-testid={`mt-br-${s.c2}-${s.a1}-${kind}`}
      data-action={s.actions.join('|')}
      data-tie={s.tie ? 'true' : 'false'}
      data-start={s.dependsOnStart ? 'true' : 'false'}
      data-fallback={s.impossible ? 'true' : 'false'}
      data-unreachable={s.impossible && !reaches(s) ? 'true' : 'false'}
    >
      {@render decision(s, kind)}
    </td>
  {/if}
{/snippet}

<section id="match-reponse" class="sub" aria-labelledby="mt-br-title">
  <h3 id="mt-br-title">{t('mt.br.title')}</h3>
  <p class="lead">{t('mt.br.lead')}</p>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="scroll" role="region" tabindex="0" aria-labelledby="mt-br-title">
    <table data-testid="mt-br-table">
      <caption>{t('mt.br.caption')}</caption>
      <thead>
        <tr>
          <th scope="col" class="first">{t('mt.br.col.c2')}</th>
          <th scope="col" class="a1">{t('mt.br.col.a1')}</th>
          <th scope="col" class="focal">{t('mt.br.col.em')}</th>
          <th scope="col">{t('mt.br.col.naive')}</th>
          <th scope="col">{t('mt.br.col.nash')}</th>
          <th scope="col">{t('mt.br.col.oracle')}</th>
        </tr>
      </thead>
      <tbody>
        {#each SITUATIONS as sit, i (`${sit.c2}-${sit.a1}`)}
          {@const nash = nashCell(sit.c2, sit.a1)}
          <tr data-testid={`mt-br-row-${sit.c2}-${sit.a1}`}>
            <th scope="row" class="first">{t(`card.${sit.c2}.name`)}</th>
            <th scope="row" class="a1">{word(sit.a1)}</th>
            {@render cell('em', i)}
            {@render cell('naive', i)}
            <td
              data-testid={`mt-br-${sit.c2}-${sit.a1}-nash`}
              data-action={nash.action}
              data-mixed={nash.mixed ? 'true' : 'false'}
              data-tie="false"
              data-start="false"
              data-fallback="false"
            >
              <div class="decision">
                <span class="nash-move">
                  {@render icon(nash.action)}
                  {t('mt.br.nash.cell', { action: word(nash.action) })}
                  <span data-kind="exact" data-value={nash.p.toString()}><Frac value={nash.p} /></span>
                </span>
              </div>
              <div class="margin"><span class="mixed">{t(nash.mixed ? 'mt.br.mixed' : 'mt.br.pure')}</span></div>
            </td>
            {@render cell('oracle', i)}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  {#if emStatus === 'impossible'}
    <p class="note" role="alert" data-testid="mt-br-em-failed">{t('est.em.error', { k: formatCount(emFailedAt, locale.lang) })}</p>
  {:else if emStatus === 'bug'}
    <p class="note" role="alert" data-testid="mt-br-em-failed">{t('est.em.bug')}</p>
  {/if}

  <p class="note" data-testid="mt-br-margin-note">{t('mt.br.margin.note')}</p>
  {#if hasStart}
    <p class="note" data-testid="mt-br-start-note">{t('mt.br.start.note')}</p>
  {/if}
  {#if hasFallback}
    <p class="note" data-testid="mt-br-fallback-note">{t('mt.br.fallback.note')}</p>
  {/if}
  {#if hasUnreachable}
    <p class="note" data-testid="mt-br-unreachable-note">{t('mt.br.unreachable.note')}</p>
  {/if}
</section>

<style>
  .sub {
    margin-top: var(--space-xl);
    padding-top: var(--space-lg);
    border-top: 1px solid var(--border);
  }
  h3 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .lead {
    margin: 0 0 var(--space-md);
  }
  .scroll {
    max-width: 100%;
    overflow-x: auto;
  }
  table {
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
  /* Colonnes de decision : 120 px au plus, le texte passe a la ligne (390 px : la region defile, jamais la page). */
  td {
    width: 120px;
    max-width: 120px;
    overflow-wrap: anywhere;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  /* Premiere colonne collante : la situation reste lisible quand la table defile. */
  .first {
    position: sticky;
    left: 0;
    background: var(--surface);
  }
  thead .first {
    background: var(--panel);
  }
  /* Colonne EM : point focal, par le poids de la police et un fond de panneau, jamais par la couleur seule. */
  td.focal {
    background: var(--panel);
    font-weight: var(--weight-semibold);
  }
  .decision {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
  }
  .action-word,
  .draw-item,
  .nash-move {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs);
  }
  .icon {
    flex: none;
  }
  .tie-word {
    font-weight: var(--weight-semibold);
  }
  .draw {
    font-weight: var(--weight-regular);
  }
  .draw-list {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    font-weight: var(--weight-regular);
  }
  .mark {
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
  }
  .mark-text {
    font-weight: var(--weight-regular);
    color: var(--text-muted);
  }
  .margin {
    margin-top: var(--space-xs);
    font-weight: var(--weight-regular);
    color: var(--text-muted);
  }
  .margin-label::after {
    content: ' ';
  }
  .note {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  @media (min-width: 640px) {
    .sub {
      margin-top: var(--space-2xl);
    }
  }
</style>
