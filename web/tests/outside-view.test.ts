import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { CARDS } from '../src/core/kuhn/network'
import { NASH_P2_CURSORS, nashCursors } from '../src/core/kuhn/presets'
import { Rational } from '../src/core/num/rational'
import { setLocale } from '../src/state/locale.svelte'
import { scenario, setA1, setA2, setA3, setP2Cursor } from '../src/state/scenario.svelte'
import Inference from '../src/ui/Inference.svelte'
import OutsideView from '../src/ui/OutsideView.svelte'
import outsideFixture from './fixtures/outside.json'

// Rendu serveur du point de vue exterieur (INF-03) : resultat, detail, cas impossible. Les valeurs attendues sont
// lues dans outside.json (genere par la reference Python), jamais ecrites ici.

type Case = { a1: string; a2: string; a3: string | null; p2: string; profile: string; p_win: string | null; z: string; win_mass: string }
const CASES = outsideFixture.cases as unknown as Case[]

function expected(a1: string, a2: string, a3: string | null, profile = 'nash_alpha_1_6', p2 = 'nash'): Case {
  const found = CASES.find((c) => c.a1 === a1 && c.a2 === a2 && c.a3 === a3 && c.profile === profile && c.p2 === p2)
  if (found === undefined) throw new Error(`cas ${a1} ${a2} ${a3} ${profile} ${p2} absent de outside.json`)
  return found
}

const html = (): string => render(OutsideView).body

/** Premiere balise ouvrante portant ce data-testid. */
function tagOf(markup: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  return found[0]
}

const has = (markup: string, testid: string): boolean => new RegExp(`data-testid="${testid}"`).test(markup)

function valueOf(markup: string, testid: string): string {
  const found = /data-value="([^"]*)"/.exec(tagOf(markup, testid))
  if (found === null) throw new Error(`data-value absent sur ${testid}`)
  return found[1]!
}

function count(markup: string, testid: string): number {
  return markup.split(`data-testid="${testid}`).length - 1
}

function resetScenario() {
  scenario.alphaK = 2
  scenario.display = 'fraction'
  scenario.c2 = 'D'
  scenario.a1 = 'mise'
  scenario.profile = 'nash'
  scenario.cursors = nashCursors(2)
  scenario.p2 = { call: { ...NASH_P2_CURSORS.call }, bet: { ...NASH_P2_CURSORS.bet } }
  scenario.a2 = 'suit'
  scenario.a3 = null
  setLocale('fr')
}

beforeEach(resetScenario)
afterEach(resetScenario)

describe('OutsideView, scenario par defaut (Nash alpha = 1/6, J1 mise, J2 suit)', () => {
  it('affiche la probabilite que J2 gagne du moteur (outside.json)', () => {
    const out = html()
    expect(valueOf(out, 'out-win')).toBe(expected('mise', 'suit', null).p_win)
  })

  it('rend une ligne par couple de cartes differentes, avec la CPD de J2 et la masse brute', () => {
    const out = html()
    expect(count(out, 'out-row-')).toBe(6)
    for (const c1 of CARDS) for (const c2 of CARDS) if (c1 !== c2) expect(has(out, `out-row-${c1}-${c2}`)).toBe(true)
    expect(has(out, 'out-table')).toBe(true)
    expect(out).toContain(fr['out.col.p2cpd'])
    expect(out).toContain(fr['fac.kind.raw'])
    expect(out).toContain(fr['out.table.caption'])
  })

  it('le pied donne masses brutes et quotient egal a out-win', () => {
    const out = html()
    const j2 = Rational.parse(valueOf(out, 'out-sum-j2'))
    const total = Rational.parse(valueOf(out, 'out-sum-total'))
    const e = expected('mise', 'suit', null)
    expect(j2.toString()).toBe(e.win_mass)
    expect(total.toString()).toBe(e.z)
    expect(j2.div(total).toString()).toBe(valueOf(out, 'out-win'))
    expect(out).toContain(fr['out.sum.ratio'])
  })

  it('montre les curseurs de J2 (six), le bouton Nash et le texte Nash, sans jetons de reponse de J1', () => {
    const out = html()
    for (const c of CARDS) {
      expect(has(out, `p2-call-${c}`)).toBe(true)
      expect(has(out, `p2-bet-${c}`)).toBe(true)
    }
    expect(has(out, 'out-p2-nash')).toBe(true)
    expect(out).toContain(fr['out.p2.isnash'])
    expect(has(out, 'out-a2-suit')).toBe(true)
    expect(has(out, 'out-a2-couche')).toBe(true)
    expect(has(out, 'out-a3-none')).toBe(false)
  })

  it('n affiche pas out.p2.isnash des qu un curseur de J2 quitte Nash', () => {
    setP2Cursor('call', 'D', 6)
    const out = html()
    expect(out).not.toContain(fr['out.p2.isnash'])
    expect(valueOf(out, 'out-win')).not.toBe(expected('mise', 'suit', null).p_win)
  })

  it('le rendu est identique pour les trois cartes de J2 du calculateur, et out.note.c2 est present', () => {
    const renders = CARDS.map((c2) => {
      scenario.c2 = c2
      return html()
    })
    expect(renders[1]).toBe(renders[0])
    expect(renders[2]).toBe(renders[0])
    expect(renders[0]).toContain(fr['out.note.c2'])
  })

  it('en anglais, les textes viennent du dictionnaire anglais', () => {
    setLocale('en')
    const out = html()
    expect(out).toContain(en['out.note.c2'])
    expect(out).toContain(en['out.result.title'])
  })
})

