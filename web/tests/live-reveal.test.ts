import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import type { ParamName } from '../src/core/match/prepared'
import { CREDIBLE_LEVEL } from '../src/core/posterior/constants'
import { posteriorAt } from '../src/core/posterior/posterior'
import { PARAM_IDS, PRIOR_IDS } from '../src/core/posterior/priors'
import { revealSummary, truthOf } from '../src/core/posterior/reveal'
import { DEFAULT_SEED } from '../src/core/rng'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import {
  live,
  livePlayer,
  liveStatus,
  liveTrueJ1,
  posteriorAtPosition,
  requestPosition,
  resetLive,
  revealLive,
  revealedTruth,
  setLivePrior,
  setLiveSeed,
  type PosteriorEngine,
} from '../src/state/live.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { densityX } from '../src/ui/charts/posterior'
import { linearScale } from '../src/ui/charts/scale'
import { formatLevel } from '../src/ui/format'
import Live from '../src/ui/Live.svelte'
import { unmarkedFloats } from './live-marks'

// Revelation de J1 (D-03, D-14, T-04-28) : avant le clic, rien de la vraie CPD n'est dans la page ; apres, la table donne la
// vraie valeur et le verdict de chaque parametre, les graphiques portent une marque et le rapport dit ce que le prior promet.
// Rendu serveur de la section, store reel (le moteur est injecte quand le test choisit les intervalles).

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

/** Balisage de la table du posterior (la page a d'autres tables avant elle). */
function tableOf(markup: string): string {
  const start = markup.indexOf('data-testid="lv-post-table"')
  if (start < 0) throw new Error('lv-post-table absent du rendu')
  return markup.slice(start, markup.indexOf('</table>', start))
}

const attr = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null

describe('avant la revelation : aucune valeur de la vraie CPD dans la page (T-04-28)', () => {
  it('ni data-source="truth", ni colonne de verite, ni colonne « dans l\'intervalle »', () => {
    const out = html()
    expect(out).not.toContain('data-source="truth"')
    expect(out).not.toContain(fr['live.col.truth'])
    expect(out).not.toContain(fr['live.col.inside'])
    for (const id of PARAM_IDS) {
      expect(out).not.toContain(`lv-post-${id}-truth`)
      expect(out).not.toContain(`lv-post-${id}-inside`)
    }
  })

  it('aucun des six nombres tires pour J1 n\'apparait dans le balisage', () => {
    const out = html()
    const j1 = liveTrueJ1()
    for (const id of PARAM_IDS) expect(out).not.toContain(String(truthOf(j1, id)))
  })

  it('le bouton « Reveler J1 » est la, a l\'etape 1, et la verite lue par un composant est nulle', () => {
    const out = html()
    expect(tagOf(out, 'lv-reveal-obs')).toContain('<button')
    expect(out).toContain(fr['live.reveal.run'])
    expect(live.revealed).toBe(false)
    for (const id of PARAM_IDS) expect(revealedTruth(id)).toBeNull()
  })
})

describe('apres la revelation : la vraie valeur et le verdict de chaque parametre', () => {
  it('six TruthNumber, six cellules « dans l\'intervalle » (oui ou non, avec icone), aucun flottant sans marque', () => {
    revealLive()
    const out = html()
    expect(live.revealed).toBe(true)
    expect(out).toContain(fr['live.col.truth'])
    expect(out).toContain(fr['live.col.inside'])
    const table = tableOf(out)
    expect(table.match(/data-source="truth"/g)).toHaveLength(6)
    const verdict = revealSummary(posteriorAtPosition(0)!, liveTrueJ1())
    for (const id of PARAM_IDS) {
      const truth = tagOf(out, `lv-post-${id}-truth`)
      expect(attr(truth, 'data-value')).toBe(String(truthOf(liveTrueJ1(), id)))
      const cell = tagOf(out, `lv-post-${id}-inside`)
      expect(attr(cell, 'data-inside')).toBe(String(verdict.params[id].inside))
    }
    const cells = out.match(/data-testid="lv-post-\w+-inside"[^>]*>[\s\S]*?<\/td>/g) ?? []
    expect(cells).toHaveLength(6)
    for (const cell of cells) {
      expect(cell).toContain('<svg')
      expect(cell).toMatch(new RegExp(`${fr['live.inside.yes']}|${fr['live.inside.no']}`))
    }
    expect(unmarkedFloats(out)).toEqual([])
    expect(out).not.toContain('NaN')
  })

  it('le bouton cede la place au texte live.reveal.done, sous le meme data-testid, sans role="status" (WR-B03)', () => {
    revealLive()
    const out = html()
    const tag = tagOf(out, 'lv-reveal-obs')
    expect(tag).not.toContain('role="status"')
    expect(tag).not.toContain('<button')
    expect(out).toContain(fr['live.reveal.done'])
    expect(liveStatus.text).toBe(fr['live.reveal.done'])
  })

  it('WR-B03 : la revelation n\'est annoncee qu\'une fois : une seule zone role="status" porte le texte', () => {
    revealLive()
    const out = html()
    const statusRegions = out.match(/<[a-z]+[^>]*role="status"[^>]*>[^<]*/g) ?? []
    const announcing = statusRegions.filter((region) => region.includes(fr['live.reveal.done']))
    expect(announcing).toHaveLength(1)
    expect(announcing[0]).toContain('data-testid="lv-status"')
  })

  it('revealLive est a sens unique : un second appel ne change rien', () => {
    revealLive()
    liveStatus.text = ''
    revealLive()
    expect(live.revealed).toBe(true)
    expect(liveStatus.text).toBe('')
  })
})

