import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { LIVE_OBS_MAX } from '../src/core/posterior/constants'
import { PARAM_IDS, priorMean } from '../src/core/posterior/priors'
import { stageOneScripts } from '../src/core/posterior/session'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { live, livePlayer, observedAt, requestPosition, resetLive } from '../src/state/live.svelte'
import { setLocale } from '../src/state/locale.svelte'
import App from '../src/App.svelte'
import Live from '../src/ui/Live.svelte'
import { unmarkedFloats } from './live-marks'

// Rendu serveur de la section #apprentissage (etape 1) : graine par defaut, prior « Loi de generation », main 0, lecteur en
// pause. Le module lit son propre store, jamais le calculateur, l'estimation ni le match.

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

/** Balisage complet du premier <div> portant ce data-testid : on equilibre les <div> imbriques. */
function divOf(markup: string, testid: string): string {
  const tag = tagOf(markup, testid)
  const start = markup.indexOf(tag)
  const divs = /<\/?div\b[^>]*>/g
  divs.lastIndex = start
  let depth = 0
  for (let m = divs.exec(markup); m !== null; m = divs.exec(markup)) {
    depth += m[0].startsWith('</') ? -1 : 1
    if (depth === 0) return markup.slice(start, m.index + m[0].length)
  }
  throw new Error(`<div> ${testid} non ferme`)
}

describe('section #apprentissage a l\'ouverture : main 0, le prior seul (LIVE-03, LIVE-04, D-05)', () => {
  it('rend la section, son titre, sa navigation interne et la table du posterior', () => {
    const out = html()
    expect(out).toContain('id="apprentissage"')
    expect(out).toContain(fr['live.title'])
    expect(out).toContain('href="#live-observation"')
    expect(out).toContain('id="live-observation"')
    expect(tagOf(out, 'lv-post-table')).toContain('<table')
    expect(out).toContain(fr['live.table.caption'].replace('{k}', '0'))
    expect(tagOf(out, 'lv-status')).toContain('role="status"')
  })

  it('le lecteur est en pause a la main 0, sans lecture automatique, et le bloc vide remplace la main courante', () => {
    const out = html()
    expect(attr(tagOf(out, 'lv-controls'), 'data-step')).toBe('0')
    expect(attr(tagOf(out, 'lv-controls'), 'data-playing')).toBe('false')
    expect(out).toContain('data-testid="lv-obs-empty"')
    expect(out).not.toContain('data-testid="lv-obs-hand"')
    expect(out).toContain(fr['live.obs.pos.zero'])
    expect(out).toContain(fr['live.obs.empty.title'])
    expect(livePlayer.playing).toBe(false)
  })

  it('le lecteur va de 0 a LIVE_OBS_MAX et ses boutons de bord ont aria-disabled', () => {
    const out = html()
    const scrub = tagOf(out, 'lv-scrub')
    expect(attr(scrub, 'min')).toBe('0')
    expect(attr(scrub, 'max')).toBe(String(LIVE_OBS_MAX))
    expect(tagOf(out, 'lv-prev')).toContain('aria-disabled="true"')
    expect(tagOf(out, 'lv-next')).not.toContain('aria-disabled')
  })

  it('six lignes : moyenne a posteriori exacte, egale a la moyenne a priori, avec sa methode', () => {
    const out = html()
    for (const id of PARAM_IDS) {
      expect(out, `ligne ${id}`).toContain(`data-testid="lv-post-row-${id}"`)
      const mean = tagOf(out, `lv-post-${id}-mean`)
      expect(attr(mean, 'data-method')).toBe('exact')
      expect(attr(mean, 'data-source')).toBe('posterior')
      expect(Math.abs(Number(attr(mean, 'data-value')) - priorMean('spec', id).toNumber()), id).toBeLessThan(1e-12)
      const prior = tagOf(out, `lv-prior-${id}-mean`)
      expect(attr(prior, 'data-kind')).toBe('exact')
      expect(attr(prior, 'data-value')).toBe(priorMean('spec', id).toString())
      expect(attr(tagOf(out, `lv-post-${id}-lo`), 'data-method')).toBe('exact')
      expect(attr(tagOf(out, `lv-post-${id}-hi`), 'data-method')).toBe('exact')
      expect(attr(tagOf(out, `lv-post-${id}-width`), 'data-method')).toBe('exact')
    }
  })

  it('aucun flottant sans marque de methode ou de tirage, et jamais « NaN »', () => {
    const out = html()
    expect(unmarkedFloats(out)).toEqual([])
    expect(out).not.toContain('NaN')
    // La page entiere aussi : les modules 1 et 2 n'ont pas de flottant de posterior, mais aucun ne doit etre « NaN ».
    expect(render(App).body).not.toContain('NaN')
  })

  it('indicateur d\'apprentissage a la main 0 : theta alimente a chaque main, phi sans occasion, effectifs a zero (LIVE-10)', () => {
    const out = html()
    for (const id of PARAM_IDS) {
      const cell = tagOf(out, `lv-learn-${id}`)
      expect(attr(cell, 'data-state'), id).toBe(id.startsWith('theta') ? 'always' : 'pending')
    }
    expect(out).toContain(fr['live.learn.always'])
    expect(out).toContain(fr['live.learn.pending'])
    expect(out).toContain(fr['live.learn.counts'].replace('{shown}', '0').replace('{hidden}', '0'))
    expect(out).toContain(fr['live.learn.scope.obs'])
    expect(out).toContain(fr['live.learn.rule'])
    expect(out).toContain(fr['live.kind.note'])
    // Le diagnostic n'existe qu'en etat approche.
    expect(out).not.toContain('-diag"')
  })

  it('anglais : memes lignes, memes valeurs, textes de l\'autre dictionnaire', () => {
    setLocale('en')
    const out = html()
    expect(out).toContain(en['live.title'])
    expect(out).toContain(en['live.obs.pos.zero'])
    for (const id of PARAM_IDS) expect(attr(tagOf(out, `lv-post-${id}-mean`), 'data-method')).toBe('exact')
    expect(unmarkedFloats(out)).toEqual([])
  })

  it('la navigation globale a un lien vers #apprentissage et la section vient apres #match', () => {
    const out = render(App).body
    expect(out).toContain('href="#apprentissage"')
    expect(out).toContain(fr['nav.live'])
    expect(out.indexOf('id="match"')).toBeGreaterThan(-1)
    expect(out.indexOf('id="apprentissage"')).toBeGreaterThan(out.indexOf('id="match"'))
  })
})

