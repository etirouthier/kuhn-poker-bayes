<script lang="ts">
  /**
   * Detail d'une donne du match (EST-08, D-09, D-10), monte sous la table des donnes quand une donne est ouverte : pour
   * chacun des quatre J2, la suite de coups (J1, puis J2, puis la reponse de J1 s'il y a lieu) et le gain net. Les cartes
   * et le coup de J1 sont communs aux quatre J2 (nombres aleatoires communs) : la divergence se voit des le premier coup ou
   * les J2 different. Le resume « pareil » ou « pas tous pareil » est calcule sur les suites de coups, jamais ecrit. Le
   * texte du tirage s'affiche quand la decision de J2 vient d'un tirage entre deux actions egales (indifference exacte de
   * la strategie preparee) ; Nash joue une strategie mixte, ce n'est pas une indifference. Echap referme le detail et rend
   * le focus au bouton qui l'a ouvert, tant que le focus est dans la sous-section. Aucune couleur de gain : le signe porte
   * le sens.
   */
  import { tick } from 'svelte'
  import { STRATEGY_IDS, type StrategyId } from '../core/match/script'
  import { Rational } from '../core/num/rational'
  import { locale, t } from '../state/locale.svelte'
  import { closeDeal, matchResult, prepared } from '../state/match.svelte'
  import Frac from './Frac.svelte'
  import { formatCount } from './format'

  let { n }: { n: number } = $props()

  const result = $derived(matchResult())
  const lang = $derived(locale.lang)
  const script = $derived(result.play.scripts[n - 1])

  /** Les suites de coups des quatre J2 sur cette donne, avec leur gain et l'indication de tirage. */
  const lines = $derived.by(() => {
    const s = result.play.scripts[n - 1]
    if (s === undefined) return []
    const set = prepared()
    return STRATEGY_IDS.map((id: StrategyId) => {
      const played = result.play.plays[id][n - 1]!
      const moves = played.a3 === null ? [played.a1, played.a2] : [played.a1, played.a2, played.a3]
      // Nash joue une strategie mixte : son tirage n'est pas une indifference entre deux actions egales.
      const draw = id !== 'nash' && (set[id].situations.find((x) => x.c2 === s.c2 && x.a1 === played.a1)?.tie ?? false)
      return { id, a1: played.a1, moves, gain: Rational.of(played.j2), draw }
    })
  })
  const same = $derived(new Set(lines.map((l) => l.moves.join(','))).size === 1)

  /** Echap : referme le detail et rend le focus a son bouton, si le focus est dans la sous-section des donnes. */
  function onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    const target = event.target
    if (!(target instanceof Element) || target.closest('#match-donnes') === null) return
    event.preventDefault()
    closeDeal()
    void tick().then(() => document.getElementById(`mt-deals-open-${n}`)?.focus())
  }
</script>

<svelte:window onkeydown={onKeydown} />

{#if script !== undefined}
  <div class="detail" id="mt-deal-detail-region" role="region" aria-labelledby="mt-deal-title" data-testid="mt-deal-detail" data-deal={n}>
    <h4 id="mt-deal-title">{t('mt.deal.title', { n: formatCount(n, lang) })}</h4>
    <p class="cards">{t('mt.deal.cards', { c1: t(`card.${script.c1}.name`), c2: t(`card.${script.c2}.name`) })}</p>

    <ul class="lines">
      {#each lines as line (line.id)}
        <li data-testid="mt-deal-line-{line.id}" data-a1={line.a1} data-moves={line.moves.join(',')} data-draw={line.draw ? 'true' : 'false'}>
          <p class="line">{t('mt.deal.line', { strategy: t(`mt.s.${line.id}`), moves: line.moves.map((m) => t(`action.${m}`)).join(' › ') })}</p>
          <p class="gain">
            <span class="muted">{t('mt.deal.gain')}</span>
            <span data-testid="mt-deal-gain-{line.id}" data-kind="exact" data-value={line.gain.toString()}><Frac value={line.gain} signed /></span>
          </p>
          {#if line.draw}
            <p class="draw" data-testid="mt-deal-draw-{line.id}">{t('mt.deal.draw')}</p>
          {/if}
        </li>
      {/each}
    </ul>

    <p class="summary" data-testid="mt-deal-summary" data-same={same ? 'true' : 'false'}>{t(same ? 'mt.deal.same' : 'mt.deal.differ')}</p>
  </div>
{/if}

<style>
  .detail {
    margin-top: var(--space-md);
    padding: var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  h4 {
    margin: 0 0 var(--space-xs);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .cards {
    margin: 0 0 var(--space-sm);
  }
  .lines {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-sm);
    margin: 0 0 var(--space-sm);
    padding: 0;
    list-style: none;
  }
  .lines li {
    padding: var(--space-sm);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-card);
    background: var(--surface);
  }
  .lines p {
    margin: 0;
  }
  .line {
    font-weight: var(--weight-semibold);
  }
  .gain {
    margin-top: var(--space-xs);
  }
  .muted,
  .draw {
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .draw {
    margin-top: var(--space-xs);
  }
  .summary {
    margin: 0;
    font-weight: var(--weight-semibold);
  }
  @media (min-width: 640px) {
    .lines {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
