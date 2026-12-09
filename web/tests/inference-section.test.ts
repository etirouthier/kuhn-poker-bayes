import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { nashCursors } from '../src/core/kuhn/presets'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { veBubble, vePlayer, veSituationKey, veTrace } from '../src/state/inference.svelte'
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
  veBubble.open = null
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

describe('section #inference, barre de controle (WEB-06)', () => {
  it('s\'ouvre a l\'etape 0, en pause, vitesse normale, mouvement complet : aucune lecture automatique', () => {
    const group = tagOf(html(), 've-controls')
    expect(group).toContain('role="group"')
    expect(group).toContain('data-step="0"')
    expect(group).toContain('data-playing="false"')
    expect(group).toContain('data-speed="normal"')
    expect(group).toContain('data-motion="full"')
    expect(vePlayer.playing).toBe(false)
  })

  it('le bouton primaire dit « Lancer l\'animation », puis « Pause » en lecture, puis « Rejouer » a la fin', () => {
    expect(html()).toContain(fr['ctl.play'])
    vePlayer.play()
    const playing = html()
    expect(tagOf(playing, 've-controls')).toContain('data-playing="true"')
    expect(playing).toContain(fr['ctl.pause'])
    vePlayer.pause()
    vePlayer.goto(veTrace().steps.length - 1)
    const end = html()
    expect(end).toContain(fr['ctl.replay'])
    expect(tagOf(end, 've-controls')).toContain('data-playing="false"')
  })

  it('les trois vitesses nommees sont des pastilles radio, « Normale » cochee', () => {
    const out = html()
    for (const speed of ['slow', 'normal', 'fast'] as const) {
      expect(tagOf(out, `ve-speed-${speed}`)).toContain('type="radio"')
      expect(out).toContain(fr[`ctl.speed.${speed}`])
    }
    expect(tagOf(out, 've-speed-normal')).toContain('checked')
    expect(tagOf(out, 've-speed-fast')).not.toContain('checked')
    vePlayer.setSpeed('fast')
    const fast = html()
    expect(tagOf(fast, 've-controls')).toContain('data-speed="fast"')
    expect(tagOf(fast, 've-speed-fast')).toContain('checked')
    vePlayer.setSpeed('normal')
  })

  it('le curseur d\'etape va de 0 a la derniere etape et dit sa position', () => {
    const last = veTrace().steps.length - 1
    vePlayer.goto(2)
    const scrub = tagOf(html(), 've-scrub')
    expect(scrub).toContain('type="range"')
    expect(scrub).toContain('min="0"')
    expect(scrub).toContain(`max="${last}"`)
    expect(scrub).toContain(`aria-label="${fr['ctl.scrub']}"`)
    const spoken = fill(fr['ctl.step.text'], { k: '3', n: String(last + 1), title: '' })
    expect(scrub).toContain(`aria-valuetext="${spoken}`)
  })

  it('la legende est annoncee (polite) en pause et muette (off) en lecture', () => {
    expect(tagOf(html(), 've-caption')).toContain('aria-live="polite"')
    vePlayer.play()
    expect(tagOf(html(), 've-caption')).toContain('aria-live="off"')
    vePlayer.pause()
    expect(tagOf(html(), 've-caption')).toContain('aria-live="polite"')
  })

  it('la zone de statut annonce l\'evenement courant, dans la langue active', () => {
    vePlayer.prev()
    expect(html()).toContain(fr['ctl.at.start'])
    setLocale('en')
    expect(html()).toContain(en['ctl.at.start'])
  })

  it('le bouton primaire n\'est jamais desactive (aucun attribut disabled), meme a la derniere etape', () => {
    expect(tagOf(html(), 've-play')).not.toMatch(/\sdisabled(=|\s|>)/)
    vePlayer.goto(veTrace().steps.length - 1)
    expect(tagOf(html(), 've-play')).not.toMatch(/\sdisabled(=|\s|>)/)
  })
})

