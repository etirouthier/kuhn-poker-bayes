import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import type { EmResult } from '../src/core/learn/estimate'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { emPlayer, estSituationKey, estimation, resetEstimation, setEstSeed } from '../src/state/estimation.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { createPlayer } from '../src/state/player.svelte'
import { formatCount } from '../src/ui/format'
import EmCurve from '../src/ui/EmCurve.svelte'

// Rendu serveur de #est-em (EST-04) : la courbe de log-vraisemblance de l'EM, son critere d'arret, ses erreurs et le
// tableau des iterations. Les effets ne tournent pas cote serveur : le rendu montre l'iteration 0 d'un lecteur neuf.

beforeEach(() => {
  resetEstimation()
  setLocale('fr')
})
afterEach(() => {
  resetEstimation()
  setLocale('fr')
})

function html(result: EmResult = estimation().em, player = createPlayer(() => result.trace.length)): string {
  return render(EmCurve, { props: { result, player } }).body
}

/** Texte visible d'un fragment : commentaires de rendu et balises retires. */
function textOf(fragment: string): string {
  return fragment
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Premiere balise ouvrante portant ce data-testid, et son contenu jusqu'a la fermeture de meme nom. */
function elementOf(markup: string, testid: string): { tag: string; inner: string } {
  const found = new RegExp(`<([a-z0-9]+)\\b[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  const name = found[1]!
  const start = found.index + found[0].length
  const close = markup.indexOf(`</${name}>`, start)
  return { tag: found[0], inner: markup.slice(start, close < 0 ? undefined : close) }
}

const has = (markup: string, testid: string): boolean => markup.includes(`data-testid="${testid}"`)

/** Contenu de chaque balise <text> du SVG de la courbe. */
function svgTexts(markup: string): string[] {
  const svg = elementOf(markup, 'est-em-chart')
  return [...svg.inner.matchAll(/<text\b[^>]*>(.*?)<\/text>/gs)].map((m) => textOf(m[1]!))
}

describe('EmCurve : courbe, controles et critere d\'arret (EST-04)', () => {
  it('rend la courbe, les controles du lecteur em et la phrase d\'arret avec son seuil en exposant', () => {
    const markup = html()
    const result = estimation().em
    expect(result.status).toBe('ok')
    expect(has(markup, 'est-em-chart')).toBe(true)
    for (const id of ['em-controls', 'em-play', 'em-prev', 'em-next', 'em-reset', 'em-scrub', 'em-speed-normal']) {
      expect(has(markup, id), id).toBe(true)
    }
    const stop = elementOf(markup, 'est-em-stop')
    expect(stop.inner).toContain('<sup>')
    expect(stop.inner).toContain(`<sup>−9</sup>`)
    expect(textOf(stop.inner)).toContain(formatCount(result.stopK, 'fr'))
    expect(textOf(stop.inner)).toContain('1 × 10')
    // Le caractere de reserve de {tol} n'est jamais affiche.
    expect(markup).not.toContain('⁣')
    expect(markup).not.toContain('⁤')
  })

  it('EM convergee : marqueur d\'arret est.em.mark.stop et phrase est.em.stop.ok', () => {
    const result = estimation().em
    expect(result.converged).toBe(true)
    const markup = html()
    expect(svgTexts(markup)).toContain(fr['est.em.mark.stop'])
    expect(svgTexts(markup)).not.toContain(fr['est.em.mark.max'])
    const stop = elementOf(markup, 'est-em-stop')
    expect(stop.tag).toContain('data-converged="true"')
    expect(textOf(stop.inner)).toContain('Arrêt à l’itération')
  })

  it('plafond atteint (converged = false) : marqueur est.em.mark.max et phrase est.em.stop.max', () => {
    const result: EmResult = { ...estimation().em, converged: false }
    const markup = html(result)
    expect(svgTexts(markup)).toContain(fr['est.em.mark.max'])
    expect(svgTexts(markup)).not.toContain(fr['est.em.mark.stop'])
    const stop = elementOf(markup, 'est-em-stop')
    expect(stop.tag).toContain('data-converged="false"')
    expect(textOf(stop.inner)).toContain('Non convergé')
    expect(stop.inner).toContain('<sup>−9</sup>')
  })

  it('en anglais : les mots du catalogue et le meme exposant', () => {
    setLocale('en')
    const markup = html()
    expect(svgTexts(markup)).toContain(en['est.em.mark.stop'])
    expect(textOf(elementOf(markup, 'est-em-stop').inner)).toContain('Stopped at iteration')
  })

  it('au depart : iteration 0, pas de gain, six parametres a la valeur de depart', () => {
    const markup = html()
    expect(elementOf(markup, 'est-em-iter').tag).toContain('data-k="0"')
    expect(has(markup, 'est-em-ll')).toBe(true)
    expect(has(markup, 'est-em-gain')).toBe(false)
    for (const id of ['theta_V', 'theta_D', 'theta_R', 'phi_V', 'phi_D', 'phi_R']) {
      expect(elementOf(markup, `est-em-param-${id}`).tag, id).toContain('data-value="0.5"')
    }
    // Le trait vertical de l'iteration affichee porte la couleur d'accent, jamais la courbe.
    expect(has(markup, 'est-em-cursor')).toBe(true)
  })

  it('aucune lecture automatique a l\'ouverture', () => {
    const player = createPlayer(() => estimation().em.trace.length)
    const markup = html(estimation().em, player)
    expect(elementOf(markup, 'em-controls').tag).toContain('data-playing="false"')
    expect(player.playing).toBe(false)
    expect(emPlayer.playing).toBe(false)
  })

  it('l\'iteration affichee suit le lecteur : etape 3 = iteration 3, gain present', () => {
    const result = estimation().em
    expect(result.trace.length).toBeGreaterThan(3)
    const player = createPlayer(() => result.trace.length)
    player.goto(3)
    const markup = html(result, player)
    expect(elementOf(markup, 'est-em-iter').tag).toContain('data-k="3"')
    expect(elementOf(markup, 'est-em-ll').tag).toContain(`data-value="${result.trace[3]!.loglik}"`)
    expect(elementOf(markup, 'est-em-gain').tag).toContain(`data-value="${result.trace[3]!.gain}"`)
    expect(elementOf(markup, 'est-em-chart').tag).toContain('data-k="3"')
  })

  it('un parametre sans donnee n\'affiche jamais le report de l\'EM comme une estimation (des l\'iteration 1)', () => {
    const base = estimation().em
    // Trace synthetique a trois iterations dont phi_V est reporte (0.5) mais sans aucun poids : noData le dit.
    const trace = base.trace.slice(0, 3)
    const result: EmResult = { ...base, trace, stopK: 2, noData: { theta: [], phi: ['V'] } }
    const player = createPlayer(() => trace.length)
    player.goto(2)
    const markup = html(result, player)
    expect(elementOf(markup, 'est-em-param-phi_V').tag).toContain('data-kind="none"')
    expect(elementOf(markup, 'est-em-param-phi_D').tag).toContain('data-kind="float"')
    // A l'iteration 0, c'est la valeur de depart, pas une estimation.
    expect(elementOf(html(result), 'est-em-param-phi_V').tag).toContain('data-kind="float"')
  })

  it('un changement de reglage remet l\'iteration a 0 en pause (syncSituation, ctl.reset.auto)', () => {
    emPlayer.syncSituation(estSituationKey())
    emPlayer.goto(2)
    expect(emPlayer.step).toBe(2)
    setEstSeed(12345)
    expect(emPlayer.syncSituation(estSituationKey())).toBe(true)
    expect(emPlayer.step).toBe(0)
    expect(emPlayer.playing).toBe(false)
    expect(emPlayer.lastEvent).toBe('auto-reset')
  })
})

describe('EmCurve : tableau des iterations', () => {
  it('replie par defaut : bouton aria-expanded=false, aucune table', () => {
    const markup = html()
    expect(elementOf(markup, 'est-em-table-toggle').tag).toContain('aria-expanded="false"')
    expect(textOf(elementOf(markup, 'est-em-table-toggle').inner)).toBe(textOf(fr['est.em.table.show']))
    expect(has(markup, 'est-em-table')).toBe(false)
  })
})

describe('EmCurve : erreurs rendues visibles (T-03-23)', () => {
  const base = (): EmResult => estimation().em

  it('statut impossible : ImpossibleBlock est.em.error, aucune phrase d\'arret, courbe arretee a la derniere iteration valide', () => {
    const trace = base().trace.slice(0, 3)
    const result: EmResult = { ...base(), status: 'impossible', trace, stopK: 2, converged: false, failedAt: 3, weights: null }
    const markup = html(result)
    expect(has(markup, 'est-em-error')).toBe(true)
    expect(textOf(elementOf(markup, 'est-em-error').inner)).toContain('L’EM s’est arrêté')
    expect(textOf(elementOf(markup, 'est-em-error').inner)).toContain('itération 3')
    expect(has(markup, 'est-em-stop')).toBe(false)
    expect(has(markup, 'est-em-bug')).toBe(false)
    // Pas de marqueur d'arret pour une trace interrompue.
    expect(has(markup, 'est-em-mark-stop')).toBe(false)
    expect(has(markup, 'est-em-chart')).toBe(true)
  })

  it('impossible des l\'iteration 0 : trace vide, bloc d\'erreur seul, jamais de NaN', () => {
    const result: EmResult = { ...base(), status: 'impossible', trace: [], stopK: 0, converged: false, failedAt: 0, weights: null }
    const markup = html(result)
    expect(has(markup, 'est-em-error')).toBe(true)
    expect(has(markup, 'est-em-chart')).toBe(false)
    expect(has(markup, 'est-em-table-toggle')).toBe(false)
    expect(markup).not.toContain('NaN')
  })

  it('statut bug : bloc role="alert" est.em.bug, aucune phrase d\'arret', () => {
    const trace = base().trace.slice(0, 4)
    const result: EmResult = { ...base(), status: 'bug', trace, stopK: 3, converged: false, failedAt: 3, weights: null }
    const markup = html(result)
    const bug = elementOf(markup, 'est-em-bug')
    expect(bug.tag).toContain('role="alert"')
    expect(textOf(bug.inner)).toBe(textOf(fr['est.em.bug']))
    expect(has(markup, 'est-em-stop')).toBe(false)
    expect(has(markup, 'est-em-error')).toBe(false)
  })

  it('aucun « NaN » dans le rendu par defaut, ni en francais ni en anglais', () => {
    expect(html()).not.toContain('NaN')
    setLocale('en')
    expect(html()).not.toContain('NaN')
  })
})

describe('EmCurve : aucun nombre de donnee dans le SVG (T-03-22)', () => {
  it('chaque <text> est un mot traduit ou une graduation, jamais une valeur de la trace', () => {
    const result = estimation().em
    const markup = html()
    const texts = svgTexts(markup)
    expect(texts.length).toBeGreaterThan(0)
    const allowed = new Set<string>([fr['est.em.mark.stop'], fr['est.em.mark.max'], fr['est.em.mark.cur']])
    const ticks = texts.filter((x) => !allowed.has(x))
    // Une graduation est un nombre rond : jamais une des log-vraisemblances ou des gains de la trace, a 2 decimales.
    const data = new Set(result.trace.flatMap((s) => [s.loglik.toFixed(2).replace('.', ','), s.gain === null ? '' : s.gain.toExponential(2)]))
    for (const text of ticks) {
      expect(text, `graduation « ${text} »`).toMatch(/^[−0-9\s  ,.]+$/)
      expect(data.has(text), `valeur de donnee dans le SVG : ${text}`).toBe(false)
    }
  })
})
