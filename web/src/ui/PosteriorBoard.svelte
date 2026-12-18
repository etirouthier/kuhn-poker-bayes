<script lang="ts">
  /**
   * Tableau de bord du posterior (LIVE-04, D-08) : six `ParamCard`, dans l'ordre du DOM des tables (theta_V ... phi_R). A partir
   * de 960 px, deux colonnes de trois lignes remplies par colonne (les theta a gauche, les phi a droite, ecart de 32 px) ;
   * jamais trois colonnes (une carte sous 360 px rendrait le texte du SVG inferieur a 14 px) ; une colonne en dessous.
   * Les nombres viennent du store : le resultat de la main affichee et, pour chaque parametre, la serie des mains calculees.
   * `compact` : densites seules (posterior compact de l'etape 2, D-12) ; les six bandes, prolongees par `extraSeries` (les mains
   * de l'etape 2) et separees des mains de l'etape 1 par un trait a `stageStart`, sont derriere la bascule `lv-play-bands-toggle`
   * (une seule pour les six cartes, repliee par defaut). `truth` porte les vraies valeurs apres la revelation (les densites
   * les lisent deja dans le store, plan 04-13).
   * Plan 04-14 : `result` et `hands` remplacent le resultat et la position du lecteur de l'etape 1 par le posterior de toutes les
   * mains vues (`undefined` : le comportement de l'etape 1, inchange ; `null` : calcul en cours) ; `testidPrefix` (`lv-s2` pour
   * l'instance compacte) prefixe chaque `data-testid` et chaque `id`, pour qu'aucun ne soit en double dans la page.
   */
  import type { ParamName } from '../core/match/prepared'
  import type { PosteriorResult } from '../core/posterior/posterior'
  import { PARAM_IDS } from '../core/posterior/priors'
  import { bandSeries, live, livePlayer, posteriorAtPosition, type BandPoint } from '../state/live.svelte'
  import { t } from '../state/locale.svelte'
  import ParamCard from './ParamCard.svelte'

  let {
    compact = false,
    extraSeries,
    testidPrefix = 'lv',
    result: resultProp,
    hands,
    stageStart,
    busy,
    failed = false,
  }: {
    compact?: boolean
    extraSeries?: Partial<Record<ParamName, readonly BandPoint[]>>
    /** Vraies valeurs apres la revelation (plan 04-13) : sans effet ici, et jamais lues avant. */
    truth?: Partial<Record<ParamName, number>>
    /** Prefixe des `data-testid` et des `id` de l'instance : `lv` (etape 1) ou `lv-s2` (posterior compact de l'etape 2). */
    testidPrefix?: 'lv' | 'lv-s2'
    /** Posterior montre ; `undefined` : celui de la main affichee par le lecteur de l'etape 1 ; `null` : calcul en cours. */
    result?: PosteriorResult | null
    /** Nombre de mains du posterior montre ; par defaut, la position du lecteur de l'etape 1. */
    hands?: number
    /** Numero de main ou commence l'etape 2 sur l'axe des bandes. */
    stageStart?: number
    /** Calcul en cours ; par defaut, celui de l'etape 1. */
    busy?: boolean
    /** Le calcul du posterior a echoue : chaque carte montre l'erreur au lieu de « calcul en cours » (WR-B04). */
    failed?: boolean
  } = $props()

  const stageOne = $derived(livePlayer.step)
  const position = $derived(hands ?? stageOne)
  const result = $derived(resultProp === undefined ? posteriorAtPosition(stageOne) : resultProp)
  const seriesOf = (param: ParamName): BandPoint[] => [...bandSeries(param, stageOne), ...(extraSeries?.[param] ?? [])]

  let bandsOpen = $state(false)
  const showBands = $derived(!compact || bandsOpen)
</script>

<section
  class="board"
  aria-labelledby="{testidPrefix}-board-title"
  aria-busy={(busy ?? live.busy) ? 'true' : 'false'}
  data-testid="{testidPrefix}-board"
>
  <h3 id="{testidPrefix}-board-title">{t('live.board.title')}</h3>
  {#if compact}
    <button
      type="button"
      class="toggle"
      data-testid="lv-play-bands-toggle"
      aria-expanded={bandsOpen}
      aria-controls="{testidPrefix}-grid"
      onclick={() => (bandsOpen = !bandsOpen)}
    >
      {t('live.band.title')}
    </button>
  {/if}
  <div class="grid" id="{testidPrefix}-grid">
    {#each PARAM_IDS as param (param)}
      <ParamCard
        {param}
        {result}
        series={showBands ? seriesOf(param) : []}
        {compact}
        bands={showBands}
        {position}
        {testidPrefix}
        {stageStart}
        {failed}
      />
    {/each}
  </div>
</section>

<style>
  .board {
    margin-top: var(--space-xl);
  }
  h3 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .toggle {
    box-sizing: border-box;
    min-height: var(--touch-min);
    margin-bottom: var(--space-md);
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
  .toggle:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-xl);
  }
  /* Deux colonnes, jamais trois : theta_V, theta_D, theta_R a gauche, phi_V, phi_D, phi_R a droite (l'ordre du DOM ne change pas). */
  @media (min-width: 960px) {
    .grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      grid-template-rows: repeat(3, auto);
      grid-auto-flow: column;
    }
  }
</style>
