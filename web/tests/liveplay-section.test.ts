import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { legalA2 } from '../src/core/kuhn/network'
import { PATTERN_SLOTS } from '../src/core/learn/patterns'
import { actionValuesAt } from '../src/core/posterior/actionValue'
import { stageTwoScripts } from '../src/core/posterior/session'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { live, livePlayer, liveTrueJ1, requestPosition, resetLive, revealLive } from '../src/state/live.svelte'
import { decide, nextHand, play, playReady, resetLivePlay } from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'
import App from '../src/App.svelte'
import ActionValueCard from '../src/ui/ActionValueCard.svelte'
import LivePlay from '../src/ui/LivePlay.svelte'
import { unmarkedFloats } from './live-marks'

// Rendu serveur de la section #jouer-j2 (etape 2) : graine par defaut, prior « Loi de generation », position 0, la premiere main
// distribuee. Le module lit son propre store, jamais le calculateur, l'estimation ni le match.

const html = (): string => render(LivePlay).body

beforeEach(() => {
  resetLive()
  resetLivePlay()
  setLocale('fr')
})
afterEach(() => {
  resetLive()
  resetLivePlay()
  setLocale('fr')
})

function tagOf(markup: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  return found[0]
}

const attr = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null

/** Balisage complet de la premiere balise <tag> portant ce data-testid (balises du meme nom equilibrees). */
function elementOf(markup: string, tag: string, testid: string): string {
  const open = tagOf(markup, testid)
  const start = markup.indexOf(open)
  const re = new RegExp(`</?${tag}\\b[^>]*>`, 'g')
  re.lastIndex = start
  let depth = 0
  for (let m = re.exec(markup); m !== null; m = re.exec(markup)) {
    depth += m[0].startsWith('</') ? -1 : 1
    if (depth === 0) return markup.slice(start, m.index + m[0].length)
  }
  throw new Error(`<${tag}> ${testid} non ferme`)
}

/** Situation de la main en cours (lue dans le store, comme le fait la section). */
function situation(): { c2: 'V' | 'D' | 'R'; a1: 'mise' | 'check' } {
  const current = play.current
  if (current === null) throw new Error('aucune main en cours')
  return { c2: current.c2, a1: current.a1 }
}

