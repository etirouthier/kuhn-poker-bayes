<script lang="ts">
  /**
   * Arbre de jeu complet (D-01), SVG fait main, orientation gauche-droite. Rien n'est ecrit a la main
   * sauf la mise en page : les chemins, les gains de J2 et le joueur qui se couche viennent de
   * leafSummaries() (WEB-04) ; l'arbre est reconstruit a partir des chemins. Les gains passent par Frac.
   * La legende de chaque feuille (abattage, J1 ou J2 se couche) suit leaf.folder, jamais le signe du gain.
   * Une paire symetrique de gains (±g) n'a qu'un role d'affichage du montant : le signe depend de la carte la plus forte.
   */
  import { leafSummaries, type LeafSummary } from '../core/kuhn/tree'
  import { Rational } from '../core/num/rational'
  import { t } from '../state/locale.svelte'
  import Frac from './Frac.svelte'

  const R = 16 // rayon d'un noeud de decision (disque de 32)
  const LEAF_R = 5
  const NODE_X = [18, 98, 178] // colonne selon la profondeur (J1, J2, J1)
  const LEAF_X = 252
  const LEAF_Y0 = 56
  const LEAF_STEP = 56

  type TNode = {
    action: string | null
    depth: number
    children: TNode[]
    leaf: LeafSummary | null
    x: number
    y: number
  }

  // Arbre reconstruit a partir des chemins de feuilles ; les feuilles gardent l'ordre de leafSummaries().
  const leaves = leafSummaries()
  const root: TNode = { action: null, depth: 0, children: [], leaf: null, x: NODE_X[0]!, y: 0 }
  leaves.forEach((leaf, i) => {
    let node = root
    leaf.path.forEach((action, d) => {
      let child = node.children.find((c) => c.action === action)
      const isLeaf = d === leaf.path.length - 1
      if (!child) {
        child = {
          action,
          depth: d + 1,
          children: [],
          leaf: isLeaf ? leaf : null,
          x: isLeaf ? LEAF_X : NODE_X[d + 1]!,
          y: isLeaf ? LEAF_Y0 + i * LEAF_STEP : 0,
        }
        node.children.push(child)
      }
      node = child
    })
  })
  // Un noeud de decision se place au milieu de ses enfants.
  function place(node: TNode): number {
    if (node.children.length > 0) {
      const ys = node.children.map(place)
      node.y = (Math.min(...ys) + Math.max(...ys)) / 2
    }
    return node.y
  }
  place(root)

  type Edge = { d: string; labelX: number; labelY: number; action: string }
  const decisions: TNode[] = []
  const edges: Edge[] = []
  const leafNodes: TNode[] = []
  function walk(node: TNode): void {
    if (node.leaf) leafNodes.push(node)
    else decisions.push(node)
    for (const child of node.children) {
      const x0 = node.x + R
      const elbow = x0 + 6
      const x1 = child.x - (child.leaf ? LEAF_R : R)
      edges.push({
        d: `M${x0},${node.y} H${elbow} V${child.y} H${x1}`,
        labelX: (elbow + x1) / 2,
        labelY: child.y - 6,
        action: child.action ?? '',
      })
      walk(child)
    }
  }
  walk(root)

  const isPair = (gains: number[]) => gains.length === 2 && gains[0] === -gains[1]!
  const owner = (depth: number) => (depth % 2 === 0 ? t('tree.j1') : t('tree.j2'))
</script>

<figure class="tree">
  <h3 id="tree-heading">{t('tree.title')}</h3>
  <svg viewBox="0 0 360 336" role="group" aria-label={t('tree.alt')} data-testid="game-tree">
    <title>{t('tree.alt')}</title>
    {#each edges as edge (edge.d)}
      <path class="edge" d={edge.d} />
      <text class="action" x={edge.labelX} y={edge.labelY} text-anchor="middle">{t(`action.${edge.action}` as 'action.mise')}</text>
    {/each}
    {#each decisions as node (`${node.depth}-${node.x}-${node.y}`)}
      <circle class="node" cx={node.x} cy={node.y} r={R} />
      <text class="who" x={node.x} y={node.y} text-anchor="middle" dominant-baseline="central">{owner(node.depth)}</text>
    {/each}
    {#each leafNodes as node (node.leaf!.path.join('-'))}
      {@const leaf = node.leaf!}
      <g data-testid={`leaf-${leaf.path.join('-')}`} data-gains={leaf.gains.join(',')}>
        <circle class="node" cx={node.x} cy={node.y} r={LEAF_R} />
        <foreignObject x={node.x + 10} y={node.y - 22} width={360 - node.x - 12} height="48">
          <div class="gain">
            <div class="amount">
              {#if isPair(leaf.gains)}
                <span>±&nbsp;</span><Frac value={Rational.of(leaf.gains[1]!)} />
              {:else}
                {#each leaf.gains as g, i (g)}
                  {#if i > 0}<span>, </span>{/if}<Frac value={Rational.of(g)} signed />
                {/each}
              {/if}
            </div>
            <div class="caption">
              {#if leaf.folder === 0}
                {t('tree.showdown')}
              {:else if leaf.folder === 2}
                {t('tree.fold.j2')}
              {:else}
                {t('tree.fold.j1')}
              {/if}
            </div>
          </div>
        </foreignObject>
      </g>
    {/each}
  </svg>
  <figcaption>
    <p>{t('tree.legend')}</p>
    <p>{t('tree.pm')}</p>
  </figcaption>
</figure>

<style>
  .tree {
    margin: var(--space-lg) 0 0;
  }
  h3 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  svg {
    display: block;
    width: 100%;
    max-width: 560px;
    height: auto;
    background: var(--panel);
    border-radius: var(--radius-card);
    font-family: var(--font-family);
  }
  .edge {
    fill: none;
    stroke: var(--border-strong);
    stroke-width: 2;
  }
  .node {
    fill: var(--surface);
    stroke: var(--border-strong);
    stroke-width: 2;
  }
  .who {
    fill: var(--text);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
  }
  .action {
    fill: var(--text);
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    /* Halo : le texte reste lisible s'il frole un trait. */
    paint-order: stroke;
    stroke: var(--panel);
    stroke-width: 4px;
    stroke-linejoin: round;
  }
  .gain {
    color: var(--text);
    line-height: var(--lh-label);
  }
  .amount {
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
    white-space: nowrap;
  }
  .caption {
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
  }
  figcaption {
    max-width: 560px;
    margin-top: var(--space-sm);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  figcaption p {
    margin: 0 0 var(--space-xs);
  }
</style>
