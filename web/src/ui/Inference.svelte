<script lang="ts">
  /**
   * Section #inference (module 1) : la situation du calculateur, puis l'elimination de variables de
   * P(C1 | C2, A1) pas a pas (INF-04) avec le lecteur complet de WEB-06 : lecture, pause, rejouer, vitesse,
   * curseur d'etape, remise a zero automatique quand la situation change. Le titre et la phrase de chaque etape
   * viennent de frameAt, qui ne lit que la trace du moteur ; aucun nombre du jeu n'est ecrit ici. Le scenario
   * est lu, jamais ecrit.
   * Sous la legende d'etape, la figure du reseau (NetworkGraph) montre l'etat de chaque variable d'apres le frame.
   * L'etagere des facteurs vivants (FactorShelf) suit la trace : sous la figure en une colonne, a droite des 960 px.
   * Chaque facteur est un bouton : il ouvre sa bulle (FactorBubble) sous l'etagere et, au survol ou au focus, met sa
   * portee en evidence sur la figure. La bulle reste ouverte tant que son facteur existe (bubbleAfterStep) ; sinon elle
   * se ferme et l'annonce. Le focus revient au facteur a la fermeture.
   * Le choix de l'ordre d'elimination (OrderPicker) est au-dessus des controles, la table des tailles et la comparaison
   * des ordres (SizeTable) sous la bulle. Changer l'ordre change la trace, donc la cle de situation : l'animation
   * repart de l'etape 0, en pause, et la bulle se ferme.
   * La sous-section #inf-cliques anime la meme question par le passage de messages sur l'arbre de cliques (INF-06) avec les
   * memes composants (lecteur, legende, etagere, bulle, prefixe `ct`) et son propre lecteur, sa propre bulle et sa propre cle
   * de situation : les deux animations ne se pilotent jamais (T-02-33), et changer l'ordre d'elimination ne remet pas l'arbre
   * a zero. Un message est toujours une table brute avec sa masse totale (bulle), jamais une version normalisee.
   * La sous-section #inf-concord compare les trois methodes exactes (elimination, arbre de cliques, enumeration de la loi jointe)
   * et le calculateur : concordance() calcule les egalites avec Rational.eq, le panneau les affiche. Aucune animation : l'etat
   * change instantanement avec la situation et l'ordre d'elimination.
   * La sous-section #inf-joint montre la loi jointe C1 x C2 a trois niveaux d'evidence (INF-08) : jointLevels() donne les
   * cases, les genres et les totaux, JointTable les affiche. Le niveau choisi (jtStage) est un etat de lecture, la
   * situation est lue du calculateur ; aucune animation.
   * La sous-section #inf-freq compte les memes probabilites sur 1 000 donnes (INF-09) : naturalFrequencies() donne les
   * effectifs exacts, leur arrondi et le posterior exact, FrequencyTree les affiche ; aucune animation.
   * La sous-section #inf-exterieur change de question (INF-03) : un observateur voit les coups des deux joueurs, aucune carte,
   * et se demande si J2 gagne. OutsideView lit les coups observes et la strategie de J2 (six curseurs) dans le store, le moteur
   * (outside) donne le resultat et le detail ; la CPD de J2 entre dans toute la chaine du module. Aucune animation.
   */
  import { tick, untrack } from 'svelte'
  import { bayesTable } from '../core/kuhn/calculator'
  import { concordance } from '../core/kuhn/concordance'
  import { naturalFrequencies } from '../core/kuhn/frequencies'
  import { jointLevels } from '../core/kuhn/jointTable'
  import {
    ctBubble,
    ctPlayer,
    ctSituationKey,
    ctTrace,
    inferenceNetwork,
    jtStage,
    veBubble,
    vePlayer,
    veOrder,
    veOrderCosts,
    veSituationKey,
    veTrace,
  } from '../state/inference.svelte'
  import { t } from '../state/locale.svelte'
  import { motionMode } from '../state/motion.svelte'
  import { scenario } from '../state/scenario.svelte'
  import { bubbleAfterStep, hoverScope } from './anim/bubble'
  import { cliqueFrameAt } from './anim/cliqueFrame'
  import { frameAt, renderMsg } from './anim/frame'
  import CliqueFigure from './CliqueFigure.svelte'
  import ConcordancePanel from './ConcordancePanel.svelte'
  import FactorBubble from './FactorBubble.svelte'
  import FactorShelf from './FactorShelf.svelte'
  import FrequencyTree from './FrequencyTree.svelte'
  import JointTable from './JointTable.svelte'
  import NetworkGraph from './NetworkGraph.svelte'
  import OrderPicker from './OrderPicker.svelte'
  import OutsideView from './OutsideView.svelte'
  import PlayerControls from './PlayerControls.svelte'
  import SizeTable from './SizeTable.svelte'
  import StepCaption from './StepCaption.svelte'

  const trace = $derived(veTrace())
  const orderCosts = $derived(veOrderCosts())
  const frame = $derived(frameAt(trace, vePlayer.step))
  const total = $derived(trace.steps.length)
  const frameTitle = $derived(renderMsg(frame.title, t))

  // Facteur ouvert, juge par la regle de fermeture sur l'etape courante : un facteur qui n'existe pas a cette etape n'a
  // pas de bulle, meme avant que l'effet ci-dessous ne l'ait fermee (jamais de table d'un facteur absent, T-02-32).
  const shownId = $derived(bubbleAfterStep(trace, vePlayer.step, veBubble.open).open)
  const openFactor = $derived(shownId === null ? null : (trace.factors[shownId] ?? null))
  // Facteur survole ou focalise (son id) ; la portee passee a la figure est lue sur l'etape courante, donc un facteur
  // consomme ou une trace qui change efface la mise en evidence sans attendre un mouseleave qui ne viendra pas.
  let hoveredId = $state<string | null>(null)
  const hovered = $derived(hoverScope(trace, vePlayer.step, hoveredId))
  // Annonce de fermeture automatique : `seq` recree le noeud, donc la phrase est relue meme repetee.
  let notice = $state({ seq: 0, on: false })

  // Changer la situation remet l'animation a l'etape 0, en pause (ctl.reset.auto), et ferme la bulle. syncSituation
  // ecrit dans le lecteur : l'appel est hors suivi, l'effet ne depend que de la cle.
  $effect(() => {
    const key = veSituationKey()
    untrack(() => {
      if (vePlayer.syncSituation(key)) veBubble.open = null
    })
  })

  // A chaque changement d'etape ou de trace : la bulle reste ouverte si son facteur existe, sinon elle se ferme et
  // l'annonce (T-02-32). L'ecriture est hors suivi ; la bulle ouverte n'est pas une dependance de l'effet.
  $effect(() => {
    const next = bubbleAfterStep(trace, vePlayer.step, untrack(() => veBubble.open))
    untrack(() => {
      if (next.open !== veBubble.open) veBubble.open = next.open
      if (next.gone) notice = { seq: notice.seq + 1, on: true }
    })
  })

  /** Ferme la bulle et rend le focus au bouton du facteur (s'il est encore sur l'etagere). */
  async function close(id: string): Promise<void> {
    veBubble.open = null
    await tick()
    document.getElementById(`ve-chip-${id}`)?.focus()
  }

  function toggle(id: string): void {
    if (veBubble.open === id) {
      void close(id)
      return
    }
    veBubble.open = id
    notice = { seq: notice.seq + 1, on: false }
  }

  // ---- Arbre de cliques (INF-06) : meme mecanique que l'elimination, etat et lecteur propres (prefixe `ct`). ----
  const ct = $derived(ctTrace())
  const ctFrame = $derived(cliqueFrameAt(ct, ctPlayer.step))
  const ctTotal = $derived(ct.steps.length)
  const ctFrameTitle = $derived(renderMsg(ctFrame.title, t))
  // La mention de coherence suit la phrase de l'etape quand le moteur l'a etablie (ctFrame.extra non nul).
  const ctCaption = $derived(
    [renderMsg(ctFrame.caption, t), ctFrame.extra === null ? '' : renderMsg(ctFrame.extra, t)].filter((x) => x !== '').join(' '),
  )
  const ctShownId = $derived(bubbleAfterStep(ct, ctPlayer.step, ctBubble.open).open)
  const ctOpenFactor = $derived(ctShownId === null ? null : (ct.factors[ctShownId] ?? null))
  let ctNotice = $state({ seq: 0, on: false })
  // Tailles lues dans la trace : une par valeur distincte, ecrites avec la meme phrase que les tables de l'elimination.
  const cells = (size: number): string => t('ve.sizes.cells', { size: String(size) })
  const ctSizeNote = $derived(
    t('ct.size.note', {
      clique: [...new Set(ct.cliques.map((c) => c.size))].map(cells).join(', '),
      sep: cells(ct.separator.size),
    }),
  )

  $effect(() => {
    const key = ctSituationKey()
    untrack(() => {
      if (ctPlayer.syncSituation(key)) ctBubble.open = null
    })
  })

  $effect(() => {
    const next = bubbleAfterStep(ct, ctPlayer.step, untrack(() => ctBubble.open))
    untrack(() => {
      if (next.open !== ctBubble.open) ctBubble.open = next.open
      if (next.gone) ctNotice = { seq: ctNotice.seq + 1, on: true }
    })
  })

  // ---- Concordance (INF-07) : trois methodes et le calculateur, comparees par le moteur ; aucun etat propre. ----
  const concord = $derived(concordance(inferenceNetwork(), scenario.c2, scenario.a1, veOrder()))

  // ---- Loi jointe (INF-08) : les trois niveaux sont calcules ensemble, le niveau choisi est lu dans jtStage. ----
  const joint = $derived(jointLevels(inferenceNetwork(), scenario.c2, scenario.a1))
  const bayes = $derived(bayesTable(inferenceNetwork(), scenario.c2, scenario.a1))

  // ---- Frequences naturelles (INF-09) : effectifs exacts et arrondis du moteur, posterior exact. ----
  const frequencies = $derived(naturalFrequencies(inferenceNetwork(), scenario.c2, scenario.a1))

  async function ctClose(id: string): Promise<void> {
    ctBubble.open = null
    await tick()
    document.getElementById(`ct-chip-${id}`)?.focus()
  }

  function ctToggle(id: string): void {
    if (ctBubble.open === id) {
      void ctClose(id)
      return
    }
    ctBubble.open = id
    ctNotice = { seq: ctNotice.seq + 1, on: false }
  }
