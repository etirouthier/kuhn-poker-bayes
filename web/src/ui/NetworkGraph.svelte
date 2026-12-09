<script lang="ts">
  /**
   * Figure du reseau bayesien du Kuhn poker (cinq noeuds, un arc par couple de PARENTS), mise en page dans
   * graphLayout.ts. Sans `frame`, c'est la figure statique de la section #reseau (prefixe `net`). Avec un `frame`
   * (prefixe `ve`), chaque noeud prend l'etat calcule par frameAt : repos, observe (avec sa valeur), requete, en cours,
   * elimine. La figure ne dessine que ce que le frame et PARENTS disent : aucun etat, aucun lien invente (le reseau
   * n'a aucun lien cree, 02-RESEARCH correction C1). Un etat n'est jamais porte par la couleur seule : chaque etat a
   * un pictogramme et une ligne de texte, et la legende HTML sous la figure nomme les etats presents.
   * Les arcs prennent aussi leur etat dans le frame : `involved` (trait plein epais) quand l'etape reunit les facteurs de
   * la variable, `flow` (tirets, pointe `{prefix}-arrow-flow` a l'arrivee) quand la variable est sommee. Le chemin d'un
   * flux est trace dans le sens du flux : les points de `arcPoints` sont inverses pour un flux `backward`. Les tirets ne
   * bougent que pendant la lecture (`playing`) et jamais en mouvement reduit (tokens.css coupe l'animation sous
   * `data-motion="reduced"`, les tirets restent alors statiques avec leur pointe). Aucun etat d'arc n'est porte par la
   * couleur seule : epaisseur et tirete different, et la legende HTML nomme les deux traits presents.
   * Aucun nombre du jeu dans le SVG.
   * C1 est en pointille : J2 ne voit jamais cette carte.
   */
  import { CARDS, PARENTS } from '../core/kuhn/network'
  import { t } from '../state/locale.svelte'
  import type { ArcState, FlowDir, Frame, NodeState } from './anim/frame'
  import { H, POS, VIEWBOX, W, arcPoints, compactPath, pathFrom, type Variable } from './graphLayout'

  type Props = {
    frame?: Frame
    prefix?: 'net' | 've'
    motion?: 'full' | 'reduced'
    playing?: boolean
    /** Id de la legende d'etape qui nomme la figure (avec un frame). */
    labelledby?: string
    /** Variables de la portee mise en evidence (decoration, etagere de facteurs du plan 02-12). */
    highlight?: string[]
    /** Etape courante (a partir de 0) et nombre d'etapes, pour le nom de repli de la figure. */
    step?: number
    total?: number
    /** Titre d'etape traduit, pour le nom de repli de la figure. */
    title?: string
  }
  let {
    frame,
    prefix = 'net',
    motion = 'full',
    playing = false,
    labelledby,
    highlight = [],
    step = 0,
    total = 0,
    title = '',
  }: Props = $props()

  const VARIABLES = Object.keys(POS) as Variable[]
  const STATE_ORDER: NodeState[] = ['observed', 'query', 'active', 'eliminated', 'idle']
  const ARC_ORDER: ArcState[] = ['involved', 'flow']

  // Un arc par couple (parent, enfant) de PARENTS : jamais ecrit a la main. `points` va du parent a l'enfant.
  const arcs = VARIABLES.flatMap((child) =>
    (PARENTS[child] as readonly Variable[]).map((parent) => {
      const points = arcPoints(parent, child)
      return { parent, child, edge: `${parent}-${child}`, points, d: compactPath(points) }
    }),
  )

  /** Etat d'un arc et sens de son flux, lus dans le frame (jamais calcules ici). */
  const arcStateOf = (edge: string): ArcState => frame?.arcs[edge] ?? 'idle'
  const flowOf = (edge: string): FlowDir | undefined => frame?.flows[edge]
  /** Chemin d'un arc : celui de la phase 1, ou, pour un flux, trace dans le sens du flux. */
  function arcPath(arc: (typeof arcs)[number]): string {
    const dir = flowOf(arc.edge)
    if (dir === undefined) return arc.d
    return pathFrom(dir === 'backward' ? [...arc.points].reverse() : arc.points)
  }
  const presentArcs = $derived(
    frame === undefined ? [] : ARC_ORDER.filter((s) => Object.values(frame.arcs).includes(s)),
  )

  const arrowId = $derived(`${prefix}-arrow`)
  const flowArrowId = $derived(`${prefix}-arrow-flow`)
  const figureId = $derived(frame === undefined ? 'network-figure' : `${prefix}-figure`)
  const nodeId = (v: Variable) => (prefix === 'net' ? `node-${v}` : `${prefix}-node-${v}`)
  const stateOf = (v: Variable): NodeState => frame?.nodes[v] ?? 'idle'
  const present = $derived(
    frame === undefined ? [] : STATE_ORDER.filter((s) => Object.values(frame.nodes).includes(s)),
  )

  /** Nom traduit d'une valeur observee : une carte du jeu, sinon une action. */
  function valueName(value: string): string {
    return (CARDS as readonly string[]).includes(value)
      ? t(`card.${value}.name` as 'card.V.name')
      : t(`action.${value}` as 'action.mise')
  }

  /** Ligne d'etat sous le nom : le texte de l'etat, ou la ligne d'etape de la phase 1 au repos. */
  function stateLine(v: Variable): string {
    if (frame === undefined) return t(`net.${v}.step` as 'net.C1.step')
    switch (stateOf(v)) {
      case 'observed':
        return `= ${valueName(frame.observed[v] ?? '')}`
      case 'query':
        return t('fig.node.query')
      case 'active':
        return t('fig.node.active')
      case 'eliminated':
        return t('fig.state.eliminated')
      case 'idle':
        return t(`net.${v}.step` as 'net.C1.step')
    }
  }
