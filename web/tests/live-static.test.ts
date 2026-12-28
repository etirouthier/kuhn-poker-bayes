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
const STATE = fileURLToPath(new URL('../src/state', import.meta.url))

/** Les composants du module : ceux qui lisent un store du module, et les composants de presentation qu'ils composent. */
// Phase 5 (plan 05-13) : les composants qui lisent les stores des agents ou de la visite sont des composants du module, au meme titre.
const STORE_IMPORT = /from\s+'\.\.\/state\/(?:live(?:play)?|agents|tour)(?:\.svelte)?'/
const PRESENTATION = ['ActionIntervals.svelte', 'ActionValueCard.svelte', 'ObservedHandCard.svelte']
/** Composants de graphique : ni transition ni animation CSS, meme de 120 ms (aucune densite, bande ou courbe ne s'anime). */
const CHARTS = [
  'PosteriorDensity.svelte',
  'PosteriorBand.svelte',
  'LiveGainCurve.svelte',
  'ActionIntervals.svelte',
  'AgentCurve.svelte',
  'AverageBand.svelte',
]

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
    expect(all.length).toBeGreaterThanOrEqual(30) // 21 composants des phases 3 et 4, plus ceux des agents et de la visite (phase 5)
    for (const needed of [
      'Live.svelte',
      'LivePlay.svelte',
      'LiveHand.svelte',
      'PosteriorTable.svelte',
      'ActionIntervals.svelte',
      'PosteriorDensity.svelte',
      'Agents.svelte',
      'AgentTable.svelte',
      'AverageTable.svelte',
      'GuidedTour.svelte',
    ]) {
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

// ---- Phase 5 : agents et visites guidees (plan 05-02, T-05-04) ----
// Les composants a venir de #agents et de la visite sont soumis aux regles des le premier jour : ils sont reconnus par leur nom
// (motif ci-dessous), ainsi que les deux stores de la phase quand ils existent. Aucun ne lit l'adversaire de Nash des series de
// gain de la partie, ni la vraie CPD non revelee de J1, ni ne rend de HTML brut ; seul le store de la visite touche localStorage.
const PHASE5_UI = /^(?:Agent\w*|Average\w*|HandCursor|HorizonPicker|SeriesToggles|DrawDisclosure|DrawNumber|OracleNumber|SimNumber|MaskedValue|GuidedTour|GuessQuestion)\.svelte$/
const PHASE5_STATE = ['agents.svelte.ts', 'tour.svelte.ts']

const PHASE5_RULES = {
  nash: 'lecture de la propriete de l\'adversaire de Nash',
  trueJ1: 'appel de la vraie CPD non revelee de J1',
  html: 'HTML brut',
  storage: 'localStorage hors du store de la visite',
  nature: 'nature de nombre emise hors de son composant',
  natureDynamique: 'nature de nombre calculee (data-source non litteral)',
  tri: 'tri d\'une liste d\'agents ou de la moyenne',
} as const

/**
 * Chaque nature de nombre n'est emise que par son composant (T-05-33) : un nombre qui se dit « tirage », « oracle », « simulation » ou
 * « masque » sans passer par le composant qui fixe sa marque (methode, badge, absence de valeur) usurpe sa nature. `simulation` : les bornes
 * d'un intervalle de la moyenne sont chacune une `SimNumber`, l'enveloppe de l'intervalle n'a pas de nature.
 */
const NATURE_OWNER = {
  draw: 'DrawNumber.svelte',
  oracle: 'OracleNumber.svelte',
  simulation: 'SimNumber.svelte',
  masked: 'MaskedValue.svelte',
} as const

/** Composants d'agent ou de moyenne : l'ordre des cinq agents est fixe (D-12), aucune liste n'y est triee. */
const NO_SORT = /^(?:Agent\w*|Average\w*)\.svelte$|^averageBand\.ts$/

/** Le code d'un fichier sans ses commentaires (HTML, bloc, ligne). */
function stripComments(text: string): string {
  return text.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1')
}

/** Les regles de nature de nombre violees par un fichier de `ui/` : un `data-source` litteral hors de son composant, ou non litteral. */
function natureViolations(file: string, text: string): string[] {
  const hits = new Set<string>()
  const code = stripComments(text)
  for (const [nature, owner] of Object.entries(NATURE_OWNER)) {
    if (file !== owner && new RegExp(`data-source\\s*=\\s*["']${nature}["']`).test(code)) hits.add(PHASE5_RULES.nature)
  }
  if (/data-source\s*=\s*\{/.test(code)) hits.add(PHASE5_RULES.natureDynamique)
  return [...hits]
}

/** La regle « pas de tri » : `.sort(` ou `.toSorted(` dans un composant d'agent ou de moyenne. */
function sortViolations(file: string, text: string): string[] {
  if (!NO_SORT.test(file)) return []
  return /\.(?:sort|toSorted)\s*\(/.test(stripComments(text)) ? [PHASE5_RULES.tri] : []
}

/** Les fichiers de `ui/` et de `ui/charts/` qui peuvent porter une nature de nombre ou trier une liste. */
function uiFiles(): { name: string; text: string }[] {
  const out: { name: string; text: string }[] = []
  for (const dir of [UI, join(UI, 'charts')]) {
    for (const entry of readdirSync(dir)) {
      if (!/\.(?:svelte|ts)$/.test(entry)) continue
      out.push({ name: entry, text: readFileSync(join(dir, entry), 'utf8') })
    }
  }
  return out
}

/** Les regles de la phase 5 violees par un fichier, `file` etant son nom (le store de la visite a le droit a localStorage). */
function phase5Violations(file: string, text: string): string[] {
  const hits = new Set<string>()
  const code = text.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1')
  // `.nash` suivi d'une fin de mot : la serie ou le total de l'adversaire de Nash (`totals.nash`, `point.nash`).
  if (/\.nash\b/.test(code)) hits.add(PHASE5_RULES.nash)
  if (/\bliveTrueJ1\b/.test(code)) hits.add(PHASE5_RULES.trueJ1)
  if (new RegExp('\\{@' + 'html').test(code)) hits.add(PHASE5_RULES.html)
  if (/\blocalStorage\b/.test(code) && file !== 'tour.svelte.ts') hits.add(PHASE5_RULES.storage)
  for (const rule of natureViolations(file, text)) hits.add(rule)
  for (const rule of sortViolations(file, text)) hits.add(rule)
  return [...hits]
}

function phase5Sources(): { name: string; text: string; svelte: Source | null }[] {
  const out: { name: string; text: string; svelte: Source | null }[] = []
  for (const entry of readdirSync(UI)) {
    if (!PHASE5_UI.test(entry)) continue
    const text = readFileSync(join(UI, entry), 'utf8')
    out.push({ name: entry, text, svelte: split(entry, text) })
  }
  for (const entry of PHASE5_STATE) {
    let text: string
    try {
      text = readFileSync(join(STATE, entry), 'utf8')
    } catch {
      continue // le store n'existe pas encore : un plan suivant le cree, la regle s'applique alors
    }
    out.push({ name: entry, text, svelte: null })
  }
  return out
}

describe('phase 5 : gardes statiques des composants et stores des agents et de la visite', () => {
  const sources = phase5Sources()

  it('les sources se lisent : au moins la section et la carte d\'agent (le test ne passe pas a vide)', () => {
    const names = sources.map((s) => s.name)
    expect(names).toContain('Agents.svelte')
    expect(names).toContain('AgentCard.svelte')
  })

  it('aucun fichier ne viole une regle (Nash, vraie CPD, HTML brut, localStorage)', () => {
    const found: string[] = []
    for (const s of sources) for (const rule of phase5Violations(s.name, s.text)) found.push(`${s.name} : ${rule}`)
    expect(found).toEqual([])
  })

  it('les regles du module 3 s\'appliquent aussi : tabindex positif, modale, animation, regions de table, graphiques', () => {
    const found: string[] = []
    for (const s of sources) {
      if (s.svelte === null) continue
      for (const rule of violations(s.svelte, CHARTS.includes(s.name))) found.push(`${s.name} : ${rule}`)
    }
    expect(found).toEqual([])
  })
})

describe('phase 5 : natures de nombre et ordre des agents (plan 05-13, D-13, D-07, T-05-33)', () => {
  const files = uiFiles()

  it('chaque nature a son composant, qui l\'emet bel et bien (la garde ne passe pas a vide)', () => {
    for (const [nature, owner] of Object.entries(NATURE_OWNER)) {
      const own = files.find((f) => f.name === owner)
      expect(own, owner).toBeDefined()
      expect(own!.text, owner).toMatch(new RegExp(`data-source="${nature}"`))
      // Le proprietaire est, lui, hors de reproche : la regle ne vise que les autres fichiers.
      expect(natureViolations(owner, own!.text), owner).toEqual([])
    }
    expect(files.length).toBeGreaterThanOrEqual(80)
  })

  it('aucun fichier de ui/ n\'emet « tirage », « oracle », « simulation » ou « masque » hors de son composant, et aucune nature n\'est calculee', () => {
    const found: string[] = []
    for (const f of files) for (const rule of natureViolations(f.name, f.text)) found.push(`${f.name} : ${rule}`)
    expect(found).toEqual([])
  })

  it('les composants d\'agent et de moyenne sont reconnus, et aucun ne trie une liste', () => {
    const concerned = files.filter((f) => NO_SORT.test(f.name))
    const names = concerned.map((f) => f.name)
    for (const needed of ['Agents.svelte', 'AgentCard.svelte', 'AgentTable.svelte', 'AgentCurve.svelte', 'AverageTable.svelte', 'AverageBand.svelte', 'averageBand.ts']) {
      expect(names, needed).toContain(needed)
    }
    expect(concerned.length).toBeGreaterThanOrEqual(10)
    const found: string[] = []
    for (const f of concerned) for (const rule of sortViolations(f.name, f.text)) found.push(`${f.name} : ${rule}`)
    expect(found).toEqual([])
  })

  it('AgentCurve et AverageBand sont des graphiques reconnus : role img, ni transition ni animation', () => {
    for (const name of ['AgentCurve.svelte', 'AverageBand.svelte']) {
      const file = files.find((f) => f.name === name)!
      const source = split(name, file.text)
      expect(source.markup, name).toMatch(/role="img"/)
      expect(violations(source, true), name).toEqual([])
    }
  })

  it('chaque table des agents et de la moyenne est dans une region defilante focalisable', () => {
    const tables = files.filter((f) => /^(?:Agent|Average)\w*\.svelte$/.test(f.name) && /<table\b/.test(f.text))
    expect(tables.map((f) => f.name)).toEqual(expect.arrayContaining(['AgentTable.svelte', 'AgentValueTable.svelte', 'AverageTable.svelte']))
    for (const f of tables) expect(violations(split(f.name, f.text), false), f.name).not.toContain(RULES.tableHorsRegion)
  })
})

describe('phase 5 : le detecteur detecte chaque regle (test negatif sur des fichiers temporaires)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agents-static-'))
  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  /** Ecrit le fichier fautif dans un fichier temporaire, le relit et rend les regles violees. */
  function check(name: string, body: string): string[] {
    const file = join(dir, name)
    writeFileSync(file, body)
    return phase5Violations(name, readFileSync(file, 'utf8'))
  }

  it('la lecture de la propriete de l\'adversaire de Nash (serie de gain de la partie)', () => {
    expect(check('AgentBad.svelte', '<script>const g = totals.na' + 'sh</script>')).toContain(PHASE5_RULES.nash)
    expect(check('AgentBad2.svelte', '<p>{point.na' + 'sh.value}</p>')).toContain(PHASE5_RULES.nash)
    // Un mot qui commence par le meme radical, un commentaire et une chaine sans point ne sont pas la propriete.
    expect(check('AgentOk.svelte', '<script>const nashRef = 1 // totals.na' + 'sh dans un commentaire\nconst nashed = 2</script>')).toEqual([])
  })

  it('l\'appel de la vraie CPD non revelee de J1', () => {
    expect(check('AgentBad3.svelte', '<script>import { liveTr' + 'ueJ1 } from "../state/live.svelte"</script>')).toContain(PHASE5_RULES.trueJ1)
  })

  it('le HTML brut', () => {
    expect(check('AgentBad4.svelte', '<p>{@ht' + 'ml text}</p>')).toContain(PHASE5_RULES.html)
  })

  it('localStorage, permis seulement dans le store de la visite', () => {
    const body = 'const seen = local' + 'Storage.getItem("tour")'
    expect(check('agents.svelte.ts', body)).toContain(PHASE5_RULES.storage)
    expect(check('GuidedTour.svelte', '<script>' + body + '</script>')).toContain(PHASE5_RULES.storage)
    expect(check('tour.svelte.ts', body)).toEqual([])
  })

  it('une nature de nombre emise hors de son composant (tirage, oracle, simulation, masque)', () => {
    for (const nature of ['draw', 'oracle', 'simulation', 'masked']) {
      const body = '<span data-source="' + nature + '" data-value="1">1</span>'
      expect(check('AgentBad5.svelte', body), nature).toContain(PHASE5_RULES.nature)
    }
    // Le proprietaire de la nature la porte sans faute, mais pas une autre : SimNumber emet « simulation », pas « oracle ».
    expect(check('SimNumber.svelte', '<span data-source="simulation">1</span>')).toEqual([])
    expect(check('SimNumber.svelte', '<span data-source="or' + 'acle">1</span>')).toContain(PHASE5_RULES.nature)
    expect(check('OracleNumber.svelte', '<span data-source="oracle">1</span>')).toEqual([])
    // Les natures qui ne sont pas gardees (jeu, posterior, verite) et un commentaire ne sont pas des fautes.
    expect(check('AgentOk2.svelte', '<span data-source="game">1</span><!-- data-source="simulation" -->')).toEqual([])
  })

  it('une nature de nombre calculee (data-source non litteral)', () => {
    expect(check('AgentBad6.svelte', '<span data-source={kind}>1</span>')).toContain(PHASE5_RULES.natureDynamique)
    expect(check('AgentOk3.svelte', '<span data-source="game">1</span>')).toEqual([])
  })

  it('un tri dans un composant d\'agent ou de moyenne (permis ailleurs)', () => {
    expect(check('AgentBad7.svelte', '<script>const a = ids.so' + 'rt()</script>')).toContain(PHASE5_RULES.tri)
    expect(check('AverageBad.svelte', '<script>const a = ids.toSor' + 'ted((x, y) => x - y)</script>')).toContain(PHASE5_RULES.tri)
    expect(check('averageBand.ts', 'const a = xs.so' + 'rt((p, q) => p - q)')).toContain(PHASE5_RULES.tri)
    // Hors d'un composant d'agent ou de moyenne, et dans un commentaire, un tri n'est pas la faute visee.
    expect(check('Posterior.svelte', '<script>const a = ids.so' + 'rt()</script>')).toEqual([])
    expect(check('AgentOk4.svelte', '<script>// trie avec .so' + 'rt( jamais\nconst a = 1</script>')).toEqual([])
  })

  it('une source sans faute n\'est rien detecte', () => {
    expect(check('AgentFine.svelte', '<script>const total = totals.you</script><p>{total}</p>')).toEqual([])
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
