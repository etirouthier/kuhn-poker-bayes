import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { PARAM_IDS, PRIORS, PRIOR_IDS, priorMean, priorStrength } from '../src/core/posterior/priors'
import { fr } from '../src/i18n/fr'
import { en } from '../src/i18n/en'
import { DEFAULT_SEED } from '../src/core/rng'
import { live, lockLive, resetLive, setLivePrior, setLiveSeed, unlockLive } from '../src/state/live.svelte'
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

describe('graine du J1 cache : instance lv de SeedField (LIVE-01, WEB-05)', () => {
  it('rend lv-seed (texte, numerique, graine par defaut), son aide, lv-seed-new « Nouveau J1 » et aucune erreur', () => {
    const out = html()
    const tag = tagOf(out, 'lv-seed')
    expect(tag).toContain('type="text"')
    expect(tag).toContain('inputmode="numeric"')
    expect(tag).toContain('autocomplete="off"')
    expect(tag).toContain('spellcheck="false"')
    expect(tag).toContain(`value="${DEFAULT_SEED}"`)
    expect(tag).toContain('id="lv-seed"')
    expect(tag).toContain('aria-invalid="false"')
    expect(tag).toContain('aria-describedby="lv-seed-hint"')
    expect(attr(tag, 'aria-disabled')).toBeNull()
    expect(out).toContain('id="lv-seed-hint"')
    expect(out).toContain(fr['live.seed.hint'])
    expect(out).toContain(fr['live.seed.new'])
    expect(tagOf(out, 'lv-seed-new')).toContain('<button')
    expect(out).not.toContain('lv-seed-error')
    expect(out).toContain('for="lv-seed"')
  })

  it('le champ affiche la graine active du module et pas celle du module 2', () => {
    setLiveSeed(777)
    const tag = tagOf(html(), 'lv-seed')
    expect(tag).toContain('value="777"')
  })

  it('aucun fichier de web/src/core ne tire le hasard du navigateur (crypto.)', () => {
    const core = fileURLToPath(new URL('../src/core', import.meta.url))
    const files: string[] = []
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = `${dir}/${entry.name}`
        if (entry.isDirectory()) walk(path)
        else if (entry.name.endsWith('.ts')) files.push(path)
      }
    }
    walk(core)
    expect(files.length).toBeGreaterThan(0)
    const needle = 'crypto' + '.'
    expect(files.filter((f) => readFileSync(f, 'utf8').includes(needle))).toEqual([])
  })

  it('SeedField ne tire la graine qu\'une fois, dans le gestionnaire de clic, et ne lit aucun store de module', () => {
    const source = readFileSync(fileURLToPath(new URL('../src/ui/SeedField.svelte', import.meta.url)), 'utf8')
    const script = source.slice(0, source.indexOf('</script>')).replace(/\/\*[\s\S]*?\*\//g, '')
    expect(script.match(/getRandomValues/g)?.length).toBe(1)
    const draw = /function draw\(\)[\s\S]*?\n  }\n/.exec(script)
    expect(draw).not.toBeNull()
    expect(draw![0]).toContain('getRandomValues')
    expect(script).not.toMatch(/setEstSeed|announceEst|state\/estimation/)
  })
})

describe('partie verrouillee : reglages figes (D-19, T-04-20)', () => {
  it('deverrouille : rien n\'est desactive et le message de verrou est absent', () => {
    const out = html()
    for (const id of PRIOR_IDS) expect(attr(tagOf(out, `lv-prior-${id}`), 'aria-disabled')).toBeNull()
    expect(attr(tagOf(out, 'lv-seed'), 'aria-disabled')).toBeNull()
    expect(attr(tagOf(out, 'lv-seed-new'), 'aria-disabled')).toBeNull()
    expect(out).not.toContain('data-testid="lv-setup-locked"')
  })

  it('verrouille : les trois pastilles, le champ et « Nouveau J1 » ont aria-disabled, live.locked est rendu avec son icone', () => {
    lockLive()
    const out = html()
    for (const id of PRIOR_IDS) expect(attr(tagOf(out, `lv-prior-${id}`), 'aria-disabled'), id).toBe('true')
    expect(attr(tagOf(out, 'lv-seed'), 'aria-disabled')).toBe('true')
    expect(attr(tagOf(out, 'lv-seed-new'), 'aria-disabled')).toBe('true')
    const note = /<p[^>]*data-testid="lv-setup-locked"[^>]*>[\s\S]*?<\/p>/.exec(out)
    expect(note).not.toBeNull()
    expect(note![0]).toContain(fr['live.locked'])
    expect(note![0]).toContain('<svg')
    expect(note![0]).toContain('aria-hidden="true"')
    unlockLive()
    expect(html()).not.toContain('data-testid="lv-setup-locked"')
  })

  it('verrouille : les setters refusent et rien ne change (prior, graine)', () => {
    lockLive()
    expect(setLivePrior('wrong')).toBe(false)
    expect(setLiveSeed(5)).toBe(false)
    expect(live.prior).toBe('spec')
    expect(live.seed).toBe(DEFAULT_SEED)
    const out = html()
    expect(tagOf(out, 'lv-prior-spec')).toContain('checked')
    expect(tagOf(out, 'lv-seed')).toContain(`value="${DEFAULT_SEED}"`)
  })
})