describe('la revelation tient jusqu\'a une nouvelle graine', () => {
  it('une nouvelle graine remet la revelation a faux', () => {
    revealLive()
    expect(setLiveSeed(7)).toBe(true)
    expect(live.revealed).toBe(false)
    expect(html()).not.toContain('data-source="truth"')
  })

  it('la meme graine ne retire rien', () => {
    revealLive()
    expect(setLiveSeed(live.seed)).toBe(true)
    expect(live.revealed).toBe(true)
  })

  it('changer le prior ne change ni la revelation ni la vraie CPD', () => {
    revealLive()
    const before = liveTrueJ1()
    expect(setLivePrior('flat')).toBe(true)
    expect(live.revealed).toBe(true)
    expect(liveTrueJ1()).toEqual(before)
    const out = html()
    const table = tableOf(out)
    expect(table.match(/data-source="truth"/g)).toHaveLength(6)
  })
})

// ---- Rapport de revelation et marques de verite (D-03, D-22, LIVE-02) ----

const LEVEL = formatLevel(CREDIBLE_LEVEL, 'fr')
const total = (counts: readonly number[]): number => counts.reduce((a, b) => a + b, 0)

/** Texte visible d'un fragment : commentaires de rendu et balises retires, espaces fusionnees. */
function textOf(fragment: string): string {
  return fragment
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[ \t\r\n]+/g, ' ')
    .trim()
}