describe('section #jouer-j2 a l\'ouverture : la premiere main de l\'etape 2 est distribuee (LIVE-05, D-12)', () => {
  it('la page a #jouer-j2 apres #apprentissage, avec le lien nav.liveplay', () => {
    const out = render(App).body
    expect(out).toContain('href="#jouer-j2"')
    expect(out).toContain(fr['nav.liveplay'])
    expect(out.indexOf('id="apprentissage"')).toBeGreaterThan(-1)
    expect(out.indexOf('id="jouer-j2"')).toBeGreaterThan(out.indexOf('id="apprentissage"'))
    expect(out).not.toContain('NaN')
  })

  it('rend le titre, le texte de depart « prior seul » a la position 0, la navigation interne et les sous-sections', async () => {
    await playReady()
    const out = html()
    expect(out).toContain('id="jouer-j2"')
    expect(out).toContain(fr['live.play.title'])
    expect(out).toContain(fr['live.play.from.none'])
    expect(out).toContain('href="#live-main"')
    expect(out).toContain('href="#live-gain"')
    expect(out).toContain('id="live-main"')
    expect(out).toContain('id="live-gain"')
    expect(out).toContain(fr['live.ev.title'])
  })

  it('la main 1 : carte de J2, action de J1, siege de J1 face cachee, une carte par action legale dans l\'ordre de legalA2', async () => {
    await playReady()
    const out = html()
    const { c2, a1 } = situation()
    expect(attr(tagOf(out, 'lv-hand-c2'), 'data-card')).toBe(c2)
    expect(attr(tagOf(out, 'lv-hand-a1'), 'data-action')).toBe(a1)
    const seat = tagOf(out, 'lv-hand-c1')
    expect(attr(seat, 'data-face')).toBe('hidden')
    expect(seat).not.toContain('data-card')
    expect(attr(seat, 'aria-label')).toBe(fr['hand.j1card.hidden'])
    const legal = legalA2(a1)
    expect(legal).toHaveLength(2)
    const positions = legal.map((action) => out.indexOf(`data-testid="lv-ev-${action}"`))
    expect(positions.every((p) => p > -1)).toBe(true)
    expect(positions[0]!).toBeLessThan(positions[1]!)
    for (const action of legal) expect(out).toContain(`data-testid="lv-a2-${action}"`)
    expect(out).toContain(fr['live.play.count'].replace('{k}', '1').replace('{n}', '0'))
    // Rien n'est encore decide : ni resultat ni « Main suivante ».
    expect(out).not.toContain('data-testid="lv-hand-result"')
    expect(out).not.toContain('data-testid="lv-next-hand"')
  })

  it('aucune occurrence du nom de la carte de J1 avant la decision, ni attribut de carte sur son siege', async () => {
    await playReady()
    const out = html()
    const script = stageTwoScripts(live.seed, 1)[0]!
    expect(liveTrueJ1()).toBeDefined()
    const secret = fr[`card.${script.c1}.name`]
    const hand = elementOf(out, 'div', 'lv-hand')
    expect(hand, `la carte de J1 (${script.c1}) ne doit pas apparaitre`).not.toContain(secret)
    expect(hand).not.toContain(en[`card.${script.c1}.name`])
    expect(hand).not.toContain(`data-card="${script.c1}"`)
    // La carte de J2, elle, est visible : on verifie que le test lit bien la main.
    expect(hand).toContain(fr[`card.${script.c2}.name`])
  })

  it('aucun flottant sans marque, jamais « NaN », en francais comme en anglais', async () => {
    await playReady()
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const out = html()
      expect(unmarkedFloats(out), lang).toEqual([])
      expect(out).not.toContain('NaN')
    }
    setLocale('en')
    expect(html()).toContain(en['live.play.title'])
  })

  it('tant que les valeurs ne sont pas calculees : « aucune donnee » et boutons aria-disabled, jamais 0', () => {
    const out = html()
    const { a1 } = situation()
    for (const action of legalA2(a1)) {
      expect(tagOf(out, `lv-a2-${action}`)).toContain('aria-disabled="true"')
    }
    expect(out).toContain(fr['est.nodata'])
    expect(out).not.toContain('NaN')
  })

  it('a la position 20 du lecteur de l\'etape 1, le texte de depart nomme 20 mains', async () => {
    await requestPosition(20)
    livePlayer.goto(20)
    await playReady()
    const out = html()
    expect(out).toContain(fr['live.play.from'].replace('{n}', '20'))
    expect(out).not.toContain(fr['live.play.from.none'])
    expect(out).toContain(fr['live.ev.after'].replace('{n}', '20'))
  })
})

