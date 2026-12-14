import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from 'svelte/server'
import { Factor } from '../src/core/bn/factor'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { bayesTable, type A1 } from '../src/core/kuhn/calculator'
import { concordance, type Concordance } from '../src/core/kuhn/concordance'
import { enumerationMasses } from '../src/core/kuhn/enumeration'
import { CARDS, NASH_P2, kuhnNetwork, nashP1, type Card, type P2Cpd } from '../src/core/kuhn/network'
import { eliminationTrace } from '../src/core/kuhn/elimination'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { setLocale } from '../src/state/locale.svelte'
import BayesTable from '../src/ui/BayesTable.svelte'
import ConcordancePanel from '../src/ui/ConcordancePanel.svelte'
import ImpossibleBlock from '../src/ui/ImpossibleBlock.svelte'

// INF-07 : l'elimination, l'arbre de cliques et l'enumeration de la loi jointe donnent les memes fractions,
// et la table de Bayes du calculateur concorde. L'egalite est calculee par le moteur (Rational.eq).

type Cpd = Record<Card, string>
type Situation = { profile: string; c2: Card; a1: A1; z: string; posterior: Record<Card, string> | null }
const fixture = JSON.parse(readFileSync(new URL('./fixtures/elimination.json', import.meta.url), 'utf-8')) as {
  p2: { call: Cpd; bet: Cpd }
  profiles: { name: string; p1: { bet: Cpd; call: Cpd } }[]
  situations: Situation[]
}
const parseCpd = (c: Cpd) => ({ V: Rational.parse(c.V), D: Rational.parse(c.D), R: Rational.parse(c.R) })

const ALPHA = Rational.of(1, 6)
const nashNet = () => kuhnNetwork(RationalField, nashP1(ALPHA), NASH_P2)
const ORDER = ['A2', 'A3']

// Neuf strategies de J2 : Nash, uniforme a 1/2, puis sept strategies a curseurs dans {0, 6, 12}/12.
// Chaque liste donne [call V, call D, call R, bet V, bet D, bet R] en douziemes.
const SLIDERS: readonly (readonly number[])[] = [
  [0, 0, 0, 0, 0, 0],
  [12, 12, 12, 12, 12, 12],
  [0, 6, 12, 12, 6, 0],
  [12, 6, 0, 0, 6, 12],
  [6, 0, 12, 6, 12, 0],
  [12, 0, 6, 0, 12, 6],
  [6, 12, 0, 12, 0, 6],
]
const p2FromSliders = (s: readonly number[]): P2Cpd<Rational> => ({
  call: { V: Rational.of(s[0], 12), D: Rational.of(s[1], 12), R: Rational.of(s[2], 12) },
  bet: { V: Rational.of(s[3], 12), D: Rational.of(s[4], 12), R: Rational.of(s[5], 12) },
})
const HALF = Rational.of(1, 2)
const J2_STRATEGIES: readonly P2Cpd<Rational>[] = [
  NASH_P2,
  { call: { V: HALF, D: HALF, R: HALF }, bet: { V: HALF, D: HALF, R: HALF } },
  ...SLIDERS.map(p2FromSliders),
]

