import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { bayesTable, type BayesTableResult } from '../src/core/kuhn/calculator'
import { NATURAL_BASE, naturalFrequencies, type Count } from '../src/core/kuhn/frequencies'
import { jointLevels, type JointLevelName } from '../src/core/kuhn/jointTable'
import { nashCursors } from '../src/core/kuhn/presets'
import { Rational } from '../src/core/num/rational'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { inferenceNetwork } from '../src/state/inference.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { scenario, setCursor } from '../src/state/scenario.svelte'
import Freq from '../src/ui/Freq.svelte'
import FrequencyTree from '../src/ui/FrequencyTree.svelte'
import Inference from '../src/ui/Inference.svelte'
import JointTable from '../src/ui/JointTable.svelte'
import { formatCount } from '../src/ui/format'

// Rendu serveur de la loi jointe (INF-08) et des frequences naturelles (INF-09) : chaque nombre vient du moteur,
// le composant n'en calcule aucun (les totaux de ligne sont ceux de JointLevel, l'egalite est Rational.eq).

/** Premiere balise ouvrante portant ce data-testid. */
function tagOf(markup: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  return found[0]
}

/** Element (sans imbrication du meme nom) portant ce data-testid, de sa balise ouvrante a sa balise fermante. */
function blockOf(markup: string, tag: string, testid: string): string {
  const found = new RegExp(`<${tag}[^>]*data-testid="${testid}"[^>]*>[\\s\\S]*?</${tag}>`).exec(markup)
  if (found === null) throw new Error(`<${tag} data-testid="${testid}"> absent du rendu`)
  return found[0]
}

const count = (markup: string, pattern: RegExp): number => (markup.match(pattern) ?? []).length

function resetScenario() {
  scenario.alphaK = 2
  scenario.display = 'fraction'
  scenario.c2 = 'D'
  scenario.a1 = 'mise'
  scenario.profile = 'nash'
  scenario.cursors = nashCursors(2)
  setLocale('fr')
}

beforeEach(resetScenario)
afterEach(resetScenario)

function makeImpossible() {
  setCursor('bet', 'V', 0)
  setCursor('bet', 'D', 0)
  scenario.c2 = 'R'
  scenario.a1 = 'mise'
}

function joint(stage: JointLevelName = 'all', bayesOverride?: BayesTableResult<Rational>): string {
  const net = inferenceNetwork()
  return render(JointTable, {
    props: {
      levels: jointLevels(net, scenario.c2, scenario.a1),
      stage,
      c2: scenario.c2,
      a1: scenario.a1,
      bayes: bayesOverride ?? bayesTable(net, scenario.c2, scenario.a1),
    },
  }).body
}

