import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { bayesTable, type BayesTableResult } from '../src/core/kuhn/calculator'
import { jointLevels, type JointLevelName } from '../src/core/kuhn/jointTable'
import { nashCursors } from '../src/core/kuhn/presets'
import { Rational } from '../src/core/num/rational'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { inferenceNetwork } from '../src/state/inference.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { scenario, setCursor } from '../src/state/scenario.svelte'
import Inference from '../src/ui/Inference.svelte'
import JointTable from '../src/ui/JointTable.svelte'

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
