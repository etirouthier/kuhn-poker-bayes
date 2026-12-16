import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { PARAM_IDS } from '../src/core/posterior/priors'
import { fr } from '../src/i18n/fr'
import { livePlayer, requestPosition, resetLive, revealLive } from '../src/state/live.svelte'
import { decide, nextHand, play, playReady, resetLivePlay } from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'
import App from '../src/App.svelte'
import { unmarkedFloats } from './live-marks'

// Rendu serveur de la page entiere (App) : le posterior compact de l'etape 2 (`#live-posterior`, `lv-s2-*`) partage ses composants
// avec l'etape 1, sans aucun `id` ni `data-testid` en double (T-04-31, D-08, D-12).

const page = (): string => render(App).body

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

/** Section `#live-posterior` du rendu : de sa balise ouvrante a la balise `<section id="live-gain"`. */
function posteriorSection(markup: string): string {
  const start = markup.indexOf('id="live-posterior"')
  const end = markup.indexOf('id="live-gain"')
  if (start < 0 || end < start) throw new Error('#live-posterior absent du rendu')
  return markup.slice(start, end)
}

const ids = (markup: string): string[] => [...markup.matchAll(/\sid="([^"]*)"/g)].map((m) => m[1]!)
const testids = (markup: string): string[] => [...markup.matchAll(/data-testid="([^"]*)"/g)].map((m) => m[1]!)
const duplicates = (xs: readonly string[]): string[] => [...new Set(xs.filter((x, i) => xs.indexOf(x) !== i))]

/** `data-testid` partages par construction entre les deux instances : la pastille de methode est un composant sans prefixe. */
const KNOWN_SHARED_TESTIDS = ['lv-method-badge']

describe('#live-posterior : le posterior compact de l\'etape 2 (D-12, LIVE-04)', () => {
  it('la section vient entre #live-main et #live-gain, avec son lien dans la navigation interne', async () => {
    await playReady()
    const out = page()
    expect(out).toContain('href="#live-posterior"')
    expect(out).toContain(fr['live.nav.post'])
    expect(out.match(/id="live-posterior"/g)).toHaveLength(1)
    const main = out.indexOf('id="live-main"')
    const post = out.indexOf('id="live-posterior"')
    const gain = out.indexOf('id="live-gain"')
    expect(main).toBeGreaterThan(-1)
    expect(post).toBeGreaterThan(main)
    expect(gain).toBeGreaterThan(post)
  })

  it('six cartes lv-s2-card-*, un panneau de methode et une table prefixes, sans bande par defaut', async () => {
    await playReady()
    const section = posteriorSection(page())
    for (const param of PARAM_IDS) {
      expect(section).toContain(`data-testid="lv-s2-card-${param}"`)
      expect(section).toContain(`data-testid="lv-s2-density-${param}"`)
      expect(section).not.toContain(`lv-s2-band-${param}`)
      expect(section).toContain(`data-testid="lv-s2-learn-${param}"`)
    }
    expect(section).toContain('data-testid="lv-s2-method-panel"')
    expect(section).toContain('data-testid="lv-s2-post-table"')
    // La bascule des bandes est la, repliee.
    expect(section).toMatch(/data-testid="lv-play-bands-toggle"[^>]*aria-expanded="false"|aria-expanded="false"[^>]*data-testid="lv-play-bands-toggle"/)
    // Rien de l'instance compacte ne porte le prefixe de l'etape 1.
    expect(section).not.toMatch(/data-testid="lv-(?!s2-|posterior"|play-bands-toggle|method-badge)/)
    expect(section).not.toMatch(/\sid="lv-(?!s2-)/)
  })

  it('aucun id en double et aucun data-testid en double dans la page, hors la pastille de methode', async () => {
    await playReady()
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const out = page()
      expect(duplicates(ids(out)), `id en double (${lang})`).toEqual([])
      expect(duplicates(testids(out)).filter((x) => !KNOWN_SHARED_TESTIDS.includes(x)), `data-testid en double (${lang})`).toEqual([])
    }
  })

  it('apres des mains jouees et une position du lecteur, toujours aucun doublon ; les marques de verite aussi', async () => {
    await requestPosition(8)
    livePlayer.goto(8)
    await playReady()
    for (let i = 0; i < 3; i++) {
      decide(play.current!.legal[0]!)
      nextHand()
    }
    await playReady()
    revealLive()
    const out = page()
    expect(duplicates(ids(out))).toEqual([])
    expect(duplicates(testids(out)).filter((x) => !KNOWN_SHARED_TESTIDS.includes(x))).toEqual([])
    // Les deux instances montrent la vraie valeur (revelee) : une marque par parametre et par instance, distinctes.
    for (const param of PARAM_IDS) {
      expect(out).toContain(`data-testid="lv-truth-mark-${param}"`)
      expect(out).toContain(`data-testid="lv-s2-truth-mark-${param}"`)
    }
  })

  it('aucun flottant sans marque, jamais « NaN », en francais et en anglais', async () => {
    await playReady()
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const section = posteriorSection(page())
      expect(unmarkedFloats(section), lang).toEqual([])
      expect(section).not.toContain('NaN')
    }
  })

  it('l\'etape 1 est rendue a l\'identique : mes testid lv-* de #apprentissage ne changent pas de nombre ni de noms', async () => {
    await playReady()
    const out = page()
    const stageOne = out.slice(out.indexOf('id="apprentissage"'), out.indexOf('id="jouer-j2"'))
    const names = testids(stageOne)
    for (const param of PARAM_IDS) {
      for (const stem of ['card', 'density', 'band', 'learn']) {
        expect(names.filter((n) => n === `lv-${stem}-${param}`), `${stem} ${param}`).toHaveLength(1)
      }
    }
    expect(names).toContain('lv-post-table')
    expect(names).toContain('lv-method-panel')
    expect(names.filter((n) => n.startsWith('lv-s2-'))).toEqual([])
  })

  it('le posterior compact nomme le nombre de mains vues : position + mains jouees, jamais une autre situation', async () => {
    await requestPosition(5)
    livePlayer.goto(5)
    await playReady()
    for (let i = 0; i < 2; i++) {
      decide(play.current!.legal[0]!)
      nextHand()
    }
    await playReady()
    const section = posteriorSection(page())
    expect(section).toContain(fr['live.method.exact.line'].replace('{k}', '7').split('{m}')[0]!)
    expect(section).toContain(fr['live.table.caption'].replace('{k}', '7'))
  })
})
