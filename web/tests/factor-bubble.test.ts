import { afterEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import type { P1Cpd } from '../src/core/kuhn/network'
import type { TraceFactor } from '../src/core/bn/trace'
import { eliminationTrace } from '../src/core/kuhn/elimination'
import { NASH_P2, kuhnNetwork, nashP1 } from '../src/core/kuhn/network'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { setLocale, t } from '../src/state/locale.svelte'
import { bubbleAfterStep, hoverScope } from '../src/ui/anim/bubble'
import FactorBubble from '../src/ui/FactorBubble.svelte'
import FactorTable from '../src/ui/FactorTable.svelte'

// Rendu serveur de la bulle d'un facteur (INF-04, T-02-10, T-02-32) : la table affichee est celle de la trace, son
// type (CPD, masse brute, loi) vient du `kind`, la mention « constant » vient du drapeau du moteur, et la regle de
// fermeture de la bulle est une fonction pure.

const net = kuhnNetwork(RationalField, nashP1(Rational.of(1, 6)), NASH_P2)
const trace = eliminationTrace(net, 'D', 'mise', ['A2', 'A3'])
const LAST = trace.steps.length - 1

const factorOf = (id: string): TraceFactor => {
  const f = trace.factors[id]
  if (f === undefined) throw new Error(`facteur ${id} absent de la trace`)
  return f
}

const bubble = (id: string, prefix: 've' | 'ct' = 've'): string =>
  render(FactorBubble, { props: { factor: factorOf(id), prefix, onclose: () => {} } }).body

const table = (id: string, showZeros: boolean): string =>
  render(FactorTable, { props: { factor: factorOf(id), showZeros } }).body

const bare = (markup: string): string => markup.replace(/<!--.*?-->/g, '')

function visibleText(markup: string): string {
  return markup
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Lignes du corps de la table, chacune en liste de textes de cellules, et la valeur exacte lue sur le Frac. */
function bodyRows(markup: string): { cells: string[]; value: string }[] {
  const body = /<tbody\b[^>]*>([\s\S]*?)<\/tbody>/.exec(bare(markup))?.[1] ?? ''
  return [...body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map((row) => {
    const cells = [...row[1]!.matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => visibleText(c[1]!))
    const value = /data-value="([^"]*)"/.exec(row[1]!)?.[1] ?? ''
    return { cells, value }
  })
}

/** Ligne de total de la bulle (testid `ve-bubble-total`) : son texte et la valeur exacte de son Frac. */
function totalRow(markup: string): { text: string; value: string } | null {
  const found = /<tr\b[^>]*data-testid="ve-bubble-total"[^>]*>([\s\S]*?)<\/tr>/.exec(bare(markup))
  if (found === null) return null
  return { text: visibleText(found[1]!), value: /data-value="([^"]*)"/.exec(found[1]!)?.[1] ?? '' }
}

afterEach(() => setLocale('fr'))

describe('bubbleAfterStep : regle de fermeture pure', () => {
  it('sans bulle ouverte : rien ne change, rien a annoncer', () => {
    for (let k = 0; k <= LAST; k += 1) expect(bubbleAfterStep(trace, k, null)).toEqual({ open: null, gone: false })
  })

  it('un facteur vivant a l\'etape reste ouvert, sans annonce', () => {
    for (let k = 0; k <= LAST; k += 1) {
      for (const id of trace.steps[k]!.alive) {
        expect(bubbleAfterStep(trace, k, id), `etape ${k} ${id}`).toEqual({ open: id, gone: false })
      }
    }
  })

  it('tau_1 reste ouvert a la somme de A2 et pendant la multiplication de A3, puis se ferme quand il est consomme', () => {
    expect(bubbleAfterStep(trace, 3, 'tau_1')).toEqual({ open: 'tau_1', gone: false })
    expect(bubbleAfterStep(trace, 4, 'tau_1')).toEqual({ open: 'tau_1', gone: false })
    expect(bubbleAfterStep(trace, 5, 'tau_1')).toEqual({ open: null, gone: true })
  })

  it('un facteur pas encore cree ou inconnu de la trace se ferme et l\'annonce', () => {
    expect(bubbleAfterStep(trace, 0, 'tau_1')).toEqual({ open: null, gone: true })
    expect(bubbleAfterStep(trace, 0, 'absent')).toEqual({ open: null, gone: true })
  })

  it('ne modifie ni la trace ni les ids : meme appel, meme resultat', () => {
    const before = JSON.stringify(trace.steps)
    expect(bubbleAfterStep(trace, 5, 'tau_1')).toEqual(bubbleAfterStep(trace, 5, 'tau_1'))
    expect(JSON.stringify(trace.steps)).toBe(before)
  })
})

