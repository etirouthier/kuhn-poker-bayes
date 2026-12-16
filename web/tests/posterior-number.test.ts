import { afterEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import type { Method } from '../src/core/posterior/constants'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { setLocale } from '../src/state/locale.svelte'
import MethodBadge from '../src/ui/MethodBadge.svelte'
import PosteriorInterval from '../src/ui/PosteriorInterval.svelte'
import PosteriorNumber from '../src/ui/PosteriorNumber.svelte'
import TruthNumber from '../src/ui/TruthNumber.svelte'
import Flt from '../src/ui/Flt.svelte'
import { unmarkedFloats } from './live-marks'

function number(props: { value: number | null; method: Method; digits?: number; signed?: boolean; testid?: string }): string {
  return render(PosteriorNumber, { props }).body
}

function interval(props: {
  lo: number | null
  hi: number | null
  method: Method
  digits?: number
  testid?: string
  testidLo?: string
  testidHi?: string
}): string {
  return render(PosteriorInterval, { props }).body
}

function badge(props: { method: Method; compact?: boolean }): string {
  return render(MethodBadge, { props }).body
}

/** Texte du rendu, sans balise ni commentaire ; le texte `visually-hidden` y figure aussi. */
function visibleText(markup: string): string {
  return markup
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Texte rendu par le seul `Flt` de l'enveloppe, sans le mot caché du badge. */
function fltText(markup: string): string {
  return visibleText(markup.replace(/<span class="[^"]*visually-hidden[^"]*">.*?<\/span>/g, ''))
}

afterEach(() => setLocale('fr'))

describe('PosteriorNumber (D-10, D-23)', () => {
  it('exact : « ≈ 0,432 » à 3 décimales, enveloppe data-source="posterior" et data-method="exact"', () => {
    setLocale('fr')
    const markup = number({ value: 0.4321, method: 'exact', testid: 'lv-post-x' })
    expect(markup).toContain('data-source="posterior"')
    expect(markup).toContain('data-method="exact"')
    expect(markup).toContain('data-kind="float"')
    expect(markup).toContain('data-value="0.4321"')
    expect(markup).toContain('data-testid="lv-post-x"')
    expect(fltText(markup)).toBe('≈ 0,432')
    // Badge compact : le mot est dans le rendu mais caché à la vue.
    expect(markup).toContain('data-compact="true"')
    expect(markup).toMatch(new RegExp(`visually-hidden[^>]*>${fr['live.method.exact']}<`))
  })

  it('gibbs et sampled : 2 décimales et la méthode de la prop, jamais celle de l\'étape', () => {
    setLocale('fr')
    for (const method of ['gibbs', 'sampled'] as const) {
      const markup = number({ value: 0.4321, method })
      expect(fltText(markup)).toBe('≈ 0,43')
      expect(markup).toContain(`data-method="${method}"`)
      expect(markup).not.toContain('data-method="exact"')
      expect(markup).toContain(fr[`live.method.${method}`])
    }
    setLocale('en')
    expect(fltText(number({ value: 0.4321, method: 'gibbs' }))).toBe('≈ 0.43')
    expect(number({ value: 0.4321, method: 'gibbs' })).toContain(en['live.method.gibbs'])
  })

  it('digits surcharge la valeur de D-23 ; signed ajoute « + »', () => {
    setLocale('en')
    expect(fltText(number({ value: 0.4321, method: 'exact', digits: 1 }))).toBe('≈ 0.4')
    expect(fltText(number({ value: 0.25, method: 'exact', signed: true }))).toBe('≈ +0.250')
  })

  it('null : « aucune donnée », data-kind="none", aucune méthode, aucun badge', () => {
    setLocale('fr')
    for (const method of ['exact', 'gibbs', 'sampled'] as const) {
      const markup = number({ value: null, method, testid: 'lv-post-x' })
      expect(markup).toContain('data-kind="none"')
      expect(markup).not.toContain('data-method')
      expect(markup).not.toContain('data-source')
      expect(markup).not.toContain('visually-hidden')
      expect(markup).toContain('data-testid="lv-post-x"')
      expect(visibleText(markup)).toBe(fr['est.nodata'])
    }
  })

  it('une valeur non finie lève une erreur, jamais « NaN » à l\'écran', () => {
    expect(() => number({ value: Number.NaN, method: 'exact' })).toThrow(RangeError)
    expect(() => number({ value: Number.POSITIVE_INFINITY, method: 'gibbs' })).toThrow(RangeError)
  })
})

describe('PosteriorInterval (D-10, D-23)', () => {
  it('exact : bornes en data-lo et data-hi, data-method="exact", « ≈ [0,100 ; 0,620] »', () => {
    setLocale('fr')
    const markup = interval({ lo: 0.1, hi: 0.62, method: 'exact' })
    expect(markup).toContain('data-source="posterior"')
    expect(markup).toContain('data-method="exact"')
    expect(markup).toContain('data-lo="0.1"')
    expect(markup).toContain('data-hi="0.62"')
    expect(fltText(markup)).toBe('≈ [0,100 ; 0,620]')
    expect(markup).toContain('data-compact="true"')
  })

  it('gibbs : 2 décimales', () => {
    setLocale('en')
    expect(fltText(interval({ lo: 0.1, hi: 0.62, method: 'gibbs' }))).toBe('≈ [0.10; 0.62]')
    expect(interval({ lo: 0.1, hi: 0.62, method: 'sampled' })).toContain('data-method="sampled"')
  })

  it('testidLo et testidHi : span vides et hidden, porteurs de data-value, data-method et data-kind="float"', () => {
    const markup = interval({ lo: 0.1, hi: 0.62, method: 'exact', testidLo: 'x-lo', testidHi: 'x-hi' })
    expect(markup).toMatch(/<span hidden[^>]*data-testid="x-lo"[^>]*data-value="0.1"[^>]*data-method="exact"[^>]*data-kind="float"[^>]*><\/span>/)
    expect(markup).toMatch(/<span hidden[^>]*data-testid="x-hi"[^>]*data-value="0.62"[^>]*data-method="exact"[^>]*data-kind="float"[^>]*><\/span>/)
    // Aucun nombre visible en double.
    expect(fltText(markup).match(/≈/g)).toHaveLength(1)
    // Sans identifiant demandé, aucun élément caché n'est ajouté.
    expect(interval({ lo: 0.1, hi: 0.62, method: 'exact' })).not.toContain('<span hidden')
  })

  it('une borne null : « aucune donnée », ni méthode ni badge', () => {
    for (const props of [{ lo: null, hi: 0.5 }, { lo: 0.1, hi: null }, { lo: null, hi: null }]) {
      const markup = interval({ ...props, method: 'exact' })
      expect(markup).toContain('data-kind="none"')
      expect(markup).not.toContain('data-method')
      expect(markup).not.toContain('visually-hidden')
    }
  })
})

describe('TruthNumber (D-03, D-22)', () => {
  it('rend « ≈ 0,813 » sous data-source="truth" et le badge texte live.truth.kind', () => {
    setLocale('fr')
    const markup = render(TruthNumber, { props: { value: 0.8125, testid: 'lv-truth-x' } }).body
    expect(markup).toContain('data-source="truth"')
    expect(markup).toContain('data-value="0.8125"')
    expect(markup).toContain('data-testid="lv-truth-x"')
    expect(markup).not.toContain('data-source="posterior"')
    expect(markup).not.toContain('data-method')
    expect(visibleText(markup)).toBe(`≈ 0,813 ${fr['live.truth.kind']}`)
    setLocale('en')
    expect(visibleText(render(TruthNumber, { props: { value: 0.8125 } }).body)).toBe(`≈ 0.813 ${en['live.truth.kind']}`)
  })
})

describe('MethodBadge (LIVE-04)', () => {
  it('pleine : data-testid, data-method et le mot visible', () => {
    setLocale('fr')
    for (const method of ['exact', 'gibbs', 'sampled'] as const) {
      const markup = badge({ method })
      expect(markup).toContain('data-testid="lv-method-badge"')
      expect(markup).toContain(`data-method="${method}"`)
      expect(markup).not.toContain('visually-hidden')
      expect(visibleText(markup)).toBe(fr[`live.method.${method}`])
    }
  })

  it('compacte : l\'icône et le mot en visually-hidden, sans data-testid de pastille pleine', () => {
    setLocale('en')
    const markup = badge({ method: 'gibbs', compact: true })
    expect(markup).toContain('data-method="gibbs"')
    expect(markup).toContain('width="16"')
    expect(markup).toContain('aria-hidden="true"')
    expect(markup).toMatch(/visually-hidden[^>]*>approximate \(Gibbs\)</)
    expect(markup).not.toContain('data-testid="lv-method-badge"')
  })

  it('trois icônes distinctes : le sens ne dépend ni de la couleur ni de la bordure seules', () => {
    const icons = (['exact', 'gibbs', 'sampled'] as const).map((method) => badge({ method }).match(/<svg.*<\/svg>/s)?.[0])
    expect(new Set(icons).size).toBe(3)
  })
})

describe('unmarkedFloats (T-04-05)', () => {
  it('rend [] pour PosteriorNumber, PosteriorInterval et TruthNumber', () => {
    expect(unmarkedFloats(number({ value: 0.4, method: 'exact' }))).toEqual([])
    expect(unmarkedFloats(number({ value: 0.4, method: 'gibbs' }))).toEqual([])
    expect(unmarkedFloats(interval({ lo: 0.1, hi: 0.6, method: 'sampled', testidLo: 'a', testidHi: 'b' }))).toEqual([])
    expect(unmarkedFloats(render(TruthNumber, { props: { value: 0.5 } }).body)).toEqual([])
    expect(unmarkedFloats(number({ value: null, method: 'exact' }))).toEqual([])
  })

  it('rend une entrée pour un Flt nu', () => {
    const naked = render(Flt, { props: { value: 0.4 } }).body
    expect(unmarkedFloats(naked)).toHaveLength(1)
    expect(unmarkedFloats(`<p>${naked}</p>${number({ value: 0.4, method: 'exact' })}${naked}`)).toHaveLength(2)
  })

  it('une enveloppe posterior sans data-method ne marque pas ses flottants', () => {
    const naked = render(Flt, { props: { value: 0.4 } }).body
    expect(unmarkedFloats(`<span data-source="posterior">${naked}</span>`)).toHaveLength(1)
    expect(unmarkedFloats(`<span data-source="posterior" data-method="exact">${naked}</span>`)).toEqual([])
    expect(unmarkedFloats(`<span data-source="truth">${naked}</span>`)).toEqual([])
  })

  it('la marque ne déborde pas de son élément sur le frère suivant', () => {
    const naked = render(Flt, { props: { value: 0.4 } }).body
    expect(unmarkedFloats(`<span data-source="truth"><b>x</b></span>${naked}`)).toHaveLength(1)
  })
})