describe('cle de situation de l\'animation', () => {
  it('change avec la carte de J2, l\'action de J1, le profil, alpha et chaque curseur', () => {
    const base = veSituationKey()
    scenario.c2 = 'R'
    expect(veSituationKey()).not.toBe(base)
    scenario.c2 = 'D'
    scenario.a1 = 'check'
    expect(veSituationKey()).not.toBe(base)
    scenario.a1 = 'mise'
    scenario.profile = 'bluffeur'
    expect(veSituationKey()).not.toBe(base)
    scenario.profile = 'nash'
    scenario.alphaK = 3
    expect(veSituationKey()).not.toBe(base)
    scenario.alphaK = 2
    setCursor('bet', 'V', 0)
    expect(veSituationKey()).not.toBe(base)
  })

  it('ne change ni avec l\'affichage fraction/decimal ni avec la langue : l\'etape est conservee', () => {
    vePlayer.syncSituation(veSituationKey())
    vePlayer.goto(4)
    scenario.display = 'decimal'
    setLocale('en')
    expect(vePlayer.syncSituation(veSituationKey())).toBe(false)
    expect(vePlayer.step).toBe(4)
  })

  it('changer la situation remet l\'animation a l\'etape 0, en pause, et annonce ctl.reset.auto', () => {
    vePlayer.syncSituation(veSituationKey())
    vePlayer.play()
    vePlayer.goto(3)
    scenario.c2 = 'R'
    expect(vePlayer.syncSituation(veSituationKey())).toBe(true)
    expect(vePlayer.step).toBe(0)
    expect(vePlayer.playing).toBe(false)
    expect(html()).toContain(fr['ctl.reset.auto'])
  })
})

describe('mouvement (WEB-08), rendu serveur sans preference de reduction', () => {
  it('pose data-motion="full" sur la sous-section d\'elimination et sur la barre de controle, sans mention', () => {
    const out = html()
    expect(tagOf(out, 've-controls')).toContain('data-motion="full"')
    expect(/<section[^>]*id="inf-elimination"[^>]*>/.exec(out)?.[0]).toContain('data-motion="full"')
    expect(out).not.toContain(fr['ctl.reduced'])
    expect(out).not.toContain(en['ctl.reduced'])
  })
})

describe('section #inference, bulle d\'un facteur (INF-04)', () => {
  const bubbleTag = (markup: string): string | null =>
    new RegExp('<[^>]*data-testid="ve-bubble"[^>]*>').exec(markup)?.[0] ?? null

  it('aucune bulle a l\'ouverture ; les facteurs de l\'etagere sont des boutons et la zone de statut de la bulle est vide', () => {
    const out = html()
    expect(bubbleTag(out)).toBeNull()
    expect(tagOf(out, 've-chip-f_C1')).toMatch(/^<button\b/)
    expect(tagOf(out, 've-bubble-status')).toContain('role="status"')
    expect(out).toContain(fr['fac.shelf.hint'])
  })

  it('une bulle ouverte sur un facteur vivant est rendue sous l\'etagere, avec le facteur de la trace', () => {
    vePlayer.goto(3)
    veBubble.open = 'tau_1'
    const out = html()
    expect(bubbleTag(out)).toContain('data-factor="tau_1"')
    expect(out.indexOf('data-testid="ve-shelf"')).toBeLessThan(out.indexOf('data-testid="ve-bubble"'))
    expect(tagOf(out, 've-chip-tau_1')).toContain('aria-expanded="true"')
  })

  it('un facteur qui n\'existe pas (encore ou plus) a l\'etape courante n\'a pas de bulle', () => {
    veBubble.open = 'tau_1'
    vePlayer.goto(0)
    expect(bubbleTag(html())).toBeNull()
    vePlayer.goto(5)
    expect(bubbleTag(html())).toBeNull()
  })
})