describe('main cachee : la carte de J1 n\'est nulle part dans le DOM (LIVE-01, D-11, T-04-17)', () => {
  /** Premiere main cachee et premiere main montree parmi les 60 premieres. */
  function firstOf(shown: boolean): number {
    for (let k = 1; k <= 60; k++) if (observedAt(k)!.shown === shown) return k
    throw new Error('aucune main de ce genre')
  }

  it('une main cachee rend live.hand.c1.hidden seul : ni data-card, ni le nom de la carte de J1', async () => {
    const k = firstOf(false)
    await requestPosition(k)
    livePlayer.goto(k)
    const out = html()
    const hand = divOf(out, 'lv-obs-hand')
    expect(hand).toContain(fr['live.hand.c1.hidden'])
    expect(hand).not.toContain(fr['live.hand.c1.shown'].split('{card}')[0]!)
    expect(hand).not.toContain('data-card')
    const secret = stageOneScripts(live.seed, k)[k - 1]!.c1
    const hiddenName = fr[`card.${secret}.name`]
    expect(hand, `la carte cachee ${secret} ne doit pas apparaitre`).not.toContain(hiddenName)
    // La carte de J2 est, elle, visible : on verifie que le test lit bien la main.
    const c2Name = fr[`card.${stageOneScripts(live.seed, k)[k - 1]!.c2}.name`]
    expect(hand).toContain(c2Name)
    expect(out).toContain(fr['live.obs.pos'].replace('{k}', String(k)).replace('{n}', String(LIVE_OBS_MAX)))
  })

  it('une main montree rend la carte de J1 dans live.hand.c1.shown', async () => {
    const k = firstOf(true)
    await requestPosition(k)
    livePlayer.goto(k)
    const hand = divOf(html(), 'lv-obs-hand')
    const seen = observedAt(k)!
    if (!seen.shown) throw new Error('main montree attendue')
    expect(hand).toContain(fr['live.hand.c1.shown'].replace('{card}', fr[`card.${seen.c1}.name`]))
    expect(hand).not.toContain(fr['live.hand.c1.hidden'])
  })

  it('apres des mains, la table reste marquee, la methode est celle de la main affichee et les etats sont connus', async () => {
    await requestPosition(20)
    livePlayer.goto(20)
    const out = html()
    expect(unmarkedFloats(out)).toEqual([])
    expect(out).not.toContain('NaN')
    for (const id of PARAM_IDS) {
      expect(['always', 'fed', 'pending', 'unfed']).toContain(attr(tagOf(out, `lv-learn-${id}`), 'data-state'))
      expect(attr(tagOf(out, `lv-post-${id}-mean`), 'data-method')).toBe('exact')
    }
    expect(out).toContain(fr['live.table.caption'].replace('{k}', '20'))
  })
})
