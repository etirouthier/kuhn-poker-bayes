<script lang="ts">
  /**
   * Figure de l'arbre de cliques (INF-06) : trois boites empilees, la clique 1, le separateur, la clique 2, et deux voies
   * de message verticales de part et d'autre du separateur. Tout vient de la trace (noms, variables, tailles, numeros de
   * clique, noms des messages) et du frame (etat de chaque boite et de chaque message) : la figure ne calcule rien et
   * n'invente aucun etat (T-02-15). « Coherente » ne s'affiche que si le frame dit `calibrated`, donc si le moteur l'a etabli.
   * Un message est une table brute : sa puce porte la marque « non normalise » (bordure tiretee et Σ) dans le SVG aussi, et
   * aucune version normalisee n'est jamais placee a cote ; la table et la masse totale sont dans la bulle d'un facteur.
   * Un etat n'est jamais porte par la couleur seule : chaque etat de boite a un mot et un pictogramme, chaque message en
   * flux a ses tirets et sa pointe, un message arrive a sa coche. Les tirets ne bougent que pendant la lecture (`playing`)
   * et jamais en mouvement reduit (tokens.css coupe l'animation sous `data-motion="reduced"`).
   * Aucun nombre dans le SVG hors numeros de clique et tailles de table (des entiers lus dans la trace), aucune probabilite.
   */
  import type { CtTrace } from '../core/bn/trace'
  import { t } from '../state/locale.svelte'
  import type { BoxState, CliqueFrame, MessageState } from './anim/cliqueFrame'
  import { withSubscripts } from './notation'

  type Props = {
    trace: CtTrace
    frame: CliqueFrame
    motion?: 'full' | 'reduced'
    playing?: boolean
    /** Id de la legende d'etape qui nomme la figure. */
    labelledby?: string
    /** Etape courante (a partir de 0), nombre d'etapes et titre traduit, pour le nom de repli sans `labelledby`. */
    step?: number
    total?: number
    title?: string
  }
  let { trace, frame, motion = 'full', playing = false, labelledby, step = 0, total = 0, title = '' }: Props = $props()

  // Geometrie du viewBox (360 x 296, ecrit en clair dans la balise svg) : boites de clique 328 x 72 en haut et en bas, separateur 112 x 48 au milieu.
  const WIDTH = 360
  const CENTER = WIDTH / 2
  const CLIQUE = { x: 16, width: 328, height: 72, pad: 16 }
  const CLIQUE_Y = [8, 216] as const
  const SEP = { width: 112, height: 48, y: 124 }
  // Puce des messages : 96 de large pour que « μ » et son indice "2→1" tiennent a la taille d'etiquette (14), sans toucher la coche.
  const CHIP = { width: 96, height: 28, y: 134 }
  const LANE = { down: 62, up: 298, y1: CLIQUE_Y[0] + CLIQUE.height, y2: CLIQUE_Y[1] }

  const cliques = $derived(
    trace.cliques.map((c, k) => ({
      id: c.id,
      y: CLIQUE_Y[Math.min(k, CLIQUE_Y.length - 1)]!,
      vars: c.vars.join(' · '),
      size: c.size,
      state: (frame.boxes[String(c.id)] ?? 'idle') as BoxState,
    })),
  )
  const topId = $derived(trace.cliques[0]?.id)
  // Un message par etape `send` de la trace ; le nom (μ_{1→2}) est celui du facteur cree, la voie suit le sens.
  const messages = $derived(
    trace.steps
      .filter((s) => s.kind === 'send')
      .map((s) => {
        const factor = trace.factors[s.created[0] ?? '']
        if (factor === undefined || s.from === null || s.to === null) throw new Error('CliqueFigure : message sans facteur dans la trace')
        const key = `${s.from}-${s.to}`
        const down = s.from === topId
        return {
          key,
          from: s.from,
          to: s.to,
          down,
          x: down ? LANE.down : LANE.up,
          parts: withSubscripts(factor.name),
          state: (frame.messages[key] ?? 'idle') as MessageState,
        }
      }),
  )
  // Le separateur n'est coherent que lorsque toutes les cliques le sont : jamais plus que ce que le frame dit.
  const separatorState = $derived(
    cliques.length > 0 && cliques.every((c) => c.state === 'calibrated') ? 'calibrated' : 'idle',
  )

  const LABEL = {
    send: 'ct.box.send',
    absorb: 'ct.box.absorb',
    calibrated: 'ct.box.calibrated',
  } as const satisfies Record<Exclude<BoxState, 'idle'>, string>
