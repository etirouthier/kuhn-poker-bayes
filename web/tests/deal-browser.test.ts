import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { STRATEGY_IDS } from '../src/core/match/script'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { resetEstimation, setEstProfile } from '../src/state/estimation.svelte'
import { setLocale } from '../src/state/locale.svelte'
import {
  DEALS_PAGE_SIZE,
  closeDeal,
  dealsPages,
  matchResult,
  mt,
  openDeal,
  prepared,
  resetMatch,
  setDeal,
  setDealsPage,
  setMatchSize,
} from '../src/state/match.svelte'
import DealBrowser from '../src/ui/DealBrowser.svelte'
import DealDetail from '../src/ui/DealDetail.svelte'
import GainCurve from '../src/ui/GainCurve.svelte'
import Match from '../src/ui/Match.svelte'

// Parcours des donnes (EST-08, D-10) : la liste paginee dans l'ordre du tirage, le detail d'une donne pour les quatre J2
// (meme coup de J1, divergence ensuite) et l'alignement du curseur, de la ligne marquee et du detail (T-03-33).

const SRC = fileURLToPath(new URL('../src', import.meta.url))
const source = (path: string): string => readFileSync(`${SRC}/${path}`, 'utf8')
const browser = (): string => render(DealBrowser).body
const detail = (n: number): string => render(DealDetail, { props: { n } }).body

beforeEach(() => {
  resetEstimation()
  resetMatch()
  setLocale('fr')
})
afterEach(() => {
  resetEstimation()
  resetMatch()
  setLocale('fr')
})