describe('hoverScope : la mise en evidence ne survit pas a son facteur (B1-WR-01)', () => {
  it('sans facteur survole : aucune portee', () => {
    for (let k = 0; k <= LAST; k += 1) expect(hoverScope(trace, k, null)).toEqual([])
  })

  it('un facteur vivant donne sa portee, lue dans la trace', () => {
    expect(hoverScope(trace, 5, 'tau_1')).toEqual([])
    expect(hoverScope(trace, 3, 'tau_1')).toEqual(trace.factors['tau_1']!.vars.map((v) => v.name))
    expect(hoverScope(trace, 3, 'tau_1').length).toBeGreaterThan(0)
  })

  it('quand le facteur est consomme (tau_1 a l\'etape 5) ou pas encore cree, la portee s\'efface', () => {
    expect(hoverScope(trace, 0, 'tau_1')).toEqual([])
    expect(hoverScope(trace, 5, 'tau_1')).toEqual([])
    expect(hoverScope(trace, 0, 'absent')).toEqual([])
  })

  it('a chaque etape, la portee n\'est non vide que pour un facteur vivant', () => {
    for (let k = 0; k <= LAST; k += 1) {
      for (const id of Object.keys(trace.factors)) {
        const alive = trace.steps[k]!.alive.includes(id)
        const scope = hoverScope(trace, k, id)
        if (!alive) expect(scope, `etape ${k} ${id}`).toEqual([])
        else expect(scope, `etape ${k} ${id}`).toEqual(trace.factors[id]!.vars.map((v) => v.name))
      }
    }
  })
})

describe('FactorBubble de tau_1 sur (D, mise), Nash alpha = 1/6, ordre [A2, A3] : masse brute', () => {
  const tau = factorOf('tau_1')

  it('montre le badge non normalise, sa note toujours visible et jamais le badge loi de probabilite', () => {
    const text = visibleText(bubble('tau_1'))
    expect(tau.kind).toBe('raw')
    expect(text).toContain(fr['fac.kind.raw'])
    expect(text).toContain(fr['fac.kind.raw.note'])
    expect(text).not.toContain(fr['fac.kind.dist'])
    expect(text).not.toContain(fr['fac.kind.dist.note'])
    expect(text).not.toContain(fr['fac.kind.cpd.note'])
  })

  it('montre la masse totale 3 en Frac exact, sous l\'etiquette « masse totale » et non « total »', () => {
    const total = totalRow(bubble('tau_1'))
    expect(total).not.toBeNull()
    expect(total!.value).toBe('3')
    expect(total!.text).toContain(fr['fac.bubble.mass'])
    expect(total!.text).not.toContain(fr['fac.bubble.total'])
  })

  it('liste par defaut les 3 cases non nulles, dont la valeur de A3 est « aucun »', () => {
    const rows = bodyRows(bubble('tau_1'))
    expect(rows).toHaveLength(3)
    expect(tau.vars.map((v) => v.name)).toEqual(['C1', 'A3'])
    for (const row of rows) {
      expect(row.cells[1]).toBe(fr['val.aucun'])
      expect(row.value).toBe('1')
    }
    expect(rows.map((r) => r.cells[0])).toEqual([fr['card.V.short'], fr['card.D.short'], fr['card.R.short']])
  })

  it('annonce le nombre de cases a 0 masquees (taille moins non nulles) et propose de les afficher', () => {
    const out = bubble('tau_1')
    expect(tau.size - tau.nonZero).toBe(6)
    expect(visibleText(out)).toContain(t('fac.bubble.zeros', { count: String(tau.size - tau.nonZero) }))
    const button = /<button\b[^>]*aria-expanded="false"[^>]*>([\s\S]*?)<\/button>/.exec(bare(out))
    expect(button).not.toBeNull()
    expect(visibleText(button![1]!)).toBe(fr['fac.bubble.showzeros'])
  })

  it('donne la portee, la taille (formule et nombre de cases), un titre et un bouton Fermer', () => {
    const text = visibleText(bubble('tau_1'))
    expect(text).toContain(t('fac.bubble.scope', { scope: 'C1, A3' }))
    const formula = tau.vars.map((v) => t('fac.size.var', { v: v.name, n: String(v.domain.length) })).join(' × ')
    expect(text).toContain(t('fac.bubble.size', { formula, size: String(tau.size) }))
    expect(text).toContain(fr['fac.bubble.close'])
    expect(bare(bubble('tau_1'))).toContain('data-testid="ve-bubble"')
    expect(bare(bubble('tau_1'))).toContain('id="ve-bubble"')
    expect(bare(bubble('tau_1', 'ct'))).toContain('id="ct-bubble"')
  })
})

