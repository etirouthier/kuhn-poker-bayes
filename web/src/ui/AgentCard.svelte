<script lang="ts">
  /**
   * Carte d'un agent (phase 5, D-11 a D-13) : son nom, sa regle et son reglage. Le reglage est fixe pour l'epsilon-glouton
   * (epsilon affiche, avec la note de son flux aleatoire), l'horizon pour l'agent valeur de l'information (`HorizonPicker` et la
   * definition de l'horizon ; le nom n'apparait jamais sans lui dans la meme carte, et la carte est `aria-busy` avec une `<progress>`
   * determinee pendant que l'agent rejoue), « aucun reglage » sinon. Avant « Reveler J1 », aucune donnee d'agent n'est rendue :
   * Agents.svelte ne passe ni `record` ni `error`. Apres, `record` (la decision de l'agent a la main affichee, rendue par
   * `agentRecords`) donne la main de J2, l'action jouee et le gain de la main ; l'action jouee decrit ce que l'agent a fait, ce
   * n'est pas une recommandation : ni gras, ni couleur, ni fond (D-05, T-05-36). Sous la ligne jouee, le panneau « pourquoi cette
   * action » (plan 05-09, LIVE-08) : la table des valeurs de l'agent, la phrase de sa raison (`agents.why.*`, celle que le moteur renvoie,
   * jamais deduite ici), le gain, le decompte des coups d'exploration et, pour l'epsilon-glouton et Thompson, la divulgation de leur
   * tirage (`DrawDisclosure`, repliee par defaut). Chaque nombre de la phrase est rendu par son composant marque (`PosteriorNumber`, `DrawNumber`), jamais en texte nu.
   * Le snippet optionnel `children` reste rendu entre la phrase et le gain.
   */
  import type { Snippet } from 'svelte'
  import { AGENT_BASE_GREEDY, AGENT_EPS, type AgentId, type VoiHorizon } from '../core/agents/constants'
  import { Rational } from '../core/num/rational'
  import { DIGITS_APPROX, DIGITS_EXACT } from '../core/posterior/constants'
  import type { AgentHandRecord } from '../state/agents.svelte'
  import { locale, t } from '../state/locale.svelte'
  import AgentValueTable from './AgentValueTable.svelte'
  import DrawDisclosure from './DrawDisclosure.svelte'
  import DrawNumber from './DrawNumber.svelte'
  import { decimalSeparator, distinguishingDigits, formatCount, messageParts } from './format'
  import Frac from './Frac.svelte'
  import HorizonPicker from './HorizonPicker.svelte'
  import PosteriorNumber from './PosteriorNumber.svelte'

  let {
    agent,
    horizon,
    record = null,
    error = null,
    exploreCount = null,
    busy = null,
    children,
  }: {
    agent: AgentId
    horizon: VoiHorizon
    /** Decision de l'agent a la main affichee ; `null` avant la revelation, ou si l'agent n'a pas (encore) joue cette main. */
    record?: AgentHandRecord | null
    /** Agent arrete sur une erreur a la main `k` (de 1) ; ses donnees ne sont pas rendues, les autres cartes continuent. */
    error?: { k: number } | null
    /** Coups d'exploration jusqu'a la main affichee ; `null` pour les deux gloutons (affiches « — ») et avant la revelation. */
    exploreCount?: number | null
    /** L'agent rejoue ou rattrape des mains (horizon change, main en attente) : `done` mains jouees sur `total` ; `null` au repos. */
    busy?: { done: number; total: number } | null
    children?: Snippet
  } = $props()

  const lang = $derived(locale.lang)
  /** Nom court de la regle gloutonne a laquelle l'epsilon-glouton revient hors exploration. */
  const base = $derived(t(`agents.a.${AGENT_BASE_GREEDY}.short`))
  const nameId = $derived(`agent-${agent}-name`)
  /**
   * Epsilon est un reglage exact, pas une estimation : il s'ecrit tel quel (« 0,1 ») avec le separateur de la langue, sans « ≈ »
   * (le marqueur `Flt` est reserve aux flottants calcules, et aucun nombre n'est formate ici par `formatFloat`).
   */
  const eps = $derived(String(AGENT_EPS).replace('.', decimalSeparator(lang)))
  /** Numero de la main (de 1) : `record.k` part de 0. */
  const handNumber = $derived(record === null ? 0 : record.k + 1)
  const handLine = $derived(
    record === null
      ? ''
      : t('agents.why.hand', {
          k: formatCount(handNumber, lang),
          c2: t(`card.${record.c2}.name`),
          moves: t(`action.${record.a1}`),
        }),
  )
  const gainParts = $derived(messageParts(t('agents.hand.gain'), ['gain']))

  /** Les deux entrees de la main (a deux actions legales) : celle de l'action jouee et l'autre, dans l'ordre de `record.entries`. */
  const playedEntry = $derived(record?.entries.find((e) => e.action === record.played) ?? null)
  const otherEntry = $derived(record?.entries.find((e) => e.action !== record.played) ?? null)

  /**
   * La phrase de la raison renvoyee par le moteur. `{action}`, `{eps}` et `{h}` sont du texte (un mot, un reglage exact, un effectif) ;
   * `{v1}`, `{v2}`, `{u}` et `{bonus}` sont des nombres : ils sont decoupes pour recevoir leur composant marque.
   */
  const whyParts = $derived(
    record === null
      ? []
      : messageParts(
          t(`agents.why.${record.reason}`, { action: t(`action.${record.played}`), eps, h: formatCount(horizon, lang) }),
          ['v1', 'v2', 'u', 'bonus'],
        ),
  )
  /**
   * Decimales des deux valeurs de la phrase : celles de la methode (3 exact, 2 sinon, 3 pour un tirage), puis assez pour que deux
   * valeurs differentes ne se lisent pas egales (« ≈ 0,426 contre ≈ 0,426 » devant une raison « plus grande valeur »).
   */
  const valueDigits = $derived(
    distinguishingDigits(
      [playedEntry?.value ?? null, otherEntry?.value ?? null],
      agent === 'ts' || record?.valueMethod === 'exact' ? DIGITS_EXACT : DIGITS_APPROX,
    ),
  )
  /** Decimales du tirage epsilon : assez pour dire de quel cote de epsilon il tombe (0,1004 et 0,0996 s'arrondissent tous deux a 0,100). */
  const drawDigits = $derived(
    record !== null && record.draw !== null && record.draw.kind === 'eps' ? distinguishingDigits([record.draw.uEps, AGENT_EPS], DIGITS_EXACT) : DIGITS_EXACT,
  )
  /** Le bonus que la phrase du VOI cite : celui de l'action jouee quand elle explore, celui de l'autre action quand le bonus ne l'a pas emporte. */
  const bonusEntry = $derived(record?.reason === 'voi.explore' ? playedEntry : otherEntry)
  const exploreText = $derived(
    record === null
      ? ''
      : t('agents.explore.count', { k: formatCount(handNumber, lang), count: exploreCount === null ? '—' : formatCount(exploreCount, lang) }),
  )
