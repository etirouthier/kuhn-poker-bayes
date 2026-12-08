<script lang="ts">
  /**
   * Figure du reseau bayesien du Kuhn poker (cinq noeuds, un arc par couple de PARENTS). Sans `frame`, c'est la
   * figure statique de la section #reseau (prefixe `net`) ; la mise en page vient de graphLayout.ts. C1 est en
   * pointille : J2 ne voit jamais cette carte.
   */
  import { PARENTS } from '../core/kuhn/network'
  import { t } from '../state/locale.svelte'
  import { H, POS, VIEWBOX, W, arcPoints, compactPath, type Variable } from './graphLayout'

  type Props = {
    prefix?: 'net' | 've'
  }
  let { prefix = 'net' }: Props = $props()

  const VARIABLES = Object.keys(POS) as Variable[]

  // Un arc par couple (parent, enfant) de PARENTS : jamais ecrit a la main.
  const arcs = VARIABLES.flatMap((child) =>
    (PARENTS[child] as readonly Variable[]).map((parent) => ({
      parent,
      child,
      d: compactPath(arcPoints(parent, child)),
    })),
  )

  const arrowId = $derived(`${prefix}-arrow`)
</script>

<svg
  viewBox="0 0 {VIEWBOX.width} {VIEWBOX.height}"
  role="group"
  aria-label={t('net.alt')}
  data-testid="network-figure"
>
  <title>{t('net.alt')}</title>
  <defs>
    <marker id={arrowId} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path class="head" d="M0,0 L10,5 L0,10 z" />
    </marker>
  </defs>
  {#each arcs as arc (`${arc.parent}-${arc.child}`)}
    <path class="arc" d={arc.d} marker-end="url(#{arrowId})" data-edge={`${arc.parent}-${arc.child}`} />
  {/each}
  {#each VARIABLES as v (v)}
    {@const pos = POS[v]}
    <g data-testid={`node-${v}`}>
      <rect
        class="box"
        x={pos.x - W / 2}
        y={pos.y - H / 2}
        width={W}
        height={H}
        rx="8"
        stroke-dasharray={v === 'C1' ? '6 4' : undefined}
      />
      <text class="name" x={pos.x} y={pos.y - 4} text-anchor="middle">{v}</text>
      <text class="step" x={pos.x} y={pos.y + 14} text-anchor="middle">{t(`net.${v}.step` as 'net.C1.step')}</text>
    </g>
  {/each}
</svg>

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
</style>