/** Valeur de l'attribut `name` de la premiere balise portant ce data-testid. */
function attr(markup: string, testid: string, name: string): string | null {
  const tag = new RegExp(`<[a-z0-9]+\\b[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (tag === null) return null
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag[0])
  return m === null ? null : m[1]!
}

const rowNumbers = (markup: string): number[] => [...markup.matchAll(/data-testid="mt-deal-row-(\d+)"/g)].map((m) => Number(m[1]))

/** Suite de coups de chaque J2 sur la donne n (1-based), lue dans le match. */
function movesOf(n: number): string[] {
  const { plays } = matchResult().play
  return STRATEGY_IDS.map((id) => {
    const p = plays[id][n - 1]!
    return [p.a1, p.a2, p.a3].filter((m) => m !== null).join(',')
  })
}

describe('store : donne ouverte, page et curseur ne font qu\'un (T-03-33)', () => {
  it('DEALS_PAGE_SIZE vaut 25 et le match de 1 000 donnes a 40 pages', () => {
    expect(DEALS_PAGE_SIZE).toBe(25)
    expect(dealsPages()).toBe(40)
    setMatchSize(100)
    expect(dealsPages()).toBe(4)
  })

  it('openDeal(30) : curseur sur 30, detail ouvert sur 30, liste a la page 2', () => {
    openDeal(30)
    expect(mt.deal).toBe(30)
    expect(mt.open).toBe(30)
    expect(mt.page).toBe(2)
    openDeal(25)
    expect(mt.page).toBe(1)
    openDeal(26)
    expect(mt.page).toBe(2)
  })

  it('openDeal(0) et openDeal(size + 1) levent une RangeError et laissent l\'etat', () => {
    expect(() => openDeal(0)).toThrow(RangeError)
    expect(() => openDeal(mt.size + 1)).toThrow(RangeError)
    expect(() => openDeal(2.5)).toThrow(RangeError)
    expect(mt.open).toBeNull()
    expect(mt.page).toBe(1)
    expect(mt.deal).toBe(mt.size)
  })

  it('closeDeal referme le detail et garde la donne choisie', () => {
    openDeal(30)
    closeDeal()
    expect(mt.open).toBeNull()
    expect(mt.deal).toBe(30)
  })

  it('setDeal(n) avec un detail ouvert l\'ouvre sur n (et saute a sa page) ; setDeal(0) le referme', () => {
    openDeal(30)
    setDeal(77)
    expect(mt.open).toBe(77)
    expect(mt.deal).toBe(77)
    expect(mt.page).toBe(4)
    setDeal(0)
    expect(mt.open).toBeNull()
    expect(mt.deal).toBe(0)
  })

  it('setDeal sans detail ouvert n\'en ouvre aucun et ne change pas de page', () => {
    setDeal(77)
    expect(mt.open).toBeNull()
    expect(mt.page).toBe(1)
  })

  it('setDealsPage : de 1 a la derniere page, RangeError ailleurs', () => {
    setDealsPage(40)
    expect(mt.page).toBe(40)
    expect(() => setDealsPage(0)).toThrow(RangeError)
    expect(() => setDealsPage(41)).toThrow(RangeError)
    expect(() => setDealsPage(1.5)).toThrow(RangeError)
    expect(mt.page).toBe(40)
  })

  it('changer la taille du match referme le detail et revient a la page 1', () => {
    openDeal(300)
    setMatchSize(100)
    expect(mt.open).toBeNull()
    expect(mt.page).toBe(1)
    expect(mt.deal).toBe(100)
  })
})

describe('DealBrowser : la liste des donnes', () => {
  it('page 1 = donnes 1 a 25, dans l\'ordre du tirage', () => {
    const out = browser()
    expect(out).toContain('id="match-donnes"')
    expect(out).toContain(fr['mt.deals.title'])
    expect(out).toContain(fr['mt.deals.caption'])
    expect(rowNumbers(out)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1))
    expect(attr(out, 'mt-deals-table', 'data-page')).toBe('1')
  })

  it('la derniere page porte les dernieres donnes, la page 2 les donnes 26 a 50', () => {
    setDealsPage(2)
    expect(rowNumbers(browser())).toEqual(Array.from({ length: 25 }, (_, i) => i + 26))
    setDealsPage(40)
    expect(rowNumbers(browser())).toEqual(Array.from({ length: 25 }, (_, i) => i + 976))
  })

  it('un match de 100 donnes a 4 pages de 25', () => {
    setMatchSize(100)
    setDealsPage(4)
    const rows = rowNumbers(browser())
    expect(rows[0]).toBe(76)
    expect(rows[rows.length - 1]).toBe(100)
  })

  it('chaque ligne : cartes, coup de J1 et quatre gains entiers signes (Frac), un bouton pour ouvrir', () => {
    const out = browser()
    const { gains } = matchResult().play
    for (let n = 1; n <= 25; n++) {
      for (const id of STRATEGY_IDS) {
        expect(attr(out, `mt-deal-gain-${n}-${id}`, 'data-value'), `${n} ${id}`).toBe(String(gains[id][n - 1]))
      }
      expect(out).toContain(`data-testid="mt-deals-open-${n}"`)
    }
    expect(out).toContain(fr['mt.deals.open.label'])
    expect(out).toContain(`aria-label="${fr['mt.deals.open'].replace('{n}', '7')}"`)
  })

  it('les en-tetes : numero, cartes, coup de J1 et les quatre J2 dans l\'ordre', () => {
    const out = browser()
    const head = out.slice(out.indexOf('<thead'), out.indexOf('</thead>'))
    const positions = [
      fr['est.col.n'],
      fr['est.col.c1'],
      fr['est.col.c2'],
      fr['mt.br.col.a1'],
      ...STRATEGY_IDS.map((id) => fr[`mt.s.${id}`]),
    ].map((label) => head.indexOf(label))
    expect(positions.every((p) => p > -1)).toBe(true)
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
  })

  it('le coup de J1 est le meme pour les quatre J2 sur chacune des 1 000 donnes du defaut (nombres aleatoires communs)', () => {
    const { plays, scripts } = matchResult().play
    expect(scripts).toHaveLength(1000)
    for (let n = 0; n < scripts.length; n++) {
      const first = plays.em[n]!.a1
      for (const id of STRATEGY_IDS) expect(plays[id][n]!.a1, `donne ${n + 1}, ${id}`).toBe(first)
    }
  })

  it('aucune borne n\'est desactivee par l\'attribut disabled : aria-disabled seulement, a la page 1 comme a la derniere', () => {
    let out = browser()
    expect(attr(out, 'mt-deals-prev', 'aria-disabled')).toBe('true')
    expect(attr(out, 'mt-deals-next', 'aria-disabled')).toBe('false')
    expect(out).not.toMatch(/<button\b[^>]*\sdisabled/)
    setDealsPage(40)
    out = browser()
    expect(attr(out, 'mt-deals-prev', 'aria-disabled')).toBe('false')
    expect(attr(out, 'mt-deals-next', 'aria-disabled')).toBe('true')
    expect(out).not.toMatch(/<button\b[^>]*\sdisabled/)
    expect(out).toContain(fr['est.hist.prev'])
    expect(out).toContain(fr['est.hist.next'])
  })

  it('la ligne de la donne choisie est marquee (texte « affichee »), celle des autres non', () => {
    setDeal(3)
    const out = browser()
    expect(out.match(/data-testid="mt-deal-selected"/g)).toHaveLength(1)
    expect(out).toContain(fr['est.hist.selected'])
    const row3 = out.slice(out.indexOf('data-testid="mt-deal-row-3"'), out.indexOf('data-testid="mt-deal-row-4"'))
    expect(row3).toContain('mt-deal-selected')
    expect(row3).toContain('aria-current="true"')
  })

  it('sans donne ouverte, pas de detail et aria-expanded est faux', () => {
    const out = browser()
    expect(out).not.toContain('data-testid="mt-deal-detail"')
    expect(attr(out, 'mt-deals-open-1', 'aria-expanded')).toBe('false')
  })
})

describe('ouvrir une donne (D-10)', () => {
  it('openDeal(30) : la table est a la page 2, le detail est rendu sous la table avec quatre lignes, le bouton est deplie', () => {
    openDeal(30)
    const out = browser()
    expect(attr(out, 'mt-deals-table', 'data-page')).toBe('2')
    expect(rowNumbers(out)).toContain(30)
    expect(attr(out, 'mt-deals-open-30', 'aria-expanded')).toBe('true')
    expect(attr(out, 'mt-deals-open-29', 'aria-expanded')).toBe('false')
    expect(out).toContain('data-testid="mt-deal-detail"')
    expect(attr(out, 'mt-deal-detail', 'data-deal')).toBe('30')
    expect(out.indexOf('data-testid="mt-deal-detail"')).toBeGreaterThan(out.indexOf('</table>'))
    const lines = [...out.matchAll(/data-testid="mt-deal-line-([a-z]+)"/g)].map((m) => m[1])
    expect(lines).toEqual([...STRATEGY_IDS])
    // La ligne marquee est celle de la donne ouverte.
    expect(attr(out, 'mt-deal-row-30', 'aria-current')).toBe('true')
  })

  it('une seule donne ouverte : ouvrir 31 referme 30', () => {
    openDeal(30)
    openDeal(31)
    const out = browser()
    expect(out.match(/data-testid="mt-deal-detail"/g)).toHaveLength(1)
    expect(attr(out, 'mt-deal-detail', 'data-deal')).toBe('31')
    expect(attr(out, 'mt-deals-open-30', 'aria-expanded')).toBe('false')
  })

  it('le detail : titre, cartes, suite de coups de chaque J2 avec les mots d\'action, gain exact', () => {
    const n = 30
    const out = detail(n)
    const s = matchResult().play.scripts[n - 1]!
    expect(out).toContain(fr['mt.deal.title'].replace('{n}', '30'))
    expect(out).toContain(
      fr['mt.deal.cards'].replace('{c1}', fr[`card.${s.c1}.name`]).replace('{c2}', fr[`card.${s.c2}.name`]),
    )
    const { plays } = matchResult().play
    STRATEGY_IDS.forEach((id) => {
      const p = plays[id][n - 1]!
      const moves = [p.a1, p.a2, p.a3].filter((m) => m !== null) as ('mise' | 'check' | 'suit' | 'couche')[]
      expect(attr(out, `mt-deal-line-${id}`, 'data-moves'), id).toBe(moves.join(','))
      expect(out).toContain(
        fr['mt.deal.line'].replace('{strategy}', fr[`mt.s.${id}`]).replace('{moves}', moves.map((m) => fr[`action.${m}`]).join(' › ')),
      )
      expect(attr(out, `mt-deal-gain-${id}`, 'data-value'), id).toBe(String(p.j2))
    })
    expect(out).toContain(fr['mt.deal.gain'])
  })

  it('le coup de J1 est le meme sur les quatre lignes du detail', () => {
    for (const n of [1, 2, 30, 500, 1000]) {
      const out = detail(n)
      const firsts = STRATEGY_IDS.map((id) => attr(out, `mt-deal-line-${id}`, 'data-a1'))
      expect(new Set(firsts).size, `donne ${n}`).toBe(1)
      expect(firsts[0]).not.toBeNull()
    }
  })

  it('le resume « pareil » ou « pas tous pareil » est calcule sur les suites de coups', () => {
    let sawSame = false
    let sawDiffer = false
    for (let n = 1; n <= 1000; n++) {
      const same = new Set(movesOf(n)).size === 1
      if (same) sawSame = true
      else sawDiffer = true
      if (n % 37 === 0 || n <= 12) {
        const out = detail(n)
        expect(attr(out, 'mt-deal-summary', 'data-same'), `donne ${n}`).toBe(same ? 'true' : 'false')
        expect(out).toContain(same ? fr['mt.deal.same'] : fr['mt.deal.differ'])
        expect(out).not.toContain(same ? fr['mt.deal.differ'] : fr['mt.deal.same'])
      }
    }
    // Les quatre J2 jouent pareil sur certaines donnes et divergent sur d'autres : le detail montre les deux cas.
    expect(sawSame).toBe(true)
    expect(sawDiffer).toBe(true)
  })

  it('mt.deal.draw : seulement quand la decision de J2 vient d\'une indifference exacte, jamais pour Nash', () => {
    setEstProfile('bluffeur')
    const result = matchResult()
    const set = prepared()
    // L'oracle est indifferent en (V, check) contre le bluffeur : une donne de ce type affiche le tirage.
    expect(set.oracle.situations.find((s) => s.c2 === 'V' && s.a1 === 'check')!.tie).toBe(true)
    let drawn = 0
    for (let n = 1; n <= result.play.scripts.length; n++) {
      const s = result.play.scripts[n - 1]!
      const a1 = result.play.plays.oracle[n - 1]!.a1
      const expected = s.c2 === 'V' && a1 === 'check'
      if (n % 11 !== 0 && !expected) continue
      const out = detail(n)
      expect(attr(out, `mt-deal-line-oracle`, 'data-draw'), `donne ${n}`).toBe(expected ? 'true' : 'false')
      expect(attr(out, 'mt-deal-line-nash', 'data-draw'), `donne ${n} Nash`).toBe('false')
      if (expected) {
        drawn++
        expect(out).toContain(fr['mt.deal.draw'])
      }
    }
    expect(drawn).toBeGreaterThan(0)
  })

  it('au defaut, aucune indifference : le texte du tirage n\'apparait pas', () => {
    for (const n of [1, 2, 3, 30, 400]) expect(detail(n)).not.toContain(fr['mt.deal.draw'])
  })

  it('le detail est traduit en anglais, avec les memes valeurs', () => {
    const frOut = detail(30)
    setLocale('en')
    const enOut = detail(30)
    expect(enOut).toContain(en['mt.deal.title'].replace('{n}', '30'))
    expect(enOut).not.toContain(fr['mt.deal.title'].replace('{n}', '30'))
    for (const id of STRATEGY_IDS) {
      expect(attr(enOut, `mt-deal-line-${id}`, 'data-moves')).toBe(attr(frOut, `mt-deal-line-${id}`, 'data-moves'))
      expect(attr(enOut, `mt-deal-gain-${id}`, 'data-value')).toBe(attr(frOut, `mt-deal-gain-${id}`, 'data-value'))
    }
  })

  it('Echap referme le detail et rend le focus a son bouton (source)', () => {
    const code = source('ui/DealDetail.svelte')
    expect(code).toContain('Escape')
    expect(code).toContain('closeDeal()')
    expect(code).toContain('mt-deals-open-')
    expect(code).toContain('focus()')
  })
})

describe('gains : jamais colores, jamais NaN', () => {
  it('aucune classe ni aucun style vert ou rouge dans le rendu de la liste, du detail et de la courbe', () => {
    openDeal(30)
    for (const out of [browser(), detail(30), render(GainCurve).body]) {
      expect(out).not.toMatch(/\b(?:green|red|vert|rouge|positive|negative|gain-pos|gain-neg)\b/i)
      expect(out).not.toMatch(/style="[^"]*(?:color|background)/i)
      expect(out).not.toContain('NaN')
    }
    for (const file of ['ui/DealBrowser.svelte', 'ui/DealDetail.svelte', 'ui/GainCurve.svelte']) {
      const css = source(file).match(/<style>([\s\S]*)<\/style>/)![1]!
      expect(css, file).not.toMatch(/\b(?:green|red)\b/i)
      expect(css, file).not.toMatch(/#(?:0[0-9a-f]{2}|[0-9a-f]{2}0{2})\b/i)
    }
  })

  it('un gain negatif s\'ecrit avec le signe moins U+2212 (ou « moins » parle), un positif avec « plus »', () => {
    const { gains } = matchResult().play
    const n = gains.nash.findIndex((g) => g < 0) + 1
    const m = gains.nash.findIndex((g) => g > 0) + 1
    expect(n).toBeGreaterThan(0)
    expect(m).toBeGreaterThan(0)
    const negative = detail(n)
    const neg = /data-testid="mt-deal-gain-nash"[^>]*>[\s\S]*?<\/span><\/span>/.exec(negative)![0]
    expect(neg).toContain(fr['frac.minus'].replace('{x}', ''))
    expect(neg).toContain('−')
    const positive = detail(m)
    expect(/data-testid="mt-deal-gain-nash"[^>]*>[\s\S]*?<\/span><\/span>/.exec(positive)![0]).toContain('+')
  })

  it('aucun « NaN » ni « undefined » a toutes les tailles, en francais et en anglais', () => {
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      for (const size of [100, 1000, 10000]) {
        setMatchSize(size)
        openDeal(Math.floor(size / 2))
        const out = browser()
        expect(out, `${lang} ${size}`).not.toContain('NaN')
        expect(out, `${lang} ${size}`).not.toContain('undefined')
      }
    }
  })
})

describe('Match : le parcours des donnes est monte et relie', () => {
  it('Match monte DealBrowser apres la courbe, avec le lien #match-donnes', () => {
    const out = render(Match).body
    expect(out).toContain('id="match-donnes"')
    expect(out).toContain('href="#match-donnes"')
    expect(out).toContain(fr['mt.nav.deals'])
    expect(out.indexOf('id="match-donnes"')).toBeGreaterThan(out.indexOf('id="match-courbe"'))
  })

  it('la courbe, la ligne marquee et le detail designent la meme donne', () => {
    openDeal(30)
    const curve = render(GainCurve).body
    const list = browser()
    expect(attr(curve, 'mt-curve-at', 'data-deal')).toBe('30')
    expect(attr(list, 'mt-deal-row-30', 'aria-current')).toBe('true')
    expect(attr(list, 'mt-deal-detail', 'data-deal')).toBe('30')
    expect(curve).toContain('value="30"')
  })
})
