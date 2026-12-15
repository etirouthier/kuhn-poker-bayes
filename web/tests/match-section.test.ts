import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'svelte/server'
import { NASH_P2 } from '../src/core/kuhn/network'
import { SITUATIONS, oracleStrategy, type Prepared } from '../src/core/match/prepared'
import { Rational } from '../src/core/num/rational'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import {
  est,
  estimation,
  resetEstimation,
  setEstJ1Cursor,
  setEstP2Cursor,
  setEstProfile,
  setEstSeed,
  setEstSize,
} from '../src/state/estimation.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { mt, prepared, resetMatch } from '../src/state/match.svelte'
import { scenario } from '../src/state/scenario.svelte'
import App from '../src/App.svelte'
import { formatCount } from '../src/ui/format'
import Match from '../src/ui/Match.svelte'

// Rendu serveur de la section #match : la table de meilleure reponse des quatre J2 (EST-07). Les decisions sont celles
// de `prepared()` ; ici on verifie leur rendu : egalite exacte, marge (flottant ou fraction), « † » valeur de depart,
// « ‡ » repli Nash, colonne Nash (mixte ou action pure, WR-05). Le module lit son propre store, jamais le scenario du calculateur.

const KINDS = ['em', 'naive', 'nash', 'oracle'] as const
const html = (): string => render(Match).body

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

