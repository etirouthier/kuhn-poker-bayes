import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { MATCH_SIZES, STRATEGY_IDS } from '../src/core/match/script'
import type { Summary } from '../src/core/match/stats'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { Rational } from '../src/core/num/rational'
import { est, estimation, resetEstimation, setEstProfile, setEstSeed, setEstSize } from '../src/state/estimation.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { matchKey, matchResult, mt, resetMatch, setMatchSize } from '../src/state/match.svelte'
import CiCell from '../src/ui/CiCell.svelte'
import Match from '../src/ui/Match.svelte'
import MatchTable from '../src/ui/MatchTable.svelte'

// Match des quatre J2 (EST-08) : le store (flux du match, esperances exactes, ecart apparie, valeur focale) et son rendu
// (quatre lignes dans l'ordre, exact separe des flottants, IC degenere dit par le texte, jamais NaN).

const html = (): string => render(MatchTable).body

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

describe('matchResult() : le match joue (EST-08, D-01, D-09)', () => {
  it('au defaut, quatre J2 : l\'oracle bat Nash et le prepare naif fait moins bien que le prepare EM (D-01)', () => {
    const r = matchResult()
    expect(STRATEGY_IDS).toEqual(['em', 'naive', 'nash', 'oracle'])
    for (const id of STRATEGY_IDS) {
      expect(r.play.gains[id]).toHaveLength(mt.size)
      expect(r.summaries[id].n).toBe(mt.size)
    }
    expect(r.exact.oracle.cmp(r.exact.nash)).toBe(1)
    expect(r.exact.naive.cmp(r.exact.em)).toBe(-1)
    expect(r.nothing).toBe(false)
    expect(r.focal.eq(r.exact.em.sub(r.exact.nash))).toBe(true)
  })

  it('l\'ecart apparie de chaque J2 a Nash est la moyenne des differences de gains, donne par donne', () => {
    const r = matchResult()
    for (const id of ['em', 'naive', 'oracle'] as const) {
      const diffMean = r.summaries[id].mean! - r.summaries.nash.mean!
      expect(r.gaps[id].mean!).toBeCloseTo(diffMean, 12)
      expect(r.gaps[id].n).toBe(mt.size)
    }
  })

  it('est memoise par la cle de situation et la taille : deux lectures renvoient le meme objet', () => {
    const a = matchResult()
    expect(matchResult()).toBe(a)
    setMatchSize(300)
    const b = matchResult()
    expect(b).not.toBe(a)
    expect(b.key).toBe(matchKey())
    expect(matchResult()).toBe(b)
    setEstSeed(est.seed + 1)
    expect(matchResult()).not.toBe(b)
  })

  it('changer la taille du match ne change ni l\'historique, ni l\'estimation ; le match de 100 donnes est le debut de celui de 1 000 (D-09, D-13)', () => {
    const before = estimation()
    setMatchSize(100)
    const short = matchResult()
    expect(estimation()).toBe(before)
    setMatchSize(1000)
    const long = matchResult()
    expect(estimation()).toBe(before)
    for (const id of STRATEGY_IDS) {
      expect(Array.from(long.play.gains[id].subarray(0, 100)), id).toEqual(Array.from(short.play.gains[id]))
    }
    // Les esperances exactes ne dependent pas de la taille.
    for (const id of STRATEGY_IDS) expect(long.exact[id].eq(short.exact[id])).toBe(true)
  })

  it('J1 a Nash : rien a exploiter, l\'oracle ne depasse pas Nash (egalite exacte), et le rendu le dit', () => {
    setEstProfile('nash')
    const r = matchResult()
    expect(r.nothing).toBe(true)
    expect(r.exact.oracle.eq(r.exact.nash)).toBe(true)
    const out = html()
    expect(out).toContain(fr['mt.nothing'])
    expect(out).toContain('data-nothing="true"')
    expect(out).not.toContain('NaN')
  })

  it('IN-05 : rien a exploiter mais une perte (focale < 0) : la perte garde le style de la valeur focale, pas le petit', () => {
    setEstProfile('nash')
    setEstSize(100)
    let found = false
    for (let seed = 0; seed < 200 && !found; seed++) {
      setEstSeed(seed)
      found = matchResult().nothing && !matchResult().focal.isZero()
    }
    expect(found, 'une graine ou la preparation EM perd contre un J1 Nash').toBe(true)
    const r = matchResult()
    expect(r.focal.cmp(Rational.ZERO)).toBe(-1)
    const out = html()
    expect(out).toContain(fr['mt.nothing'])
    expect(out).toContain('data-testid="mt-focal-neg"')
    const value = /<p class="([^"]*)" data-testid="mt-focal-value"/.exec(out)
    expect(value).not.toBeNull()
    expect(value![1]!.split(/\s+/)).toContain('focal-value')
    expect(value![1]!.split(/\s+/)).not.toContain('focal-small')
  })

  it('IN-05 : rien a exploiter et focale nulle : la valeur reste dans le petit style', () => {
    setEstProfile('nash')
    const r = matchResult()
    expect(r.nothing).toBe(true)
    expect(r.focal.isZero()).toBe(true)
    const value = /<p class="([^"]*)" data-testid="mt-focal-value"/.exec(html())
    expect(value![1]!.split(/\s+/)).toContain('focal-small')
  })

  it('profil bluffeur : l\'esperance exacte de l\'oracle est 1/6 et celle de Nash 1/18 (calculator.json)', () => {
    setEstProfile('bluffeur')
    const r = matchResult()
    expect(r.exact.oracle.toString()).toBe('1/6')
    expect(r.exact.nash.toString()).toBe('1/18')
  })

  it('au defaut, la valeur focale est affichee en grand, sans « rien a exploiter »', () => {
    const out = html()
    expect(out).toContain('data-testid="mt-focal"')
    expect(out).toContain(fr['mt.focal.title'])
    expect(out).toContain(`data-value="${matchResult().focal.toString()}"`)
    expect(out).not.toContain(fr['mt.nothing'])
    expect(out).toContain('data-nothing="false"')
  })

  it('setMatchSize hors de MATCH_SIZES leve une RangeError et laisse la taille', () => {
    expect(() => setMatchSize(999)).toThrow(RangeError)
    expect(mt.size).toBe(1000)
    for (const n of MATCH_SIZES) {
      setMatchSize(n)
      expect(mt.size).toBe(n)
    }
  })
})