describe('apres la decision : resultat, gain entier, carte de J1 seulement a l\'abattage (LIVE-05, D-11)', () => {
  /** Joue la main en cours avec sa premiere action legale. */
  async function playFirst(): Promise<void> {
    await playReady()
    decide(play.current!.legal[0]!)
  }

  it('affiche le resultat, le gain net entier et « Main suivante » ; le cumul est celui de la main', async () => {
    await playFirst()
    revealLive() // Nash n'est montre qu'apres la revelation (WR-B02)
    const out = html()
    const result = tagOf(out, 'lv-hand-result')
    const gain = Number(attr(result, 'data-j2'))
    expect([-2, -1, 1, 2]).toContain(gain)
    expect(out).toContain('data-testid="lv-next-hand"')
    expect(out).toContain(fr['live.play.next'])
    expect(Number(attr(tagOf(out, 'lv-gain-cum-you'), 'data-value'))).toBe(gain)
    expect(Number.isInteger(Number(attr(tagOf(out, 'lv-gain-cum-nash'), 'data-value')))).toBe(true)
    const gap = Number(attr(tagOf(out, 'lv-gap'), 'data-value'))
    expect(gap).toBe(gain - Number(attr(tagOf(out, 'lv-gain-cum-nash'), 'data-value')))
    expect(tagOf(out, 'lv-gap')).toContain('role="status"')
    expect(out).not.toContain(fr['live.gain.empty.title'])
    expect(unmarkedFloats(out)).toEqual([])
  })

  it('avant la premiere main terminee : bloc vide live.gain.empty.*, aucun cumul', async () => {
    await playReady()
    const out = html()
    expect(out).toContain(fr['live.gain.empty.title'])
    expect(out).toContain(fr['live.gain.empty.body'])
    expect(out).not.toContain('data-testid="lv-gain-cum-you"')
    expect(out).not.toContain('data-testid="lv-gap"')
  })

  it('une carte de J1 jamais montree n\'a aucune trace dans le DOM ; une carte montree n\'apparait qu\'a l\'abattage', async () => {
    await playReady()
    let hidden = 0
    let shown = 0
    // Douze mains, une action legale sur deux : les deux cas se rencontrent.
    for (let hand = 1; hand <= 12; hand++) {
      const c1 = stageTwoScripts(live.seed, hand)[hand - 1]!.c1
      decide(play.current!.legal[hand % 2]!)
      const out = html()
      const seat = tagOf(out, 'lv-hand-c1')
      if (play.last!.shownC1 === null) {
        hidden += 1
        expect(attr(seat, 'data-face')).toBe('hidden')
        expect(seat).not.toContain('data-card')
        expect(elementOf(out, 'div', 'lv-hand'), `main ${hand} : carte cachee ${c1}`).not.toContain(fr[`card.${c1}.name`])
        expect(out).toContain(fr['live.hand.c1.hidden'])
      } else {
        shown += 1
        expect(attr(seat, 'data-face')).toBe('shown')
        expect(attr(seat, 'data-card')).toBe(c1)
        expect(out).not.toContain(fr['live.hand.c1.hidden'])
      }
      // Main suivante : le siege redevient cache.
      nextHand()
      expect(attr(tagOf(html(), 'lv-hand-c1'), 'data-face')).toBe('hidden')
    }
    expect(hidden).toBeGreaterThan(0)
    expect(shown).toBeGreaterThan(0)
  })

  it('apres la decision, le lecteur de l\'etape 1 est fige et la partie est demarree', async () => {
    await playFirst()
    expect(play.started).toBe(true)
    expect(live.locked).toBe(true)
    expect(play.phase).toBe('done')
  })
})

// ---- Symetrie des cartes d'action (LIVE-06 adjacency, D-13) : card symmetry guard ----