</script>

{#snippet check()}
  <path class="icon" d="M-5,0 L-1.5,4 L5,-4" />
{/snippet}

{#snippet stateIcon(state: BoxState)}
  {#if state === 'calibrated'}
    {@render check()}
  {:else if state === 'send'}
    <path class="icon" d="M-5,0 H5 M1,-4 L5,0 L1,4" />
  {:else if state === 'absorb'}
    <path class="icon" d="M5,0 H-5 M-1,-4 L-5,0 L-1,4" />
  {/if}
{/snippet}

<svg
  viewBox="0 0 360 296"
  role="img"
  aria-label={labelledby === undefined ? t('ct.figure.alt', { k: String(step + 1), n: String(total), title }) : undefined}
  aria-labelledby={labelledby}
  data-testid="ct-figure"
  data-motion={motion}
  data-playing={String(playing)}
>
  <defs>
    <marker id="ct-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path class="head" d="M0,0 L10,5 L0,10 z" />
    </marker>
    <marker
      id="ct-arrow-flow"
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
  </defs>

  <!-- Les deux liens de l'arbre : clique 1 - separateur - clique 2. -->
  <path class="tree" d="M{CENTER},{LANE.y1} V{SEP.y}" />
  <path class="tree" d="M{CENTER},{SEP.y + SEP.height} V{LANE.y2}" />

  {#each cliques as c (c.id)}
    <g data-testid="ct-clique-{c.id}" data-state={c.state}>
      <rect class="box" x={CLIQUE.x} y={c.y} width={CLIQUE.width} height={CLIQUE.height} rx="8" />
      <text class="name" x={CLIQUE.x + CLIQUE.pad} y={c.y + 24}
        >{t('ct.clique', { k: String(c.id) })}<tspan class="size" dx="8">{t('ve.sizes.cells', { size: String(c.size) })}</tspan></text
      >
      <text class="vars" x={CLIQUE.x + CLIQUE.pad} y={c.y + 52}>{c.vars}</text>
      {#if c.state !== 'idle'}
        <g transform="translate({CLIQUE.x + CLIQUE.width - CLIQUE.pad - 5} {c.y + 19})" aria-hidden="true">
          {@render stateIcon(c.state)}
        </g>
        <text class="state" x={CLIQUE.x + CLIQUE.width - CLIQUE.pad - 18} y={c.y + 24} text-anchor="end"
          >{t(LABEL[c.state])}</text
        >
      {/if}
    </g>
  {/each}

  <g data-testid="ct-separator" data-state={separatorState}>
    <rect class="box" x={CENTER - SEP.width / 2} y={SEP.y} width={SEP.width} height={SEP.height} rx="8" />
    <text class="name" x={CENTER} y={SEP.y + 19} text-anchor="middle">{t('ct.separator')}</text>
    <text class="sepvars" x={CENTER} y={SEP.y + 38} text-anchor="middle">{trace.separator.vars.join(' · ')}</text>
    {#if separatorState === 'calibrated'}
      <g transform="translate({CENTER + SEP.width / 2 - 14} {SEP.y + 14})" aria-hidden="true">
        {@render check()}
      </g>
    {/if}
  </g>

  {#each messages as m (m.key)}
    <g
      data-testid="ct-msg-{m.key}"
      data-state={m.state}
      data-direction={m.down ? 'down' : 'up'}
      role="group"
      aria-label={t('ct.msg.aria', { from: String(m.from), to: String(m.to) })}
    >
      <path
        class="lane"
        d={m.down ? `M${m.x},${LANE.y1} V${LANE.y2}` : `M${m.x},${LANE.y2} V${LANE.y1}`}
        marker-end="url(#{m.state === 'flow' ? 'ct-arrow-flow' : 'ct-arrow'})"
      />
      <rect
        class="chip"
        x={m.x - CHIP.width / 2}
        y={CHIP.y}
        width={CHIP.width}
        height={CHIP.height}
        rx={CHIP.height / 2}
        stroke-dasharray="6 4"
      />
      <text class="sigma" x={m.x - CHIP.width / 2 + 12} y={CHIP.y + 19}>Σ</text>
      <text class="mu" x={m.x - CHIP.width / 2 + 28} y={CHIP.y + 19}
        >{#each m.parts as part, i (i)}{#if part.sub}<tspan class="sub" dy="4">{part.text}</tspan>{:else if i > 0 && m.parts[i - 1]?.sub}<tspan dy="-4">{part.text}</tspan>{:else}{part.text}{/if}{/each}</text
      >
      {#if m.state === 'done'}
        <g class="done-mark" transform="translate({m.x + CHIP.width / 2 - 14} {CHIP.y + CHIP.height / 2})" aria-hidden="true">
          {@render check()}
        </g>
      {/if}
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
  .tree {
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
  .box {
    fill: var(--surface);
    stroke: var(--border-strong);
    stroke-width: 2;
  }
  .name {
    fill: var(--text);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
  }
  .size {
    font-weight: var(--weight-regular);
  }
  .vars {
    fill: var(--text);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
  }
  .sepvars {
    fill: var(--text);
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
  }
  .state {
    fill: var(--text);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
  }
  /* Etats des boites : bordure, fond, pictogramme et mot, jamais la couleur seule. */
  [data-state='send'] .box,
  [data-state='absorb'] .box {
    fill: var(--accent-soft);
    stroke: var(--accent);
    stroke-width: 3;
  }
  [data-state='calibrated'] .box {
    fill: var(--success-soft);
    stroke: var(--success);
    stroke-width: 3;
  }
  [data-state='calibrated'] .state {
    fill: var(--success);
  }
  .icon {
    fill: none;
    stroke: var(--text);
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  [data-state='send'] .icon,
  [data-state='absorb'] .icon {
    stroke: var(--accent);
  }
  [data-state='calibrated'] .icon {
    stroke: var(--success);
  }
  /* Voies de message : trait plein au repos et a l'arrivee ; tirets epais et pointe de flux pendant l'envoi. */
  .lane {
    fill: none;
    stroke: var(--border-strong);
    stroke-width: 2;
  }
  [data-state='flow'] .lane {
    stroke: var(--accent);
    stroke-width: 3;
    stroke-dasharray: 8 6;
    animation: flow var(--motion-flow) linear infinite;
    animation-play-state: paused;
  }
  svg[data-playing='true'] [data-state='flow'] .lane {
    animation-play-state: running;
  }
  /* Une periode de tirets (8 + 6) vers l'arrivee : le decalage negatif fait avancer les tirets dans le sens du trace. */
  @keyframes flow {
    to {
      stroke-dashoffset: -14;
    }
  }
  /* Puce d'un message : bordure tiretee (stroke-dasharray en attribut) et Σ = table brute, non normalisee. */
  .chip {
    fill: var(--surface);
    stroke: var(--border-strong);
    stroke-width: 2;
  }
  [data-state='flow'] .chip {
    stroke: var(--accent);
  }
  .sigma,
  .mu {
    fill: var(--text);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
  }
  /* Indice de μ_{2→1} : meme taille d'etiquette que le reste de la figure (plancher de 14 px, quatre tailles), seul le
     decalage vertical (dy) le place en indice. */
  .sub {
    font-size: var(--size-label);
  }
  .done-mark .icon {
    stroke: var(--text);
  }
</style>
