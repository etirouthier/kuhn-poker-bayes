import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { CARDS, type Card } from '../src/core/kuhn/network'
import { eStepDetail, type Params } from '../src/core/learn/estimate'
import { observedHand, type HistoryHand } from '../src/core/learn/history'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import {
  emPlayer,
  estimation,
  hiddenHands,
  resetEstimation,
  selectHand,
  selectedHand,
  setEstJ1Cursor,
  setEstP2Cursor,
} from '../src/state/estimation.svelte'
import { setLocale } from '../src/state/locale.svelte'
import EStepPanel from '../src/ui/EStepPanel.svelte'
import Estimation from '../src/ui/Estimation.svelte'

// Rendu serveur de #est-etape-e (EST-05) : une main cachee decoupee en completions ponderees, aux parametres de
// l'iteration affichee par le lecteur EM. Les effets ne tournent pas cote serveur : le rendu lit le store et le lecteur.

beforeEach(() => {
  resetEstimation()
  emPlayer.reset()
  setLocale('fr')
})
afterEach(() => {
  resetEstimation()
  emPlayer.reset()
  setLocale('fr')
})

const half: Params = { V: 0.5, D: 0.5, R: 0.5 }

/** Une donne synthetique : J1 mise et J2 se couche, la carte de J1 est cachee (J2 tient la Dame). */
const hiddenHand: HistoryHand = { n: 7, c1: 'V', c2: 'D', a1: 'mise', a2: 'couche', a3: null, revealed: false }
const revealedHand: HistoryHand = { n: 8, c1: 'R', c2: 'D', a1: 'check', a2: 'check', a3: null, revealed: true }

function panel(props: { hand: HistoryHand | null; theta: Params | null; phi: Params | null; k?: number; hiddenCount?: number }): string {
  return render(EStepPanel, { props: { k: 0, hiddenCount: props.hand === null ? 0 : 1, ...props } }).body
}

/** Balise ouvrante portant ce data-testid. */
function tagOf(markup: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  return found[0]
}
const has = (markup: string, testid: string): boolean => markup.includes(`data-testid="${testid}"`)
const attr = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null
const value = (markup: string, testid: string): number => Number(attr(tagOf(markup, testid), 'data-value'))

/** J1 ne mise jamais et J2 ne mise jamais apres un check : tout va a l'abattage, aucune carte n'est cachee. */
function noHiddenCard(): void {
  for (const card of CARDS) {
    setEstJ1Cursor('bet', card, 0)
    setEstP2Cursor('bet', card, 0)
  }
}