describe('symetrie : les deux cartes d\'une decision ont la meme forme, aucune n\'est mise en avant (D-13)', () => {
  const CARDS = ['V', 'D', 'R'] as const
  const A1S = ['mise', 'check'] as const

  /** Les deux cartes d'une situation, rendues par le composant, avec les valeurs du moteur (prior seul, graine par defaut). */
  function cardsOf(c2: (typeof CARDS)[number], a1: (typeof A1S)[number]): { action: string; markup: string; kind: string }[] {
    const entries = actionValuesAt(new Array<number>(PATTERN_SLOTS).fill(0), 'spec', live.seed, c2, a1)
    return entries.map((entry) => ({
      action: entry.action,
      kind: entry.kind,
      markup: render(ActionValueCard, { props: { action: entry.action, entry, disabled: false, onplay: () => {} } }).body,
    }))
  }

  /** Forme d'un balisage : sans texte, sans identifiant, sans attribut data-*, aria-* ni id ; les nombres n'y sont plus. */
  const shape = (markup: string): string =>
    markup
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\s(?:data-[\w-]+|aria-[\w-]+|id|lang)="[^"]*"/g, '')
      .replace(/>[^<]+</g, '><')

  /** Le balisage de la carte dont le contenu des deux champs de valeur est remplace par un repere. */
  const frame = (markup: string): string =>
    shape(markup.replace(/(<span class="value[^"]*">)[\s\S]*?(<\/span>\s*<\/p>)/g, '$1VALEUR$2'))

  /** Le contenu du champ de la moyenne et celui de l'intervalle. */
  function fields(markup: string): string[] {
    return [...markup.matchAll(/<span class="value[^"]*">([\s\S]*?)<\/span>\s*<\/p>/g)].map((m) => shape(m[1]!))
  }

  it('pour les six situations, les deux cartes ont la meme balise, les memes classes et le meme ordre de champs', () => {
    for (const c2 of CARDS) {
      for (const a1 of A1S) {
        const [first, second] = cardsOf(c2, a1)
        expect(first, `${c2} ${a1}`).toBeDefined()
        expect(frame(first!.markup), `${c2} ${a1}`).toBe(frame(second!.markup))
        expect(shape(first!.markup).startsWith('<article'), `${c2} ${a1}`).toBe(true)
        // Le cadre n'est pas vide : titre, deux lignes de valeur, bouton (sinon l'egalite ne prouverait rien).
        expect(frame(first!.markup), `${c2} ${a1}`).toMatch(
          /<h4[^>]*><\/h4><p class="row[^"]*"><span class="label[^"]*"><\/span><span class="value[^"]*"><\/span><\/p><p class="row[^"]*"><span class="label[^"]*"><\/span><span class="value[^"]*"><\/span><\/p><button[^>]*><\/button><\/article>$/,
        )
        // Deux cartes de meme nature (deux valeurs de posterior) : meme contenu de champ, nombre mis a part.
        if (first!.kind === second!.kind) expect(fields(first!.markup), `${c2} ${a1}`).toEqual(fields(second!.markup))
      }
    }
  })

  it('aucune carte ne porte aria-current, aria-pressed, <strong>, <b>, ni coche', () => {
    for (const c2 of CARDS) {
      for (const a1 of A1S) {
        for (const { markup } of cardsOf(c2, a1)) {
          expect(markup).not.toMatch(/aria-current|aria-pressed|<strong|<b[\s>]|[✓✔]/)
          expect(markup).not.toContain('primary')
          expect(markup).not.toContain('chosen')
        }
      }
    }
  })

  it('le composant n\'utilise l\'accent que pour l\'anneau de focus, aucun mot de comparaison dans sa source', () => {
    const source = readFileSync(join(import.meta.dirname, '../src/ui/ActionValueCard.svelte'), 'utf8')
    const withoutFocus = source.replace(/[^{}]*:focus-visible\s*\{[^}]*\}/g, '')
    expect(withoutFocus).not.toContain('--accent')
    expect(source).not.toMatch(/best|meilleur|recommand|<strong|<b>/i)
  })

  it('(V, mise) : deux constantes exactes (-2 et -1), live.ev.const, ni intervalle ni methode', () => {
    const cards = cardsOf('V', 'mise')
    expect(cards.map((c) => c.action)).toEqual(['suit', 'couche'])
    const values = cards.map((c) => attr(tagOf(c.markup, `lv-ev-${c.action}-mean`), 'data-value'))
    expect(values).toEqual(['-2', '-1'])
    for (const { markup, action } of cards) {
      expect(markup).toContain(fr['live.ev.const'])
      expect(markup).not.toContain('data-method')
      expect(markup).not.toContain('-lo"')
      expect(markup).not.toContain('-hi"')
      expect(attr(tagOf(markup, `lv-ev-${action}-mean`), 'data-kind')).toBe('exact')
    }
  })

  it('une valeur non constante porte son intervalle (bornes lo et hi) et sa methode, avec la moyenne entre les deux', () => {
    for (const { markup, action, kind } of cardsOf('D', 'check')) {
      expect(kind).toBe('posterior')
      const mean = tagOf(markup, `lv-ev-${action}-mean`)
      const lo = Number(attr(tagOf(markup, `lv-ev-${action}-lo`), 'data-value'))
      const hi = Number(attr(tagOf(markup, `lv-ev-${action}-hi`), 'data-value'))
      expect(attr(mean, 'data-method')).toBe('sampled')
      expect(attr(tagOf(markup, `lv-ev-${action}-lo`), 'data-method')).toBe('sampled')
      expect(lo).toBeLessThanOrEqual(Number(attr(mean, 'data-value')))
      expect(Number(attr(mean, 'data-value'))).toBeLessThanOrEqual(hi)
      expect(markup).toContain(fr['live.ev.interval'].replace('{level}', '95 %'))
      expect(unmarkedFloats(markup)).toEqual([])
    }
  })
})
