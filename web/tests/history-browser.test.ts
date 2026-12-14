import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { CARDS } from '../src/core/kuhn/network'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import {
  HIST_PAGE_SIZE,
  estView,
  estimation,
  filteredHands,
  hiddenHands,
  histPage,
  histPageCount,
  resetEstimation,
  selectHand,
  selectedHand,
  setEstJ1Cursor,
  setEstP2Cursor,
  setEstSeed,
  setHistFilter,
  setHistPage,
  setReveal,
} from '../src/state/estimation.svelte'
import { setLocale } from '../src/state/locale.svelte'
import HistoryBrowser from '../src/ui/HistoryBrowser.svelte'

// Rendu serveur de #est-historique (EST-02) et etat de navigation du store : pages de 25, ordre et numeros d'origine,
// filtre sans ligne, interrupteur « vraie carte ». Les effets ne tournent pas cote serveur : le rendu lit le store.

beforeEach(() => {
  resetEstimation()
  setLocale('fr')
})
afterEach(() => {
  resetEstimation()
  setLocale('fr')
})

const html = (): string => render(HistoryBrowser).body

/** Numeros des lignes rendues, dans l'ordre du document. */
const rowNumbers = (markup: string): number[] => [...markup.matchAll(/data-testid="est-hist-row-(\d+)"/g)].map((m) => Number(m[1]))

/** Balise ouvrante portant ce data-testid. */
function tagOf(markup: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  return found[0]
}

