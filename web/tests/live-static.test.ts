import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'

// Gardes statiques du module 3 (plan 04-15, WEB-08, UI-SPEC « Mouvement » et « Clavier et lecteurs d'ecran ») : les composants
// du module n'ont aucun `tabindex` positif, aucune boite modale, aucune animation (hors la lecture de l'etape 1, qui est une
// suite de minuteries et non une animation CSS), chaque table est dans une region defilante focalisable et chaque graphique
// a `role="img"`. La mesure reelle (ordre de tabulation, mouvement reduit, 390 px) est celle des specs e2e live-a11y et mobile.
// Chaque motif interdit est construit par concatenation pour que ce fichier ne contienne pas ce qu'il cherche.
const UI = fileURLToPath(new URL('../src/ui', import.meta.url))

/** Les composants du module : ceux qui lisent un store du module, et les composants de presentation qu'ils composent. */
const STORE_IMPORT = /from\s+'\.\.\/state\/live(?:play)?(?:\.svelte)?'/
const PRESENTATION = ['ActionIntervals.svelte', 'ActionValueCard.svelte', 'ObservedHandCard.svelte']
/** Composants de graphique : ni transition ni animation CSS, meme de 120 ms (aucune densite, bande ou courbe ne s'anime). */
const CHARTS = ['PosteriorDensity.svelte', 'PosteriorBand.svelte', 'LiveGainCurve.svelte', 'ActionIntervals.svelte']

type Source = { name: string; markup: string; style: string }

function split(name: string, text: string): Source {
  const cut = text.indexOf('<style>')
  const markup = (cut === -1 ? text : text.slice(0, cut)).replace(/<!--[\s\S]*?-->/g, '')
  return { name, markup, style: cut === -1 ? '' : text.slice(cut) }
}

function moduleSources(): Source[] {
  const out: Source[] = []
  for (const entry of readdirSync(UI)) {
    if (!entry.endsWith('.svelte')) continue
    const text = readFileSync(join(UI, entry), 'utf8')
    if (STORE_IMPORT.test(text) || PRESENTATION.includes(entry)) out.push(split(entry, text))
  }
  return out
}

const RULES = {
  tabindexPositif: 'tabindex positif',
  modale: 'boite modale',
  animation: 'directive ou module d\'animation',
  keyframes: 'image cle ou propriete d\'animation CSS',
  transitionGraphique: 'transition CSS dans un graphique',
  tableHorsRegion: 'table hors region defilante focalisable',
  svgSansRole: 'graphique sans role img',
} as const