describe('FactorTable : ordre ligne-majeure de la trace, en-tetes, legende', () => {
  it('avec showZeros, liste les 9 cases de tau_1 dans l\'ordre des cells, valeur exacte par ligne', () => {
    const tau = factorOf('tau_1')
    const rows = bodyRows(table('tau_1', true))
    expect(rows).toHaveLength(tau.size)
    expect(rows.map((r) => r.value)).toEqual(tau.cells.map((c) => c.toString()))
    // C1 varie le plus lentement, A3 le plus vite : V suit, V couche, V aucun, D suit, ...
    expect(rows.map((r) => r.cells[1])).toEqual(
      Array.from({ length: 3 }, () => [fr['action.suit'], fr['action.couche'], fr['val.aucun']]).flat(),
    )
    expect(rows.map((r) => r.cells[0])).toEqual(
      [fr['card.V.short'], fr['card.D.short'], fr['card.R.short']].flatMap((c) => [c, c, c]),
    )
  })

  it('a une legende, des en-tetes de colonne scope="col" (une par variable, plus la valeur) et un conteneur nomme', () => {
    const out = bare(table('tau_1', false))
    expect(out).toContain('<caption')
    expect(visibleText(/<caption\b[^>]*>([\s\S]*?)<\/caption>/.exec(out)![1]!)).toContain(
      fr['fac.table.caption'].split('{name}')[0]!.trim(),
    )
    const heads = [...out.matchAll(/<th\b[^>]*scope="col"[^>]*>([\s\S]*?)<\/th>/g)].map((m) => visibleText(m[1]!))
    expect(heads).toEqual(['C1', 'A3', fr['fac.bubble.value']])
    expect(out).toMatch(/role="region"[^>]*tabindex="0"|tabindex="0"[^>]*role="region"/)
  })

  it('une variable de carte se lit « Valet / Dame / Roi » par son nom court, une action par son libelle', () => {
    const rows = bodyRows(table('f_A1|e', false))
    expect(rows.length).toBeGreaterThan(0)
    const shorts = [fr['card.V.short'], fr['card.D.short'], fr['card.R.short']]
    for (const row of rows) expect(shorts).toContain(row.cells[0])
    const a2 = bodyRows(table('f_A2', true))
    expect(a2.every((r) => r.cells.length === factorOf('f_A2').vars.length + 1)).toBe(true)
  })

  it('une table raw porte la marque tiretee (data-kind) ; la CPD et le posterior non', () => {
    expect(bare(table('tau_1', false))).toContain('data-kind="raw"')
    expect(bare(table('f_C1', false))).toContain('data-kind="cpd"')
    expect(bare(table('post', false))).toContain('data-kind="posterior"')
  })
})

describe('FactorBubble : une table entierement a 0 ne « n\'apporte » pas « aucune information » (B2-WR-03)', () => {
  // J1 ne mise jamais avec V ni D : une mise face au Roi de J2 est une observation impossible (Z = 0).
  const impossibleP1: P1Cpd<Rational> = {
    bet: { V: Rational.ZERO, D: Rational.ZERO, R: Rational.of(1, 4) },
    call: { V: Rational.ZERO, D: Rational.of(1, 2), R: Rational.ONE },
  }
  // visibleText replie les espaces insecables : le texte attendu est replie de la meme facon.
  const flat = (text: string): string => text.replace(/\s+/g, ' ')
  const dead = eliminationTrace(kuhnNetwork(RationalField, impossibleP1, NASH_P2), 'R', 'mise', ['A2', 'A3'])
  const deadBubble = (id: string): string =>
    visibleText(render(FactorBubble, { props: { factor: dead.factors[id]!, prefix: 've', onclose: () => {} } }).body)

  it('la masse finale est une table de zeros que le moteur appelle constante', () => {
    const mass = dead.factors['mass']!
    expect(mass.nonZero).toBe(0)
    expect(mass.constant).toBe(true)
    expect(dead.posterior).toBeNull()
  })

  it('la bulle dit que l\'observation est impossible, en francais et en anglais, et jamais « aucune information »', () => {
    expect(deadBubble('mass')).toContain(flat(fr['fac.bubble.allzero']))
    expect(deadBubble('mass')).not.toContain(fr['fac.bubble.constant'])
    setLocale('en')
    expect(deadBubble('mass')).toContain(flat(en['fac.bubble.allzero']))
    expect(deadBubble('mass')).not.toContain(en['fac.bubble.constant'])
    expect(fr['fac.bubble.allzero']).toMatch(/impossible/)
    expect(en['fac.bubble.allzero']).toMatch(/impossible/)
  })

  it('un facteur constant mais non nul garde sa phrase, et la phrase des zeros ne sort que pour une table nulle', () => {
    expect(visibleText(bubble('f_C1'))).toContain(fr['fac.bubble.constant'])
    expect(visibleText(bubble('f_C1'))).not.toContain(flat(fr['fac.bubble.allzero']))
    for (const [id, f] of Object.entries(dead.factors)) {
      expect(deadBubble(id).includes(flat(fr['fac.bubble.allzero'])), id).toBe(f.nonZero === 0)
    }
  })
})