/** Texte du premier element portant ce data-testid, jusqu'a la fermeture de meme nom. */
function textOfTestid(markup: string, testid: string): string {
  const found = new RegExp(`<([a-z0-9]+)\\b[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  const start = found.index + found[0].length
  const close = markup.indexOf(`</${found[1]!}>`, start)
  return textOf(markup.slice(start, close < 0 ? undefined : close))
}

/** Balisage du rapport de revelation (une <div> sans autre <div> dedans). */
function reportOf(markup: string): string {
  const start = markup.indexOf('data-testid="lv-reveal-report"')
  if (start < 0) throw new Error('lv-reveal-report absent du rendu')
  return markup.slice(start, markup.indexOf('</div>', start))
}

function svgOf(markup: string, testid: string): string {
  const found = new RegExp(`<svg\\b[^>]*data-testid="${testid}"[^>]*>[\\s\\S]*?</svg>`).exec(markup)
  if (found === null) throw new Error(`<svg data-testid="${testid}"> absent du rendu`)
  return found[0]
}

/** Morceaux de texte fixe d'un message, sans ses emplacements `{...}`. */
const fixedPieces = (message: string): string[] =>
  message
    .split(/\{\w+\}/)
    .map((piece) => piece.trim())
    .filter((piece) => piece.length > 2)

/**
 * Moteur dont les intervalles encadrent la vraie valeur ou la ratent, par parametre et par nombre de mains : la verite
 * decide du verdict, pas le calcul. `within(hands)` dit si l'intervalle du parametre contient la vraie valeur a cette main.
 */
function aroundTruth(within: Record<ParamName, (hands: number) => boolean>): PosteriorEngine {
  const template = posteriorAt(new Array<number>(60).fill(0), 'spec', DEFAULT_SEED)
  return (counts) => {
    const hands = total(counts)
    const j1 = liveTrueJ1()
    const params = { ...template.params }
    for (const id of PARAM_IDS) {
      const v = truthOf(j1, id)
      params[id] = within[id](hands)
        ? { ...template.params[id], lo: v - 0.05, hi: v + 0.05 }
        : { ...template.params[id], lo: v - 0.2, hi: v - 0.1 }
    }
    return { ...template, hands, params }
  }
}

const always = (): boolean => true
const never = (): boolean => false

describe('le rapport : une phrase par parametre, selon le verdict du moteur', () => {
  const MIXED: Record<ParamName, (hands: number) => boolean> = {
    theta_V: (h) => h >= 3, // dehors aux mains 0 a 2, dedans depuis la main 3
    theta_D: (h) => h < 5, // dedans, puis dehors a la derniere main
    theta_R: always,
    phi_V: always,
    phi_D: always,
    phi_R: never,
  }

  async function revealedAt(k: number): Promise<string> {
    resetLive({ engine: aroundTruth(MIXED) })
    await requestPosition(k)
    livePlayer.goto(k)
    revealLive()
    return render(Live).body
  }

  it('exactement six phrases, une cle par etat : live.reveal.in ou live.reveal.out selon inside', async () => {
    const out = await revealedAt(9)
    const report = reportOf(out)
    expect(report.match(/data-testid="lv-reveal-sentence-/g)).toHaveLength(6)
    const verdict = revealSummary(posteriorAtPosition(9)!, liveTrueJ1())
    for (const id of PARAM_IDS) {
      const text = textOfTestid(out, `lv-reveal-sentence-${id}`)
      const within = verdict.params[id].inside
      expect(within).toBe(MIXED[id](9))
      const own = fixedPieces(within ? fr['live.reveal.in'] : fr['live.reveal.out'])
      const other = fixedPieces(within ? fr['live.reveal.out'] : fr['live.reveal.in'])
      for (const piece of own) expect(text).toContain(piece)
      expect(other.some((piece) => !own.includes(piece) && text.includes(piece))).toBe(false)
      expect(text).toContain(LEVEL)
    }
  })

  it('le compte et la main viennent du moteur', async () => {
    const out = await revealedAt(9)
    // theta_V, theta_R, phi_V, phi_D dedans ; theta_D (dehors des la main 5) et phi_R dehors : quatre.
    expect(textOfTestid(out, 'lv-reveal-count')).toBe(
      fr['live.reveal.count'].replace('{k}', '4').replace('{n}', '6').replace('{level}', LEVEL),
    )
    expect(textOfTestid(out, 'lv-reveal-at')).toBe(fr['live.reveal.at'].replace('{n}', '9'))
  })

  it('live.reveal.since seulement pour les parametres dedans depuis la main k jusqu\'a la derniere', async () => {
    const out = await revealedAt(9)
    expect(textOfTestid(out, 'lv-reveal-since-theta_V')).toBe(fr['live.reveal.since'].replace('{k}', '3'))
    for (const id of ['theta_R', 'phi_V', 'phi_D'] as const) {
      expect(textOfTestid(out, `lv-reveal-since-${id}`)).toBe(fr['live.reveal.since'].replace('{k}', '0'))
    }
    // Dehors a la derniere main : rien, jamais « depuis la main 0 » par defaut.
    expect(out).not.toContain('lv-reveal-since-theta_D')
    expect(out).not.toContain('lv-reveal-since-phi_R')
    expect(reportOf(out).match(/data-testid="lv-reveal-since-/g)).toHaveLength(4)
  })

  it('la main 0 : le rapport existe et nomme 0 mains', async () => {
    const out = await revealedAt(0)
    expect(textOfTestid(out, 'lv-reveal-at')).toBe(fr['live.reveal.at'].replace('{n}', '0'))
    expect(reportOf(out).match(/data-testid="lv-reveal-sentence-/g)).toHaveLength(6)
  })

  it('les nombres des phrases sont des composants : six TruthNumber et six intervalles du posterior, aucun flottant sans marque', async () => {
    const out = await revealedAt(9)
    const report = reportOf(out)
    expect(report.match(/data-source="truth"/g)).toHaveLength(6)
    expect(report.match(/data-source="posterior"/g)).toHaveLength(6)
    for (const id of PARAM_IDS) expect(report).toContain(`data-value="${String(truthOf(liveTrueJ1(), id))}"`)
    expect(unmarkedFloats(out)).toEqual([])
    expect(out).not.toContain('NaN')
    expect(report).not.toContain('{')
  })

  it('live.reveal.edge et live.truth.kind.note une fois chacun', async () => {
    const report = reportOf(await revealedAt(9))
    expect(report.split(fr['live.reveal.edge'])).toHaveLength(2)
    expect(report.split(fr['live.truth.kind.note'])).toHaveLength(2)
  })

  it('avant la revelation, le rapport n\'existe pas', () => {
    resetLive({ engine: aroundTruth(MIXED) })
    expect(render(Live).body).not.toContain('lv-reveal-report')
  })
})

describe('le texte d\'attente suit le prior (D-22) et ne promet rien pour ce J1', () => {
  const MISS = String(Math.round(100 * (1 - CREDIBLE_LEVEL)))

  it('{miss} vaut 5', () => {
    expect(MISS).toBe('5')
  })

  it('prior « Loi de generation » : live.reveal.expect.spec, en moyenne sur les J1 tires, et pas expect.other', () => {
    revealLive()
    const out = html()
    expect(live.prior).toBe('spec')
    const text = textOfTestid(out, 'lv-reveal-expect-spec')
    expect(text).toBe(fr['live.reveal.expect.spec'].replace('{level}', LEVEL).replace('{miss}', MISS))
    expect(text).toContain('en moyenne sur les J1 tirés de la loi de génération')
    expect(text).toContain('pas pour chaque J1')
    expect(out).not.toContain('lv-reveal-expect-other')
  })

  it.each(PRIOR_IDS.filter((id) => id !== 'spec'))('prior %s : live.reveal.expect.other seulement, aucune couverture promise', (prior) => {
    setLivePrior(prior)
    revealLive()
    const out = html()
    expect(textOfTestid(out, 'lv-reveal-expect-other')).toBe(
      fr['live.reveal.expect.other'].replace('{level}', LEVEL).replace('{miss}', MISS),
    )
    expect(out).not.toContain('lv-reveal-expect-spec')
    expect(reportOf(out)).not.toContain('en moyenne sur les J1')
  })

  it('en anglais : la phrase du prior bien specifie dit « on average over the P1s drawn from the generating law »', () => {
    setLocale('en')
    revealLive()
    const text = textOfTestid(html(), 'lv-reveal-expect-spec')
    expect(text).toContain('on average over the P1s drawn from the generating law')
    expect(text).toContain('not for each P1')
    expect(en['live.reveal.expect.spec']).toContain('{miss}')
  })
})

describe('marques de verite sur les graphiques', () => {
  it('avant la revelation : aucune marque', () => {
    const out = html()
    expect(out).not.toContain('lv-truth-mark')
    expect(out).not.toContain('lv-truth-line')
    expect(out).not.toContain(fr['live.legend.truth'])
  })

  it('apres : un losange et un trait a l\'abscisse de la vraie valeur sur chaque densite, une ligne a sa hauteur sur chaque bande', () => {
    revealLive()
    const out = html()
    const sy = linearScale([0, 1], [152, 20])
    for (const id of PARAM_IDS) {
      const truth = truthOf(liveTrueJ1(), id)
      const density = svgOf(out, `lv-density-${id}`)
      const mark = new RegExp(`<g[^>]*data-testid="lv-truth-mark-${id}"[^>]*>`).exec(density)
      expect(mark, `marque de ${id}`).not.toBeNull()
      expect(Number(attr(mark![0], 'data-x'))).toBeCloseTo(densityX(truth), 6)
      expect(density).toContain('data-shape="diamond"')
      const band = svgOf(out, `lv-band-${id}`)
      const line = new RegExp(`<g[^>]*data-testid="lv-truth-line-${id}"[^>]*>`).exec(band)
      expect(line, `ligne de ${id}`).not.toBeNull()
      expect(Number(attr(line![0], 'data-y'))).toBeCloseTo(sy(truth), 6)
      expect(band).toContain('data-shape="diamond"')
    }
    expect(out).toContain(fr['live.legend.truth'])
  })

  it('aucun <text> de SVG ne contient la valeur : la revelation n\'ajoute aucun texte aux graphiques', () => {
    const texts = (markup: string): string[] => [...markup.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]!)
    const before = html()
    revealLive()
    const after = html()
    for (const id of PARAM_IDS) {
      for (const testid of [`lv-density-${id}`, `lv-band-${id}`]) {
        expect(texts(svgOf(after, testid))).toEqual(texts(svgOf(before, testid)))
        for (const text of texts(svgOf(after, testid))) expect(text).not.toContain('≈')
      }
    }
  })

  it('une nouvelle graine retire les marques', () => {
    revealLive()
    setLiveSeed(11)
    expect(html()).not.toContain('lv-truth-mark')
  })
})