</script>

{#snippet icon(state: NodeState)}
  {#if state === 'observed'}
    <path class="icon" d="M-7,0 Q0,-7 7,0 Q0,7 -7,0 Z" />
    <circle class="icon" r="2" />
  {:else if state === 'query'}
    <circle class="icon" r="7" />
    <path class="icon" d="M-2.5,-2 Q-2.5,-4.5 0,-4.5 Q2.5,-4.5 2.5,-2 Q2.5,0 0,1 V2" />
    <circle class="dot" cy="4.5" r="0.9" />
  {:else if state === 'active' || state === 'eliminated'}
    <path class="icon" d="M4,-6 H-4 L1,0 L-4,6 H4" />
  {/if}
{/snippet}

<svg
  viewBox="0 0 {VIEWBOX.width} {VIEWBOX.height}"
  role={frame === undefined ? 'group' : 'img'}
  aria-label={frame === undefined
    ? t('net.alt')
    : labelledby === undefined
      ? t('ve.figure.alt', { k: String(step + 1), n: String(total), title })
      : undefined}
  aria-labelledby={frame === undefined ? undefined : labelledby}
  data-testid={figureId}
  data-motion={frame === undefined ? undefined : motion}
  data-playing={frame === undefined ? undefined : String(playing)}
>
  {#if frame === undefined}
    <title>{t('net.alt')}</title>
  {/if}
  <defs>
    <marker id={arrowId} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path class="head" d="M0,0 L10,5 L0,10 z" />
    </marker>
    {#if frame !== undefined}
      <marker
        id={flowArrowId}
        class="flow-head"
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerWidth="6"
        markerHeight="6"
        orient="auto"
      >
        <path class="head" d="M0,0 L10,5 L0,10 z" />
      </marker>
    {/if}
  </defs>
  {#each arcs as arc (arc.edge)}
    {@const arcState = arcStateOf(arc.edge)}
    <path
      class="arc"
      d={arcPath(arc)}
      marker-end="url(#{arcState === 'flow' ? flowArrowId : arrowId})"
      data-edge={arc.edge}
      data-state={frame === undefined ? undefined : arcState}
      data-flow={flowOf(arc.edge)}
    />
  {/each}
  {#each VARIABLES as v (v)}
    {@const pos = POS[v]}
    {@const state = stateOf(v)}
    <g data-testid={nodeId(v)} data-state={frame === undefined ? undefined : state}>
      {#if frame !== undefined}
        <title>{t('fig.node.aria', { v, state: t(`fig.state.${state}` as 'fig.state.idle') })}</title>
        {#if highlight.includes(v)}
          <rect
            class="halo"
            x={pos.x - W / 2 - 4}
            y={pos.y - H / 2 - 4}
            width={W + 8}
            height={H + 8}
            rx="12"
            data-highlight="true"
          />
        {/if}
      {/if}
      <rect
        class="box"
        x={pos.x - W / 2}
        y={pos.y - H / 2}
        width={W}
        height={H}
        rx="8"
        stroke-dasharray={v === 'C1' ? '6 4' : undefined}
      />
      {#if frame !== undefined}
        <g transform="translate({pos.x - W / 2 + 16} {pos.y - 8})" aria-hidden="true">
          {@render icon(state)}
        </g>
      {/if}
      <text class="name" x={pos.x} y={pos.y - 4} text-anchor="middle">{v}</text>
      <text class="step" x={pos.x} y={pos.y + 14} text-anchor="middle">{stateLine(v)}</text>
    </g>
  {/each}
</svg>

{#if frame !== undefined}
  <div class="figure-legend" data-testid="{prefix}-legend">
    <p class="legend-title">{t('fig.legend.title')}</p>
    <ul>
      {#each present as state (state)}
        <li data-state={state} data-testid="{prefix}-legend-{state}">
          <svg class="swatch" viewBox="-10 -10 20 20" width="20" height="20" aria-hidden="true">
            {#if state === 'idle'}
              <rect class="swatch-box" x="-8" y="-5" width="16" height="10" rx="2" />
            {:else}
              {@render icon(state)}
            {/if}
          </svg>
          <span>{t(`fig.state.${state}` as 'fig.state.idle')}</span>
        </li>
      {/each}
      {#each presentArcs as arcState (arcState)}
        <li data-arc={arcState} data-testid="{prefix}-legend-arc-{arcState}">
          <svg class="swatch swatch-arc" viewBox="-30 -12 60 24" width="60" height="24" aria-hidden="true">
            <path
              class="arc"
              data-state={arcState}
              d="M-28,0 H28"
              marker-end="url(#{arcState === 'flow' ? flowArrowId : arrowId})"
            />
          </svg>
          <span>{t(`fig.arc.${arcState}` as 'fig.arc.flow')}</span>
        </li>
      {/each}
    </ul>
  </div>
{/if}

<style>
  svg {
    display: block;
    width: 100%;
    max-width: 560px;
    height: auto;
    background: var(--panel);
    border-radius: var(--radius-card);
    font-family: var(--font-family);
  }
  .arc {
    fill: none;
    stroke: var(--border-strong);
    stroke-width: 2;
  }
  .head {
    fill: var(--border-strong);
  }
  .flow-head .head {
    fill: var(--accent);
  }
  /* Etats des arcs : epaisseur et tirete, jamais la couleur seule. */
  .arc[data-state='involved'] {
    stroke: var(--accent);
    stroke-width: 3;
  }
  .arc[data-state='flow'] {
    stroke: var(--accent);
    stroke-width: 3;
    stroke-dasharray: 8 6;
    animation: flow var(--motion-flow) linear infinite;
    animation-play-state: paused;
  }
  svg[data-playing='true'] .arc[data-state='flow'] {
    animation-play-state: running;
  }
  /* Une periode de tirets (8 + 6) vers l'arrivee : le decalage negatif fait avancer les tirets dans le sens du trace. */
  @keyframes flow {
    to {
      stroke-dashoffset: -14;
    }
  }
  .box {
    fill: var(--surface);
    stroke: var(--border-strong);
    stroke-width: 2;
  }
  .name {
    fill: var(--text);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
  }
  .step {
    fill: var(--text);
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
  }
  .halo {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2;
  }
  /* Etats des noeuds : bordure, fond, pictogramme et texte, jamais la couleur seule. */
  [data-state='observed'] .box {
    stroke: var(--text);
    stroke-width: 3;
  }
  [data-state='active'] .box {
    fill: var(--accent-soft);
    stroke: var(--accent);
    stroke-width: 3;
  }
  [data-state='eliminated'] .box {
    fill: var(--panel);
  }
  [data-state='eliminated'] .name,
  [data-state='eliminated'] .step {
    fill: var(--text-muted);
  }
  .icon {
    fill: none;
    stroke: var(--text);
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .dot {
    fill: var(--text);
  }
  [data-state='active'] .icon {
    stroke: var(--accent);
  }
  [data-state='eliminated'] .icon {
    stroke: var(--text-muted);
  }
  .figure-legend {
    margin-top: var(--space-sm);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .legend-title {
    margin: 0 0 var(--space-xs);
    font-weight: var(--weight-semibold);
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
  }
  .swatch {
    flex: none;
    width: 20px;
    height: 20px;
    background: none;
    border-radius: 0;
  }
  .swatch-arc {
    width: 60px;
    height: 24px;
  }
  .swatch-box {
    fill: var(--surface);
    stroke: var(--border-strong);
    stroke-width: 1.5;
  }
</style>