describe('FactorBubble : CPD, loi de probabilite, mention « constant »', () => {
  it('f_C1 (CPD) : badge CPD, sa note, la mention constant, aucune ligne de masse ni de total', () => {
    const f = factorOf('f_C1')
    const text = visibleText(bubble('f_C1'))
    expect(f.kind).toBe('cpd')
    expect(f.constant).toBe(true)
    expect(text).toContain(fr['fac.kind.cpd'])
    expect(text).toContain(fr['fac.kind.cpd.note'])
    expect(text).toContain(fr['fac.bubble.constant'])
    expect(text).not.toContain(fr['fac.kind.raw'])
    expect(text).not.toContain(fr['fac.kind.dist'])
    expect(totalRow(bubble('f_C1'))).toBeNull()
  })

  it('f_A1|e (non constant) ne montre pas la mention constant', () => {
    expect(factorOf('f_A1|e').constant).toBe(false)
    expect(visibleText(bubble('f_A1|e'))).not.toContain(fr['fac.bubble.constant'])
  })

  it('la mention constant apparait si et seulement si le moteur marque le facteur constant, pour chaque facteur de la trace', () => {
    for (const [id, f] of Object.entries(trace.factors)) {
      expect(visibleText(bubble(id)).includes(fr['fac.bubble.constant']), id).toBe(f.constant && f.nonZero > 0)
    }
  })

  it('post (loi de probabilite) : badge loi, sa note, ligne de total qui vaut 1, aucun badge non normalise', () => {
    const f = factorOf('post')
    const out = bubble('post')
    const text = visibleText(out)
    expect(f.kind).toBe('posterior')
    expect(text).toContain(fr['fac.kind.dist'])
    expect(text).toContain(fr['fac.kind.dist.note'])
    expect(text).not.toContain(fr['fac.kind.raw'])
    expect(text).not.toContain(fr['fac.kind.raw.note'])
    const total = totalRow(out)
    expect(total).not.toBeNull()
    expect(total!.value).toBe('1')
    expect(total!.text).toContain(fr['fac.bubble.total'])
    expect(total!.text).not.toContain(fr['fac.bubble.mass'])
  })

  it('T-02-10 : un facteur raw n\'est jamais presente comme une loi, meme quand sa masse vaut 1 ; le type vient du kind', () => {
    for (const [id, f] of Object.entries(trace.factors)) {
      const out = bubble(id)
      const text = visibleText(out)
      const isDist = f.kind === 'posterior'
      expect(text.includes(fr['fac.kind.dist']), `${id} badge loi`).toBe(isDist)
      expect(text.includes(fr['fac.kind.raw']), `${id} badge raw`).toBe(f.kind === 'raw')
      expect(text.includes(fr['fac.kind.cpd']), `${id} badge cpd`).toBe(f.kind === 'cpd')
      expect(out.includes(`data-kind="${f.kind}"`), `${id} data-kind`).toBe(true)
      if (f.kind === 'raw') expect(totalRow(out)!.text, id).toContain(fr['fac.bubble.mass'])
    }
  })

  it('les cases de la table sont celles de la trace : pour chaque facteur, valeurs exactes dans l\'ordre, sans NaN', () => {
    for (const [id, f] of Object.entries(trace.factors)) {
      expect(bodyRows(table(id, true)).map((r) => r.value), id).toEqual(f.cells.map((c) => c.toString()))
      expect(bubble(id)).not.toContain('NaN')
      expect(table(id, true)).not.toContain('NaN')
    }
  })

  it('suit la langue', () => {
    setLocale('en')
    const text = visibleText(bubble('tau_1'))
    expect(text).toContain(en['fac.kind.raw'])
    expect(text).toContain(en['fac.kind.raw.note'])
    expect(text).toContain(en['fac.bubble.close'])
    expect(bodyRows(bubble('tau_1')).every((r) => r.cells[1] === en['val.aucun'])).toBe(true)
  })
})
