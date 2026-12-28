import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'svelte/server'
import { CARDS, legalA2, type Card } from '../src/core/kuhn/network'
import type { HandScript } from '../src/core/match/script'
import { drawJ1, openStageTwo, resolveStageTwo, stageTwoScripts } from '../src/core/posterior/session'
import { agentsReady, averageReady, resetAgents, runAverage } from '../src/state/agents.svelte'
import type { BatchIo } from '../src/state/batches'
import { live, resetLive, revealLive } from '../src/state/live.svelte'
import { decide, nextHand, play, resetLivePlay } from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'
import App from '../src/App.svelte'

// Non-fuite de #agents avant « Reveler J1 » (plan 05-13, D-06 amende, D-03, T-05-32), prouvee sur le HTML rendu et non sur un acces du
// store : on prend une main ou J1 s'est couche (ou a lache la main) sans montrer sa carte, on remplace cette carte cachee par une
// autre qui donne la MEME main observee par l'apprenant, on rejoue toute la partie, et la section #agents (moyenne comprise) doit etre
// identique octet pour octet. Un controle positif montre que le meme comparateur voit la difference des que J1 est revele.

vi.setConfig({ testTimeout: 180_000 })

type IoFactory = (isCancelled: () => boolean, onProgress: (done: number, total: number) => void) => BatchIo
const syncIo: IoFactory = (isCancelled, onProgress) => {
  let ticks = 0
  return { now: () => (ticks += 1), yieldToUi: () => Promise.resolve(), isCancelled, onProgress }
}

/** Nombre de donnes d'etape 2 examinees pour trouver une main transformable, et nombre de J1 de la moyenne reduite. */
const SCRIPT_COUNT = 24
const AVG_J1 = 2

beforeEach(() => {
  resetLive()
  resetLivePlay()
  resetAgents()
  setLocale('fr')
})
afterEach(() => {
  resetLive()
  resetLivePlay()
  resetAgents()
  setLocale('fr')
})

/** Le balisage de la section `#agents` dans la page entiere : de sa balise ouvrante a sa balise fermante (sections imbriquees comprises). */
function agentsMarkup(page: string): string {
  const start = page.indexOf('<section id="agents"')
  if (start === -1) throw new Error('#agents absente de la page')
  const tag = /<(\/?)section\b/g
  tag.lastIndex = start
  let depth = 0
  for (let m = tag.exec(page); m !== null; m = tag.exec(page)) {
    depth += m[1] === '/' ? -1 : 1
    if (depth === 0) return page.slice(start, page.indexOf('>', m.index) + 1)
  }
  throw new Error('#agents jamais refermee')
}

/** Une donne dont la carte cachee de J1 est remplacee ; la reponse de l'apprenant a la main `i` est la meme qu'avant. */
type Variant = { i: number; c1: Card }

/** L'action de J2 que l'apprenant joue a la main `k` (a partir de 0) : la premiere action legale, puis la seconde, en alternance. */
const learnerReply = (k: number, a1: 'mise' | 'check'): 'suit' | 'couche' | 'check' | 'mise' => legalA2(a1)[k % 2]!

/**
 * Les mains ou remplacer la carte de J1 ne change rien de ce que voit l'apprenant : la carte n'est pas montree (J1 s'est couche ou J2 a lache),
 * la premiere action de J1, la reponse de l'apprenant, la derniere action de J1 et le gain sont les memes. La nouvelle carte n'est jamais celle de J2.
 */
function hiddenVariants(scripts: readonly HandScript[]): Variant[] {
  const j1 = drawJ1(live.seed)
  const out: Variant[] = []
  scripts.forEach((s, i) => {
    const a1 = openStageTwo(j1, s).a1
    const a2 = learnerReply(i, a1)
    const base = resolveStageTwo(j1, s, a2)
    if (base.observed.shown) return
    for (const c1 of CARDS) {
      if (c1 === s.c1 || c1 === s.c2) continue
      const alt: HandScript = { ...s, c1 }
      if (openStageTwo(j1, alt).a1 !== a1) continue
      const moved = resolveStageTwo(j1, alt, a2)
      if (JSON.stringify(moved.observed) !== JSON.stringify(base.observed) || moved.played.j2 !== base.played.j2) continue
      out.push({ i, c1 })
    }
  })
  return out
}

/** Les mains ou la nouvelle carte change ce que la meme reponse rapporte (abattage) sans changer la donne vue par J2 : la fuite eventuelle serait visible. */
function visibleVariants(scripts: readonly HandScript[]): Variant[] {
  const j1 = drawJ1(live.seed)
  const out: Variant[] = []
  scripts.forEach((s, i) => {
    const a1 = openStageTwo(j1, s).a1
    for (const c1 of CARDS) {
      if (c1 === s.c1 || c1 === s.c2) continue
      const alt: HandScript = { ...s, c1 }
      if (openStageTwo(j1, alt).a1 !== a1) continue
      const changes = legalA2(a1).some((a2) => resolveStageTwo(j1, s, a2).played.j2 !== resolveStageTwo(j1, alt, a2).played.j2)
      if (changes) out.push({ i, c1 })
    }
  })
  return out
}

const withCard = (scripts: readonly HandScript[], v: Variant): HandScript[] => scripts.map((s, i) => (i === v.i ? { ...s, c1: v.c1 } : s))

