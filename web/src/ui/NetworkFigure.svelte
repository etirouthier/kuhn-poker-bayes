<script lang="ts">
  /**
   * Section #reseau (D-02) : le reseau bayesien du Kuhn poker, schema statique dessine depuis PARENTS,
   * puis la definition de la CPD de J1 (θ, φ) et ses valeurs pour le profil actif, via Frac (WEB-04).
   * Seule la mise en page (positions des cinq noeuds) est ecrite a la main : les arcs sont calcules
   * depuis PARENTS, un par couple (parent, enfant). C1 est en pointille : J2 ne voit jamais cette carte.
   */
  import { CARDS, PARENTS } from '../core/kuhn/network'
  import { t } from '../state/locale.svelte'
  import { currentP1, scenario } from '../state/scenario.svelte'
  import Frac from './Frac.svelte'

  type Variable = keyof typeof PARENTS
  const W = 128
  const H = 48
  const ROW_GAP = 88
  const BYPASS = 20 // marge entre l'arc de contournement et le bord gauche des noeuds

  // Colonne gauche : C1, A1, A3 ; colonne droite : C2, A2 (mise en page, pas une donnee du jeu).
  const POS: Record<Variable, { x: number; y: number }> = {
    C1: { x: 100, y: 48 },
    A1: { x: 100, y: 48 + ROW_GAP },
    A3: { x: 100, y: 48 + 2 * ROW_GAP },
    C2: { x: 260, y: 48 },
    A2: { x: 260, y: 48 + ROW_GAP },
  }
  const VARIABLES = Object.keys(POS) as Variable[]

  /** Trace d'un arc selon la position relative des deux noeuds ; un arc qui saute un noeud le contourne. */
  function arcPath(parent: Variable, child: Variable): string {
    const a = POS[parent]
    const b = POS[child]
    if (a.y === b.y) {
      return a.x < b.x ? `M${a.x + W / 2},${a.y} H${b.x - W / 2}` : `M${a.x - W / 2},${a.y} H${b.x + W / 2}`
    }
    if (a.x === b.x) {
      if (b.y - a.y === ROW_GAP) return `M${a.x},${a.y + H / 2} V${b.y - H / 2}`
      const left = a.x - W / 2 - BYPASS
      return `M${a.x - W / 2},${a.y} H${left} V${b.y} H${b.x - W / 2}`
    }
    const side = b.x < a.x ? -1 : 1
    return `M${a.x},${a.y + H / 2} V${b.y} H${b.x - (side * W) / 2}`
  }

  // Un arc par couple (parent, enfant) de PARENTS : jamais ecrit a la main.
  const arcs = VARIABLES.flatMap((child) =>
    (PARENTS[child] as readonly Variable[]).map((parent) => ({ parent, child, d: arcPath(parent, child) })),
  )

  const p1 = $derived(currentP1())
  const profileName = $derived(t(`profile.${scenario.profile}.name` as 'profile.nash.name'))

  /** « θ_c » -> θ avec indice : les indices sont rendus en <sub>. */
  function withSubscripts(text: string): { text: string; sub: boolean }[] {
    return text
      .split(/(_[A-Za-z])/)
      .filter((part) => part !== '')
      .map((part) => (/^_[A-Za-z]$/.test(part) ? { text: part.slice(1), sub: true } : { text: part, sub: false }))
  }
</script>

<section id="reseau" aria-labelledby="reseau-title">
  <h2 id="reseau-title">{t('net.title')}</h2>
  <p class="lead">{t('net.lead')}</p>

  <svg viewBox="0 0 360 272" role="group" aria-label={t('net.alt')} data-testid="network-figure">
    <title>{t('net.alt')}</title>
    <defs>
      <marker id="net-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path class="head" d="M0,0 L10,5 L0,10 z" />
      </marker>
    </defs>
    {#each arcs as arc (`${arc.parent}-${arc.child}`)}
      <path class="arc" d={arc.d} marker-end="url(#net-arrow)" data-edge={`${arc.parent}-${arc.child}`} />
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
  <p class="legend">{t('net.legend.hidden')}</p>

  <p class="def">{#each withSubscripts(t('net.theta')) as part}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}</p>
  <p class="def">{#each withSubscripts(t('net.phi')) as part}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}</p>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="scroll" role="region" tabindex="0" aria-labelledby="net-table-caption">
    <table data-testid="cpd-table">
      <caption id="net-table-caption">{t('net.table.caption', { profile: profileName })}</caption>
      <thead>
        <tr>
          <th scope="col" class="first">{t('bayes.card')}</th>
          <th scope="col">θ</th>
          <th scope="col">φ</th>
        </tr>
      </thead>
      <tbody>
        {#each CARDS as card (card)}
          <tr data-testid={`cpd-row-${card}`}>
            <th scope="row" class="first">{t(`card.${card}.name`)}</th>
            <td><Frac value={p1.bet[card]} /></td>
            <td><Frac value={p1.call[card]} /></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <p class="soon">{t('net.soon')}</p>
</section>

<style>
  section {
    margin-top: var(--space-xl);
  }
  h2 {
    margin: 0 0 var(--space-md);
    font-size: var(--size-heading);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-heading);
  }
  .lead {
    margin: 0 0 var(--space-md);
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
  .legend {
    margin: var(--space-sm) 0 var(--space-md);
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .def {
    margin: 0 0 var(--space-sm);
  }
  .scroll {
    max-width: 560px;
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
  .first {
    text-align: left;
  }
  tbody th {
    font-weight: var(--weight-regular);
  }
  .soon {
    margin: var(--space-md) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  @media (min-width: 640px) {
    section {
      margin-top: var(--space-2xl);
    }
  }
</style>
