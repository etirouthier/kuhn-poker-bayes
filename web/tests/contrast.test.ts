import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Contrastes (WEB-08, 02-RESEARCH correction C4) : les rapports sont calcules a partir de tokens.css, jamais
// recopies. Texte : 4,5 ; tracés et bordures : 3 (WCAG 2.x, luminance relative sRGB).
const TOKENS_CSS = readFileSync(fileURLToPath(new URL('../src/styles/tokens.css', import.meta.url)), 'utf-8')

/** Contenu du premier bloc `:root { ... }` du texte CSS. */
function rootBlock(css: string): string {
  const start = css.indexOf(':root')
  if (start < 0) throw new Error('bloc :root absent')
  const open = css.indexOf('{', start)
  const close = css.indexOf('}', open)
  if (open < 0 || close < 0) throw new Error('bloc :root mal forme')
  return css.slice(open + 1, close)
}

/** Couleurs hexadecimales (#RRGGBB) des jetons du bloc :root, par nom de jeton. */
function colorTokens(css: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const m of rootBlock(css).matchAll(/(--[\w-]+)\s*:\s*(#[0-9A-Fa-f]{6})\s*;/g)) out.set(m[1]!, m[2]!)
  return out
}

function channel(hex: string, from: number): number {
  const c = Number.parseInt(hex.slice(from, from + 2), 16) / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function luminance(hex: string): number {
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5)
}

/** Rapport de contraste WCAG 2.x entre deux couleurs #RRGGBB. */
function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

/** Rapport de deux jetons ; un jeton absent du bloc :root fait echouer le test (aucun saut silencieux). */
function tokenRatio(tokens: Map<string, string>, fg: string, bg: string): number {
  const a = tokens.get(fg)
  const b = tokens.get(bg)
  if (a === undefined) throw new Error(`jeton ${fg} absent du bloc :root`)
  if (b === undefined) throw new Error(`jeton ${bg} absent du bloc :root`)
  return ratio(a, b)
}

const TEXT_PAIRS: readonly (readonly [string, string])[] = [
  ['--text', '--accent-soft'],
  ['--accent', '--panel'],
  ['--accent', '--accent-soft'],
  ['--accent', '--surface'],
  ['--success', '--success-soft'],
  ['--warning', '--warning-soft'],
  ['--text-muted', '--panel'],
  ['--text', '--panel'],
]

const STROKE_PAIRS: readonly (readonly [string, string])[] = [
  ['--border-strong', '--panel'],
  ['--border-strong', '--surface'],
]

describe('contrastes des jetons (WCAG 2.x)', () => {
  const tokens = colorTokens(TOKENS_CSS)

  it('lit des jetons de couleur dans le bloc :root (garde contre un fichier ou un motif faux)', () => {
    expect(tokens.size).toBeGreaterThan(10)
    expect(tokens.get('--text')).toBe('#1B2430')
  })

  for (const [fg, bg] of TEXT_PAIRS) {
    it(`texte ${fg} sur ${bg} atteint 4,5`, () => {
      expect(tokenRatio(tokens, fg, bg)).toBeGreaterThanOrEqual(4.5)
    })
  }

  for (const [fg, bg] of STROKE_PAIRS) {
    it(`trace ${fg} sur ${bg} atteint 3`, () => {
      expect(tokenRatio(tokens, fg, bg)).toBeGreaterThanOrEqual(3)
    })
  }

  it('un jeton absent du bloc :root fait echouer le calcul, sans saut silencieux', () => {
    expect(() => tokenRatio(tokens, '--absent-du-fichier', '--panel')).toThrow(/absent/)
    expect(() => tokenRatio(tokens, '--text', '--absent-du-fichier')).toThrow(/absent/)
  })

  it('calcule le rapport attendu : noir sur blanc vaut 21, deux couleurs egales valent 1', () => {
    expect(ratio('#000000', '#FFFFFF')).toBeCloseTo(21, 5)
    expect(ratio('#FFFFFF', '#000000')).toBeCloseTo(21, 5)
    expect(ratio('#6F7A8C', '#6F7A8C')).toBeCloseTo(1, 5)
  })
})

describe('jetons de mouvement (WEB-08)', () => {
  it('definit --motion-step et --motion-flow dans le bloc :root', () => {
    const root = rootBlock(TOKENS_CSS)
    expect(root).toMatch(/--motion-step\s*:\s*300ms\s*;/)
    expect(root).toMatch(/--motion-flow\s*:\s*1200ms\s*;/)
  })

  it('coupe transitions et animations sous [data-motion="reduced"], descendants et pseudo-elements compris', () => {
    const at = TOKENS_CSS.indexOf('[data-motion="reduced"]')
    expect(at).toBeGreaterThanOrEqual(0)
    const block = TOKENS_CSS.slice(at, TOKENS_CSS.indexOf('}', at))
    expect(block).toContain('::before')
    expect(block).toContain('::after')
    expect(block).toMatch(/transition\s*:\s*none\s*!important/)
    expect(block).toMatch(/animation\s*:\s*none\s*!important/)
  })

  it('garde la regle globale prefers-reduced-motion', () => {
    expect(TOKENS_CSS).toMatch(/@media \(prefers-reduced-motion: reduce\)/)
  })
})