/** Joue `hands` mains avec ces scripts (agents a executeur synchrone), lance la moyenne reduite si demande, revele si demande, rend #agents. */
async function agentsAfter(scripts: readonly HandScript[], opts: { hands: number; average: boolean; reveal: boolean }): Promise<string> {
  resetLive()
  resetLivePlay({ scripts, schedule: (task) => task() })
  resetAgents({ io: syncIo, avgJ1Count: AVG_J1 })
  setLocale('fr')
  for (let k = 0; k < opts.hands; k++) {
    decide(play.current!.legal[k % 2]!)
    nextHand()
  }
  await agentsReady()
  if (opts.average) {
    expect(runAverage()).toBe(true)
    await averageReady()
  }
  if (opts.reveal) revealLive()
  else expect(live.revealed).toBe(false)
  return agentsMarkup(render(App).body)
}

describe('non-fuite de #agents avant « Reveler J1 » (D-06 amende, T-05-32)', () => {
  it('le test ne passe pas a vide : au moins une main permet de remplacer la carte cachee de J1 sans changer la main observee', () => {
    resetLive()
    const scripts = stageTwoScripts(live.seed, SCRIPT_COUNT)
    const variants = hiddenVariants(scripts)
    expect(variants.length, 'aucune main transformable parmi les donnes examinees').toBeGreaterThan(0)
    for (const v of variants) {
      expect(v.c1).not.toBe(scripts[v.i]!.c1)
      expect(v.c1).not.toBe(scripts[v.i]!.c2)
    }
  })

  it('deux rendus du meme etat sont identiques (le comparateur ne depend ni du temps ni d\'un identifiant tire)', async () => {
    resetLive()
    const scripts = stageTwoScripts(live.seed, SCRIPT_COUNT)
    const first = await agentsAfter(scripts, { hands: 3, average: true, reveal: false })
    const second = await agentsAfter(scripts, { hands: 3, average: true, reveal: false })
    expect(second).toBe(first)
    // La section montre bien quelque chose : l'indication de la partie cachee et la moyenne, pas une page vide.
    expect(first).toContain('data-testid="ag-avg-table"')
    expect(first).toContain('id="agents-moyenne"')
    expect(first).not.toContain('data-source="oracle"')
  })

  it('remplacer la carte cachee de J1 dans une main que l\'apprenant n\'a pas vue ne change aucun octet de #agents, moyenne comprise', async () => {
    resetLive()
    const scripts = stageTwoScripts(live.seed, SCRIPT_COUNT)
    const variant = hiddenVariants(scripts)[0]
    expect(variant, 'aucune main transformable').toBeDefined()
    // Au moins trois mains jouees, et la main transformee en fait partie.
    const hands = Math.max(3, variant!.i + 1)
    const before = await agentsAfter(scripts, { hands, average: true, reveal: false })
    const after = await agentsAfter(withCard(scripts, variant!), { hands, average: true, reveal: false })
    expect(after).toBe(before)
  })

  it('toutes les mains transformables des premieres donnes donnent le meme HTML (pas seulement la premiere)', async () => {
    resetLive()
    const scripts = stageTwoScripts(live.seed, SCRIPT_COUNT)
    const variants = hiddenVariants(scripts).filter((v) => v.i < 6)
    expect(variants.length).toBeGreaterThan(0)
    const hands = 6
    const before = await agentsAfter(scripts, { hands, average: false, reveal: false })
    for (const v of variants) {
      const after = await agentsAfter(withCard(scripts, v), { hands, average: false, reveal: false })
      expect(after, `main ${v.i + 1}, carte ${v.c1}`).toBe(before)
    }
  })

  it('controle positif : apres « Reveler J1 », le meme comparateur voit une transformation qui change l\'issue d\'un agent', async () => {
    resetLive()
    const scripts = stageTwoScripts(live.seed, SCRIPT_COUNT)
    const hands = 8
    const candidates = visibleVariants(scripts).filter((v) => v.i < hands)
    expect(candidates.length, 'aucune transformation visible parmi les mains jouees').toBeGreaterThan(0)
    const baseline = await agentsAfter(scripts, { hands, average: false, reveal: true })
    let seen = false
    for (const v of candidates) {
      const moved = await agentsAfter(withCard(scripts, v), { hands, average: false, reveal: true })
      if (moved !== baseline) {
        seen = true
        break
      }
    }
    expect(seen, 'aucune des transformations visibles ne change #agents apres la revelation : le comparateur est aveugle').toBe(true)
  })

  it('le meme rendu, avant la revelation, ne montre ni vraie CPD ni nombre d\'agent : le controle positif ne tient pas a un nombre deja la', async () => {
    resetLive()
    const scripts = stageTwoScripts(live.seed, SCRIPT_COUNT)
    const hidden = await agentsAfter(scripts, { hands: 8, average: false, reveal: false })
    const revealed = await agentsAfter(scripts, { hands: 8, average: false, reveal: true })
    expect(revealed).not.toBe(hidden)
    expect(hidden).not.toContain('data-source="oracle"')
    expect(hidden).not.toContain('data-testid="ag-vals-')
    expect(revealed).toContain('data-testid="ag-vals-')
  })
})
