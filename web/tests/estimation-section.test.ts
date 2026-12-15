import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'svelte/server'
import { PRESETS } from '../src/core/kuhn/presets'
import { Rational } from '../src/core/num/rational'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import {
  PARAM_IDS,
  estimation,
  paramParts,
  resetEstimation,
  setEstP2Cursor,
  setEstProfile,
} from '../src/state/estimation.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { scenario } from '../src/state/scenario.svelte'
import App from '../src/App.svelte'
import Estimation from '../src/ui/Estimation.svelte'

// Rendu serveur de la section #estimation : table de comparaison vraie valeur / naif / EM pour le profil trop prudent,
// J2 Nash, 1 000 donnes et la graine par defaut. Le module lit son propre store, jamais le scenario du calculateur.

const html = (): string => render(Estimation).body

beforeEach(() => {
  resetEstimation()
  setLocale('fr')
})
afterEach(() => {
  resetEstimation()
  setLocale('fr')
})

/** Premiere balise ouvrante portant ce data-testid. */
function tagOf(markup: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  return found[0]
}

/** Balise ouvrante et texte visible d'une cellule : on parcourt les <span> jusqu'a la fermeture qui equilibre l'ouverture. */
function cellOf(markup: string, testid: string): { tag: string; inner: string; text: string } {
  const tag = tagOf(markup, testid)
  const start = markup.indexOf(tag)
  const spans = /<\/?span\b[^>]*>/g
  spans.lastIndex = start
  let depth = 0
  for (let m = spans.exec(markup); m !== null; m = spans.exec(markup)) {
    depth += m[0].startsWith('</') ? -1 : 1
    if (depth === 0) {
      const inner = markup.slice(start + tag.length, m.index)
      const text = inner
        .replace(/<!--.*?-->/g, '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
      return { tag, inner, text }
    }
  }
  throw new Error(`cellule ${testid} non fermee`)
}

const attr = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null

describe('section #estimation, profil trop prudent, J2 Nash, 1 000 donnes (EST-03)', () => {
  it('rend la section, son titre, sa navigation interne et la table de comparaison a six lignes', () => {
    const out = html()
    expect(out).toContain('id="estimation"')
    expect(out).toContain(fr['est.title'])
    expect(out).toContain('href="#est-comparaison"')
    expect(out).toContain('id="est-comparaison"')
    expect(tagOf(out, 'est-cmp-table')).toContain('<table')
    expect(out).toContain(fr['est.cmp.caption'])
    for (const id of PARAM_IDS) {
      expect(out, `ligne ${id}`).toContain(`data-testid="est-cmp-row-${id}"`)
      for (const column of ['true', 'naive', 'em', 'n', 'w']) {
        expect(out, `cellule ${id} ${column}`).toContain(`data-testid="est-cmp-${id}-${column}"`)
      }
    }
    expect(out).toContain(fr['est.col.def'])
    expect(out).toContain(fr['est.kind.float.note'])
  })

  it('chaque cellule vraie valeur est un Frac exact : douziemes entiers du profil, jamais un flottant', () => {
    const out = html()
    for (const id of PARAM_IDS) {
      const { kind, card } = paramParts(id)
      const cell = cellOf(out, `est-cmp-${id}-true`)
      expect(cell.tag).toContain('data-kind="exact"')
      expect(cell.inner).toContain('role="math"')
      expect(cell.inner).not.toContain('data-kind="float"')
      expect(cell.text).not.toContain('≈')
      expect(attr(cell.tag, 'data-value')).toBe(Rational.of(PRESETS.trop_prudent[kind][card], 12).toString())
    }
  })

  it('chaque cellule naif et EM est un flottant « ≈ » ou « aucune donnee », jamais un nombre inventé', () => {
    const out = html()
    let floats = 0
    for (const id of PARAM_IDS) {
      for (const column of ['naive', 'em']) {
        const cell = cellOf(out, `est-cmp-${id}-${column}`)
        const kind = attr(cell.tag, 'data-kind')
        expect(['float', 'none'], `${id} ${column}`).toContain(kind)
        if (kind === 'float') {
          floats += 1
          expect(cell.text.startsWith('≈'), `${id} ${column} : ${cell.text}`).toBe(true)
          expect(Number.isFinite(Number(attr(cell.tag, 'data-value')))).toBe(true)
        } else {
          expect(cell.text).toContain(fr['est.nodata'])
          expect(cell.text).not.toMatch(/\d/)
        }
      }
    }
    expect(floats).toBeGreaterThan(0)
    expect(html()).not.toContain('NaN')
  })

  it('phi_V du naif est « aucune donnee » : J1 ne suit jamais avec le Valet, donc aucune carte V n\'est revelee apres check puis mise', () => {
    const out = html()
    const naive = cellOf(out, 'est-cmp-phi_V-naive')
    expect(attr(naive.tag, 'data-kind')).toBe('none')
    expect(naive.text).toContain(fr['est.nodata'])
    expect(naive.tag).not.toContain('data-value')
    expect(attr(cellOf(out, 'est-cmp-phi_V-n').tag, 'data-testid')).toBe('est-cmp-phi_V-n')
    expect(cellOf(out, 'est-cmp-phi_V-n').text).toBe('0')
    // L'EM, lui, pese les cartes cachees : il a un poids pour phi_V et ne rend jamais la valeur de depart a la place.
    const weight = cellOf(out, 'est-cmp-phi_V-w')
    expect(attr(weight.tag, 'data-kind')).toBe('float')
    expect(Number(attr(weight.tag, 'data-value'))).toBeGreaterThan(0)
  })

  it('WR-01 : la note « aucune donnee » vise la colonne naif, et dit que l\'EM estime le parametre (il l\'estime)', () => {
    const out = html()
    expect(attr(cellOf(out, 'est-cmp-phi_V-em').tag, 'data-kind')).toBe('float')
    const note = tagOf(out, 'est-cmp-nodata-naive')
    expect(note).toContain('<p')
    expect(out).toContain(fr['est.nodata.naive'])
    expect(out).toContain(fr['est.nodata.naive.em'])
    // Aucune phrase ne dit que le parametre « ne peut pas etre estime » alors que l'EM l'estime a cote.
    expect(out).not.toContain(fr['est.nodata.long'])
    expect(out).not.toContain('data-testid="est-cmp-nodata-note"')
  })

  it('WR-01 : si l\'EM n\'a aucune donnee non plus (J2 ne mise jamais apres un check), la note EM s\'affiche et la phrase « l\'EM l\'estime » disparait', () => {
    for (const card of ['V', 'D', 'R'] as const) setEstP2Cursor('bet', card, 0)
    const out = html()
    for (const id of ['phi_V', 'phi_D', 'phi_R']) {
      expect(attr(cellOf(out, `est-cmp-${id}-naive`).tag, 'data-kind'), `${id} naive`).toBe('none')
      expect(attr(cellOf(out, `est-cmp-${id}-em`).tag, 'data-kind'), `${id} em`).toBe('none')
    }
    expect(out).toContain(fr['est.nodata.naive'])
    expect(out).not.toContain(fr['est.nodata.naive.em'])
    expect(tagOf(out, 'est-cmp-nodata-note')).toContain('<p')
    expect(out).toContain(fr['est.nodata.long'])
  })

  it('WR-01 : sans cellule « aucune donnee », aucune des deux notes (profil collant)', () => {
    setEstProfile('collant')
    const out = html()
    const result = estimation()
    const anyNull = PARAM_IDS.some((id) => {
      const { kind, card } = paramParts(id)
      const sym = kind === 'bet' ? 'theta' : 'phi'
      return result.naive[sym][card] === null || result.em[sym][card] === null
    })
    expect(anyNull).toBe(false)
    expect(out).not.toContain('data-testid="est-cmp-nodata-naive"')
    expect(out).not.toContain('data-testid="est-cmp-nodata-note"')
  })

  it('les cellules lisent le resultat du store : data-value du naif et de l\'EM, effectifs entiers, poids total', () => {
    const out = html()
    const result = estimation()
    expect(result.em.status).toBe('ok')
    for (const id of PARAM_IDS) {
      const { kind, card } = paramParts(id)
      const sym = kind === 'bet' ? 'theta' : 'phi'
      expect(attr(cellOf(out, `est-cmp-${id}-em`).tag, 'data-value')).toBe(String(result.em[sym][card]))
      const naive = result.naive[sym][card]
      expect(attr(cellOf(out, `est-cmp-${id}-naive`).tag, 'data-value')).toBe(naive === null ? null : String(naive))
      expect(cellOf(out, `est-cmp-${id}-n`).text.replace(/[\s  ,]/g, '')).toBe(String(result.informative[kind][card]))
    }
  })

  it('suit la langue sans changer aucune valeur : data-value identiques, titre et en-tetes traduits', () => {
    const before = PARAM_IDS.map((id) => attr(cellOf(html(), `est-cmp-${id}-em`).tag, 'data-value'))
    setLocale('en')
    const out = html()
    expect(out).toContain(en['est.title'])
    expect(out).toContain(en['est.col.naive'])
    expect(out).not.toContain(fr['est.title'])
    expect(PARAM_IDS.map((id) => attr(cellOf(out, `est-cmp-${id}-em`).tag, 'data-value'))).toEqual(before)
    expect(cellOf(out, 'est-cmp-phi_V-naive').text).toContain(en['est.nodata'])
    expect(cellOf(out, 'est-cmp-theta_V-em').text).toMatch(/^≈ \d\.\d{3}$/)
    setLocale('fr')
    expect(cellOf(html(), 'est-cmp-theta_V-em').text).toMatch(/^≈ \d,\d{3}$/)
  })

  it('le module n\'ecrit ni ne lit le scenario du calculateur', () => {
    const before = JSON.stringify(scenario)
    html()
    setLocale('en')
    html()
    expect(JSON.stringify(scenario)).toBe(before)
  })

  it('a une zone de statut unique en role status, vide a l\'ouverture', () => {
    const out = html()
    expect(tagOf(out, 'est-status')).toContain('role="status"')
    expect(out.match(/data-testid="est-status"/g)).toHaveLength(1)
  })
})

describe('EstimateTable : EM en echec (IN-02)', () => {
  it('les cellules EM et poids portent « — » masque aux lecteurs d\'ecran et un texte accessible ; aucun nombre ni « aucune donnee »', async () => {
    vi.resetModules()
    const real = await import('../src/state/estimation.svelte')
    const base = real.estimation()
    // Resultat d'EM fabrique : l'etat « impossible » n'est pas atteignable depuis l'interface (IN-03).
    const failed = { ...base, em: { ...base.em, status: 'impossible' as const, weights: null, failedAt: 3 } }
    vi.doMock('../src/state/estimation.svelte', () => ({ ...real, estimation: () => failed }))
    const { render: freshRender } = await import('svelte/server')
    const { setLocale: freshSetLocale } = await import('../src/state/locale.svelte')
    const { default: Fresh } = await import('../src/ui/EstimateTable.svelte')
    try {
      for (const [lang, dict] of [['fr', fr], ['en', en]] as const) {
        freshSetLocale(lang)
        const out = freshRender(Fresh).body
        for (const id of PARAM_IDS) {
          for (const column of ['em', 'w']) {
            const cell = cellOf(out, `est-cmp-${id}-${column}`)
            expect(attr(cell.tag, 'data-kind'), `${id} ${column}`).toBe('failed')
            expect(cell.inner).toContain('<span aria-hidden="true">—</span>')
            expect(cell.inner).toContain(`<span class="visually-hidden`)
            expect(cell.text).toContain(dict['est.em.failed.cell'])
            expect(cell.text).not.toMatch(/\d/)
            expect(cell.text).not.toContain(dict['est.nodata'])
          }
        }
        expect(out).toContain('data-testid="est-cmp-em-failed"')
        // L'EM n'a pas abouti : ni la note EM « aucune donnee », ni la phrase « l'EM l'estime quand meme ».
        expect(out).not.toContain('data-testid="est-cmp-nodata-note"')
        expect(out).not.toContain(dict['est.nodata.naive.em'])
      }
    } finally {
      vi.doUnmock('../src/state/estimation.svelte')
      vi.resetModules()
    }
  })
})

describe('page : lien de navigation et place de la section (D-12)', () => {
  it('le lien nav.estimation mene a #estimation, et la section vient apres #inference', () => {
    const out = render(App).body
    expect(new RegExp(`<a href="#estimation"[^>]*>${fr['nav.estimation']}</a>`).test(out)).toBe(true)
    expect(out.indexOf('id="inference"')).toBeGreaterThan(-1)
    expect(out.indexOf('id="inference"')).toBeLessThan(out.indexOf('id="estimation"'))
  })
})
