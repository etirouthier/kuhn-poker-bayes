import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { PARAM_IDS } from '../src/core/posterior/priors'
import { revealSummary, truthOf } from '../src/core/posterior/reveal'
import { fr } from '../src/i18n/fr'
import {
  live,
  liveStatus,
  liveTrueJ1,
  posteriorAtPosition,
  resetLive,
  revealLive,
  revealedTruth,
  setLivePrior,
  setLiveSeed,
} from '../src/state/live.svelte'
import { setLocale } from '../src/state/locale.svelte'
import Live from '../src/ui/Live.svelte'
import { unmarkedFloats } from './live-marks'

// Revelation de J1 (D-03, D-14, T-04-28) : avant le clic, rien de la vraie CPD n'est dans la page ; apres, la table donne la
// vraie valeur et le verdict de chaque parametre. Rendu serveur de la section, store reel.

const html = (): string => render(Live).body

beforeEach(() => {
  resetLive()
  setLocale('fr')
})
afterEach(() => {
  resetLive()
  setLocale('fr')
})

/** Premiere balise ouvrante portant ce data-testid. */
function tagOf(markup: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  return found[0]
}

const attr = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null

describe('avant la revelation : aucune valeur de la vraie CPD dans la page (T-04-28)', () => {
  it('ni data-source="truth", ni colonne de verite, ni colonne « dans l\'intervalle »', () => {
    const out = html()
    expect(out).not.toContain('data-source="truth"')
    expect(out).not.toContain(fr['live.col.truth'])
    expect(out).not.toContain(fr['live.col.inside'])
    for (const id of PARAM_IDS) {
      expect(out).not.toContain(`lv-post-${id}-truth`)
      expect(out).not.toContain(`lv-post-${id}-inside`)
    }
  })

  it('aucun des six nombres tires pour J1 n\'apparait dans le balisage', () => {
    const out = html()
    const j1 = liveTrueJ1()
    for (const id of PARAM_IDS) expect(out).not.toContain(String(truthOf(j1, id)))
  })

  it('le bouton « Reveler J1 » est la, a l\'etape 1, et la verite lue par un composant est nulle', () => {
    const out = html()
    expect(tagOf(out, 'lv-reveal-obs')).toContain('<button')
    expect(out).toContain(fr['live.reveal.run'])
    expect(live.revealed).toBe(false)
    for (const id of PARAM_IDS) expect(revealedTruth(id)).toBeNull()
  })
})

describe('apres la revelation : la vraie valeur et le verdict de chaque parametre', () => {
  it('six TruthNumber, six cellules « dans l\'intervalle » (oui ou non, avec icone), aucun flottant sans marque', () => {
    revealLive()
    const out = html()
    expect(live.revealed).toBe(true)
    expect(out).toContain(fr['live.col.truth'])
    expect(out).toContain(fr['live.col.inside'])
    expect(out.match(/data-source="truth"/g)).toHaveLength(6)
    const verdict = revealSummary(posteriorAtPosition(0)!, liveTrueJ1())
    for (const id of PARAM_IDS) {
      const truth = tagOf(out, `lv-post-${id}-truth`)
      expect(attr(truth, 'data-value')).toBe(String(truthOf(liveTrueJ1(), id)))
      const cell = tagOf(out, `lv-post-${id}-inside`)
      expect(attr(cell, 'data-inside')).toBe(String(verdict.params[id].inside))
    }
    const cells = out.match(/data-testid="lv-post-\w+-inside"[^>]*>[\s\S]*?<\/td>/g) ?? []
    expect(cells).toHaveLength(6)
    for (const cell of cells) {
      expect(cell).toContain('<svg')
      expect(cell).toMatch(new RegExp(`${fr['live.inside.yes']}|${fr['live.inside.no']}`))
    }
    expect(unmarkedFloats(out)).toEqual([])
    expect(out).not.toContain('NaN')
  })

  it('le bouton cede la place au texte live.reveal.done en role="status", sous le meme data-testid', () => {
    revealLive()
    const tag = tagOf(html(), 'lv-reveal-obs')
    expect(tag).toContain('role="status"')
    expect(tag).not.toContain('<button')
    expect(html()).toContain(fr['live.reveal.done'])
    expect(liveStatus.text).toBe(fr['live.reveal.done'])
  })

  it('revealLive est a sens unique : un second appel ne change rien', () => {
    revealLive()
    liveStatus.text = ''
    revealLive()
    expect(live.revealed).toBe(true)
    expect(liveStatus.text).toBe('')
  })
})

describe('la revelation tient jusqu\'a une nouvelle graine', () => {
  it('une nouvelle graine remet la revelation a faux', () => {
    revealLive()
    expect(setLiveSeed(7)).toBe(true)
    expect(live.revealed).toBe(false)
    expect(html()).not.toContain('data-source="truth"')
  })

  it('la meme graine ne retire rien', () => {
    revealLive()
    expect(setLiveSeed(live.seed)).toBe(true)
    expect(live.revealed).toBe(true)
  })

  it('changer le prior ne change ni la revelation ni la vraie CPD', () => {
    revealLive()
    const before = liveTrueJ1()
    expect(setLivePrior('flat')).toBe(true)
    expect(live.revealed).toBe(true)
    expect(liveTrueJ1()).toEqual(before)
    expect(html().match(/data-source="truth"/g)).toHaveLength(6)
  })
})
