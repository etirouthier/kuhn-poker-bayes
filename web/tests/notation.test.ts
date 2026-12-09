import { describe, expect, it } from 'vitest'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { withSubscripts } from '../src/ui/notation'

/** Fonction de la phase 1 (NetworkFigure.svelte), copiee telle quelle : reference de non-regression (T-02-31). */
function phase1WithSubscripts(text: string): { text: string; sub: boolean }[] {
  return text
    .split(/(_[A-Za-z])/)
    .filter((part) => part !== '')
    .map((part) => (/^_[A-Za-z]$/.test(part) ? { text: part.slice(1), sub: true } : { text: part, sub: false }))
}

describe('withSubscripts : indices des noms de facteurs', () => {
  it('« θ_c » : θ puis c en indice', () => {
    expect(withSubscripts('θ_c')).toEqual([
      { text: 'θ', sub: false },
      { text: 'c', sub: true },
    ])
  })

  it('« τ_1 » : τ puis 1 en indice', () => {
    expect(withSubscripts('τ_1')).toEqual([
      { text: 'τ', sub: false },
      { text: '1', sub: true },
    ])
  })

  it('« μ_{1→2} » : μ puis « 1→2 » en indice', () => {
    expect(withSubscripts('μ_{1→2}')).toEqual([
      { text: 'μ', sub: false },
      { text: '1→2', sub: true },
    ])
  })

  it('« f_A3 » : f puis « A3 » en indice', () => {
    expect(withSubscripts('f_A3')).toEqual([
      { text: 'f', sub: false },
      { text: 'A3', sub: true },
    ])
  })

  it('« f_A3|e » : f, « A3 » en indice, puis « |e » hors indice', () => {
    expect(withSubscripts('f_A3|e')).toEqual([
      { text: 'f', sub: false },
      { text: 'A3', sub: true },
      { text: '|e', sub: false },
    ])
  })

  it('un texte sans « _ » reste un seul segment', () => {
    expect(withSubscripts('posterior')).toEqual([{ text: 'posterior', sub: false }])
    expect(withSubscripts('')).toEqual([])
  })
})

describe('withSubscripts : non-regression des libelles de la phase 1 (T-02-31)', () => {
  for (const [lang, dict] of [
    ['fr', fr],
    ['en', en],
  ] as const) {
    for (const key of ['net.theta', 'net.phi'] as const) {
      it(`${key} (${lang}) : meme decoupage que la fonction de la phase 1`, () => {
        expect(withSubscripts(dict[key])).toEqual(phase1WithSubscripts(dict[key]))
      })
    }
  }
})
