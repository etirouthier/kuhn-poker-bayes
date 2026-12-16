<script lang="ts">
  /**
   * Sous-section #est-reglages (EST-01) : l'experience du module 2. Le bloc J1 choisit le vrai J1 (six pastilles de profil,
   * six curseurs au douzieme) ; chaque reglage s'ecrit dans le store du module (estimation.svelte.ts), jamais dans celui du
   * calculateur (D-03), et la table de comparaison se recalcule aussitot. Toucher un curseur bascule le profil sur « libre ».
   * Les grilles (ProfileGrid, CursorGrid) sont celles du selecteur de la phase 1, branchees ici sur l'etat du module 2.
   * Le bloc J2 regle la strategie qui produit l'historique (Nash par defaut), puis le nombre de donnes et la graine
   * (SeedField). Quand un parametre de J1 n'a aucune main informative, le moteur le dit : avertissement sans alarme.
   */
  import { CARDS, type Card } from '../core/kuhn/network'
  import { CURSOR_DEN, isNashP2, type ProfileName } from '../core/kuhn/presets'
  import { Rational } from '../core/num/rational'
  import { HISTORY_SIZES } from '../core/learn/history'
  import {
    EST_PROFILE_ORDER,
    announceEst,
    est,
    estimation,
    paramParts,
    resetEstP2Nash,
    setEstJ1Cursor,
    setEstP2Cursor,
    setEstProfile,
    setEstSeed,
    setEstSize,
  } from '../state/estimation.svelte'
  import { locale, t } from '../state/locale.svelte'
  import { scenario } from '../state/scenario.svelte'
  import CursorGrid from './CursorGrid.svelte'
  import { formatCount, formatDecimal, formatFraction } from './format'
  import { withSubscripts } from './notation'
  import ProfileGrid from './ProfileGrid.svelte'
  import SeedField from './SeedField.svelte'

  /** Texte lu par un lecteur d'ecran pour un curseur : meme regle que Frac (fraction ou decimale). */
  function valueText(k: number): string {
    const value = Rational.of(k, CURSOR_DEN)
    if (scenario.display === 'fraction') {
      const f = formatFraction(value)
      return f.den === null ? f.num : t('frac.over', { n: f.num, d: f.den })
    }
    const d = formatDecimal(value, locale.lang)
    return d.approx ? t('frac.approx', { x: d.text }) : d.text
  }

  /** Tout reglage recalcule l'historique : la zone de statut du module l'annonce une fois, en pause de lecture. */
  function announceHistory(): void {
    announceEst(t('est.status.history', { n: formatCount(est.size, locale.lang) }))
  }

  const j1Cells = $derived(
    CARDS.flatMap((card) =>
      (['bet', 'call'] as const).map((kind) => ({
        kind,
        card,
        label: t(kind === 'bet' ? 'est.j1.bet' : 'est.j1.call', { name: t(`card.${card}.name`) }),
        value: est.j1[kind][card],
        testid: `est-j1-${kind}-${card}`,
      })),
    ),
  )

  /** Les six curseurs de J2 : pour chaque carte, « suit apres une mise » puis « mise apres un check ». */
  const p2Cells = $derived(
    CARDS.flatMap((card) =>
      (['call', 'bet'] as const).map((kind) => ({
        kind,
        card,
        label: t(kind === 'call' ? 'out.p2.call' : 'out.p2.bet', { name: t(`card.${card}.name`) }),
        value: est.p2[kind][card],
        testid: `est-p2-${kind}-${card}`,
      })),
    ),
  )
  const p2IsNash = $derived(isNashP2(est.p2))

  /** Parametres de J1 sans aucune main informative (poids total nul de l'EM) : liste du moteur, jamais recalculee ici. */
  const noData = $derived(estimation().noDataParams)
  /** Le message est coupe autour de {params} pour rendre chaque symbole avec son indice. */
  const warnParts = $derived(t('est.nodata.warn').split('{params}'))
  const symbolOf = (id: (typeof noData)[number]): string => {
    const { kind, card } = paramParts(id)
    return `${kind === 'bet' ? 'θ' : 'φ'}_${card}`
  }

  function setP2(kind: string, card: Card, k: number): void {
    setEstP2Cursor(kind as 'bet' | 'call', card, k)
    announceHistory()
  }

  function resetP2(): void {
    resetEstP2Nash()
    announceHistory()
  }

  function pickSize(n: number): void {
    setEstSize(n)
    announceHistory()
  }

  function selectProfile(profile: ProfileName): void {
    setEstProfile(profile)
    announceHistory()
  }

  function setJ1(kind: string, card: Card, k: number): void {
    setEstJ1Cursor(kind as 'bet' | 'call', card, k)
    announceHistory()
  }
</script>