</script>

<article class="card" aria-labelledby={nameId} aria-busy={busy !== null ? 'true' : undefined} data-testid={`ag-card-${agent}`} data-agent={agent}>
  <h4 id={nameId}>{t(`agents.a.${agent}.name`)}</h4>
  <p class="rule">{t(`agents.a.${agent}.rule`, { base, h: formatCount(horizon, lang) })}</p>
  <div class="setting" data-testid={`ag-setting-${agent}`}>
    {#if agent === 'eps'}
      <p>{t('agents.eps.fixed', { eps })}</p>
      <p class="note">{t('agents.eps.note')}</p>
    {:else if agent === 'voi'}
      <HorizonPicker />
      <p class="note" data-testid="ag-horizon-def">{t('agents.horizon.def', { h: formatCount(horizon, lang) })}</p>
      {#if busy !== null}
        <!-- Rejeu de l'agent apres un changement d'horizon (ou retard sur une main) : un compte de mains, aucune donnee d'agent. -->
        <progress
          max={busy.total}
          value={busy.done}
          aria-label={t('agents.lag', { k: formatCount(busy.done, lang), n: formatCount(busy.total, lang) })}
          data-testid="ag-replay-voi"
        ></progress>
      {/if}
    {:else}
      <p>{t('agents.setting.none')}</p>
    {/if}
  </div>
  {#if error !== null}
    <p class="err" data-testid={`ag-err-${agent}`}>{t('agents.err.agent', { k: formatCount(error.k, lang) })}</p>
  {:else if record !== null}
    <div class="hand" data-testid={`ag-hand-${agent}`} data-hand={handNumber}>
      <p class="line">{handLine}</p>
      <p class="played" data-testid={`ag-played-${agent}`} data-action={record.played}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        <span>« {t(`action.${record.played}`)} » {t('agents.played')}</span>
      </p>
      <AgentValueTable {agent} {record} {horizon} />
      <p class="why" data-testid={`ag-why-${agent}`} data-reason={record.reason}>
        {#each whyParts as part}
          {#if 'slot' in part}
            {#if part.slot === 'u'}
              {#if record.draw !== null && record.draw.kind === 'eps'}<DrawNumber value={record.draw.uEps} digits={drawDigits} testid={`ag-why-${agent}-u`} />{/if}
            {:else if part.slot === 'bonus'}
              <PosteriorNumber value={bonusEntry?.bonus ?? null} method={record.method} testid={`ag-why-${agent}-bonus`} />
            {:else}
              {@const entry = part.slot === 'v1' ? playedEntry : otherEntry}
              {#if agent === 'ts' && entry !== null}
                <DrawNumber value={entry.value} digits={valueDigits} testid={`ag-why-${agent}-${part.slot}`} />
              {:else}
                <PosteriorNumber value={entry?.value ?? null} method={record.valueMethod} digits={valueDigits} signed testid={`ag-why-${agent}-${part.slot}`} />
              {/if}
            {/if}
          {:else}{part.text}{/if}
        {/each}
      </p>
      {#if agent === 'voi' && record.method === 'sampled'}
        <!-- Le bonus est estime par tirages : la phrase ne l'affirme pas plus surement que le moteur ne le sait (WR-B03). -->
        <p class="why hedge" data-testid="ag-why-voi-hedge">{t('agents.why.voi.sampled')}</p>
      {/if}
      {#if children}
        <div class="extra">{@render children()}</div>
      {/if}
      <p class="gain" data-testid={`ag-gain-${agent}`}>
        {#each gainParts as part}{#if 'slot' in part}<Frac value={Rational.of(record.gain)} signed />{:else}{part.text}{/if}{/each}
      </p>
      <p class="explore" data-testid={`ag-explore-${agent}`} data-count={exploreCount === null ? undefined : String(exploreCount)}>{exploreText}</p>
      {#if agent === 'eps' || agent === 'ts'}
        <DrawDisclosure {agent} {record} />
      {/if}
    </div>
  {:else if children}
    <div class="extra">{@render children()}</div>
  {/if}
</article>

<style>
  .card {
    box-sizing: border-box;
    min-width: 0;
    padding: var(--space-md);
    border: 1px solid var(--border);
    border-radius: var(--radius-card);
    background: var(--panel);
  }
  h4 {
    margin: 0 0 var(--space-xs);
    font-size: var(--size-label);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-label);
  }
  .rule {
    margin: 0 0 var(--space-sm);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .setting p {
    margin: 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  .setting .note {
    margin-top: var(--space-xs);
    color: var(--text-muted);
  }
  progress {
    display: block;
    width: 100%;
    margin-top: var(--space-xs);
  }
  .extra {
    margin-top: var(--space-sm);
  }
  .hand {
    margin-top: var(--space-sm);
  }
  .hand p {
    margin: 0 0 var(--space-xs);
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
  /* La phrase de la raison est le point focal de la carte (Body, sous la table). */
  .hand .why {
    margin-top: var(--space-sm);
    font-size: var(--size-body);
    line-height: var(--lh-body);
  }
  /* L'action jouee decrit ce que l'agent a fait : ni gras, ni couleur, ni fond (D-05). */
  .played {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
  }
  .played svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .err {
    margin: var(--space-sm) 0 0;
    font-size: var(--size-label);
    line-height: var(--lh-label);
  }
</style>
