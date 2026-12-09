<script lang="ts">
  /**
   * Section #inference (module 1) : la situation du calculateur, puis l'elimination de variables de
   * P(C1 | C2, A1) pas a pas (INF-04) avec le lecteur complet de WEB-06 : lecture, pause, rejouer, vitesse,
   * curseur d'etape, remise a zero automatique quand la situation change. Le titre et la phrase de chaque etape
   * viennent de frameAt, qui ne lit que la trace du moteur ; aucun nombre du jeu n'est ecrit ici. Le scenario
   * est lu, jamais ecrit.
   * Sous la legende d'etape, la figure du reseau (NetworkGraph) montre l'etat de chaque variable d'apres le frame.
   * L'etagere des facteurs vivants (FactorShelf) suit la trace : sous la figure en une colonne, a droite des 960 px.
   * Les sous-sections suivantes (cliques, concordance, loi jointe, frequences, point de vue exterieur) viennent
   * avec les plans suivants.
   */
  import { untrack } from 'svelte'
  import { vePlayer, veSituationKey, veTrace } from '../state/inference.svelte'
  import { t } from '../state/locale.svelte'
  import { motionMode } from '../state/motion.svelte'
  import { scenario } from '../state/scenario.svelte'
  import { frameAt, renderMsg } from './anim/frame'
  import FactorShelf from './FactorShelf.svelte'
  import NetworkGraph from './NetworkGraph.svelte'
  import PlayerControls from './PlayerControls.svelte'
  import StepCaption from './StepCaption.svelte'

  const trace = $derived(veTrace())
  const frame = $derived(frameAt(trace, vePlayer.step))
  const total = $derived(trace.steps.length)
  const frameTitle = $derived(renderMsg(frame.title, t))

  // Changer la situation remet l'animation a l'etape 0, en pause (ctl.reset.auto). syncSituation ecrit dans le
  // lecteur : l'appel est hors suivi, l'effet ne depend que de la cle.
  $effect(() => {
    const key = veSituationKey()
    untrack(() => vePlayer.syncSituation(key))
  })
</script>

<section id="inference" aria-labelledby="inference-title">
  <h2 id="inference-title">{t('inf.title')}</h2>
  <p class="lead">{t('inf.lead')}</p>
  <nav aria-label={t('inf.nav.aria')}>
    <a href="#inf-elimination">{t('inf.nav.elim')}</a>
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
            step={vePlayer.step}
            {total}
            title={frameTitle}
          />
        </div>
      </div>

      <div class="ve-side">
        <FactorShelf {trace} step={vePlayer.step} prefix="ve" />
      </div>
    </div>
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