describe('EStepPanel : une main cachee en deux completions', () => {
  it('rend une ligne par carte possible de J1, poids 0,5 chacun a l\'iteration 0, et la somme calculee', () => {
    const out = panel({ hand: hiddenHand, theta: half, phi: half })
    expect(out).toContain('id="est-etape-e"')
    expect(has(out, 'est-e-panel')).toBe(true)
    expect(has(out, 'est-e-row-V')).toBe(true)
    expect(has(out, 'est-e-row-R')).toBe(true)
    expect(has(out, 'est-e-row-D')).toBe(false)
    expect(attr(tagOf(out, 'est-e-weight-V'), 'data-value')).toBe('0.5')
    expect(attr(tagOf(out, 'est-e-weight-R'), 'data-value')).toBe('0.5')
    expect(value(out, 'est-e-total')).toBe(value(out, 'est-e-weight-V') + value(out, 'est-e-weight-R'))
    expect(out).toContain(fr['est.e.total'])
    expect(out).toContain(fr['est.e.total.note'])
    expect(out).not.toContain('NaN')
  })

  it('le total est la somme calculee par le moteur, jamais « 1 » ecrit en dur : des poids inegaux donnent leur vraie somme', () => {
    const skewed: Params = { V: 0.9, D: 0.5, R: 0.3 }
    const detail = eStepDetail(observedHand(hiddenHand), skewed, half)
    expect(detail.ok).toBe(true)
    if (!detail.ok) return
    const out = panel({ hand: hiddenHand, theta: skewed, phi: half })
    for (const row of detail.rows) expect(attr(tagOf(out, `est-e-weight-${row.c1}`), 'data-value')).toBe(String(row.weight))
    expect(attr(tagOf(out, 'est-e-total'), 'data-value')).toBe(String(detail.total))
    // 0,9 / 1,2 et 0,3 / 1,2 : les poids ne valent pas 0,5.
    expect(value(out, 'est-e-weight-V')).toBeCloseTo(0.75, 12)
  })

  it('chaque ligne dit la vraisemblance des coups de J1 et ce que la completion ajoute aux comptes', () => {
    const out = panel({ hand: hiddenHand, theta: half, phi: half })
    expect(has(out, 'est-e-like-V')).toBe(true)
    expect(attr(tagOf(out, 'est-e-like-V'), 'data-value')).toBe('0.5')
    const rowV = out.slice(out.indexOf('data-testid="est-e-row-V"'), out.indexOf('data-testid="est-e-row-R"'))
    expect(rowV).toContain(fr['action.mise'])
    expect(rowV).toContain('θ')
    expect(rowV).not.toContain('φ')
    // Mise puis suit : la completion ajoute aussi au parametre phi.
    const call: HistoryHand = { n: 9, c1: 'V', c2: 'D', a1: 'check', a2: 'mise', a3: 'suit', revealed: false }
    const out2 = panel({ hand: call, theta: half, phi: half })
    const rowR = out2.slice(out2.indexOf('data-testid="est-e-row-R"'))
    expect(rowR).toContain('φ')
    expect(rowR).toContain(fr['action.suit'])
  })

  it('montre la barre de decoupage (aria-hidden, noms de carte en texte) et le rappel des coups et de l\'iteration', () => {
    const out = panel({ hand: hiddenHand, theta: half, phi: half, k: 3 })
    const bar = out.slice(out.indexOf('data-testid="est-e-bar"'), out.indexOf('data-testid="est-e-bar"') + 600)
    expect(tagOf(out, 'est-e-bar')).toContain('aria-hidden="true"')
    expect(bar).toContain(fr['card.V.name'])
    expect(bar).toContain(fr['card.R.name'])
    expect(out).toContain(fr['est.e.iter'].replace('{k}', '3'))
    expect(out).toContain(fr['est.e.moves'].replace('{c2}', fr['card.D.name']).replace('{moves}', `${fr['action.mise']}, ${fr['action.couche']}`))
  })

  it('suit la langue sans changer aucun poids', () => {
    const before = value(panel({ hand: hiddenHand, theta: { V: 0.9, D: 0.5, R: 0.3 }, phi: half }), 'est-e-weight-V')
    setLocale('en')
    const out = panel({ hand: hiddenHand, theta: { V: 0.9, D: 0.5, R: 0.3 }, phi: half })
    expect(out).toContain(en['est.e.title'])
    expect(out).not.toContain(fr['est.e.title'])
    expect(value(out, 'est-e-weight-V')).toBe(before)
  })
})

describe('EStepPanel : main revelee, main impossible, aucune donne cachee', () => {
  it('une main revelee donne une seule ligne a poids plein et le texte est.e.revealed', () => {
    const out = panel({ hand: revealedHand, theta: half, phi: half, hiddenCount: 0 })
    expect(has(out, 'est-e-row-R')).toBe(true)
    expect(has(out, 'est-e-row-V')).toBe(false)
    expect(attr(tagOf(out, 'est-e-weight-R'), 'data-value')).toBe('1')
    expect(out).toContain(fr['est.e.revealed'])
    expect(tagOf(out, 'est-e-panel')).toContain('data-state="revealed"')
  })

  it('une main impossible aux parametres affiches donne ImpossibleBlock, sans poids ni NaN', () => {
    const never: Params = { V: 0, D: 0, R: 0 }
    const out = panel({ hand: hiddenHand, theta: never, phi: never })
    expect(has(out, 'est-e-impossible')).toBe(true)
    expect(out).toContain(fr['est.e.impossible'])
    expect(has(out, 'est-e-total')).toBe(false)
    expect(has(out, 'est-e-weight-V')).toBe(false)
    expect(out).not.toContain('NaN')
    expect(tagOf(out, 'est-e-panel')).toContain('data-state="impossible"')
  })

  it('sans donne cachee, le panneau dit « rien a decouper » et masque les boutons de choix', () => {
    const out = panel({ hand: null, theta: half, phi: half, hiddenCount: 0 })
    expect(out).toContain(fr['est.e.none.title'])
    expect(out).toContain(fr['est.e.none.body'])
    expect(has(out, 'est-e-prev')).toBe(false)
    expect(has(out, 'est-e-next')).toBe(false)
    expect(has(out, 'est-e-total')).toBe(false)
    expect(tagOf(out, 'est-e-panel')).toContain('data-state="none"')
  })
})

