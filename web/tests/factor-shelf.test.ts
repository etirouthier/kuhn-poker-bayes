import { afterEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import type { ShelfTrace } from '../src/core/bn/trace'
import { eliminationTrace } from '../src/core/kuhn/elimination'
import { NASH_P2, kuhnNetwork, nashP1 } from '../src/core/kuhn/network'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { setLocale, t } from '../src/state/locale.svelte'
import FactorShelf from '../src/ui/FactorShelf.svelte'

// Rendu serveur de l'etagere (INF-04, T-02-30) : les elements sont exactement les facteurs vivants de la trace,
// leur type est le `kind` du facteur, leur role vient de `created` et `involved`.

const net = kuhnNetwork(RationalField, nashP1(Rational.of(1, 6)), NASH_P2)
const trace = eliminationTrace(net, 'D', 'mise', ['A2', 'A3'])
const LAST = trace.steps.length - 1

type Chip = { id: string; tag: string; text: string }

const html = (t: ShelfTrace, step: number, open: string | null = null): string =>
  render(FactorShelf, { props: { trace: t, step, prefix: 've', open } }).body

function visibleText(markup: string): string {
  return markup
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Les elements de l'etagere, dans l'ordre du rendu. */
function chips(markup: string): Chip[] {
  const out: Chip[] = []
  for (const found of markup.matchAll(/<button\b[^>]*data-testid="ve-chip-([^"]*)"[^>]*>([\s\S]*?)<\/button>/g)) {
    out.push({ id: found[1]!, tag: found[0].slice(0, found[0].indexOf('>') + 1), text: visibleText(found[2]!) })
  }
  return out
}

const chip = (markup: string, id: string): Chip => {
  const found = chips(markup).find((c) => c.id === id)
  if (found === undefined) throw new Error(`ve-chip-${id} absent du rendu`)
  return found
}

afterEach(() => setLocale('fr'))

describe('FactorShelf sur la trace de (D, mise), Nash alpha = 1/6, ordre [A2, A3]', () => {
  it('a chaque etape, les elements rendus sont exactement les ids de alive, dans l\'ordre', () => {
    expect(trace.steps.length).toBeGreaterThan(5)
    trace.steps.forEach((s, k) => {
      expect(chips(html(trace, k)).map((c) => c.id), `etape ${k}`).toEqual(s.alive)
    })
  })

  it('un facteur consomme disparait : tau_1 est cree a la somme de A2 puis absent apres la somme de A3', () => {
    const idsAt = (k: number) => chips(html(trace, k)).map((c) => c.id)
    expect(idsAt(2)).not.toContain('tau_1')
    expect(idsAt(3)).toContain('tau_1')
    expect(idsAt(4)).toContain('tau_1')
    expect(idsAt(5)).not.toContain('tau_1')
    expect(idsAt(5)).toContain('tau_2')
  })

  it('a la somme de A2, tau_1 est cree : data-role, data-kind raw et mot « cree » en texte', () => {
    const c = chip(html(trace, 3), 'tau_1')
    expect(c.tag).toContain('data-role="created"')
    expect(c.tag).toContain('data-kind="raw"')
    expect(c.text).toContain(fr['fac.role.created'])
    expect(c.text).toContain(fr['fac.kind.raw'])
  })

  it('a l\'etape de multiplication de A2, les facteurs de involved portent data-role="used" et le mot « utilise »', () => {
    const step = trace.steps[2]!
    expect(step.kind).toBe('gather')
    expect(step.involved.length).toBeGreaterThan(0)
    const out = html(trace, 2)
    for (const id of step.involved) {
      const c = chip(out, id)
      expect(c.tag, id).toContain('data-role="used"')
      expect(c.text, id).toContain(fr['fac.role.used'])
    }
    for (const id of step.created) expect(chip(out, id).tag, id).toContain('data-role="created"')
  })

  it('un facteur ni cree ni utilise n\'a pas d\'attribut data-role ni de mot de role', () => {
    const c = chip(html(trace, 3), 'f_C1')
    expect(c.tag).not.toContain('data-role')
    expect(c.text).not.toContain(fr['fac.role.created'])
    expect(c.text).not.toContain(fr['fac.role.used'])
  })

  it('f_C1 est une CPD ; le posterior de la derniere etape est de type posterior', () => {
    const cpd = chip(html(trace, 0), 'f_C1')
    expect(cpd.tag).toContain('data-kind="cpd"')
    expect(cpd.text).toContain(fr['fac.kind.cpd'])
    const post = chip(html(trace, LAST), 'post')
    expect(post.tag).toContain('data-kind="posterior"')
    expect(post.tag).toContain('data-role="created"')
    expect(post.text).toContain(fr['fac.kind.dist'])
  })

  it('le type affiche est le kind de la trace, jamais deduit d\'ailleurs', () => {
    for (let k = 0; k < trace.steps.length; k += 1) {
      for (const c of chips(html(trace, k))) {
        expect(c.tag, `etape ${k} ${c.id}`).toContain(`data-kind="${trace.factors[c.id]!.kind}"`)
      }
    }
  })

  it('le nom τ_1 est rendu avec son indice en <sub>', () => {
    const bare = (markup: string): string => markup.replace(/<!--.*?-->/g, '')
    const markup = /<button\b[^>]*data-testid="ve-chip-tau_1"[^>]*>[\s\S]*?<\/button>/.exec(bare(html(trace, 3)))?.[0] ?? ''
    expect(markup).toContain('τ<sub>1</sub>')
    expect(bare(html(trace, 1))).toContain('f<sub>C2</sub>|e')
  })

  it('porte le titre, le data-testid de l\'etagere, et suit la langue', () => {
    expect(html(trace, 0)).toContain('data-testid="ve-shelf"')
    expect(html(trace, 0)).toContain(fr['fac.shelf.title'])
    setLocale('en')
    const out = html(trace, 3)
    expect(out).toContain(en['fac.shelf.title'])
    expect(chip(out, 'tau_1').text).toContain(en['fac.role.created'])
    expect(chip(out, 'tau_1').text).toContain(en['fac.kind.raw'])
  })

  it('une etape sans facteur vivant affiche fac.shelf.none', () => {
    const empty: ShelfTrace = {
      steps: [{ alive: [], created: [], involved: [] }, trace.steps[0]!],
      factors: trace.factors,
    }
    const out = html(empty, 0)
    expect(chips(out)).toEqual([])
    expect(out).toContain(fr['fac.shelf.none'])
    expect(html(empty, 1)).not.toContain(fr['fac.shelf.none'])
  })

  it('une etape hors bornes est ramenee a la derniere ; jamais de NaN', () => {
    expect(chips(html(trace, LAST + 5)).map((c) => c.id)).toEqual(trace.steps[LAST]!.alive)
    for (let k = 0; k < trace.steps.length; k += 1) expect(html(trace, k)).not.toContain('NaN')
  })
})

// Chaque facteur est un bouton natif (INF-04) : aria-expanded dit quelle bulle est ouverte, aria-label decrit le facteur.
describe('FactorShelf : facteurs en boutons', () => {
  it('chaque facteur est un <button type="button"> avec aria-controls vers la bulle, ferme par defaut', () => {
    const out = html(trace, 3)
    expect(out).toContain(fr['fac.shelf.hint'])
    for (const c of chips(out)) {
      expect(c.tag, c.id).toMatch(/^<button\b/)
      expect(c.tag, c.id).toContain('type="button"')
      expect(c.tag, c.id).toContain('aria-controls="ve-bubble"')
      expect(c.tag, c.id).toContain('aria-expanded="false"')
    }
  })

  it('seul le facteur ouvert a aria-expanded="true"', () => {
    const out = html(trace, 3, 'tau_1')
    for (const c of chips(out)) {
      expect(c.tag, c.id).toContain(`aria-expanded="${c.id === 'tau_1' ? 'true' : 'false'}"`)
    }
  })

  it('aria-label decrit le nom, la portee, la taille et le type du facteur, tires de la trace', () => {
    const f = trace.factors['tau_1']!
    const expected = t('fac.chip.aria', {
      name: f.name,
      scope: f.vars.map((v) => v.name).join(', '),
      size: String(f.size),
      kind: fr['fac.kind.raw'],
    })
    const created = trace.steps[3]!.created.includes('tau_1')
    expect(created).toBe(true) // tau_1 est cree a l'etape 3 : le role « cree » est ecrit sur la pastille
    expect(chip(html(trace, 3), 'tau_1').tag).toContain(`aria-label="${expected}, ${fr['fac.role.created']}"`)
    setLocale('en')
    const en1 = t('fac.chip.aria', { name: f.name, scope: 'C1, A3', size: String(f.size), kind: en['fac.kind.raw'] })
    expect(chip(html(trace, 3), 'tau_1').tag).toContain(`aria-label="${en1}, ${en['fac.role.created']}"`)
  })

  it('le nom accessible contient le texte visible : le role cree ou utilise y figure, et seulement s\'il est ecrit', () => {
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const dict = lang === 'fr' ? fr : en
      for (let k = 0; k <= LAST; k += 1) {
        const markup = html(trace, k)
        for (const c of chips(markup)) {
          const label = /aria-label="([^"]*)"/.exec(c.tag)![1]!
          for (const role of ['created', 'used'] as const) {
            const word = dict[`fac.role.${role}`]
            const visible = new RegExp(`(^| )${word}$`).test(c.text)
            expect(label.endsWith(`, ${word}`), `${lang} etape ${k} ${c.id} ${role}`).toBe(visible)
          }
        }
      }
    }
  })
})
