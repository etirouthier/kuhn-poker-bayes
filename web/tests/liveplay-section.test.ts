import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { legalA2 } from '../src/core/kuhn/network'
import { stageTwoScripts } from '../src/core/posterior/session'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { live, livePlayer, liveTrueJ1, requestPosition, resetLive } from '../src/state/live.svelte'
import { decide, nextHand, play, playReady, resetLivePlay } from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'
import App from '../src/App.svelte'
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