describe('concordance des trois methodes et du calculateur (INF-07)', () => {
  it('(D, mise), Nash alpha = 1/6 : memes z et posteriors, tailles 36, 72, 216', () => {
    const c = concordance(nashNet(), 'D', 'mise', ORDER)
    expect(c.methods.map((m) => m.id)).toEqual(['ve', 'ct', 'enum'])
    for (const m of c.methods) {
      expect(m.z.toString()).toBe('1/9')
      expect(m.posterior).not.toBeNull()
      expect(m.posterior?.V.toString()).toBe('1/4')
      expect(m.posterior?.D.toString()).toBe('0')
      expect(m.posterior?.R.toString()).toBe('3/4')
    }
    expect(c.methods.map((m) => m.maxSize)).toEqual([36, 72, 216])
    expect(c.rows.map((r) => r.key)).toEqual(['z', 'V', 'R'])
    expect(c.rows.every((r) => r.equal && r.values.length === 3)).toBe(true)
    expect(c.agree).toBe(true)
    expect(c.impossible).toBe(false)
    expect(c.bayes.map((b) => b.card)).toEqual(['V', 'R'])
    expect(c.bayes.every((b) => b.equal)).toBe(true)
  })

  it('66 situations x 9 strategies de J2 : toutes les egalites sont vraies', () => {
    expect(fixture.situations).toHaveLength(66)
    expect(J2_STRATEGIES).toHaveLength(9)
    let compared = 0
    for (const situation of fixture.situations) {
      const profile = fixture.profiles.find((p) => p.name === situation.profile)
      if (profile === undefined) throw new Error(`profil inconnu : ${situation.profile}`)
      const p1 = { bet: parseCpd(profile.p1.bet), call: parseCpd(profile.p1.call) }
      const reference = concordance(kuhnNetwork(RationalField, p1, NASH_P2), situation.c2, situation.a1, ORDER)
      for (const p2 of J2_STRATEGIES) {
        const c = concordance(kuhnNetwork(RationalField, p1, p2), situation.c2, situation.a1, ORDER)
        compared += 1
        expect(c.agree).toBe(true)
        expect(c.rows.every((r) => r.equal)).toBe(true)
        expect(c.bayes.every((b) => b.equal)).toBe(true)
        expect(c.impossible).toBe(situation.posterior === null)
        // Pitfall 13 : la carte de J2 et l'action de J1 sont observees, donc la strategie de J2 ne change ni z ni les masses.
        for (const [k, m] of c.methods.entries()) {
          expect(m.z.eq(reference.methods[k].z)).toBe(true)
          for (const card of CARDS) expect(m.masses[card].eq(reference.methods[k].masses[card])).toBe(true)
        }
        expect(c.methods[0].z.toString()).toBe(situation.z)
      }
    }
    expect(compared).toBe(66 * 9)
    // Calcul exact lourd (594 comparaisons) : au-dela des 5 s par defaut quand toute la suite tourne en parallele.
  }, 30_000)

  it('observation impossible : une seule ligne z = 0, aucun posterior, rien a comparer au calculateur', () => {
    const net = kuhnNetwork(RationalField, parseCpd0(), NASH_P2)
    const c = concordance(net, 'R', 'mise', ORDER)
    expect(c.impossible).toBe(true)
    expect(c.rows).toHaveLength(1)
    expect(c.rows[0].key).toBe('z')
    expect(c.rows[0].equal).toBe(true)
    expect(c.rows[0].values.every((v) => v.isZero())).toBe(true)
    expect(c.bayes).toEqual([])
    expect(c.methods.every((m) => m.posterior === null)).toBe(true)
    expect(c.agree).toBe(true)
  })

  it('un ordre qui n\'est pas une permutation est refuse (aucun repli)', () => {
    expect(() => concordance(nashNet(), 'D', 'mise', ['A2'])).toThrow(RangeError)
  })
})

/** J1 ne mise jamais avec le Valet ni la Dame ; le Roi mise : (R, mise) est impossible pour J2 qui tient le Roi. */
function parseCpd0() {
  return {
    bet: { V: Rational.ZERO, D: Rational.ZERO, R: Rational.of(1, 2) },
    call: { V: Rational.ZERO, D: Rational.of(1, 2), R: Rational.ONE },
  }
}

describe('enumerationMasses : troisieme methode, parcours de la loi jointe', () => {
  afterEach(() => vi.restoreAllMocks())

  it('parcourt les 216 cases et rend les memes masses que l\'elimination', () => {
    const net = nashNet()
    const e = enumerationMasses(net, 'D', 'mise')
    expect(e.size).toBe(216)
    const ve = eliminationTrace(net, 'D', 'mise', ORDER)
    expect(e.z.eq(ve.z)).toBe(true)
    for (const card of CARDS) expect(e.masses[card].eq(ve.masses[card])).toBe(true)
    expect(e.posterior).not.toBeNull()
  })

  it('une masse nulle donne un posterior nul (null), sans division', () => {
    const e = enumerationMasses(kuhnNetwork(RationalField, parseCpd0(), NASH_P2), 'R', 'mise')
    expect(e.z.isZero()).toBe(true)
    expect(e.posterior).toBeNull()
  })

  it('n\'appelle ni reduce ni sumOut', () => {
    const reduce = vi.spyOn(Factor.prototype, 'reduce')
    const sumOut = vi.spyOn(Factor.prototype, 'sumOut')
    enumerationMasses(nashNet(), 'D', 'mise')
    expect(reduce).not.toHaveBeenCalled()
    expect(sumOut).not.toHaveBeenCalled()
  })

  it('concorde avec la table de Bayes du calculateur sur le posterior', () => {
    const net = nashNet()
    const table = bayesTable(net, 'D', 'mise')
    const e = enumerationMasses(net, 'D', 'mise')
    if (!table.ok || e.posterior === null) throw new Error('situation possible attendue')
    for (const row of table.rows) expect(e.posterior[row.card].eq(row.posterior)).toBe(true)
  })
})