describe('JointTable (INF-08)', () => {
  it('niveau « tout », (Dame, mise), Nash : trois genres de cases, texte et valeur du moteur, neuf cases', () => {
    const out = joint('all')
    expect(count(out, /data-testid="jt-cell-/g)).toBe(9)

    const same = tagOf(out, 'jt-cell-D-D')
    expect(same).toContain('data-kind="same"')
    expect(blockOf(out, 'td', 'jt-cell-D-D')).toContain(fr['jt.cell.same.short'])

    const discarded = tagOf(out, 'jt-cell-V-R')
    expect(discarded).toContain('data-kind="out"')
    expect(blockOf(out, 'td', 'jt-cell-V-R')).toContain(fr['jt.cell.out.short'])
    expect(blockOf(out, 'td', 'jt-cell-V-R')).not.toContain(fr['jt.cell.same.short'])

    const live = tagOf(out, 'jt-cell-V-D')
    expect(live).toContain('data-kind="live"')
    expect(live).toContain('data-value="1/4"')
    expect(tagOf(out, 'jt-cell-R-D')).toContain('data-value="3/4"')
  })

  it('niveau « tout » : le total de la ligne V est le posterior (1/4) et dit « identiques », calcule contre la table de Bayes', () => {
    const out = joint('all')
    const row = blockOf(out, 'td', 'jt-total-row-V')
    expect(row).toContain('data-value="1/4"')
    expect(row).toContain(fr['cc.equal.yes'])
    expect(blockOf(out, 'td', 'jt-total-row-R')).toContain('data-value="3/4"')
    expect(out).toContain(fr['jt.link'])
  })

  it('un posterior de la table de Bayes qui differe du total de ligne s\'affiche « differentes », jamais masque', () => {
    const net = inferenceNetwork()
    const real = bayesTable(net, scenario.c2, scenario.a1)
    if (!real.ok) throw new Error('situation par defaut impossible')
    const forged: BayesTableResult<Rational> = {
      ...real,
      rows: real.rows.map((row) => ({ ...row, posterior: Rational.of(1, 2) })),
    }
    const row = blockOf(joint('all', forged), 'td', 'jt-total-row-V')
    expect(row).toContain(fr['cc.equal.no'])
    expect(row).not.toContain(fr['cc.equal.yes'])
  })

  it('niveau « aucune » : trois cases « meme carte », aucune case ecartee, total de la table egal a 1, pas de lien posterior', () => {
    const out = joint('none')
    expect(count(out, /data-testid="jt-cell-/g)).toBe(9)
    expect(count(out, /data-kind="same"/g)).toBe(3)
    expect(count(out, /data-kind="out"/g)).toBe(0)
    expect(blockOf(out, 'td', 'jt-total')).toContain('data-value="1"')
    expect(out).not.toContain(fr['jt.link'])
    expect(out).not.toContain(fr['cc.equal.yes'])
    expect(out).toContain(fr['jt.caption.none'])
  })

  it('niveau « action de J1 » : la ligne de la Dame est entierement ecartee, la table somme a 1', () => {
    const out = joint('a1')
    expect(tagOf(out, 'jt-cell-V-D')).toContain('data-value="1/8"')
    expect(tagOf(out, 'jt-cell-R-V')).toContain('data-value="3/8"')
    for (const c2 of ['V', 'R']) expect(tagOf(out, `jt-cell-D-${c2}`)).toContain('data-kind="out"')
    expect(blockOf(out, 'td', 'jt-total')).toContain('data-value="1"')
    expect(out).not.toContain(fr['cc.equal.yes'])
  })

  it('la legende suit le niveau, avec les valeurs traduites ; le groupe de pastilles coche le niveau courant', () => {
    const caption = (stage: JointLevelName): string =>
      fr[`jt.caption.${stage}`].replace('{a1}', fr['action.mise']).replace('{c2}', fr['card.D.name'])
    expect(joint('all')).toContain(caption('all'))
    expect(joint('a1')).toContain(caption('a1'))
    const out = joint('a1')
    for (const s of ['none', 'a1', 'all'] as const) {
      expect(tagOf(out, `jt-stage-${s}`)).toContain('type="radio"')
      expect(out).toContain(fr[`jt.stage.${s}`])
    }
    expect(tagOf(out, 'jt-stage-a1')).toContain('checked')
    expect(tagOf(out, 'jt-stage-all')).not.toContain('checked')
    expect(out).toContain(fr['jt.stage.group'])
  })

  it('observation impossible (Roi, mise) : bloc d\'impossibilite, cases a 0 expliquees, aucun total, aucun NaN', () => {
    makeImpossible()
    const out = joint('all')
    expect(tagOf(out, 'jt-impossible')).toContain('role="status"')
    expect(out).toContain(fr['fq.impossible'])
    expect(count(out, /data-testid="jt-cell-/g)).toBe(9)
    expect(out).not.toMatch(/data-testid="jt-total/)
    expect(out).not.toContain(fr['cc.equal.yes'])
    expect(out).not.toContain(fr['jt.link'])
    expect(out).not.toContain('NaN')
    expect(blockOf(out, 'td', 'jt-cell-V-D')).toContain(fr['jt.cell.out.short'])
    expect(blockOf(out, 'td', 'jt-cell-R-R')).toContain(fr['jt.cell.same.short'])
  })

  it('suit la langue', () => {
    setLocale('en')
    const out = joint('all')
    expect(blockOf(out, 'td', 'jt-cell-V-R')).toContain(en['jt.cell.out.short'])
    expect(blockOf(out, 'td', 'jt-cell-D-D')).toContain(en['jt.cell.same.short'])
    expect(blockOf(out, 'td', 'jt-total-row-V')).toContain(en['cc.equal.yes'])
    expect(out).not.toContain(fr['jt.cell.out.short'])
  })
})

describe('sous-section #inf-joint dans la page Inference', () => {
  const html = (): string => render(Inference).body

  it('apparait apres la concordance, avec son lien de navigation, son titre et la table au niveau par defaut', () => {
    const out = html()
    expect(out).toContain('id="inf-joint"')
    expect(out.indexOf('id="inf-concord"')).toBeLessThan(out.indexOf('id="inf-joint"'))
    expect(new RegExp(`<a href="#inf-joint"[^>]*>${fr['inf.nav.joint']}</a>`).test(out)).toBe(true)
    expect(out).toContain(fr['jt.title'])
    expect(out).toContain(fr['jt.lead'])
    expect(tagOf(out, 'jt-stage-all')).toContain('checked')
    expect(tagOf(out, 'jt-cell-V-D')).toContain('data-value="1/4"')
  })

  it('suit la situation du calculateur sans l\'ecrire', () => {
    const before = JSON.stringify(scenario)
    scenario.c2 = 'R'
    const out = html()
    expect(tagOf(out, 'jt-cell-R-R')).toContain('data-kind="same"')
    expect(tagOf(out, 'jt-cell-V-R')).toContain('data-kind="live"')
    expect(tagOf(out, 'jt-cell-V-D')).toContain('data-kind="out"')
    scenario.c2 = 'D'
    expect(JSON.stringify(scenario)).toBe(before)
  })

  it('une observation impossible rend le bloc de la loi jointe', () => {
    makeImpossible()
    const out = html()
    expect(out).toContain('data-testid="jt-impossible"')
    expect(out).not.toMatch(/data-testid="jt-total/)
  })
})

// ---- Frequences naturelles (INF-09) ---------------------------------------------------------------------------

const fill = (text: string, params: Record<string, string>): string =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => params[name] ?? whole)

/**
 * Texte visible d'un fragment : balises et commentaires retires, espaces ASCII ramenes a un seul. Les espaces
 * insecables (dont le separateur de milliers francais, U+202F) restent intacts : `\s` les avalerait.
 */
const visibleText = (markup: string): string =>
  markup
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[ \t\r\n]+/g, ' ')
    .trim()

function tree(): string {
  const net = inferenceNetwork()
  return render(FrequencyTree, {
    props: {
      data: naturalFrequencies(net, scenario.c2, scenario.a1),
      c2: scenario.c2,
      a1: scenario.a1,
      bayes: bayesTable(net, scenario.c2, scenario.a1),
    },
  }).body
}

function freq(count: Count, testid = 'fq-count-x', label = 'etiquette'): string {
  return render(Freq, { props: { count, label, testid } }).body
}

describe('formatCount', () => {
  it('separe les milliers par un caractere non ASCII en francais et par une virgule en anglais', () => {
    expect(/^1[^\x00-\x7F]000$/.test(formatCount(1000, 'fr'))).toBe(true)
    expect(formatCount(1000, 'en')).toBe('1,000')
  })

  it('accepte un bigint et laisse un petit entier tel quel', () => {
    expect(formatCount(28n, 'fr')).toBe('28')
    expect(formatCount(0n, 'en')).toBe('0')
    expect(formatCount(333n, 'fr')).toBe('333')
  })
})

describe('Freq (INF-09)', () => {
  const approx: Count = { exact: Rational.of(250, 9), rounded: 28n, approx: true }
  const whole: Count = { exact: Rational.ZERO, rounded: 0n, approx: false }

  it('un effectif non entier est un bouton « ≈ 28 », ferme, avec la valeur exacte du moteur dans data-value', () => {
    const out = freq(approx, 'fq-count-a1-V', 'donnes du Valet')
    const button = tagOf(out, 'fq-count-a1-V')
    expect(button).toMatch(/^<button\b/)
    expect(button).toContain('type="button"')
    expect(button).toContain('aria-expanded="false"')
    expect(button).toContain('data-value="250/9"')
    expect(button).toContain(`aria-label="${fill(fr['fq.count.show'], { label: 'donnes du Valet' })}"`)
    expect(visibleText(blockOf(out, 'button', 'fq-count-a1-V'))).toBe('≈ 28')
  })

  it('un effectif entier est du texte simple : ni bouton, ni « ≈ »', () => {
    const out = freq(whole, 'fq-count-a1-D')
    expect(out).not.toContain('<button')
    expect(out).not.toContain('≈')
    expect(tagOf(out, 'fq-count-a1-D')).toContain('data-value="0"')
    expect(visibleText(out)).toBe('0')
  })

  it('un entier de plus de trois chiffres porte le separateur de milliers de la langue', () => {
    const thousand: Count = { exact: Rational.of(1000), rounded: 1000n, approx: false }
    expect(visibleText(freq(thousand))).toBe(formatCount(1000n, 'fr'))
    setLocale('en')
    expect(visibleText(freq(thousand))).toBe('1,000')
  })

  it('le bouton affiche l\'arrondi du moteur sans le recalculer : un arrondi force est montre tel quel', () => {
    const forced: Count = { exact: Rational.of(250, 9), rounded: 99n, approx: true }
    expect(visibleText(blockOf(freq(forced, 'fq-count-x'), 'button', 'fq-count-x'))).toBe('≈ 99')
  })
})

describe('FrequencyTree (INF-09)', () => {
  it('(Dame, mise), Nash : le Valet est un effectif non entier ≈ 28, de fraction exacte 250/9 ; la base est ≈ 333', () => {
    const out = tree()
    const v = tagOf(out, 'fq-count-a1-V')
    expect(v).toMatch(/^<button\b/)
    expect(v).toContain('data-value="250/9"')
    expect(visibleText(blockOf(out, 'button', 'fq-count-a1-V'))).toBe('≈ 28')
    expect(tagOf(out, 'fq-count-c2')).toContain('data-value="1000/3"')
    expect(visibleText(blockOf(out, 'button', 'fq-count-c2'))).toBe('≈ 333')
  })

  it('la conclusion est le posterior exact du moteur (1/4), jamais 28/111 recalcule sur les arrondis', () => {
    const out = tree()
    const conclusion = tagOf(out, 'fq-conclusion-V')
    expect(conclusion).toContain('data-value="1/4"')
    expect(out).not.toContain('data-value="28/111"')
    const block = blockOf(out, 'div', 'fq-conclusion-V')
    expect(block).toContain(fr['fq.same'])
    expect(block).toContain(fr['fq.exact'])
    expect(tagOf(out, 'fq-conclusion-R')).toContain('data-value="3/4"')
    expect(out).not.toContain('data-testid="fq-conclusion-D"')
  })

  it('(Valet, mise) : l\'effectif entier de la Dame (0) n\'a ni bouton ni « ≈ »', () => {
    scenario.c2 = 'V'
    const out = tree()
    expect(tagOf(out, 'fq-count-a1-D')).toMatch(/^<span\b/)
    expect(tagOf(out, 'fq-count-a1-D')).toContain('data-value="0"')
    expect(blockOf(out, 'span', 'fq-count-a1-D')).not.toContain('≈')
    expect(out).not.toMatch(/<button[^>]*data-testid="fq-count-a1-D"/)
  })

  it('« ≈ » si et seulement si l\'effectif n\'est pas entier, pour les six situations de Nash', () => {
    for (const c2 of ['V', 'D', 'R'] as const) {
      for (const a1 of ['mise', 'check'] as const) {
        scenario.c2 = c2
        scenario.a1 = a1
        const data = naturalFrequencies(inferenceNetwork(), c2, a1)
        const out = tree()
        const counts: [string, Count][] = [['fq-count-c2', data.c2]]
        for (const [card, c] of Object.entries(data.c1)) counts.push([`fq-count-c1-${card}`, c])
        for (const [card, c] of Object.entries(data.a1)) counts.push([`fq-count-a1-${card}`, c])
        expect(counts.length).toBe(5)
        for (const [id, c] of counts) {
          const isButton = new RegExp(`<button[^>]*data-testid="${id}"`).test(out)
          expect(isButton, `${c2}/${a1} ${id}`).toBe(c.approx)
          expect(isButton, `${c2}/${a1} ${id}`).toBe(c.exact.d !== 1n)
          expect(tagOf(out, id), `${c2}/${a1} ${id}`).toContain(`data-value="${c.exact.toString()}"`)
        }
      }
    }
  })

  it('la conclusion de chaque carte possible vient de posterior, pour les six situations de Nash', () => {
    for (const c2 of ['V', 'D', 'R'] as const) {
      for (const a1 of ['mise', 'check'] as const) {
        scenario.c2 = c2
        scenario.a1 = a1
        const data = naturalFrequencies(inferenceNetwork(), c2, a1)
        const out = tree()
        if (data.posterior === null) throw new Error(`${c2}/${a1} impossible pour Nash`)
        for (const card of Object.keys(data.c1) as ('V' | 'D' | 'R')[]) {
          expect(tagOf(out, `fq-conclusion-${card}`), `${c2}/${a1} ${card}`).toContain(
            `data-value="${data.posterior[card].toString()}"`,
          )
        }
      }
    }
  })

  it('la note « ≈ » et le titre (base formatee) sont toujours la, dans chaque langue', () => {
    const base = formatCount(NATURAL_BASE, 'fr')
    const out = tree()
    expect(out).toContain(fill(fr['fq.title'], { n: base }))
    expect(out).toContain(fill(fr['fq.lead'], { n: base }))
    expect(out).toContain(fr['fq.approx.note'])
    expect(out).toContain(fill(fr['fq.c2'], { card: fr['card.D.name'] }))
    expect(out).toContain(fill(fr['fq.c1'], { card: fr['card.V.name'] }))
    expect(out).toContain(fill(fr['fq.a1'], { action: fr['action.mise'] }))
    setLocale('en')
    const english = tree()
    expect(english).toContain(en['fq.approx.note'])
    expect(english).toContain(fill(en['fq.title'], { n: '1,000' }))
    expect(english).not.toContain(fr['fq.approx.note'])
  })

  it('observation impossible (Roi, mise) : l\'arbre s\'arrete a l\'effectif nul, bloc d\'impossibilite, aucune conclusion ni NaN', () => {
    makeImpossible()
    const out = tree()
    expect(tagOf(out, 'fq-impossible')).toContain('role="status"')
    expect(out).toContain(fr['fq.impossible'])
    expect(out).not.toContain('data-testid="fq-conclusion-')
    expect(out).not.toContain(fr['fq.same'])
    expect(out).not.toContain('NaN')
    expect(out).toContain(fr['fq.approx.note'])
    expect(tagOf(out, 'fq-count-a1-V')).toContain('data-value="0"')
    expect(tagOf(out, 'fq-count-a1-D')).toContain('data-value="0"')
    expect(out).not.toMatch(/<button[^>]*data-testid="fq-count-a1-/)
  })
})

describe('sous-section #inf-freq dans la page Inference', () => {
  const html = (): string => render(Inference).body

  it('apparait apres la loi jointe, avec son lien de navigation, son titre et l\'arbre', () => {
    const out = html()
    expect(out).toContain('id="inf-freq"')
    expect(out.indexOf('id="inf-joint"')).toBeLessThan(out.indexOf('id="inf-freq"'))
    expect(new RegExp(`<a href="#inf-freq"[^>]*>${fr['inf.nav.freq']}</a>`).test(out)).toBe(true)
    expect(out).toContain(fill(fr['fq.title'], { n: formatCount(NATURAL_BASE, 'fr') }))
    expect(tagOf(out, 'fq-count-a1-V')).toContain('data-value="250/9"')
    expect(tagOf(out, 'fq-conclusion-V')).toContain('data-value="1/4"')
  })

  it('suit la situation du calculateur ; une observation impossible rend le bloc, sans conclusion', () => {
    scenario.c2 = 'R'
    expect(tagOf(html(), 'fq-count-c2')).toContain('data-value="1000/3"')
    makeImpossible()
    const out = html()
    expect(out).toContain('data-testid="fq-impossible"')
    expect(out).not.toContain('data-testid="fq-conclusion-')
  })
})
