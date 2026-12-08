<script lang="ts">
  /**
   * Section #inference (module 1) : la situation du calculateur, puis l'elimination de variables de
   * P(C1 | C2, A1) pas a pas (INF-04, WEB-06). Le titre et la phrase de chaque etape viennent de frameAt, qui ne
   * lit que la trace du moteur ; aucun nombre du jeu n'est ecrit ici. Le scenario est lu, jamais ecrit.
   * Les sous-sections suivantes (cliques, concordance, loi jointe, frequences, point de vue exterieur) et la
   * lecture automatique viennent avec les plans suivants.
   */
  import type { MessageKey } from '../i18n/fr'
  import { vePlayer, veTrace } from '../state/inference.svelte'
  import { t } from '../state/locale.svelte'
  import { scenario } from '../state/scenario.svelte'
  import { frameAt, renderMsg } from './anim/frame'

  const trace = $derived(veTrace())
  const frame = $derived(frameAt(trace, vePlayer.step))
  const total = $derived(trace.steps.length)

  // La zone de statut garde une cle, pas un texte : la bascule de langue la retraduit.
  let status = $state<MessageKey | null>(null)

  function onPrev(): void {
    if (vePlayer.atStart) {
      status = 'ctl.at.start'
      return
    }
    status = null
    vePlayer.prev()
  }
  function onNext(): void {
    if (vePlayer.atEnd) {
      status = 'ctl.at.end'
      return
    }
    status = null
    vePlayer.next()
  }
  function onReset(): void {
    status = null
    vePlayer.reset()
  }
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

  <section id="inf-elimination" class="sub" aria-labelledby="inf-elimination-title">
    <h3 id="inf-elimination-title">{t('ve.title')}</h3>
    <p>{t('ve.intro', { vars: trace.eliminable.join(', ') })}</p>

    <div class="controls" role="group" aria-label={t('ve.title')}>
      <button type="button" class="ctl icon-only" data-testid="ve-reset" aria-label={t('ctl.reset')} title={t('ctl.reset')} onclick={onReset}>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
          <path d="M3 12a9 9 0 1 0 3-6.7" />
          <path d="M3 4v5h5" />
        </svg>
      </button>
      <button
        type="button"
        class="ctl"
        data-testid="ve-prev"
        aria-disabled={vePlayer.atStart ? 'true' : undefined}
        onclick={onPrev}
      >
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
          <path d="M15 5l-7 7 7 7" />
        </svg>
        {t('ctl.prev')}
      </button>
      <button
        type="button"
        class="ctl"
        data-testid="ve-next"
        aria-disabled={vePlayer.atEnd ? 'true' : undefined}
        onclick={onNext}
      >
        {t('ctl.next')}
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
          <path d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </div>
    <p class="visually-hidden" role="status" data-testid="ve-status">{status === null ? '' : t(status)}</p>

    <div class="caption" data-testid="ve-caption" data-step={vePlayer.step} data-kind={frame.kind} aria-live="polite">
      <p class="count">{t('ctl.step', { k: String(vePlayer.step + 1), n: String(total) })}</p>
      <p class="caption-title">{renderMsg(frame.title, t)}</p>
      <p class="caption-text">{renderMsg(frame.caption, t)}</p>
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
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-sm);
    margin: var(--space-md) 0;
  }
  .ctl {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-xs);
    min-width: var(--touch-min);
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .ctl:hover {
    background: var(--panel);
  }
  .ctl[aria-disabled='true'] {
    border-style: dashed;
    background: var(--panel);
    color: var(--text-muted);
    cursor: default;
  }
  .ctl svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .icon-only {
    padding: 0;
  }
  .caption {
    padding: var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--surface);
  }
  .caption p {
    margin: 0 0 var(--space-xs);
  }
  .count {
    font-size: var(--size-label);
    line-height: var(--lh-label);
    color: var(--text-muted);
  }
  .caption-title {
    font-weight: var(--weight-semibold);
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
</style>