describe('MatchTable : rendu', () => {
  it('rend les pastilles de taille (1 000 cochee), la table et les quatre lignes dans l\'ordre EM, naif, Nash, oracle', () => {
    const out = html()
    expect(out).toContain('id="match-partie"')
    expect(out).toContain(fr['mt.play.title'])
    expect(out).toContain(fr['mt.table.caption'])
    for (const n of MATCH_SIZES) expect(out).toContain(`data-testid="mt-size-${n}"`)
    const checked = (n: number): boolean => new RegExp(`<input[^>]*data-testid="mt-size-${n}"[^>]*>`).exec(out)![0].includes('checked')
    expect(checked(1000)).toBe(true)
    expect(checked(100)).toBe(false)
    const positions = STRATEGY_IDS.map((id) => out.indexOf(`data-testid="mt-row-${id}"`))
    expect(positions.every((p) => p > -1)).toBe(true)
    expect([...positions].sort((a, b) => a - b)).toEqual(positions)
  })

  it('les cellules exactes sont des fractions (data-kind exact), les moyennes et ecarts des flottants', () => {
    const out = html()
    const r = matchResult()
    for (const id of STRATEGY_IDS) {
      expect(out).toMatch(new RegExp(`data-testid="mt-exact-${id}"[^>]*data-kind="exact"|data-kind="exact"[^>]*data-testid="mt-exact-${id}"`))
      expect(out).toContain(`data-value="${r.exact[id].toString()}"`)
      expect(out).toMatch(new RegExp(`data-kind="float"[^>]*data-testid="mt-mean-${id}"|data-testid="mt-mean-${id}"[^>]*data-kind="float"`))
    }
    for (const id of ['em', 'naive', 'oracle']) {
      expect(out).toContain(`data-testid="mt-gap-${id}"`)
      expect(out).toContain(`data-testid="mt-ci-${id}"`)
      expect(out).toContain(`data-testid="mt-gapci-${id}"`)
    }
    // Nash est la reference : texte, pas d'ecart ni d'IC d'ecart.
    expect(out).toContain('data-testid="mt-gap-nash"')
    expect(out).not.toContain('data-testid="mt-gapci-nash"')
  })

  it('porte les badges exact et flottant et les trois notes (methode de l\'IC nommee)', () => {
    const out = html()
    expect(out).toContain(fr['est.kind.exact'])
    expect(out).toContain(fr['est.kind.float'])
    expect(out).toContain(fr['mt.exact.note'])
    expect(out).toContain(fr['mt.ci.note'])
    expect(out).toContain(fr['est.kind.float.note'])
    expect(fr['mt.ci.note']).toContain('approximation normale')
  })

  it('n\'a ni NaN, ni intervalle [x ; x], et ne colore aucun gain', () => {
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      for (const profile of ['trop_prudent', 'bluffeur', 'nash'] as const) {
        setEstProfile(profile)
        const out = html()
        expect(out, `${lang} ${profile}`).not.toContain('NaN')
        for (const m of out.matchAll(/data-lo="([^"]*)"[^>]*data-hi="([^"]*)"/g)) expect(m[1]).not.toBe(m[2])
      }
    }
    const out = html()
    expect(out).not.toMatch(/style="[^"]*(color|background)/)
  })

  it('la langue traduit les textes sans changer aucune valeur', () => {
    const values = (out: string): string[] => [...out.matchAll(/data-value="([^"]*)"/g)].map((m) => m[1]!)
    const frOut = html()
    setLocale('en')
    const enOut = html()
    expect(enOut).toContain(en['mt.play.title'])
    expect(enOut).not.toContain(fr['mt.play.title'])
    expect(values(enOut)).toEqual(values(frOut))
  })

  it('la section #match contient le match et un lien interne vers #match-partie', () => {
    const out = render(Match).body
    expect(out).toContain('id="match-partie"')
    expect(out).toContain('href="#match-partie"')
    expect(out.indexOf('id="match-reponse"')).toBeLessThan(out.indexOf('id="match-partie"'))
  })
})