// ---- Rendu serveur du panneau (INF-07) et du bloc « observation impossible » partage ----

const text = (markup: string): string =>
  markup
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[ \t\r\n]+/g, ' ') // pas \s : les espaces insecables des dictionnaires restent tels quels
    .trim()

/** Balise ouvrante portant ce data-testid. */
function tagOf(markup: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  return found[0]
}

/** Contenu de l'element portant ce data-testid, jusqu'a sa balise fermante (l'element ne contient pas d'element de meme nom). */
function elementOf(markup: string, testid: string): string {
  const open = tagOf(markup, testid)
  const name = /^<(\w+)/.exec(open)?.[1]
  if (name === undefined) throw new Error('balise illisible')
  const start = markup.indexOf(open) + open.length
  return markup.slice(start, markup.indexOf(`</${name}>`, start))
}

const fill = (template: string, params: Record<string, string>): string =>
  template.replace(/\{(\w+)\}/g, (whole, name: string) => params[name] ?? whole)

describe('ImpossibleBlock extrait de BayesTable : le rendu de la phase 1 est inchange', () => {
  afterEach(() => setLocale('fr'))

  it('BayesTable sur une situation impossible : role="status", titre et corps de la phase 1', () => {
    const table = bayesTable(kuhnNetwork(RationalField, parseCpd0(), NASH_P2), 'R', 'mise')
    expect(table.ok).toBe(false)
    for (const [lang, dict] of [['fr', fr], ['en', en]] as const) {
      setLocale(lang)
      const out = render(BayesTable, { props: { table, action: 'mise' } }).body
      const tag = tagOf(out, 'impossible')
      expect(tag).toContain('role="status"')
      const block = text(out.slice(out.indexOf(tag)))
      expect(block).toContain(dict['bayes.impossible.title'])
      expect(block).toContain(fill(dict['bayes.impossible'], { action: dict['action.mise'] }))
    }
  })

  it('BayesTable sur une situation possible : aucun bloc', () => {
    const out = render(BayesTable, { props: { table: bayesTable(nashNet(), 'D', 'mise'), action: 'mise' } }).body
    expect(out).not.toContain('data-testid="impossible"')
  })

  it('ImpossibleBlock : testid et corps en props, role="status", titre de la phase 1', () => {
    const out = render(ImpossibleBlock, { props: { testid: 'concord-impossible', body: 'Corps propre' } }).body
    expect(tagOf(out, 'concord-impossible')).toContain('role="status"')
    expect(text(out)).toContain(fr['bayes.impossible.title'])
    expect(text(out)).toContain('Corps propre')
  })
})