/** Les regles violees par un composant (noms de RULES), sans doublon. */
function violations(source: Source, chart: boolean): string[] {
  const hits = new Set<string>()
  const { markup, style } = source
  // Un `tabindex` dont la valeur est un entier strictement positif, ecrit en attribut (`tabindex="2"`, `tabindex={3}`).
  if (/tabindex\s*=\s*["{]\s*[1-9]\d*/i.test(markup)) hits.add(RULES.tabindexPositif)
  if (/<dialog\b/.test(markup) || /role\s*=\s*["']dialog["']/.test(markup) || /aria-modal/.test(markup)) hits.add(RULES.modale)
  // Directives Svelte (`transition:fade`, `in:`, `out:`, `animate:`) et modules d'animation de Svelte.
  const directive = new RegExp(`\\s(?:${['transi' + 'tion', 'i' + 'n', 'ou' + 't', 'ani' + 'mate'].join('|')}):[A-Za-z]`)
  const modules = new RegExp(['twee' + 'ned', 'spr' + 'ing', 'svelte/' + 'transition', 'svelte/' + 'animate'].join('|'))
  if (directive.test(markup) || modules.test(markup)) hits.add(RULES.animation)
  if (new RegExp('@key' + 'frames').test(style) || new RegExp('\\bani' + 'mation(?:-name)?\\s*:').test(style)) hits.add(RULES.keyframes)
  if (chart && new RegExp('\\btran' + 'sition(?:-[a-z]+)?\\s*:').test(style)) hits.add(RULES.transitionGraphique)
  // Chaque <table> est dans le <div> qui la precede immediatement : une region defilante focalisable.
  for (const match of markup.matchAll(/<table\b/g)) {
    const before = markup.slice(0, match.index)
    const divs = [...before.matchAll(/<div\b(?:[^>]|=>)*>/g)]
    const last = divs.at(-1)?.[0] ?? ''
    if (!/role\s*=\s*"region"/.test(last) || !/tabindex\s*=\s*"0"/.test(last)) hits.add(RULES.tableHorsRegion)
  }
  // Chaque <svg> est un graphique (`role="img"`) ou une icone decorative (`aria-hidden="true"`).
  for (const match of markup.matchAll(/<svg\b(?:[^>]|=>)*>/g)) {
    if (!/role\s*=\s*"img"/.test(match[0]) && !/aria-hidden\s*=\s*"true"/.test(match[0])) hits.add(RULES.svgSansRole)
  }
  return [...hits]
}

describe('module 3 : gardes statiques (tabindex, boite modale, animation, regions de table, graphiques)', () => {
  const all = moduleSources()

  it('les sources du module se lisent (le test ne passe pas a vide)', () => {
    const names = all.map((s) => s.name)
    expect(all.length).toBeGreaterThanOrEqual(15)
    for (const needed of ['Live.svelte', 'LivePlay.svelte', 'LiveHand.svelte', 'PosteriorTable.svelte', 'ActionIntervals.svelte', 'PosteriorDensity.svelte']) {
      expect(names, needed).toContain(needed)
    }
    for (const chart of CHARTS) expect(names, chart).toContain(chart)
  })

  it('aucun composant du module ne viole une regle', () => {
    const found: string[] = []
    for (const s of all) for (const rule of violations(s, CHARTS.includes(s.name))) found.push(`${s.name} : ${rule}`)
    expect(found).toEqual([])
  })

  it('les tables du module sont bien reconnues : au moins quatre composants en portent une, tous dans une region', () => {
    const withTable = all.filter((s) => /<table\b/.test(s.markup))
    expect(withTable.length).toBeGreaterThanOrEqual(4)
    for (const s of withTable) expect(s.markup, s.name).toMatch(/role="region"[^>]*tabindex="0"|tabindex="0"[^>]*role="region"/)
  })

  it('les graphiques du module sont reconnus : chaque composant de graphique porte au moins un role img', () => {
    for (const name of CHARTS) {
      const s = all.find((source) => source.name === name)!
      expect(s.markup, name).toMatch(/role="img"/)
    }
  })
})

describe('module 3 : le detecteur detecte chaque regle (test negatif sur des fichiers temporaires)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'live-static-'))
  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  /** Ecrit le composant fautif dans un fichier temporaire, le relit et rend les regles violees. */
  function check(name: string, body: string, style = '', chart = false): string[] {
    const file = join(dir, name)
    writeFileSync(file, `${body}\n${style === '' ? '' : `<style>\n${style}\n</style>\n`}`)
    return violations(split(name, readFileSync(file, 'utf8')), chart)
  }

  it('un tabindex positif', () => {
    expect(check('a.svelte', '<div tabindex="2">x</div>')).toContain(RULES.tabindexPositif)
    expect(check('b.svelte', '<div tabindex={3}>x</div>')).toContain(RULES.tabindexPositif)
    // 0 et -1 sont permis : region defilante et cible de focus programmatique.
    expect(check('c.svelte', '<div tabindex="0">x</div><div tabindex="-1">y</div>')).toEqual([])
  })

  it('une boite modale', () => {
    expect(check('d.svelte', '<dialog open>x</dialog>')).toContain(RULES.modale)
    expect(check('e.svelte', '<div role="dialog">x</div>')).toContain(RULES.modale)
    expect(check('f.svelte', '<div aria-modal="true">x</div>')).toContain(RULES.modale)
  })

  it('une directive ou un module d\'animation', () => {
    for (const directive of ['transi' + 'tion:fade', 'i' + 'n:fly', 'ou' + 't:fade', 'ani' + 'mate:flip']) {
      expect(check('g.svelte', `<div ${directive}>x</div>`), directive).toContain(RULES.animation)
    }
    expect(check('h.svelte', `<script>import { twee${'ned'} } from 'svelte/motion'</script>`)).toContain(RULES.animation)
    expect(check('i.svelte', `<script>import { spr${'ing'} } from 'svelte/motion'</script>`)).toContain(RULES.animation)
  })

  it('une image cle ou une propriete d\'animation CSS', () => {
    expect(check('j.svelte', '<p>x</p>', `@key${'frames'} pulse { from { opacity: 0 } }`)).toContain(RULES.keyframes)
    expect(check('k.svelte', '<p>x</p>', `.a { ani${'mation'}: pulse 1s }`)).toContain(RULES.keyframes)
  })

  it('une transition CSS dans un graphique (permise ailleurs, 120 ms : fond et bordure)', () => {
    const css = `.a { tran${'sition'}: background-color 120ms }`
    expect(check('l.svelte', '<p>x</p>', css, true)).toContain(RULES.transitionGraphique)
    expect(check('m.svelte', '<p>x</p>', css, false)).toEqual([])
  })

  it('une table hors region defilante focalisable', () => {
    expect(check('n.svelte', '<table><tr><td>x</td></tr></table>')).toContain(RULES.tableHorsRegion)
    expect(check('o.svelte', '<div class="scroll"><table><tr><td>x</td></tr></table></div>')).toContain(RULES.tableHorsRegion)
    expect(check('p.svelte', '<div role="region" aria-label="t"><table><tr><td>x</td></tr></table></div>')).toContain(RULES.tableHorsRegion)
    expect(check('q.svelte', '<div class="scroll" role="region" tabindex="0" aria-label="t"><table><tr><td>x</td></tr></table></div>')).toEqual([])
  })

  it('un graphique sans role img (une icone aria-hidden est permise)', () => {
    expect(check('r.svelte', '<svg viewBox="0 0 10 10"><path d="M0 0" /></svg>')).toContain(RULES.svgSansRole)
    expect(check('s.svelte', '<svg\n  viewBox="0 0 10 10"\n  data-x={a}\n>\n</svg>')).toContain(RULES.svgSansRole)
    expect(check('t.svelte', '<svg viewBox="0 0 10 10" role="img" aria-labelledby="a"></svg><svg viewBox="0 0 24 24" aria-hidden="true"></svg>')).toEqual([])
  })

  it('une source sans faute n\'est rien detecte', () => {
    expect(check('u.svelte', '<p>texte</p>', '.a { transition: background-color 120ms; }')).toEqual([])
  })
})