</script>

<section id="inference" aria-labelledby="inference-title">
  <h2 id="inference-title">{t('inf.title')}</h2>
  <p class="lead">{t('inf.lead')}</p>
  <nav aria-label={t('inf.nav.aria')}>
    <a href="#inf-elimination">{t('inf.nav.elim')}</a>
    <a href="#inf-cliques">{t('inf.nav.cliques')}</a>
    <a href="#inf-concord">{t('inf.nav.concord')}</a>
    <a href="#inf-joint">{t('inf.nav.joint')}</a>
    <a href="#inf-freq">{t('inf.nav.freq')}</a>
    <a href="#inf-exterieur">{t('inf.nav.outside')}</a>
  </nav>

  <div class="recap" data-testid="inf-recap">
    <h3>{t('inf.recap.title')}</h3>
    <p>
      {t('inf.recap.text', {
        card: t(`card.${scenario.c2}.name`),
        action: t(`action.${scenario.a1}`),
        profile: t(`profile.${scenario.profile}.name`),
      })}
    </p>
    <p>{t('inf.recap.query')}</p>
    <a href="#calculateur">{t('inf.recap.change')}</a>
  </div>

  <section
    id="inf-elimination"
    class="sub"
    aria-labelledby="inf-elimination-title"
    data-motion={motionMode()}
  >
    <h3 id="inf-elimination-title">{t('ve.title')}</h3>
    <p>{t('ve.intro', { vars: trace.eliminable.join(', ') })}</p>

    <div class="ve-layout">
      <div class="ve-main">
        <OrderPicker />

        <PlayerControls player={vePlayer} prefix="ve" {total} stepTitle={frameTitle} motion={motionMode()} />

        <StepCaption
          prefix="ve"
          step={vePlayer.step}
          {total}
          playing={vePlayer.playing}
          kind={frame.kind}
          title={frameTitle}
          caption={renderMsg(frame.caption, t)}
        />

        <div>
          <NetworkGraph
            {frame}
            prefix="ve"
            motion={motionMode()}
            playing={vePlayer.playing}
            labelledby="ve-caption-title"
            highlight={hovered}
            step={vePlayer.step}
            {total}
            title={frameTitle}
          />
        </div>
      </div>

      <div class="ve-side">
        <FactorShelf
          {trace}
          step={vePlayer.step}
          prefix="ve"
          open={veBubble.open}
          ontoggle={toggle}
          onhover={(id) => (hoveredId = id)}
        />
        {#if openFactor !== null}
          {#key openFactor.id}
            <FactorBubble factor={openFactor} prefix="ve" onclose={() => void close(openFactor.id)} />
          {/key}
        {/if}
        <p class="visually-hidden" role="status" data-testid="ve-bubble-status">
          {#key notice.seq}{notice.on ? t('fac.bubble.gone') : ''}{/key}
        </p>
        <SizeTable {trace} step={vePlayer.step} costs={orderCosts} />
      </div>
    </div>
  </section>

  <section
    id="inf-cliques"
    class="sub"
    aria-labelledby="inf-cliques-title"
    data-motion={motionMode()}
  >
    <h3 id="inf-cliques-title">{t('ct.title')}</h3>
    <p>{t('ct.intro')}</p>

    <div class="ve-layout">
      <div class="ve-main">
        <PlayerControls player={ctPlayer} prefix="ct" total={ctTotal} stepTitle={ctFrameTitle} motion={motionMode()} />

        <StepCaption
          prefix="ct"
          step={ctPlayer.step}
          total={ctTotal}
          playing={ctPlayer.playing}
          kind={ctFrame.kind}
          title={ctFrameTitle}
          caption={ctCaption}
        />

        <div>
          <CliqueFigure
            trace={ct}
            frame={ctFrame}
            motion={motionMode()}
            playing={ctPlayer.playing}
            labelledby="ct-caption-title"
            step={ctPlayer.step}
            total={ctTotal}
            title={ctFrameTitle}
          />
        </div>
      </div>

      <div class="ve-side">
        <FactorShelf trace={ct} step={ctPlayer.step} prefix="ct" open={ctBubble.open} ontoggle={ctToggle} />
        {#if ctOpenFactor !== null}
          {#key ctOpenFactor.id}
            <FactorBubble factor={ctOpenFactor} prefix="ct" onclose={() => void ctClose(ctOpenFactor.id)} />
          {/key}
        {/if}
        <p class="visually-hidden" role="status" data-testid="ct-bubble-status">
          {#key ctNotice.seq}{ctNotice.on ? t('fac.bubble.gone') : ''}{/key}
        </p>
        <p class="note" data-testid="ct-size-note">{ctSizeNote}</p>
      </div>
    </div>
  </section>

  <section id="inf-concord" class="sub" aria-labelledby="inf-concord-title">
    <h3 id="inf-concord-title">{t('cc.title')}</h3>
    <ConcordancePanel data={concord} c2={scenario.c2} a1={scenario.a1} />
  </section>

  <section id="inf-joint" class="sub" aria-labelledby="inf-joint-title">
    <h3 id="inf-joint-title">{t('jt.title')}</h3>
    <p>{t('jt.lead')}</p>
    <JointTable
      levels={joint}
      stage={jtStage.value}
      c2={scenario.c2}
      a1={scenario.a1}
      {bayes}
      onstage={(s) => (jtStage.value = s)}
    />
  </section>

  <section id="inf-freq" class="sub" aria-labelledby="inf-freq-title">
    <FrequencyTree data={frequencies} c2={scenario.c2} a1={scenario.a1} {bayes} />
  </section>

  <section id="inf-exterieur" class="sub" aria-labelledby="inf-exterieur-title">
    <h3 id="inf-exterieur-title">{t('out.title')}</h3>
    <p>{t('out.lead')}</p>
    <OutsideView />
  </section>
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
  h3 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .lead {
    margin: 0 0 var(--space-md);
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    column-gap: var(--space-lg);
    margin-bottom: var(--space-md);
  }
  a {
    color: var(--accent);
    text-decoration: underline;
  }
  nav a {
    display: inline-flex;
    align-items: center;
    min-height: var(--touch-min);
  }
  .recap {
    box-sizing: border-box;
    margin-bottom: var(--space-lg);
    padding: var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  .recap p {
    margin: 0 0 var(--space-sm);
  }
  .recap a {
    display: inline-flex;
    align-items: center;
    min-height: var(--touch-min);
  }
  .sub {
    padding-top: var(--space-lg);
    border-top: 1px solid var(--border);
  }
  .ve-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-lg);
  }
  .ve-main,
  .ve-side {
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
    min-width: 0;
  }
  .note {
    margin: 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  @media (min-width: 640px) {
    section {
      margin-top: var(--space-2xl);
    }
  }
  /* Deux colonnes au-dela de 960 px (02-UI-SPEC) : controles, legende et figure a gauche ; l'etagere des facteurs (puis la bulle et les tailles) a droite. */
  @media (min-width: 960px) {
    .ve-layout {
      grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
      column-gap: 32px;
    }
  }
</style>