describe('ConcordancePanel (INF-07)', () => {
  afterEach(() => setLocale('fr'))
  const panel = (data: Concordance, c2: Card, a1: A1): string => render(ConcordancePanel, { props: { data, c2, a1 } }).body

  it('(D, mise) : lignes Z, V, R, toutes identiques, verdict positif, aucune alerte', () => {
    const out = panel(concordance(nashNet(), 'D', 'mise', ORDER), 'D', 'mise')
    for (const id of ['concord', 'concord-row-z', 'concord-row-V', 'concord-row-R', 'concord-verdict']) {
      expect(out, id).toContain(`data-testid="${id}"`)
    }
    expect(out).not.toContain('data-testid="concord-row-D"')
    for (const key of ['z', 'V', 'R']) {
      const tag = tagOf(out, `concord-equal-${key}`)
      expect(tag, key).toContain('data-equal="true"')
      expect(text(elementOf(out, `concord-equal-${key}`)), key).toContain(fr['cc.equal.yes'])
    }
    expect(text(elementOf(out, 'concord-verdict'))).toContain(fr['cc.verdict.yes'])
    expect(out).not.toContain('role="alert"')
    expect(out).not.toContain('data-equal="false"')
    expect(out).not.toContain('concord-impossible')
    // tailles lues dans les traces
    for (const size of ['36', '72', '216']) expect(text(out)).toContain(fill(fr['cc.maxsize'], { size }))
    // note sur Z et methode d'enumeration
    expect(text(out)).toContain(fr['cc.z.note'])
    expect(text(out)).toContain(fr['cc.enum.desc'])
  })

  it('verification contre le calculateur : une ligne par carte possible, avec le posterior de la table de Bayes', () => {
    const out = panel(concordance(nashNet(), 'D', 'mise', ORDER), 'D', 'mise')
    expect(out).toContain('data-testid="concord-bayes-V"')
    expect(out).toContain('data-testid="concord-bayes-R"')
    expect(out).not.toContain('data-testid="concord-bayes-D"')
    expect(elementOf(out, 'concord-bayes-V')).toContain('data-value="1/4"')
    expect(elementOf(out, 'concord-bayes-R')).toContain('data-value="3/4"')
    expect(text(elementOf(out, 'concord-bayes-V'))).toContain(fr['cc.equal.yes'])
  })

  it('chaque nombre passe par Frac : les trois cellules de la ligne V portent la meme valeur exacte', () => {
    const out = panel(concordance(nashNet(), 'D', 'mise', ORDER), 'D', 'mise')
    const row = elementOf(out, 'concord-row-V')
    expect([...row.matchAll(/data-value="([^"]+)"/g)].map((m) => m[1])).toEqual(['1/4', '1/4', '1/4'])
  })

  it('ecart fabrique : « ≠ », cc.equal.no, data-equal="false" et bloc role="alert" avec cc.verdict.no', () => {
    const real = concordance(nashNet(), 'D', 'mise', ORDER)
    const forged: Concordance = {
      ...real,
      agree: false,
      rows: real.rows.map((r) =>
        r.key === 'R' ? { ...r, values: [r.values[0], r.values[1], Rational.of(1, 2)], equal: false } : r,
      ),
    }
    const out = panel(forged, 'D', 'mise')
    const tag = tagOf(out, 'concord-equal-R')
    expect(tag).toContain('data-equal="false"')
    const cell = text(elementOf(out, 'concord-equal-R'))
    expect(cell).toContain('≠')
    expect(cell).toContain(fr['cc.equal.no'])
    expect(tagOf(out, 'concord-equal-V')).toContain('data-equal="true"')
    expect(out).toContain('role="alert"')
    const alert = /<[^>]*role="alert"[^>]*>[\s\S]*?<\/div>/.exec(out)?.[0] ?? ''
    expect(text(alert)).toContain(fr['cc.verdict.no'])
    expect(text(elementOf(out, 'concord-verdict'))).not.toContain(fr['cc.verdict.yes'])
  })

  it('observation impossible : ligne Z seule a 0, ImpossibleBlock, aucune ligne de carte, aucun NaN', () => {
    const net = kuhnNetwork(RationalField, parseCpd0(), NASH_P2)
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const dict = lang === 'fr' ? fr : en
      const out = panel(concordance(net, 'R', 'mise', ORDER), 'R', 'mise')
      expect(out).toContain('data-testid="concord-row-z"')
      expect(out).not.toMatch(/data-testid="concord-row-[VDR]"/)
      expect(out).not.toMatch(/data-testid="concord-bayes-/)
      const tag = tagOf(out, 'concord-impossible')
      expect(tag).toContain('role="status"')
      expect(text(out.slice(out.indexOf(tag)))).toContain(dict['cc.impossible.body'])
      expect([...elementOf(out, 'concord-row-z').matchAll(/data-value="([^"]+)"/g)].map((m) => m[1])).toEqual(['0', '0', '0'])
      expect(out).not.toContain('NaN')
      expect(out).not.toContain('role="alert"')
    }
  })

  it('en anglais : les en-tetes de methode et la ligne Z sont traduits', () => {
    setLocale('en')
    const out = panel(concordance(nashNet(), 'D', 'mise', ORDER), 'D', 'mise')
    for (const key of ['cc.method.ve', 'cc.method.ct', 'cc.method.enum', 'cc.col.equal'] as const) {
      expect(text(out), key).toContain(en[key])
    }
    expect(text(elementOf(out, 'concord-row-z'))).toContain(
      fill(en['cc.row.z'], { c2: en['card.D.name'], a1: en['action.mise'] }),
    )
  })
})
