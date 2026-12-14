import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { fr } from '../src/i18n/fr'
import { setLocale } from '../src/state/locale.svelte'
import { scenario } from '../src/state/scenario.svelte'
import Flt from '../src/ui/Flt.svelte'

function html(props: {
  value: number | null
  digits?: number
  signed?: boolean
  kind?: 'plain' | 'loglik' | 'sci'
  testid?: string
}): string {
  return render(Flt, { props }).body
}

// RED : le composant n'existe pas encore, l'import est differe pour que seul ce test echoue.
async function interval(props: { lo: number; hi: number; digits?: number; testid?: string }): Promise<string> {
  const mod = await import('../src/ui/FltInterval.svelte')
  return render(mod.default, { props }).body
}

function visibleText(markup: string): string {
  return markup
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

afterEach(() => {
  scenario.display = 'fraction'
  setLocale('fr')
})

describe('Flt (EST-03, exact contre flottant)', () => {
  it('rend « ≈ » puis la decimale a 3 chiffres, data-kind="float" et data-value', () => {
    setLocale('fr')
    const markup = html({ value: 0.5 })
    expect(visibleText(markup)).toBe('≈ 0,500')
    expect(markup).toContain('data-kind="float"')
    expect(markup).toContain('data-value="0.5"')
    expect(markup).toContain('role="math"')
    setLocale('en')
    expect(visibleText(html({ value: 0.5 }))).toBe('≈ 0.500')
  })

  it('ne suit pas la bascule fraction / decimal du bandeau', () => {
    for (const display of ['fraction', 'decimal'] as const) {
      scenario.display = display
      expect(visibleText(html({ value: 0.5 }))).toBe('≈ 0,500')
      expect(html({ value: 0.5 })).not.toContain('class="den')
    }
  })

  it('aria-label dit « environ », le signe vient apres comme pour Frac', () => {
    setLocale('fr')
    expect(html({ value: 0.5 })).toContain('aria-label="environ 0,500"')
    expect(html({ value: -0.25 })).toContain('aria-label="moins environ 0,250"')
    expect(html({ value: 0.25, signed: true })).toContain('aria-label="plus environ 0,250"')
    setLocale('en')
    expect(html({ value: 0.5 })).toContain('aria-label="about 0.500"')
  })

  it('digits, signe U+2212 et « + » seulement si signed et positif', () => {
    setLocale('en')
    expect(visibleText(html({ value: -0.25 }))).toBe('≈ −0.250')
    expect(visibleText(html({ value: 0.25, signed: true }))).toBe('≈ +0.250')
    expect(visibleText(html({ value: 0.25 }))).toBe('≈ 0.250')
    expect(visibleText(html({ value: -0.0004, signed: true }))).toBe('≈ 0.000')
    expect(visibleText(html({ value: 1 / 3, digits: 5 }))).toBe('≈ 0.33333')
  })

  it('pose testid en data-testid', () => {
    expect(html({ value: 0.5, testid: 'est-cmp-em' })).toContain('data-testid="est-cmp-em"')
    expect(html({ value: null, testid: 'est-cmp-em' })).toContain('data-testid="est-cmp-em"')
  })

  it('null : tiret cercle et « aucune donnée », jamais un nombre (D-06)', () => {
    setLocale('fr')
    const markup = html({ value: null })
    expect(markup).toContain('data-kind="none"')
    expect(markup).not.toContain('data-kind="float"')
    expect(markup).toContain('aria-hidden="true"')
    const text = visibleText(markup)
    expect(text).toBe(fr['est.nodata'])
    expect(text).not.toMatch(/[0-9≈]/)
    setLocale('en')
    expect(visibleText(html({ value: null }))).toBe('no data')
  })

  it('NaN et ±Infinity levent une erreur, aucun rendu ne contient « NaN »', () => {
    expect(() => html({ value: Number.NaN })).toThrow(RangeError)
    expect(() => html({ value: Number.POSITIVE_INFINITY })).toThrow(RangeError)
    expect(() => html({ value: Number.NEGATIVE_INFINITY })).toThrow(RangeError)
    for (const value of [null, 0, 0.5, -0.25, 1e-12]) {
      expect(html({ value })).not.toContain('NaN')
    }
  })
})

describe('Flt kind="sci" (notation scientifique)', () => {
  it('rend « ≈ c × 10 » suivi de <sup>e</sup>, separateur de la langue', () => {
    setLocale('fr')
    const markup = html({ value: 3.25e-8, kind: 'sci' })
    expect(visibleText(markup)).toBe('≈ 3,25 × 10 −8')
    expect(markup).toContain('<sup>−8</sup>')
    expect(markup).toContain('data-kind="float"')
    expect(markup).toContain('data-value="3.25e-8"')
    setLocale('en')
    expect(visibleText(html({ value: 3.25e-8, kind: 'sci' }))).toBe('≈ 3.25 × 10 −8')
  })

  it('null reste « aucune donnée » et une valeur non finie leve, aussi en sci', () => {
    expect(visibleText(html({ value: null, kind: 'sci' }))).toBe(fr['est.nodata'])
    expect(() => html({ value: Number.NaN, kind: 'sci' })).toThrow(RangeError)
  })

  it('loglik se rend comme plain avec les digits de l appelant', () => {
    setLocale('en')
    expect(visibleText(html({ value: -12.3456, digits: 2, kind: 'loglik' }))).toBe('≈ −12.35')
  })
})

describe('FltInterval (EST-08)', () => {
  it('rend une seule marque « ≈ » devant [a ; b], avec U+00A0 devant « ; » en francais', async () => {
    setLocale('fr')
    const markup = await interval({ lo: 0.1, hi: 0.3 })
    expect(markup).toContain('[0,100\u00a0; 0,300]')
    expect(markup.match(/≈/g)).toHaveLength(1)
    expect(markup).toContain('data-kind="float"')
    expect(markup).toContain('data-lo="0.1"')
    expect(markup).toContain('data-hi="0.3"')
    expect(markup).toContain('aria-label="environ [0,100\u00a0; 0,300]"')
    setLocale('en')
    expect(visibleText(await interval({ lo: 0.1, hi: 0.3 }))).toBe('≈ [0.100; 0.300]')
  })

  it('digits, signe U+2212 et testid', async () => {
    setLocale('en')
    const markup = await interval({ lo: -0.25, hi: 0.5, digits: 2, testid: 'mt-ci' })
    expect(visibleText(markup)).toBe('≈ [−0.25; 0.50]')
    expect(markup).toContain('data-testid="mt-ci"')
  })

  it('leve une RangeError si une borne n est pas finie', async () => {
    await expect(interval({ lo: Number.NaN, hi: 0.3 })).rejects.toThrow(RangeError)
    await expect(interval({ lo: 0.1, hi: Number.POSITIVE_INFINITY })).rejects.toThrow(RangeError)
  })
})

// Garde statique « exact contre flottant » : tout nombre insere dans une phrase passe par Flt ou Frac, et les
// graduations des graphiques sont libellees dans charts/scale.ts (plan 03-09), pas dans un .svelte.
const UI_DIR = fileURLToPath(new URL('../src/ui', import.meta.url))
const EXEMPT = new Set(['Flt.svelte', 'FltInterval.svelte', 'Frac.svelte'])
const FORMATTERS = [/toFixed\(/, /toPrecision\(/, /toExponential\(/, /toLocaleString\(/, /Intl\.NumberFormat/, /formatFloat\(/]

function svelteFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? svelteFiles(join(dir, entry.name))
      : entry.name.endsWith('.svelte')
        ? [join(dir, entry.name)]
        : [],
  )
}

describe('garde statique : un seul rendu de flottant', () => {
  const files = svelteFiles(UI_DIR)
  const formatting = files.filter((file) => {
    const source = readFileSync(file, 'utf8')
    return FORMATTERS.some((re) => re.test(source))
  })

  it('parcourt bien web/src/ui', () => {
    const names = files.map((file) => relative(UI_DIR, file))
    expect(names).toContain('Frac.svelte')
    expect(names).toContain('Flt.svelte')
  })

  it('descend dans les sous-dossiers (charts/ y viendra)', () => {
    const root = mkdtempSync(join(tmpdir(), 'flt-guard-'))
    try {
      mkdirSync(join(root, 'charts', 'deep'), { recursive: true })
      writeFileSync(join(root, 'A.svelte'), '')
      writeFileSync(join(root, 'charts', 'B.svelte'), '')
      writeFileSync(join(root, 'charts', 'deep', 'C.svelte'), '')
      writeFileSync(join(root, 'charts', 'notes.ts'), '')
      expect(svelteFiles(root).map((file) => relative(root, file)).sort()).toEqual([
        'A.svelte',
        'charts/B.svelte',
        'charts/deep/C.svelte',
      ])
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it('voit un formatage numerique direct (la regle est vivante)', () => {
    expect(formatting.map((file) => relative(UI_DIR, file))).toContain('Flt.svelte')
  })

  it('aucun .svelte hors Flt, FltInterval et Frac ne formate un nombre', () => {
    const offenders = formatting.map((file) => relative(UI_DIR, file)).filter((name) => !EXEMPT.has(name))
    expect(offenders).toEqual([])
  })
})