<section id="est-reglages" class="sub" aria-labelledby="est-setup-title">
  <h3 id="est-setup-title">{t('est.setup.title')}</h3>
  <div class="panel">
    <div class="columns">
      <div class="block" data-testid="est-j1-block">
        <h4>{t('est.j1.title')}</h4>
        <p class="lead">{t('est.j1.lead')}</p>
        <ProfileGrid
          profiles={EST_PROFILE_ORDER}
          selected={est.profile}
          name="est-profile"
          legend={t('profile.title')}
          testid={(p) => `est-profile-${p}`}
          label={(p) => t(`profile.${p}.name`)}
          tag={(p) => (p === 'nash' ? t('est.j1.nash.tag') : null)}
          why={t(`profile.${est.profile}.why`)}
          onSelect={selectProfile}
        />
        <CursorGrid legend={t('est.j1.group')} cells={j1Cells} max={CURSOR_DEN} onInput={setJ1} {valueText} />
      </div>

      <div class="block" data-testid="est-j2-block">
        <h4>{t('est.j2.title')}</h4>
        <p class="lead">{t('est.j2.lead')}</p>
        <CursorGrid legend={t('out.p2.group')} cells={p2Cells} max={CURSOR_DEN} onInput={setP2} {valueText} />
        <div class="nash-row">
          <button type="button" class="reset" data-testid="est-p2-nash" onclick={resetP2}>{t('out.p2.nash')}</button>
          {#if p2IsNash}
            <span class="is-nash">
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
                <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
              {t('out.p2.isnash')}
            </span>
          {/if}
        </div>
      </div>
    </div>

    <div class="below">
      <fieldset class="sizes">
        <legend>{t('est.n.title')}</legend>
        <div class="pills" role="radiogroup" aria-label={t('est.n.group')}>
          {#each HISTORY_SIZES as n (n)}
            <label class="pill" class:checked={est.size === n}>
              <input
                type="radio"
                name="est-n"
                value={n}
                checked={est.size === n}
                data-testid="est-n-{n}"
                onchange={() => pickSize(n)}
              />
              <span>{t('est.n.option', { n: formatCount(n, locale.lang) })}</span>
            </label>
          {/each}
        </div>
      </fieldset>

      <SeedField
        seed={est.seed}
        onSeed={setEstSeed}
        testidPrefix="est"
        idPrefix="est-seed"
        hintKey="est.seed.hint"
        newKey="est.seed.new"
        changedKey="est.seed.changed"
        announce={announceEst}
      />

      {#if noData.length > 0}
        <p class="nodata" data-testid="est-nodata-warn" data-params={noData.join(',')}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M8 12h8" />
          </svg>
          <span>
            {warnParts[0]}{#each noData as id, i (id)}{#if i > 0}, {/if}<span class="sym" data-testid="est-nodata-{id}">{#each withSubscripts(symbolOf(id)) as part, j (j)}{#if part.sub}<sub>{part.text}</sub>{:else}{part.text}{/if}{/each}</span>{/each}{warnParts[1] ?? ''}
          </span>
        </p>
      {/if}
    </div>
  </div>
</section>

<style>
  .sub {
    margin-top: var(--space-xl);
    padding-top: var(--space-lg);
    border-top: 1px solid var(--border);
  }
  h3 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  h4 {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-body);
  }
  .panel {
    padding: var(--space-md);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  .columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-xl);
  }
  .block {
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
    min-width: 0;
  }
  .lead {
    margin: 0;
  }
  .nash-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-md);
  }
  .reset {
    box-sizing: border-box;
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .reset:hover {
    background: var(--panel);
  }
  .is-nash {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
    color: var(--success);
  }
  .below {
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
    margin-top: var(--space-xl);
  }
  .sizes {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
    margin-bottom: var(--space-sm);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .pills {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-sm);
  }
  .pill {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    min-height: var(--touch-min);
    padding: 0 var(--space-md);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-pill);
    background: var(--surface);
    cursor: pointer;
  }
  .pill:hover {
    background: var(--panel);
  }
  .pill.checked {
    padding: 0 calc(var(--space-md) - 1px);
    border: 2px solid var(--accent);
    background: var(--accent-soft);
    font-weight: var(--weight-semibold);
  }
  .pill input {
    flex: none;
    margin: 0;
    accent-color: var(--accent);
  }
  .pill:has(input:focus-visible) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .nodata {
    display: flex;
    align-items: flex-start;
    gap: var(--space-sm);
    margin: 0;
    padding: var(--space-sm) var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--panel);
    font-size: var(--size-label);
    font-weight: var(--weight-regular);
    line-height: var(--lh-label);
  }
  .nodata svg {
    flex: none;
    margin-top: 2px;
  }
  @media (min-width: 960px) {
    .columns {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    }
  }
</style>
