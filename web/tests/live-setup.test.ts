import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { PARAM_IDS, PRIORS, PRIOR_IDS, priorMean, priorStrength } from '../src/core/posterior/priors'
import { fr } from '../src/i18n/fr'
import { en } from '../src/i18n/en'
import { live, resetLive, setLivePrior } from '../src/state/live.svelte'
import { setLocale } from '../src/state/locale.svelte'
import Live from '../src/ui/Live.svelte'

// Rendu serveur de la sous-section #live-reglages (module 3) : choix du prior parmi trois, table des lois a priori lue du
// moteur. Le module lit son propre store ; aucun nombre de prior n'est ecrit dans un texte (D-17).

const html = (): string => render(Live).body

beforeEach(() => {
  resetLive()
  setLocale('fr')
})
afterEach(() => {
  resetLive()
  setLocale('fr')
})

/** Premiere balise ouvrante portant ce data-testid. */
function tagOf(markup: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  return found[0]
}

const attr = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null

/** Balisage de la table des lois a priori. */
function priorTable(markup: string): string {
  const start = markup.indexOf('data-testid="lv-prior-table"')
  const open = markup.lastIndexOf('<table', start)
  return markup.slice(open, markup.indexOf('</table>', start) + '</table>'.length)
}

/** Texte de la cellule portant ce data-testid. */
function tagCell(markup: string, testid: string): string {
  const found = new RegExp(`<td[^>]*data-testid="${testid}"[^>]*>([^<]*)</td>`).exec(markup)
  if (found === null) throw new Error(`cellule ${testid} absente du rendu`)
  return found[1]!
}

const beta = (a: number, b: number, d: typeof fr | typeof en = fr): string =>
  d['live.beta'].replace('{a}', String(a)).replace('{b}', String(b))

describe('#live-reglages : trois priors en pastilles radio (LIVE-02, D-02)', () => {
  it('rend la sous-section, son titre, son introduction et le lien de navigation interne', () => {
    const out = html()
    expect(out).toContain('id="live-reglages"')
    expect(out).toContain('href="#live-reglages"')
    expect(out).toContain(fr['live.setup.title'])
    expect(out).toContain(fr['live.truth.lead'])
    expect(out).toContain(fr['live.nav.setup'])
  })

  it('propose exactement trois pastilles, dans l\'ordre spec, flat, wrong, spec cochee par defaut', () => {
    const out = html()
    expect(PRIOR_IDS).toEqual(['spec', 'flat', 'wrong'])
    const radios = [...out.matchAll(/<input[^>]*data-testid="lv-prior-(spec|flat|wrong)"[^>]*>/g)]
    expect(radios.map((m) => m[1])).toEqual(['spec', 'flat', 'wrong'])
    for (const m of radios) {
      expect(m[0]).toContain('type="radio"')
      expect(m[0]).toContain('name="lv-prior"')
      if (m[1] === 'spec') expect(m[0]).toContain('checked')
      else expect(m[0]).not.toContain('checked')
    }
    expect(out).toContain(fr['live.prior.group'])
    expect(out).toContain(fr['live.prior.spec'])
    expect(out).toContain(fr['live.prior.flat'])
    expect(out).toContain(fr['live.prior.wrong'])
  })

  it('montre la phrase du prior coche, et pour « Uniforme » la Beta lue du moteur', () => {
    expect(html()).toContain(fr['live.prior.spec.why'])
    setLivePrior('flat')
    const { a, b } = PRIORS.flat.theta_V
    const flat = fr['live.prior.flat.why'].replace('{a}', String(a)).replace('{b}', String(b))
    expect(html()).toContain(flat)
    expect(flat).not.toContain('{')
    setLivePrior('wrong')
    expect(html()).toContain(fr['live.prior.wrong.why'])
  })

  it('n\'offre aucun prior libre : ni curseur ni champ de saisie dans PriorPicker', () => {
    const source = readFileSync(fileURLToPath(new URL('../src/ui/PriorPicker.svelte', import.meta.url)), 'utf8')
    const markup = source.slice(source.indexOf('</script>'), source.indexOf('<style>'))
    expect(markup).not.toMatch(/type="range"/)
    expect(markup).not.toMatch(/type="(text|number)"/)
    expect(markup).not.toMatch(/<input(?![^>]*type="radio")/)
    expect(markup.toLowerCase()).not.toContain('curseur')
    const out = html()
    const priorSection = out.slice(out.indexOf('id="live-reglages"'), out.indexOf('id="live-observation"'))
    expect(priorSection).not.toContain('type="range"')
  })
})

describe('table des lois a priori : lue du moteur (D-17)', () => {
  it('au defaut (spec) : six lignes, Beta(a, b) entiers, moyenne exacte et force a + b du moteur', () => {
    const out = html()
    const table = priorTable(out)
    expect(table).toContain(fr['live.prior.table.caption'])
    for (const id of PARAM_IDS) {
      const { a, b } = PRIORS.spec[id]
      const law = tagOf(out, `lv-prior-law-${id}`)
      expect(attr(law, 'data-a')).toBe(String(a))
      expect(attr(law, 'data-b')).toBe(String(b))
      expect(table).toContain(beta(a, b))
      const mean = tagOf(out, `lv-prior-law-${id}-mean`)
      expect(attr(mean, 'data-kind')).toBe('exact')
      expect(attr(mean, 'data-value')).toBe(priorMean('spec', id).toString())
      expect(tagCell(table, `lv-prior-law-${id}-strength`)).toBe(String(priorStrength('spec', id)))
    }
    expect(table).toContain(fr['est.kind.exact'])
    expect(out).toContain(fr['live.prior.note'])
  })

  it('apres setLivePrior(\'wrong\') : Beta(1, 19) pour theta_V et moyenne a priori 1/20, force 20', () => {
    expect(setLivePrior('wrong')).toBe(true)
    expect(live.prior).toBe('wrong')
    const out = html()
    expect(priorTable(out)).toContain(fr['live.beta'].replace('{a}', '1').replace('{b}', '19'))
    expect(attr(tagOf(out, 'lv-prior-law-theta_V-mean'), 'data-value')).toBe('1/20')
    expect(attr(tagOf(out, 'lv-prior-law-theta_R-mean'), 'data-value')).toBe('19/20')
    expect(tagOf(out, 'lv-prior-wrong')).toContain('checked')
    expect(tagOf(out, 'lv-prior-spec')).not.toContain('checked')
    expect(tagCell(priorTable(out), 'lv-prior-law-theta_V-strength')).toBe('20')
  })

  it('en anglais, la meme table lit la Beta du dictionnaire anglais', () => {
    setLocale('en')
    setLivePrior('wrong')
    const out = html()
    expect(priorTable(out)).toContain(beta(19, 1, en))
    expect(out).toContain(en['live.prior.group'])
  })

  it('aucune valeur de prior n\'est ecrite dans un texte du dictionnaire des priors', () => {
    const texts = ['live.prior.spec.why', 'live.prior.wrong.why', 'live.prior.note', 'live.truth.lead'] as const
    for (const key of texts) {
      // « J1 » et « P1 » nomment le joueur : aucun autre chiffre (aucun a, b ni force) n'est ecrit.
      for (const d of [fr, en]) expect(d[key].replace(/[JP]1/g, ''), key).not.toMatch(/\d/)
    }
  })
})
