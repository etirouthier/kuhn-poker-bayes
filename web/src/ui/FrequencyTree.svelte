<script lang="ts">
  /**
   * Fréquences naturelles (INF-09) : les memes probabilites comptees sur 1 000 donnes. Arbre imbrique : donnes ou J2
   * recoit sa carte, puis ou J1 recoit chaque carte compatible, puis ou J1 joue l'action observee. Chaque effectif est
   * un `Freq` : exact et arrondi viennent du moteur (naturalFrequencies), « ≈ » ne se lit que dans `approx`.
   * La conclusion est le posterior exact du moteur, jamais une proportion refaite a partir des effectifs arrondis
   * (28 / (28 + 83) = 28/111 n'est pas 1/4) ; son egalite au posterior du calculateur est Rational.eq contre la table de
   * Bayes. Une observation impossible arrete l'arbre a l'effectif nul : un bloc explicite, aucune proportion (D-05).
   */
  import type { A1, BayesTableResult } from '../core/kuhn/calculator'
  import type { NaturalFrequencies } from '../core/kuhn/frequencies'
  import { CARDS, type Card } from '../core/kuhn/network'
  import type { Rational } from '../core/num/rational'
  import { locale, t } from '../state/locale.svelte'
  import Frac from './Frac.svelte'
  import Freq from './Freq.svelte'
  import ImpossibleBlock from './ImpossibleBlock.svelte'
  import { formatCount } from './format'

  let {
    data,
    c2,
    a1,
    bayes,
  }: { data: NaturalFrequencies; c2: Card; a1: A1; bayes: BayesTableResult<Rational> } = $props()

  const base = $derived(formatCount(data.n, locale.lang))
  const cardName = (card: Card): string => t(`card.${card}.name`)
  const action = $derived(t(`action.${a1}`))

  // Cartes de J1 compatibles avec la carte de J2 : celles qui ont un effectif (la carte de J2 n'en a pas).
  const cards = $derived(CARDS.filter((card) => data.c1[card] !== undefined))
  const c2Label = $derived(t('fq.c2', { card: cardName(c2) }))

  /** La proportion du moteur est-elle le posterior de la table de Bayes ? Egalite exacte ; un ecart reste visible. */
  function sameAsBayes(card: Card, posterior: Record<Card, Rational>): boolean {
    if (!bayes.ok) return false
    const row = bayes.rows.find((r) => r.card === card)
    return row !== undefined && posterior[card].eq(row.posterior)
  }
</script>

<div class="freq" data-testid="fq">
  <h3 id="inf-freq-title">{t('fq.title', { n: base })}</h3>
  <p class="lead">{t('fq.lead', { n: base })}</p>

  <ul class="nest root" data-testid="fq-tree">
    <li>
      <div class="line">
        <Freq count={data.c2} label={c2Label} testid="fq-count-c2" />
        <span>{c2Label}</span>
      </div>
      <ul class="nest">
        {#each cards as card (card)}
          {@const c1 = data.c1[card]}
          {@const played = data.a1[card]}
          {#if c1 !== undefined && played !== undefined}
            {@const c1Label = t('fq.c1', { card: cardName(card) })}
            {@const a1Label = t('fq.a1', { action })}
            <li>
              <div class="line">
                <Freq count={c1} label={c1Label} testid="fq-count-c1-{card}" />
                <span>{c1Label}</span>
              </div>
              <ul class="nest">
                <li>
                  <div class="line">
                    <Freq count={played} label={a1Label} testid="fq-count-a1-{card}" />
                    <span>{a1Label}</span>
                  </div>
                </li>
              </ul>
            </li>
          {/if}
        {/each}
      </ul>
    </li>
  </ul>

  <p class="note" data-testid="fq-approx-note">{t('fq.approx.note')}</p>

  {#if data.posterior === null}
    <ImpossibleBlock testid="fq-impossible" body={t('fq.impossible')} />
  {:else}
    {@const posterior = data.posterior}
    {#each cards as card (card)}
      {@const same = sameAsBayes(card, posterior)}
      <div class="conclusion" data-testid="fq-conclusion-{card}" data-value={posterior[card].toString()}>
        <p class="said">{t('fq.conclusion', { c2: cardName(c2), a1: action, card: cardName(card) })}</p>
        <p class="share"><Frac value={posterior[card]} /></p>
        <p class="note">{t('fq.exact')}</p>
        <p class="same" class:bad={!same} data-same={same}>
          {#if same}
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
              <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <span>{t('fq.same')}</span>
          {:else}
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
              <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
            </svg>
            <span>{t('cc.equal.no')}</span>
          {/if}
        </p>
      </div>
    {/each}
  {/if}
</div>

<style>
  .lead {
    margin: 0 0 var(--space-md);
  }
  h3 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .nest {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  /* Trois niveaux : 16 px d'indentation par niveau et un trait vertical de 1 px. */
  .nest .nest {
    margin-left: var(--space-md);
    padding-left: var(--space-md);
    border-left: 1px solid var(--border);
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-sm);
    align-items: center;
    min-height: var(--touch-min);
  }
  .note {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .conclusion {
    margin-top: var(--space-md);
    padding: var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  .conclusion p {
    margin: 0;
  }
  .said {
    font-weight: var(--weight-semibold);
  }
  .share {
    margin: var(--space-xs) 0;
    font-size: var(--size-heading);
    font-weight: var(--weight-semibold);
  }
  .same {
    display: flex;
    gap: var(--space-xs);
    align-items: center;
    margin-top: var(--space-xs);
    color: var(--success);
  }
  .same.bad {
    color: var(--warning);
  }
  .same svg {
    flex: none;
  }
</style>