describe('OutsideView, J1 check puis J2 mise (la reponse de J1 est possible)', () => {
  beforeEach(() => {
    setA1('check')
    setA2('mise')
  })

  it('propose les trois jetons de reponse de J1 et deploie les deux branches', () => {
    const out = html()
    expect(has(out, 'out-a3-none')).toBe(true)
    expect(has(out, 'out-a3-suit')).toBe(true)
    expect(has(out, 'out-a3-couche')).toBe(true)
    expect(out).toContain(fr['ev.branch.suit'])
    expect(out).toContain(fr['ev.branch.couche'])
    expect(valueOf(out, 'out-win')).toBe(expected('check', 'mise', null).p_win)
  })

  it('avec une reponse observee, une seule branche et la probabilite du moteur', () => {
    setA3('suit')
    const out = html()
    expect(valueOf(out, 'out-win')).toBe(expected('check', 'mise', 'suit').p_win)
    setA3('couche')
    expect(valueOf(html(), 'out-win')).toBe(expected('check', 'mise', 'couche').p_win)
  })
})

describe('OutsideView, J2 se couche', () => {
  it('affiche out.fold.note et une probabilite nulle qui n est pas une erreur', () => {
    setA2('couche')
    const out = html()
    expect(out).toContain(fr['out.fold.note'])
    expect(valueOf(out, 'out-win')).toBe('0')
    expect(has(out, 'out-impossible')).toBe(false)
  })
})

describe('OutsideView, observation impossible (sonde INF-03 vide)', () => {
  it('remplace le resultat et le detail par ImpossibleBlock, sans NaN, curseurs et jetons actifs', () => {
    for (const c of CARDS) setP2Cursor('call', c, 12)
    setA2('couche')
    const out = html()
    expect(has(out, 'out-impossible')).toBe(true)
    expect(out).toContain(fr['out.impossible'])
    expect(has(out, 'out-win')).toBe(false)
    expect(has(out, 'out-table')).toBe(false)
    expect(out).not.toContain('NaN')
    for (const id of ['p2-call-V', 'p2-call-D', 'p2-call-R', 'p2-bet-D', 'out-a2-suit', 'out-a2-couche', 'out-p2-nash']) {
      expect(has(out, id)).toBe(true)
      expect(tagOf(out, id)).not.toMatch(/\sdisabled(\s|=|>)/)
    }
  })
})

describe('sous-section #inf-exterieur dans Inference', () => {
  it('est presente apres #inf-freq, avec son lien de navigation et le resultat du moteur', () => {
    const out = render(Inference).body
    expect(out).toContain('id="inf-exterieur"')
    expect(out).toContain('href="#inf-exterieur"')
    expect(out.indexOf('id="inf-exterieur"')).toBeGreaterThan(out.indexOf('id="inf-freq"'))
    expect(valueOf(out, 'out-win')).toBe(expected('mise', 'suit', null).p_win)
  })

  it('ne leve pas si a1 est ecrit directement (a2 illegal) : les coups reviennent aux valeurs par defaut', () => {
    scenario.a1 = 'check'
    expect(valueOf(html(), 'out-win')).toBe(expected('check', 'check', null).p_win)
  })
})