describe('CiCell : un IC, un IC degenere, ou rien (D-17)', () => {
  // Sans les marqueurs d'hydratation du rendu serveur (« <!--[--> »), qui contiennent eux-memes un crochet.
  const cell = (summary: Summary): string => render(CiCell, { props: { summary, testid: 'x' } }).body.replace(/<!--.*?-->/g, '')

  it('un IC est un intervalle flottant « ≈ [a ; b] »', () => {
    const out = cell({ n: 100, mean: 0.5, sd: 1, ci: { lo: 0.304, hi: 0.696 }, degenerate: false })
    expect(out).toContain('data-kind="float"')
    expect(out).toContain('data-lo="0.304"')
    expect(out).toContain('data-hi="0.696"')
    expect(out).toContain('[')
  })

  it('un IC degenere se dit par le texte, jamais par un intervalle [x ; x]', () => {
    const out = cell({ n: 3, mean: 1, sd: 0, ci: null, degenerate: true })
    expect(out).toContain(fr['mt.ci.degenerate'])
    expect(out).toContain('data-kind="degenerate"')
    expect(out).not.toContain('[')
    expect(out).not.toContain('NaN')
  })

  it('en anglais, le texte degenere est traduit', () => {
    setLocale('en')
    expect(cell({ n: 3, mean: 1, sd: 0, ci: null, degenerate: true })).toContain(en['mt.ci.degenerate'])
  })

  it('moins de deux donnes : aucun nombre, seulement le texte masque « sans objet »', () => {
    const out = cell({ n: 1, mean: 1, sd: null, ci: null, degenerate: false })
    expect(out).toContain('data-kind="none"')
    expect(out).toContain(fr['est.hist.na'])
    expect(out).not.toMatch(/data-lo|data-hi|≈|\[/)
    expect(out).not.toContain('NaN')
  })
})