/** Balise ouvrante et contenu d'une cellule `<td>` (les cellules ne s'imbriquent pas). */
function tdOf(markup: string, testid: string): { tag: string; inner: string; text: string } {
  const found = new RegExp(`<td[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  const start = found.index + found[0].length
  const end = markup.indexOf('</td>', start)
  const inner = markup.slice(start, end)
  const text = inner
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return { tag: found[0], inner, text }
}

const attr = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null
const count = (markup: string, needle: string): number => markup.split(needle).length - 1
const cellId = (c2: string, a1: string, kind: string): string => `mt-br-${c2}-${a1}-${kind}`

describe('section #match : structure et navigation (D-12, D-13)', () => {
  it('rend la section, son titre, le rappel de graine sans champ, sa navigation et la table de meilleure reponse', () => {
    const out = html()
    expect(out).toContain('id="match"')
    expect(out).toContain('aria-labelledby="mt-title"')
    expect(out).toContain(fr['mt.title'])
    expect(out).toContain(fr['mt.lead'])
    expect(out).toContain('id="match-reponse"')
    expect(out).toContain('href="#match-reponse"')
    expect(out).toContain(fr['mt.nav.br'])
    // Rappel : texte seul, avec la graine et la taille de l'historique ; le lien mene aux reglages de #estimation.
    expect(out).toContain('data-testid="mt-recap"')
    expect(out).toContain('href="#est-reglages"')
    expect(out).toContain(fr['mt.recap.change'])
    // Le rappel est un texte : aucun champ de graine ni de taille d'historique dans #match (les seules entrees de la
    // section sont les pastilles de taille du match, dans #match-partie, et le curseur de donne de #match-courbe).
    expect(out).not.toContain('<select')
    expect(out).not.toContain('type="text"')
    expect(out).not.toContain('type="number"')
    expect(out.replace(/<input[^>]*(?:name="mt-size"|data-testid="mt-curve-scrub")[^>]*>/g, '')).not.toContain('<input')
  })

  it('le rappel suit la graine et la taille de l\'historique du module', () => {
    setEstSeed(1234)
    setEstSize(300)
    const out = html()
    expect(out).toContain(fr['mt.recap'].replace('{seed}', formatCount(1234, 'fr')).replace('{n}', '300'))
  })

  it('a six lignes (V, D, R puis mise, check) et quatre colonnes de J2 dans l\'ordre EM, naif, Nash, oracle', () => {
    const out = html()
    expect(out).toContain('data-testid="mt-br-table"')
    expect(out).toContain(fr['mt.br.caption'])
    const order = [fr['mt.br.col.c2'], fr['mt.br.col.a1'], fr['mt.br.col.em'], fr['mt.br.col.naive'], fr['mt.br.col.nash'], fr['mt.br.col.oracle']]
    const positions = order.map((label) => out.indexOf(`>${label}</th>`))
    expect(positions.every((p) => p > -1)).toBe(true)
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
    expect(count(out, 'data-testid="mt-br-row-')).toBe(6)
    expect(SITUATIONS.map((s) => `${s.c2}-${s.a1}`)).toEqual(['V-mise', 'V-check', 'D-mise', 'D-check', 'R-mise', 'R-check'])
    let cells = 0
    for (const { c2, a1 } of SITUATIONS) {
      for (const kind of KINDS) {
        tdOf(out, cellId(c2, a1, kind))
        cells += 1
      }
    }
    expect(cells).toBe(24)
    expect(out).not.toContain('NaN')
  })

  it('page : le lien nav.match mene a #match, apres #estimation', () => {
    const out = render(App).body
    expect(new RegExp(`<a href="#match"[^>]*>${fr['nav.match']}</a>`).test(out)).toBe(true)
    expect(out.indexOf('href="#estimation"')).toBeLessThan(out.indexOf('href="#match"'))
    expect(out.indexOf('id="estimation"')).toBeGreaterThan(-1)
    expect(out.indexOf('id="estimation"')).toBeLessThan(out.indexOf('id="match"'))
  })
})

describe('decisions lues dans prepared() (EST-07, D-07, D-08)', () => {
  it('chaque cellule preparee ou oracle reprend l\'action, l\'egalite et les marques du moteur', () => {
    const out = html()
    const set = prepared()
    for (const kind of ['em', 'naive', 'oracle'] as const) {
      set[kind].situations.forEach((s) => {
        const cell = tdOf(out, cellId(s.c2, s.a1, kind))
        expect(attr(cell.tag, 'data-action'), `${s.c2} ${s.a1} ${kind}`).toBe(s.actions.join('|'))
        expect(attr(cell.tag, 'data-tie')).toBe(String(s.tie))
        expect(attr(cell.tag, 'data-start')).toBe(String(s.dependsOnStart))
        expect(attr(cell.tag, 'data-fallback')).toBe(String(s.impossible))
        if (!s.tie && !s.impossible) expect(cell.text).toContain(fr[`action.${s.actions[0]!}`])
      })
    }
  })

  it('au defaut (trop prudent, J2 Nash), l\'oracle est indifferent en (D, mise) : « indifferent », tirage et 1/2 par Frac', () => {
    const out = html()
    const cell = tdOf(out, cellId('D', 'mise', 'oracle'))
    expect(attr(cell.tag, 'data-tie')).toBe('true')
    expect(attr(cell.tag, 'data-action')).toBe('suit|couche')
    expect(cell.text).toContain(fr['mt.br.tie'])
    expect(cell.text).toContain(fr['mt.br.tie.draw'].replace('{actions}', `${fr['action.suit']} / ${fr['action.couche']}`))
    expect(count(cell.inner, 'data-value="1/2"')).toBe(2)
    // Les autres cellules de l'oracle ne sont pas des egalites, et aucune marge n'accompagne une egalite.
    for (const { c2, a1 } of SITUATIONS) {
      if (c2 === 'D' && a1 === 'mise') continue
      expect(attr(tdOf(out, cellId(c2, a1, 'oracle')).tag, 'data-tie'), `${c2} ${a1}`).toBe('false')
    }
    expect(cell.inner).not.toContain(`data-testid="${cellId('D', 'mise', 'oracle')}-margin"`)
  })

  it('une egalite de l\'oracle apparait aussi pour le bluffeur, en (V, check)', () => {
    setEstProfile('bluffeur')
    const cell = tdOf(html(), cellId('V', 'check', 'oracle'))
    expect(attr(cell.tag, 'data-tie')).toBe('true')
    expect(cell.text).toContain(fr['mt.br.tie'])
    expect(attr(cell.tag, 'data-action')).toBe('check|mise')
  })

  it('l\'egalite n\'est jamais declaree sur des flottants proches : les colonnes preparees n\'en ont aucune ici', () => {
    const out = html()
    for (const { c2, a1 } of SITUATIONS) {
      for (const kind of ['em', 'naive'] as const) {
        const cell = tdOf(out, cellId(c2, a1, kind))
        expect(attr(cell.tag, 'data-tie')).toBe('false')
        expect(cell.text).not.toContain(fr['mt.br.tie'])
      }
    }
  })

  it('la marge est un flottant « ≈ » pour EM et naif, une fraction exacte pour l\'oracle, jamais « ≈ 0,000 »', () => {
    const out = html()
    const set = prepared()
    for (const s of set.em.situations) {
      const cell = tdOf(out, cellId(s.c2, s.a1, 'em'))
      expect(cell.inner).toContain(`data-testid="${cellId(s.c2, s.a1, 'em')}-margin"`)
      expect(cell.inner).toContain('data-kind="float"')
      expect(cell.text).toMatch(/≈ \d,\d{3}/)
    }
    for (const s of set.oracle.situations) {
      const cell = tdOf(out, cellId(s.c2, s.a1, 'oracle'))
      if (s.tie) continue
      expect(cell.inner).toContain('data-kind="exact"')
      expect(cell.inner).toContain(`data-value="${s.margin!.toString()}"`)
      expect(cell.inner).not.toContain('data-kind="float"')
      expect(cell.text).not.toContain('≈')
    }
    expect(out).not.toMatch(/≈\s*0,000/)
  })

  it('la colonne Nash porte les probabilites de Nash en Frac, jamais un flottant ni une marge', () => {
    const out = html()
    for (const { c2, a1 } of SITUATIONS) {
      const cell = tdOf(out, cellId(c2, a1, 'nash'))
      expect(cell.inner).not.toContain('data-kind="float"')
      expect(cell.text).not.toContain('≈')
      expect(cell.inner).not.toContain('-margin"')
    }
  })

  it('WR-05 : « strategie mixte » seulement ou Nash melange (0 < p < 1) ; ailleurs l\'action pure, lue dans la CPD', () => {
    const out = html()
    let mixed = 0
    let pure = 0
    for (const { c2, a1 } of SITUATIONS) {
      const cell = tdOf(out, cellId(c2, a1, 'nash'))
      const first = a1 === 'mise' ? 'suit' : 'mise'
      const other = a1 === 'mise' ? 'couche' : 'check'
      const p = (a1 === 'mise' ? NASH_P2.call : NASH_P2.bet)[c2]
      if (p.cmp(Rational.ZERO) > 0 && p.cmp(Rational.ONE) < 0) {
        mixed += 1
        expect(attr(cell.tag, 'data-mixed'), `${c2} ${a1}`).toBe('true')
        expect(attr(cell.tag, 'data-action')).toBe(first)
        expect(cell.text).toContain(fr['mt.br.mixed'])
        expect(cell.text).not.toContain(fr['mt.br.pure'])
        expect(cell.text).toContain(fr['mt.br.nash.cell'].replace('{action}', fr[`action.${first}`]))
        expect(cell.inner).toContain(`data-value="${p.toString()}"`)
      } else {
        pure += 1
        const action = p.isZero() ? other : first
        expect(attr(cell.tag, 'data-mixed'), `${c2} ${a1}`).toBe('false')
        expect(attr(cell.tag, 'data-action')).toBe(action)
        expect(cell.text, `${c2} ${a1}`).not.toContain(fr['mt.br.mixed'])
        expect(cell.text).toContain(fr['mt.br.pure'])
        expect(cell.text).toContain(fr['mt.br.nash.cell'].replace('{action}', fr[`action.${action}`]))
        expect(cell.inner).toContain('data-value="1"')
      }
    }
    // Nash J2 melange en (D, mise) et (V, check) seulement (1/3 chacun) : quatre cellules pures, deux mixtes.
    expect(mixed).toBe(2)
    expect(pure).toBe(4)
  })

  it('une marge non nulle sous 1/1000 se dit « marge sous la precision d\'affichage », sans nombre', async () => {
    vi.resetModules()
    // Preparation fabriquee : (V, mise) de l'oracle et de l'EM a une marge de 1/2000, au lieu des vraies marges.
    const real = oracleStrategy(estimation().trueP1)
    const nearOf = (base: Prepared): Prepared => ({
      ...base,
      situations: base.situations.map((s, i) =>
        i === 0 ? { ...s, actions: ['couche' as const], tie: false, margin: Rational.of(1, 2000), near: true } : s,
      ),
    })
    vi.doMock('../src/state/match.svelte', () => ({
      mt,
      resetMatch,
      prepared: () => ({ key: 'x', em: nearOf(real), naive: real, oracle: nearOf(real), truthReaches: SITUATIONS.map(() => true) }),
    }))
    // `svelte/server` est reimporte avec le composant : une instance de rendu et un composant de generations differentes
    // ne se melangent pas.
    const { render: freshRender } = await import('svelte/server')
    const { setLocale: freshSetLocale } = await import('../src/state/locale.svelte')
    freshSetLocale('fr')
    const { default: Fresh } = await import('../src/ui/BestResponseTable.svelte')
    const out = freshRender(Fresh).body
    vi.doUnmock('../src/state/match.svelte')
    for (const kind of ['em', 'oracle']) {
      const cell = tdOf(out, cellId('V', 'mise', kind))
      expect(cell.text, kind).toContain(fr['mt.br.near'])
      expect(cell.inner).toContain('data-near="true"')
      expect(cell.inner).not.toContain('data-kind="float"')
      expect(cell.inner).not.toContain('data-value="1/2000"')
      expect(cell.text).not.toMatch(/\d/)
    }
    // Les autres lignes gardent leur marge chiffree.
    expect(tdOf(out, cellId('V', 'check', 'em')).inner).toContain('data-kind="float"')
    vi.resetModules()
  })
})

describe('valeur de depart « † » (D-06)', () => {
  it('au defaut, aucune decision ne depend d\'un parametre sans donnee : ni « † » ni note', () => {
    const out = html()
    expect(prepared().naive.usedStart.length).toBeGreaterThan(0)
    expect(out).not.toContain('†')
    expect(out).not.toContain('data-start="true"')
    expect(out).not.toContain(fr['mt.br.start.note'])
  })

  it('J2 ne mise jamais apres un check : phi sans donnee, les decisions qui en dependent portent « † » et la note une seule fois', () => {
    for (const card of ['V', 'D', 'R'] as const) setEstP2Cursor('bet', card, 0)
    const out = html()
    const set = prepared()
    let marked = 0
    for (const kind of ['em', 'naive'] as const) {
      for (const s of set[kind].situations) {
        const cell = tdOf(out, cellId(s.c2, s.a1, kind))
        if (s.dependsOnStart) {
          marked += 1
          expect(attr(cell.tag, 'data-start')).toBe('true')
          expect(cell.text).toContain('†')
          expect(cell.text).toContain(fr['mt.br.start'])
        } else {
          // Une decision qui ne depend pas du parametre sans donnee n'est pas marquee.
          expect(attr(cell.tag, 'data-start')).toBe('false')
          expect(cell.text).not.toContain('†')
          expect(cell.text).not.toContain(fr['mt.br.start'])
        }
      }
    }
    expect(marked).toBeGreaterThan(0)
    // Ces decisions sont celles d'apres un check ; (D, mise) et (R, mise) ne dependent d'aucun phi.
    expect(attr(tdOf(out, cellId('D', 'mise', 'em')).tag, 'data-start')).toBe('false')
    expect(attr(tdOf(out, cellId('V', 'check', 'em')).tag, 'data-start')).toBe('true')
    expect(count(out, 'data-testid="mt-br-start-note"')).toBe(1)
    expect(count(out, fr['mt.br.start.note'])).toBe(1)
    // L'oracle connait la vraie CPD : jamais de valeur de depart.
    for (const { c2, a1 } of SITUATIONS) expect(attr(tdOf(out, cellId(c2, a1, 'oracle')).tag, 'data-start')).toBe('false')
  })
})

describe('situation impossible « ‡ » et repli Nash (D-16)', () => {
  /**
   * Un J1 libre θ_V = 1/12, θ_D = 0 sur 100 donnes : le naif peut rendre (R, mise) impossible (aucune mise de V revelee)
   * alors que la vraie CPD l'atteint. Graine cherchee parmi les 200 premieres.
   */
  function openImpossible(): number {
    setEstProfile('libre')
    setEstJ1Cursor('bet', 'V', 1)
    setEstJ1Cursor('bet', 'D', 0)
    setEstSize(100)
    for (let seed = 0; seed < 200; seed++) {
      setEstSeed(seed)
      const s = prepared().naive.situations.find((x) => x.c2 === 'R' && x.a1 === 'mise')!
      if (s.impossible) return seed
    }
    throw new Error('aucune graine parmi les 200 premieres ne rend (R, mise) impossible pour le naif')
  }

  /** Un J1 libre θ_V = θ_D = 0 : la vraie CPD n'atteint jamais (R, mise) (probabilite exacte nulle). */
  function openUnreachable(): void {
    setEstProfile('libre')
    setEstJ1Cursor('bet', 'V', 0)
    setEstJ1Cursor('bet', 'D', 0)
  }

  it('la cellule porte « ‡ », le texte de repli, l\'action de Nash et sa probabilite en Frac', () => {
    openImpossible()
    const rIndex = SITUATIONS.findIndex((x) => x.c2 === 'R' && x.a1 === 'mise')
    expect(prepared().truthReaches[rIndex]).toBe(true)
    const out = html()
    const cell = tdOf(out, cellId('R', 'mise', 'naive'))
    expect(attr(cell.tag, 'data-fallback')).toBe('true')
    expect(attr(cell.tag, 'data-unreachable')).toBe('false')
    expect(attr(cell.tag, 'data-action')).toBe('')
    expect(attr(cell.tag, 'data-tie')).toBe('false')
    expect(cell.text).toContain('‡')
    expect(cell.text).toContain(fr['mt.br.fallback'])
    expect(cell.text).not.toContain(fr['mt.br.unreachable'])
    expect(cell.text).toContain(fr['mt.br.nash.cell'].replace('{action}', fr['action.suit']))
    expect(cell.inner).toContain(`data-value="${NASH_P2.call.R.toString()}"`)
    // Ce n'est pas une meilleure reponse : ni « indifferent », ni marge.
    expect(cell.text).not.toContain(fr['mt.br.tie'])
    expect(cell.inner).not.toContain('-margin"')
    // Et ce n'est pas la marque « † » (valeur de depart), a moins que la decision en depende aussi.
    if (!prepared().naive.situations.find((x) => x.c2 === 'R' && x.a1 === 'mise')!.dependsOnStart) {
      expect(cell.text).not.toContain('†')
    }
    // L'oracle connait la vraie CPD : la situation est possible pour lui.
    expect(attr(tdOf(out, cellId('R', 'mise', 'oracle')).tag, 'data-fallback')).toBe('false')
    expect(count(out, 'data-testid="mt-br-fallback-note"')).toBe(1)
    expect(count(out, fr['mt.br.fallback.note'])).toBe(1)
    expect(out).not.toContain('data-testid="mt-br-unreachable-note"')
    expect(out).not.toContain('NaN')
  })

  it('WR-02 : θ_V = θ_D = 0, la vraie CPD n\'atteint jamais (R, mise) : chaque « ‡ » le dit, oracle compris, et la note de repli n\'apparait pas', () => {
    openUnreachable()
    const rIndex = SITUATIONS.findIndex((x) => x.c2 === 'R' && x.a1 === 'mise')
    expect(prepared().truthReaches).toEqual(SITUATIONS.map((_, i) => i !== rIndex))
    const out = html()
    const oracle = tdOf(out, cellId('R', 'mise', 'oracle'))
    expect(attr(oracle.tag, 'data-fallback')).toBe('true')
    expect(attr(oracle.tag, 'data-unreachable')).toBe('true')
    expect(oracle.text).toContain('‡')
    expect(oracle.text).toContain(fr['mt.br.unreachable'])
    expect(oracle.text).not.toContain(fr['mt.br.fallback'])
    for (const kind of ['em', 'naive'] as const) {
      const s = prepared()[kind].situations[rIndex]!
      const cell = tdOf(out, cellId('R', 'mise', kind))
      if (!s.impossible) continue
      expect(cell.text, kind).toContain(fr['mt.br.unreachable'])
      expect(cell.text, kind).not.toContain(fr['mt.br.fallback'])
    }
    // Aucune autre situation n'est impossible pour aucune colonne : la note « la vraie CPD peut l'atteindre » serait fausse.
    expect(out).not.toContain('data-testid="mt-br-fallback-note"')
    expect(out).not.toContain(fr['mt.br.fallback.note'])
    expect(count(out, 'data-testid="mt-br-unreachable-note"')).toBe(1)
    expect(count(out, fr['mt.br.unreachable.note'])).toBe(1)
    expect(out).not.toContain('NaN')
  })

  it('WR-02 : en anglais, le texte de la situation jamais atteinte est traduit', () => {
    openUnreachable()
    setLocale('en')
    const out = html()
    expect(tdOf(out, cellId('R', 'mise', 'oracle')).text).toContain(en['mt.br.unreachable'])
    expect(out).toContain(en['mt.br.unreachable.note'])
  })

  it('une situation possible n\'est pas marquee, et sans repli la note n\'apparait pas', () => {
    const out = html()
    expect(out).not.toContain('‡')
    expect(out).not.toContain(fr['mt.br.fallback.note'])
    expect(out).not.toContain('data-fallback="true"')
  })
})

describe('recalcul, memoisation et separation du calculateur (D-03)', () => {
  it('prepared() est memoise par la cle de situation et recalcule des qu\'un reglage change', () => {
    const a = prepared()
    expect(prepared()).toBe(a)
    expect(a.key).toBe(prepared().key)
    setEstSeed(est.seed + 1)
    const b = prepared()
    expect(b).not.toBe(a)
    expect(b.key).not.toBe(a.key)
    expect(prepared()).toBe(b)
  })

  it('les decisions suivent un reglage de l\'estimation : le bluffeur rend (V, check) indifferent pour l\'oracle', () => {
    expect(prepared().oracle.situations.find((s) => s.c2 === 'V' && s.a1 === 'check')!.tie).toBe(false)
    setEstProfile('bluffeur')
    expect(prepared().oracle.situations.find((s) => s.c2 === 'V' && s.a1 === 'check')!.tie).toBe(true)
    expect(tdOf(html(), cellId('V', 'check', 'oracle')).tag).toContain('data-tie="true"')
  })

  it('le module ecrit ni ne lit le scenario du calculateur, et ne modifie pas l\'estimation', () => {
    const scenarioBefore = JSON.stringify(scenario)
    const estBefore = JSON.stringify(est)
    html()
    setLocale('en')
    html()
    expect(JSON.stringify(scenario)).toBe(scenarioBefore)
    expect(JSON.stringify(est)).toBe(estBefore)
  })

  it('resetMatch remet l\'etat du match a l\'ouverture', () => {
    mt.size = 3000
    mt.deal = 12
    mt.open = 4
    mt.page = 3
    resetMatch()
    expect(mt).toEqual({ size: 1000, deal: 1000, open: null, page: 1 })
  })
})

describe('langue : aucune valeur ne change', () => {
  it('data-action et data-value restent identiques en anglais, les textes sont traduits', () => {
    const frOut = html()
    setLocale('en')
    const enOut = html()
    expect(enOut).toContain(en['mt.title'])
    expect(enOut).not.toContain(fr['mt.title'])
    expect(enOut).toContain(en['mt.br.mixed'])
    expect(tdOf(enOut, cellId('D', 'mise', 'oracle')).text).toContain(en['mt.br.tie'])
    for (const { c2, a1 } of SITUATIONS) {
      for (const kind of KINDS) {
        const before = tdOf(frOut, cellId(c2, a1, kind))
        const after = tdOf(enOut, cellId(c2, a1, kind))
        expect(attr(after.tag, 'data-action'), `${c2} ${a1} ${kind}`).toBe(attr(before.tag, 'data-action'))
        expect(attr(after.tag, 'data-tie')).toBe(attr(before.tag, 'data-tie'))
        const values = (inner: string): string[] => [...inner.matchAll(/data-value="([^"]*)"/g)].map((m) => m[1]!)
        expect(values(after.inner)).toEqual(values(before.inner))
      }
    }
    expect(enOut).not.toContain('NaN')
  })
})
