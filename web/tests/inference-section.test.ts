import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { nashCursors } from '../src/core/kuhn/presets'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { vePlayer, veTrace } from '../src/state/inference.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { scenario, setCursor } from '../src/state/scenario.svelte'
import Inference from '../src/ui/Inference.svelte'

// Rendu serveur de la section #inference : le module lit le scenario du calculateur, ne l'ecrit jamais.

const html = (): string => render(Inference).body

/** Premiere balise ouvrante portant ce data-testid. */
function tagOf(markup: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  return found[0]
}

const fill = (text: string, params: Record<string, string>): string =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => params[name] ?? whole)

function resetScenario() {
  scenario.alphaK = 2
  scenario.display = 'fraction'
  scenario.c2 = 'D'
  scenario.a1 = 'mise'
  scenario.profile = 'nash'
  scenario.cursors = nashCursors(2)
  vePlayer.reset()
  setLocale('fr')
}

beforeEach(resetScenario)
afterEach(resetScenario)

describe('section #inference, scenario par defaut (Nash, Dame, mise)', () => {
  it('rend la section, la sous-section d\'elimination et la premiere etape', () => {
    const out = html()
    expect(out).toContain('id="inference"')
    expect(out).toContain('id="inf-elimination"')
    const caption = tagOf(out, 've-caption')
    expect(caption).toContain('data-step="0"')
    expect(caption).toContain('data-kind="start"')
    expect(out).toContain(fr['ve.s.start.t'])
    expect(out).toContain(fr['ve.title'])
  })

  it('reprend la situation du calculateur : carte de J2, action de J1, profil, et le lien pour la modifier', () => {
    const out = html()
    expect(out).toContain(fill(fr['inf.recap.text'], { card: 'Dame', action: 'mise', profile: 'Nash' }))
    expect(out).toContain('href="#calculateur"')
    scenario.c2 = 'R'
    scenario.a1 = 'check'
    expect(html()).toContain(fill(fr['inf.recap.text'], { card: 'Roi', action: 'check', profile: 'Nash' }))
  })

  it('Precedent est aria-disabled au debut, sans attribut disabled ; Suivant est actif', () => {
    const out = html()
    const prev = tagOf(out, 've-prev')
    expect(prev).toContain('aria-disabled="true"')
    expect(prev).not.toMatch(/\sdisabled(=|\s|>)/)
    const next = tagOf(out, 've-next')
    expect(next).not.toContain('aria-disabled')
    expect(next).not.toMatch(/\sdisabled(=|\s|>)/)
    expect(out).toContain(fill(fr['ctl.step'], { k: '1', n: String(veTrace().steps.length) }))
  })

  it('a la derniere etape, Suivant est aria-disabled et Precedent actif ; la normalisation est montree', () => {
    vePlayer.goto(veTrace().steps.length - 1)
    const out = html()
    expect(tagOf(out, 've-next')).toContain('aria-disabled="true"')
    expect(tagOf(out, 've-next')).not.toMatch(/\sdisabled(=|\s|>)/)
    expect(tagOf(out, 've-prev')).not.toContain('aria-disabled')
    expect(tagOf(out, 've-caption')).toContain('data-kind="normalise"')
    expect(out).toContain(fr['ve.s.normalise.t'])
  })

  it('une etape ou plusieurs facteurs sont reunis dit combien ; une etape a un seul facteur le dit aussi', () => {
    const trace = veTrace()
    const several = trace.steps.findIndex((s) => s.kind === 'gather' && !s.single)
    const single = trace.steps.findIndex((s) => s.kind === 'gather' && s.single)
    expect(several).toBeGreaterThanOrEqual(0)
    expect(single).toBeGreaterThanOrEqual(0)

    vePlayer.goto(several)
    const many = html()
    expect(many).toContain(
      fill(fr['ve.s.gather.c'], {
        v: 'A2',
        count: String(trace.steps[several]!.involved.length),
        name: 'π_1',
        scope: 'C1, A2, A3',
      }),
    )

    vePlayer.goto(single)
    const one = html()
    expect(one).toContain(fill(fr['ve.s.gather.one'], { v: 'A3', name: 'τ_1', scope: 'C1, A3' }))
    const pluralStart = fr['ve.s.gather.c'].slice(0, fr['ve.s.gather.c'].indexOf('{count}'))
    expect(one).not.toContain(fill(pluralStart, { v: 'A3' }))
    expect(many).toContain(fill(pluralStart, { v: 'A2' }))
  })

  it('la bascule de langue garde l\'etape et traduit le titre et la phrase', () => {
    vePlayer.goto(3)
    expect(tagOf(html(), 've-caption')).toContain('data-step="3"')
    setLocale('en')
    const out = html()
    expect(tagOf(out, 've-caption')).toContain('data-step="3"')
    expect(out).toContain(fill(en['ve.s.sum.t'], { v: 'A2' }))
    expect(out).not.toContain(fill(fr['ve.s.sum.t'], { v: 'A2' }))
  })

  it('le module n\'ecrit pas le scenario : il est identique avant et apres chaque rendu', () => {
    const before = JSON.stringify(scenario)
    html()
    vePlayer.goto(5)
    html()
    setLocale('en')
    html()
    expect(JSON.stringify(scenario)).toBe(before)
  })
})

describe('section #inference, observation impossible', () => {
  // J1 ne mise jamais avec le Valet ni la Dame ; J2 a le Roi et observe une mise.
  function makeImpossible() {
    setCursor('bet', 'V', 0)
    setCursor('bet', 'D', 0)
    scenario.c2 = 'R'
    scenario.a1 = 'mise'
  }

  it('la derniere etape est « Normalisation refusee », sans posterior ni NaN', () => {
    makeImpossible()
    const trace = veTrace()
    expect(trace.posterior).toBeNull()
    vePlayer.goto(trace.steps.length - 1)
    const out = html()
    expect(tagOf(out, 've-caption')).toContain('data-kind="impossible"')
    expect(out).toContain(fr['ve.s.impossible.t'])
    expect(out).toContain(fr['ve.s.impossible.c'])
    expect(out).not.toContain('NaN')
    expect(out).not.toContain(fr['ve.s.normalise.t'])
  })

  it('le module n\'a pas d\'etat vide : une etape s\'affiche meme pour une situation impossible', () => {
    makeImpossible()
    const out = html()
    expect(tagOf(out, 've-caption')).toContain('data-step="0"')
    expect(out).toContain(fr['ve.s.start.t'])
  })

  it('une etape gardee dans le lecteur reste bornee quand la trace change', () => {
    vePlayer.goto(veTrace().steps.length - 1)
    expect(vePlayer.step).toBe(veTrace().steps.length - 1)
    makeImpossible()
    expect(vePlayer.step).toBeLessThanOrEqual(veTrace().steps.length - 1)
    expect(() => html()).not.toThrow()
  })
})
