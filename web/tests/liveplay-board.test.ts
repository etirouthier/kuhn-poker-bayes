import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { learningStates } from '../src/core/posterior/learning'
import { posteriorAt } from '../src/core/posterior/posterior'
import { PARAM_IDS } from '../src/core/posterior/priors'
import { addCounts } from '../src/core/posterior/stats'
import { fr } from '../src/i18n/fr'
import { countsAt, live, livePlayer, requestPosition, resetLive, revealLive } from '../src/state/live.svelte'
import {
  currentPosterior,
  decide,
  nextHand,
  play,
  playBandPoints,
  playCounts,
  playLearning,
  playReady,
  postHands,
  resetLivePlay,
  restartGame,
} from '../src/state/liveplay.svelte'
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

// ---- Indicateur d'apprentissage de l'etape 2 (LIVE-10, D-04, D-16, D-21) ----

const attrOf = (markup: string, testid: string, name: string): string | null => {
  const tag = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)?.[0]
  if (tag === undefined) throw new Error(`data-testid="${testid}" absent du rendu`)
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null
}

/** Texte brut (balises retirees, espaces ecrases) de la premiere balise portant ce data-testid, jusqu'a sa fermeture. */
function textOf(markup: string, tagName: string, testid: string): string {
  const open = new RegExp(`<${tagName}\\b[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (open === null) throw new Error(`<${tagName} data-testid="${testid}"> absent du rendu`)
  const rest = markup.slice(open.index + open[0].length)
  const close = rest.indexOf(`</${tagName}>`)
  return rest
    .slice(0, close)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Valeur numerique d'une fraction exacte ecrite « a/b » (ou d'un entier) dans un `data-value`. */
function fractionValue(text: string | null): number {
  const [a, b] = (text ?? 'NaN').split('/')
  return b === undefined ? Number(a) : Number(a) / Number(b)
}

/** Strategie de test qui ne mise jamais apres un check de J1 (elle se couche devant une mise) : phi n'est jamais alimente. */
function neverBetAfterCheck(): void {
  decide(play.current!.a1 === 'check' ? 'check' : 'couche')
}

/** Strategie de test qui mise apres chaque check de J1. */
function alwaysBetAfterCheck(): void {
  decide(play.current!.a1 === 'check' ? 'mise' : 'couche')
}

/** Joue jusqu'a ce qu'au moins une occasion d'apprendre un phi se soit presentee (J1 a checke), au plus `max` mains. */
function playUntilOccasion(strategy: () => void, max = 60): void {
  for (let i = 0; i < max; i++) {
    strategy()
    nextHand()
    if (PARAM_IDS.some((p) => p.startsWith('phi_') && playLearning()[p].occasions > 0)) return
  }
  throw new Error(`aucune occasion en ${max} mains`)
}

describe('indicateur LIVE-10 de l\'etape 2 : les seules mains de la partie (D-16, D-21, T-04-30)', () => {
  it('avant toute main : theta « alimente a chaque main », chaque phi « pas encore d\'occasion », portee « partie »', async () => {
    await playReady()
    const section = posteriorSection(page())
    for (const param of PARAM_IDS) {
      expect(attrOf(section, `lv-s2-learn-${param}`, 'data-state'), param).toBe(param.startsWith('theta') ? 'always' : 'pending')
    }
    expect(section).toContain(fr['live.learn.scope.play'])
    expect(section).not.toContain(fr['live.learn.scope.obs'])
    expect(section).not.toContain('data-testid="lv-s2-unfed-')
  })

  it('strategie qui ne mise jamais apres un check : phi « non appris » des la premiere occasion, phrase nommee issue du moteur', async () => {
    await playReady()
    playUntilOccasion(neverBetAfterCheck)
    await playReady()
    const states = playLearning()
    const section = posteriorSection(page())
    let unfed = 0
    for (const param of PARAM_IDS.filter((p) => p.startsWith('phi_'))) {
      const s = states[param]
      expect(s.state, `${param} (moteur)`).toBe(s.occasions > 0 ? 'unfed' : 'pending')
      expect(attrOf(section, `lv-s2-learn-${param}`, 'data-state'), `${param} (page)`).toBe(s.state)
      if (s.state === 'unfed') {
        unfed += 1
        const card = param.split('_')[1] as 'V' | 'D' | 'R'
        const phrase = textOf(section, 'p', `lv-s2-unfed-${param}`)
        expect(phrase).toContain(`J1 a checké ${s.occasions} fois quand vous aviez une autre carte que ${fr[`card.${card}.name`]},`)
      } else {
        expect(section).not.toContain(`data-testid="lv-s2-unfed-${param}"`)
      }
    }
    expect(unfed).toBeGreaterThan(0)
    // Les theta restent alimentes a chaque main.
    for (const param of PARAM_IDS.filter((p) => p.startsWith('theta_'))) {
      expect(attrOf(section, `lv-s2-learn-${param}`, 'data-state')).toBe('always')
    }
  })

  it('strategie qui mise apres chaque check : tout phi avec au moins une occasion est « alimente »', async () => {
    await playReady()
    playUntilOccasion(alwaysBetAfterCheck)
    await playReady()
    const states = playLearning()
    const section = posteriorSection(page())
    for (const param of PARAM_IDS.filter((p) => p.startsWith('phi_'))) {
      const s = states[param]
      expect(s.state, param).toBe(s.occasions > 0 ? 'fed' : 'pending')
      expect(attrOf(section, `lv-s2-learn-${param}`, 'data-state')).toBe(s.state)
    }
    expect(section).not.toContain('data-testid="lv-s2-unfed-')
  })

  it('les effectifs « cartes montrees, cachees » d\'une ligne sont ceux du moteur, sur les mains de l\'etape 2 seules', async () => {
    await requestPosition(10)
    livePlayer.goto(10)
    await playReady()
    for (let i = 0; i < 8; i++) {
      neverBetAfterCheck()
      nextHand()
    }
    await playReady()
    const section = posteriorSection(page())
    const direct = learningStates(playCounts())
    for (const param of PARAM_IDS) {
      const s = direct[param]
      const expected = fr['live.learn.counts'].replace('{shown}', String(s.shown)).replace('{hidden}', String(s.hidden))
      expect(textOf(section, 'td', `lv-s2-learn-${param}`), param).toContain(expected)
    }
    // Les mains de l'etape 1 ne comptent pas : huit mains jouees, pas dix-huit (theta_c : toutes les donnes ou J2 n'a pas c).
    const handsPlayed = direct.theta_V.occasions + direct.theta_D.occasions + direct.theta_R.occasions
    expect(handsPlayed).toBe(8 * 2)
  })

  it('un phi non appris garde le posterior de l\'etape 1 : la moyenne affichee est celle des comptes combines, pas celle du prior', async () => {
    await requestPosition(100)
    livePlayer.goto(100)
    await playReady()
    for (let i = 0; i < 20; i++) {
      neverBetAfterCheck()
      nextHand()
    }
    await playReady()
    const combined = posteriorAt(addCounts(countsAt(100), playCounts()), live.prior, live.seed)
    expect(currentPosterior()).toEqual(combined)
    expect(postHands()).toBe(120)
    const section = posteriorSection(page())
    for (const param of PARAM_IDS) {
      const mean = Number(attrOf(section, `lv-s2-post-${param}-mean`, 'data-value'))
      expect(mean, param).toBe(combined.params[param].mean)
      const prior = fractionValue(attrOf(section, `lv-s2-prior-${param}-mean`, 'data-value'))
      expect(Math.abs(mean - prior), `${param} differe du prior`).toBeGreaterThan(1e-3)
    }
  })

  it('playLearning lit les comptes de l\'etape 2 : meme valeur que learningStates(playCounts()), a chaque main', async () => {
    await playReady()
    expect(playLearning()).toEqual(learningStates(playCounts()))
    for (let i = 0; i < 5; i++) {
      neverBetAfterCheck()
      expect(playLearning()).toEqual(learningStates(playCounts()))
      nextHand()
    }
    expect(playLearning().theta_V.occasions).toBeGreaterThan(0)
  })
})

// ---- Bandes prolongees par la partie (D-08) ----

describe('playBandPoints : les bandes de l\'etape 1 prolongees par les mains de la partie (D-08)', () => {
  it('un point par main terminee, k = position gelee + numero de la main, avec la methode et les nombres du moteur', async () => {
    await requestPosition(6)
    livePlayer.goto(6)
    await playReady()
    expect(playBandPoints('theta_V')).toEqual([])
    const played: (readonly number[])[] = []
    for (let i = 0; i < 4; i++) {
      neverBetAfterCheck()
      played.push(playCounts())
      await playReady()
      nextHand()
    }
    await playReady()
    for (const param of PARAM_IDS) {
      const points = playBandPoints(param)
      expect(points.map((p) => p.k), param).toEqual([7, 8, 9, 10])
      points.forEach((p, i) => {
        const direct = posteriorAt(addCounts(countsAt(6), played[i]!), live.prior, live.seed)
        expect(p.method).toBe(direct.method)
        expect(p.mean).toBe(direct.params[param].mean)
        expect(p.lo).toBe(direct.params[param].lo)
        expect(p.hi).toBe(direct.params[param].hi)
        expect(p.width).toBe(direct.params[param].width)
      })
    }
  })

  it('des mains jouees sans attendre le calcul ne laissent aucun trou : le point de chaque main est celui de son posterior', async () => {
    await requestPosition(4)
    livePlayer.goto(4)
    await playReady()
    for (let i = 0; i < 5; i++) {
      neverBetAfterCheck()
      nextHand()
    }
    await playReady()
    expect(playBandPoints('phi_R').map((p) => p.k)).toEqual([5, 6, 7, 8, 9])
    // Le dernier point est le posterior courant.
    const last = playBandPoints('phi_R').at(-1)!
    expect(last.mean).toBe(currentPosterior()!.params.phi_R.mean)
  })

  it('un redemarrage vide les points ; la partie suivante repart de la position gelee', async () => {
    await requestPosition(3)
    livePlayer.goto(3)
    await playReady()
    for (let i = 0; i < 3; i++) {
      neverBetAfterCheck()
      nextHand()
    }
    await playReady()
    expect(playBandPoints('theta_D')).toHaveLength(3)
    restartGame()
    expect(playBandPoints('theta_D')).toEqual([])
    await playReady()
    neverBetAfterCheck()
    nextHand()
    await playReady()
    expect(playBandPoints('theta_D').map((p) => p.k)).toEqual([4])
  })
})