describe('section #estimation : le panneau suit le store et le lecteur EM', () => {
  const html = (): string => render(Estimation).body

  it('le panneau est apres la courbe EM, avec son lien de navigation, et montre la donne choisie par defaut (la premiere cachee)', () => {
    const out = html()
    expect(out).toContain('href="#est-etape-e"')
    expect(out.indexOf('id="est-em"')).toBeGreaterThan(-1)
    expect(out.indexOf('id="est-etape-e"')).toBeGreaterThan(out.indexOf('id="est-em"'))
    const first = hiddenHands()[0]!
    expect(attr(tagOf(out, 'est-e-panel'), 'data-n')).toBe(String(first.n))
    expect(selectedHand()).toBe(first)
  })

  it('une seule source : selectHand dans l\'historique change la donne du panneau', () => {
    const second = hiddenHands()[1]!
    selectHand(second.n)
    expect(attr(tagOf(html(), 'est-e-panel'), 'data-n')).toBe(String(second.n))
  })

  it('les poids sont ceux de eStepDetail aux parametres de l\'iteration affichee, et changent avec le lecteur', () => {
    const trace = estimation().em.trace
    expect(trace.length).toBeGreaterThan(3)
    const hand = selectedHand()!
    const weightsAt = (step: number): Record<string, string> => {
      const detail = eStepDetail(observedHand(hand), trace[step]!.theta, trace[step]!.phi)
      if (!detail.ok) throw new Error('main impossible')
      return Object.fromEntries(detail.rows.map((r) => [r.c1, String(r.weight)]))
    }
    const readWeights = (out: string): Record<string, string> =>
      Object.fromEntries(CARDS.filter((c) => has(out, `est-e-weight-${c}`)).map((c) => [c, attr(tagOf(out, `est-e-weight-${c}`), 'data-value')!]))

    expect(readWeights(html())).toEqual(weightsAt(0))
    emPlayer.goto(3)
    expect(emPlayer.step).toBe(3)
    const out3 = html()
    expect(attr(tagOf(out3, 'est-e-panel'), 'data-k')).toBe('3')
    expect(readWeights(out3)).toEqual(weightsAt(3))
    expect(weightsAt(3)).not.toEqual(weightsAt(0))
  })

  it('les boutons de choix parcourent les donnes cachees ; aria-disabled aux bornes, jamais disabled', () => {
    const hidden = hiddenHands()
    let out = html()
    expect(tagOf(out, 'est-e-prev')).toContain('aria-disabled="true"')
    expect(tagOf(out, 'est-e-next')).not.toContain('aria-disabled')
    expect(tagOf(out, 'est-e-prev')).not.toMatch(/\sdisabled(=|\s|>)/)
    selectHand(hidden[hidden.length - 1]!.n)
    out = html()
    expect(tagOf(out, 'est-e-next')).toContain('aria-disabled="true"')
    expect(tagOf(out, 'est-e-prev')).not.toContain('aria-disabled')
  })

  it('sans donne cachee dans l\'historique : est.e.none.title et est.e.none.body', () => {
    noHiddenCard()
    expect(estimation().history.hidden).toBe(0)
    const out = html()
    expect(out).toContain(fr['est.e.none.title'])
    expect(out).toContain(fr['est.e.none.body'])
    expect(has(out, 'est-e-prev')).toBe(false)
    expect(out).not.toContain('NaN')
  })
})

describe('contrat des cartes', () => {
  it('chaque complétion nomme sa carte en texte : jamais un poids sans carte', () => {
    const out = panel({ hand: hiddenHand, theta: half, phi: half })
    for (const card of ['V', 'R'] as Card[]) {
      expect(out).toContain(fr['est.e.completion'].replace('{card}', fr[`card.${card}.name`]))
    }
  })
})