/** Texte visible de la cellule de la carte de J1 d'une donne. */
function c1Text(markup: string, n: number): string {
  const tag = tagOf(markup, `est-hist-c1-${n}`)
  const start = markup.indexOf(tag) + tag.length
  const inner = markup.slice(start, markup.indexOf('</td>', start))
  return inner
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** J1 ne mise jamais et J2 ne mise jamais apres un check : tout va au abattage, aucune carte n'est cachee. */
function noHiddenCard(): void {
  for (const card of CARDS) {
    setEstJ1Cursor('bet', card, 0)
    setEstP2Cursor('bet', card, 0)
  }
}

describe('historique : pages, ordre et numeros d\'origine (EST-02)', () => {
  it('a l\'ouverture, la page 1 montre les donnes 1 a 25 dans l\'ordre du tirage', () => {
    expect(HIST_PAGE_SIZE).toBe(25)
    expect(estView.filter).toBe('all')
    expect(histPage()).toBe(1)
    expect(estView.reveal).toBe(false)
    const numbers = rowNumbers(html())
    expect(numbers).toEqual(Array.from({ length: 25 }, (_, i) => i + 1))
    expect(histPageCount()).toBe(Math.ceil(estimation().history.hands.length / 25))
  })

  it('le filtre « cachee » garde les numeros d\'origine croissants et que des donnes a carte cachee', () => {
    const history = estimation().history
    expect(history.hidden).toBeGreaterThan(HIST_PAGE_SIZE)
    setHistFilter('hidden')
    const list = filteredHands()
    expect(list).toHaveLength(history.hidden)
    expect(list.every((h) => !h.revealed)).toBe(true)
    for (let i = 1; i < list.length; i++) expect(list[i]!.n).toBeGreaterThan(list[i - 1]!.n)
    // Le numero d'origine reste celui de l'historique complet : la donne n est la n-ieme du tirage.
    for (const h of list) expect(history.hands[h.n - 1]).toBe(h)
    const numbers = rowNumbers(html())
    expect(numbers).toEqual(list.slice(0, HIST_PAGE_SIZE).map((h) => h.n))
  })

  it('la 25e donne filtree finit la page 1, la 26e ouvre la page 2 ; aucune donne n\'est fusionnee avec une autre', () => {
    setHistFilter('hidden')
    const hidden = hiddenHands()
    const page1 = rowNumbers(html())
    expect(page1).toHaveLength(HIST_PAGE_SIZE)
    expect(page1[HIST_PAGE_SIZE - 1]).toBe(hidden[24]!.n)
    setHistPage(2)
    const page2 = rowNumbers(html())
    expect(page2[0]).toBe(hidden[25]!.n)
    // Une ligne par donne : deux donnes cachees de memes coups restent deux lignes distinctes.
    expect(new Set(page2).size).toBe(page2.length)
    expect(histPage()).toBe(2)
  })

  it('le filtre « revelee » ne rend que des donnes revelees ; changer de filtre revient a la page 1', () => {
    setHistPage(2)
    expect(histPage()).toBe(2)
    setHistFilter('shown')
    expect(histPage()).toBe(1)
    const list = filteredHands()
    expect(list.every((h) => h.revealed)).toBe(true)
    expect(list.length + hiddenHands().length).toBe(estimation().history.hands.length)
  })

  it('une page hors de 1 a la derniere leve RangeError et ne change rien', () => {
    expect(() => setHistPage(0)).toThrow(RangeError)
    expect(() => setHistPage(histPageCount() + 1)).toThrow(RangeError)
    expect(() => setHistPage(1.5)).toThrow(RangeError)
    expect(histPage()).toBe(1)
    setHistPage(histPageCount())
    expect(histPage()).toBe(histPageCount())
    expect(() => setHistFilter('autre' as never)).toThrow(RangeError)
  })

  it('la derniere page n\'a que les donnes restantes', () => {
    const total = estimation().history.hands.length
    setHistPage(histPageCount())
    const numbers = rowNumbers(html())
    expect(numbers[numbers.length - 1]).toBe(total)
    expect(numbers.length).toBe(total - (histPageCount() - 1) * HIST_PAGE_SIZE)
  })

  it('le rendu ne contient aucun NaN et porte les effectifs du moteur dans le resume', () => {
    const out = html()
    expect(out).not.toContain('NaN')
    const history = estimation().history
    const summary = tagOf(out, 'est-hist-summary')
    expect(summary).toContain(`data-hidden="${history.hidden}"`)
    expect(summary).toContain(`data-total="${history.hands.length}"`)
  })
})

describe('historique sans donne cachee (EST-02, cas vide)', () => {
  it('le filtre « cachee » rend est.hist.empty et met les deux boutons de page en aria-disabled, jamais disabled', () => {
    noHiddenCard()
    expect(estimation().history.hidden).toBe(0)
    setHistFilter('hidden')
    const out = html()
    expect(out).toContain(fr['est.hist.empty'])
    expect(out).not.toContain('data-testid="est-hist-table"')
    expect(rowNumbers(out)).toEqual([])
    for (const id of ['est-hist-prev', 'est-hist-next']) {
      const tag = tagOf(out, id)
      expect(tag).toContain('aria-disabled="true"')
      expect(tag).not.toMatch(/\sdisabled(=|\s|>)/)
    }
    expect(histPageCount()).toBe(1)
    expect(out).not.toContain('NaN')
  })

  it('les bornes d\'une page pleine : precedent desactive a la page 1, suivant a la derniere', () => {
    let out = html()
    expect(tagOf(out, 'est-hist-prev')).toContain('aria-disabled="true"')
    expect(tagOf(out, 'est-hist-next')).not.toContain('aria-disabled')
    setHistPage(histPageCount())
    out = html()
    expect(tagOf(out, 'est-hist-prev')).not.toContain('aria-disabled')
    expect(tagOf(out, 'est-hist-next')).toContain('aria-disabled="true"')
  })
})

describe('carte cachee et interrupteur « vraie carte » (T-03-29)', () => {
  it('chaque cellule cachee porte l\'icone et le texte « cachee » ; la vraie carte n\'est pas dans le rendu', () => {
    const out = html()
    const hiddenRows = filteredHands().slice(0, HIST_PAGE_SIZE).filter((h) => !h.revealed)
    expect(hiddenRows.length).toBeGreaterThan(0)
    for (const h of hiddenRows) {
      const text = c1Text(out, h.n)
      expect(text, `donne ${h.n}`).toBe(fr['est.c1.hidden'])
      expect(tagOf(out, `est-hist-c1-${h.n}`)).toContain('data-hidden="true"')
    }
    expect(tagOf(out, 'est-hist-reveal')).not.toContain('checked')
  })

  it('avec l\'interrupteur, la vraie carte apparait et la mention « cachee » reste', () => {
    setReveal(true)
    const out = html()
    expect(tagOf(out, 'est-hist-reveal')).toContain('checked')
    const hiddenRows = filteredHands().slice(0, HIST_PAGE_SIZE).filter((h) => !h.revealed)
    for (const h of hiddenRows) {
      const text = c1Text(out, h.n)
      expect(text, `donne ${h.n}`).toContain('cachée')
      expect(text, `donne ${h.n}`).toContain(fr[`card.${h.c1}.name`])
    }
  })

  it('une carte revelee affiche son nom, sans la mention « cachee »', () => {
    const out = html()
    const shown = filteredHands().slice(0, HIST_PAGE_SIZE).filter((h) => h.revealed)
    expect(shown.length).toBeGreaterThan(0)
    for (const h of shown) {
      const text = c1Text(out, h.n)
      expect(text).toBe(fr[`card.${h.c1}.name`])
      expect(tagOf(out, `est-hist-c1-${h.n}`)).toContain('data-hidden="false"')
    }
  })

  it('suit la langue : en anglais, la mention et les coups sont traduits', () => {
    setLocale('en')
    const out = html()
    const firstHidden = filteredHands().slice(0, HIST_PAGE_SIZE).find((h) => !h.revealed)!
    expect(c1Text(out, firstHidden.n)).toBe(en['est.c1.hidden'])
    expect(out).toContain(en['est.hist.title'])
    expect(out).not.toContain(fr['est.hist.title'])
  })
})

describe('donne choisie pour l\'etape E (une seule source)', () => {
  it('par defaut c\'est la premiere donne cachee ; selectHand la change et la ligne porte « affichee »', () => {
    const first = hiddenHands()[0]!
    expect(selectedHand()).toBe(first)
    expect(html()).toContain(`data-testid="est-hist-estep-${first.n}"`)
    const other = hiddenHands()[1]!
    selectHand(other.n)
    expect(selectedHand()).toBe(other)
    const out = html()
    expect(out).toContain(fr['est.hist.selected'])
    expect(tagOf(out, `est-hist-row-${other.n}`)).toContain('aria-current="true"')
    expect(tagOf(out, `est-hist-row-${first.n}`)).not.toContain('aria-current')
  })

  it('un numero absent de l\'historique leve RangeError et ne change rien', () => {
    const total = estimation().history.hands.length
    const before = selectedHand()
    expect(() => selectHand(0)).toThrow(RangeError)
    expect(() => selectHand(total + 1)).toThrow(RangeError)
    expect(() => selectHand(2.5)).toThrow(RangeError)
    expect(selectedHand()).toBe(before)
  })

  it('une donne revelee peut etre choisie ; sa ligne n\'a pas de bouton « Etape E »', () => {
    const revealed = estimation().history.hands.find((h) => h.revealed)!
    selectHand(revealed.n)
    expect(selectedHand()).toBe(revealed)
    if (revealed.n <= HIST_PAGE_SIZE) expect(html()).not.toContain(`data-testid="est-hist-estep-${revealed.n}"`)
  })

  it('un changement de situation remet la page a 1 et la donne choisie sur la premiere donne cachee', () => {
    setHistPage(3)
    selectHand(hiddenHands()[2]!.n)
    setEstSeed(7)
    expect(histPage()).toBe(1)
    expect(selectedHand()).toBe(hiddenHands()[0])
    expect(rowNumbers(html())[0]).toBe(1)
  })

  it('sans donne cachee et sans choix, il n\'y a pas de donne choisie', () => {
    noHiddenCard()
    expect(selectedHand()).toBeNull()
  })
})
