import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { EM_MAX_ITERATIONS } from '../src/core/learn/estimate'
import { REPETITIONS, REPETITION_SIZES } from '../src/core/learn/repetitions'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import {
  PARAM_IDS,
  estStatus,
  estimation,
  resetEstimation,
  setEstP2Cursor,
  setEstSeed,
  setEstSize,
} from '../src/state/estimation.svelte'
import type { BatchIo } from '../src/state/batches'
import { setLocale } from '../src/state/locale.svelte'
import {
  cancelRepetitions,
  rep,
  repRecords,
  repStale,
  repStats,
  resetRepetitions,
  runRepetitions,
  setRepN,
  setRepParam,
} from '../src/state/repetitions.svelte'
import { UNIT_TICKS, tickLabel } from '../src/ui/charts/scale'
import { formatCount } from '../src/ui/format'
import RepetitionPlot from '../src/ui/RepetitionPlot.svelte'

// Repetitions de l'experience (EST-06, D-14) : le store lance le calcul par lots interruptibles, un seul a la fois, garde
// exactement les repetitions terminees en cas d'annulation, et ne relance jamais rien de lui-meme. Horloge et rendu de la
// main sont factices (30 ms par lecture de l'horloge : une repetition par lot de 25 ms, `yieldToUi` rendu tout de suite).

beforeEach(() => {
  resetEstimation()
  resetRepetitions()
  setLocale('fr')
})
afterEach(() => {
  resetEstimation()
  resetRepetitions()
  setLocale('fr')
})

type Fake = { io: BatchIo; yields: () => number; nowCalls: () => number }

/** io factice : `onYield(k)` est appele au k-ieme rendu de la main (pour annuler, ou regarder le rendu en cours de calcul). */
function fakeIo(onYield?: (k: number) => void): Fake {
  let clock = 0
  let yields = 0
  let nowCalls = 0
  return {
    io: {
      now: () => {
        nowCalls += 1
        clock += 30
        return clock
      },
      yieldToUi: async () => {
        yields += 1
        onYield?.(yields)
        await Promise.resolve()
      },
      isCancelled: () => false,
      onProgress: () => undefined,
    },
    yields: () => yields,
    nowCalls: () => nowCalls,
  }
}

/** Calcul court : annule apres `k` lots, donc `k` repetitions gardees (une repetition par lot avec l'horloge factice). */
async function runShort(k: number): Promise<void> {
  await runRepetitions(fakeIo((y) => (y === k ? cancelRepetitions() : undefined)).io)
}

const html = (): string => render(RepetitionPlot).body
const snapshot = (): string => JSON.stringify({ records: repRecords(), stats: repStats() })

describe('store des repetitions : calcul par lots (EST-06)', () => {
  it('ouvre vide : 200 repetitions, theta_V, rien de calcule', () => {
    expect(rep.status).toBe('empty')
    expect(rep.n).toBe(200)
    expect(rep.param).toBe('theta_V')
    expect(repRecords()).toHaveLength(0)
    expect(repStale()).toBe(false)
    const stats = repStats()
    for (const size of REPETITION_SIZES) {
      expect(stats[size]!.naive.count).toBe(0)
      expect(stats[size]!.naive.mean).toBeNull()
    }
  })

  it('100 repetitions : statut done, done = 100, six lignes de statistiques, aucun NaN', { timeout: 120_000 }, async () => {
    setRepN(100)
    await runRepetitions(fakeIo().io)
    expect(rep.status).toBe('done')
    expect(rep.done).toBe(100)
    expect(rep.total).toBe(100)
    expect(repRecords()).toHaveLength(100)
    expect(repRecords().map((r) => r.index)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1))
    const stats = repStats()
    expect(Object.keys(stats).map(Number)).toEqual([...REPETITION_SIZES])
    for (const size of REPETITION_SIZES) {
      for (const method of ['naive', 'em'] as const) {
        const s = stats[size]![method]
        expect(s.count + s.noData).toBe(100)
        for (const v of [s.mean, s.sd, s.bias]) if (v !== null) expect(Number.isFinite(v)).toBe(true)
      }
    }
    expect(html()).not.toContain('NaN')
  })

  it('deux lancements avec les memes reglages et la meme graine donnent exactement les memes statistiques', { timeout: 120_000 }, async () => {
    setRepN(100)
    await runRepetitions(fakeIo().io)
    const first = snapshot()
    await runRepetitions(fakeIo().io)
    expect(rep.status).toBe('done')
    expect(snapshot()).toBe(first)
  })

  it('500 repetitions commencent par les 200 de la meme graine (D-13)', { timeout: 180_000 }, async () => {
    setRepN(200)
    await runRepetitions(fakeIo().io)
    const head = JSON.stringify(repRecords())
    expect(repRecords()).toHaveLength(200)
    setRepN(500)
    await runRepetitions(fakeIo().io)
    expect(repRecords()).toHaveLength(500)
    expect(JSON.stringify(repRecords().slice(0, 200))).toBe(head)
  })

  it('un second lancement pendant un calcul est ignore : un seul calcul, ses 100 repetitions, une seule fois', { timeout: 120_000 }, async () => {
    setRepN(100)
    const second = fakeIo()
    const first = runRepetitions(fakeIo().io)
    expect(rep.status).toBe('running')
    await runRepetitions(second.io)
    expect(second.nowCalls()).toBe(0)
    expect(rep.status).toBe('running')
    await first
    expect(rep.status).toBe('done')
    expect(repRecords().map((r) => r.index)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1))
  })

  it('annulation apres le 3e lot : statut cancelled, done = repetitions des lots termines, statistiques sur ces 3', async () => {
    await runShort(3)
    expect(rep.status).toBe('cancelled')
    expect(rep.done).toBe(3)
    expect(repRecords()).toHaveLength(3)
    const stats = repStats()
    for (const size of REPETITION_SIZES) {
      for (const method of ['naive', 'em'] as const) expect(stats[size]![method].count + stats[size]![method].noData).toBe(3)
    }
    // Les trois repetitions gardees sont les trois premieres du calcul complet : rien n'est perdu ni invente.
    expect(repRecords().map((r) => r.index)).toEqual([1, 2, 3])
  })

  it('IN-07 : un calcul qui echoue garde les repetitions terminees, n\'est plus « en cours » et annonce l\'echec', async () => {
    const io = fakeIo((k) => {
      if (k === 2) throw new Error('panne simulee')
    }).io
    await expect(runRepetitions(io)).rejects.toThrow('panne simulee')
    expect(rep.status).toBe('cancelled')
    expect(rep.done).toBe(2)
    expect(repRecords()).toHaveLength(2)
    expect(estStatus.text).toBe(fr['est.rep.error'].replace('{k}', '2').replace('{n}', formatCount(200, 'fr')))
  })

  it('changer le nombre de repetitions ou le parametre ne relance rien et ne touche ni le statut ni les enregistrements', async () => {
    await runShort(2)
    const records = repRecords()
    const before = JSON.stringify(records)
    setRepN(500)
    setRepParam('phi_D')
    expect(rep.status).toBe('cancelled')
    expect(rep.done).toBe(2)
    expect(rep.total).toBe(200)
    // Seules les statistiques changent de parametre ; les enregistrements sont les memes, a l'identique.
    expect(repRecords()).toBe(records)
    expect(JSON.stringify(repRecords())).toBe(before)
  })

  it('une graine changee rend les resultats perimes sans rien effacer ni recalculer ; la taille de l\'historique non', async () => {
    await runShort(2)
    expect(repStale()).toBe(false)
    const records = repRecords()
    setEstSize(100)
    expect(repStale()).toBe(false)
    setEstSeed(12345)
    expect(repStale()).toBe(true)
    expect(repRecords()).toBe(records)
    expect(rep.status).toBe('cancelled')
    expect(rep.done).toBe(2)
  })

  it('une valeur hors grille leve RangeError et ne change rien', () => {
    expect(() => setRepN(250)).toThrow(RangeError)
    expect(rep.n).toBe(200)
    expect(() => setRepParam('theta_X')).toThrow(RangeError)
    expect(rep.param).toBe('theta_V')
    for (const n of REPETITIONS) expect(() => setRepN(n)).not.toThrow()
    for (const id of PARAM_IDS) expect(() => setRepParam(id)).not.toThrow()
  })

  it('la vraie valeur des statistiques est celle de l\'instantane du lancement, pas celle des reglages courants', async () => {
    await runShort(2)
    const truthAtRun = estimation().trueP1.bet.V.toNumber()
    const bias = repStats()[100]!.naive.bias
    const mean = repStats()[100]!.naive.mean
    expect(bias).not.toBeNull()
    expect(mean! - bias!).toBeCloseTo(truthAtRun, 12)
    setEstSeed(777) // reglage change : table perimee, mais coherente avec ses propres donnees
    expect(repStats()[100]!.naive.bias).toBe(bias)
  })
})

describe('RepetitionPlot : rendu serveur', () => {
  it('a vide : le bloc vide, les reglages, aucun graphique ni table', () => {
    const out = html()
    expect(out).toContain('id="est-repetitions"')
    expect(out).toContain(fr['est.rep.title'])
    expect(out).toContain(fr['est.rep.empty.title'])
    expect(out).toContain(fr['est.rep.empty.body'])
    expect(out).not.toContain('est-rep-plot')
    expect(out).not.toContain('est-rep-table')
    expect(out).not.toContain('est-rep-stale')
    for (const n of REPETITIONS) expect(out).toContain(`data-testid="est-rep-n-${n}"`)
    for (const id of PARAM_IDS) expect(out).toContain(`data-testid="est-rep-param-${id}"`)
    expect(out).toContain('data-testid="est-rep-run"')
    expect(out).not.toContain('est-rep-cancel')
    expect(out).not.toContain('aria-disabled')
    expect(out).not.toContain('NaN')
  })

  it('200 repetitions et theta_V sont choisis par defaut', () => {
    const out = html()
    expect(/data-testid="est-rep-n-200"/.test(out)).toBe(true)
    expect(/<input[^>]*checked[^>]*data-testid="est-rep-n-200"|<input[^>]*data-testid="est-rep-n-200"[^>]*checked/.test(out)).toBe(true)
    expect(/<input[^>]*data-testid="est-rep-param-theta_V"[^>]*checked|<input[^>]*checked[^>]*data-testid="est-rep-param-theta_V"/.test(out)).toBe(true)
  })

  it('pendant le calcul : progression, bouton Arreter, aria-busy vrai, lancement aria-disabled', async () => {
    let during = ''
    await runRepetitions(
      fakeIo((y) => {
        if (y === 2) {
          during = html()
          cancelRepetitions()
        }
      }).io,
    )
    expect(during).toContain('data-testid="est-rep-progress"')
    expect(during).toContain('data-testid="est-rep-cancel"')
    expect(during).toContain('aria-busy="true"')
    expect(during).toContain(fr['est.rep.cancel'])
    expect(/<button[^>]*data-testid="est-rep-run"[^>]*aria-disabled="true"|<button[^>]*aria-disabled="true"[^>]*data-testid="est-rep-run"/.test(during)).toBe(true)
    expect(during).not.toMatch(/<button[^>]*\sdisabled[\s>]/)
    // Apres l'annulation : plus de progression, aria-busy faux, le nombre exact de repetitions gardees est dit.
    const after = html()
    expect(after).not.toContain('est-rep-progress')
    expect(after).toContain('aria-busy="false"')
    expect(after).toContain(fr['est.rep.cancelled'].replace('{k}', '2').replace('{n}', '200'))
  })

  it('apres un calcul : six lignes de statistiques, effectifs de la table, aucun NaN', async () => {
    await runShort(4)
    const out = html()
    expect(out).toContain('data-testid="est-rep-table"')
    for (const size of REPETITION_SIZES) {
      for (const method of ['naive', 'em']) expect(out).toContain(`data-testid="est-rep-row-${size}-${method}"`)
    }
    expect(out).toContain(fr['est.rep.table.caption'].replace('{param}', 'θV'))
    expect(out).toContain(fr['est.rep.ci.note'])
    expect(out).not.toContain('NaN')
    // Le naif donne un effectif entier par ligne : revelees ou non, 4 repetitions au plus.
    const count = /data-testid="est-rep-count-100-naive"[^>]*>(\d+)</.exec(out)
    expect(count).not.toBeNull()
    expect(Number(count![1])).toBeLessThanOrEqual(4)
  })

  it('WR-04 : chaque phrase de non-convergence nomme la taille d\'historique qu\'elle compte', { timeout: 120_000 }, async () => {
    await runShort(8)
    const stats = repStats()
    const sizes = REPETITION_SIZES.filter((size) => stats[size]!.notConverged >= 1)
    expect(sizes.length, 'au moins une taille sans convergence en 8 repetitions').toBeGreaterThanOrEqual(1)
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const dict = lang === 'fr' ? fr : en
      const out = html()
      for (const size of sizes) {
        const found = new RegExp(`<p[^>]*data-testid="est-rep-notconverged-${size}"[^>]*>([\\s\\S]*?)</p>`).exec(out)
        expect(found, `${lang} ${size}`).not.toBeNull()
        const text = textOf(found![1]!)
        const expected = dict['est.rep.notconverged']
          .replace('{size}', formatCount(size, lang))
          .replace('{k}', formatCount(stats[size]!.notConverged, lang))
          .replace('{n}', formatCount(8, lang))
          .replace('{max}', formatCount(EM_MAX_ITERATIONS, lang))
        expect(text, `${lang} ${size}`).toBe(expected.replace(/\s+/g, ' '))
        // La taille est ecrite comme dans l'etiquette du groupe : « 1 000 donnes » / « 1,000 deals ».
        expect(text, `${lang} ${size}`).toContain(dict['est.rep.size'].replace('{n}', formatCount(size, lang)).replace(/\s+/g, ' '))
      }
    }
  })

  it('un parametre phi affiche la phrase sur le naif de phi ; un parametre theta non', async () => {
    await runShort(2)
    expect(html()).not.toContain('est-rep-naive-phi')
    setRepParam('phi_R')
    const out = html()
    expect(out).toContain('data-testid="est-rep-naive-phi"')
    expect(out).toContain(fr['est.rep.naive.phi'])
  })

  it('des reglages changes apres un calcul : bandeau perime au-dessus de la table, rien recalcule', async () => {
    await runShort(2)
    expect(html()).not.toContain('est-rep-stale')
    setEstSeed(4242)
    const out = html()
    expect(out).toContain('data-testid="est-rep-stale"')
    expect(out).toContain(fr['est.rep.stale'])
    expect(out.indexOf('est-rep-stale')).toBeLessThan(out.indexOf('est-rep-table'))
    expect(rep.done).toBe(2)
  })
})

// ---- Tache 2 : nuage de points deterministe, etat perime, lecture calculee ----

const SRC = fileURLToPath(new URL('../src', import.meta.url))
const source = (path: string): string => readFileSync(`${SRC}/${path}`, 'utf8')

/** Texte visible d'un fragment : commentaires de rendu et balises retires, blancs reduits. */
function textOf(fragment: string): string {
  return fragment
    .replace(/<!--.*?-->/g, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Meme reduction des blancs que `textOf`, pour comparer un texte du catalogue a un texte rendu. */
const norm = (text: string): string => text.replace(/\s+/g, ' ').trim()

/** Le SVG du nuage de points, de sa balise ouvrante a sa fermeture. */
function plotOf(markup: string): string {
  const start = markup.search(/<svg\b[^>]*data-testid="est-rep-plot"/)
  if (start < 0) throw new Error('svg data-testid="est-rep-plot" absent du rendu')
  return markup.slice(start, markup.indexOf('</svg>', start) + 6)
}

/** Du `data-testid` donne jusqu'au suivant : le contenu d'un groupe qui n'en contient pas d'autre. */
function chunkOf(markup: string, testid: string): string {
  const start = markup.indexOf(`data-testid="${testid}"`)
  if (start < 0) throw new Error(`data-testid="${testid}" absent du rendu`)
  const next = markup.indexOf('data-testid="', start + 1)
  return markup.slice(start, next < 0 ? undefined : next)
}

const shapes = (fragment: string, shape: string): number => (fragment.match(new RegExp(`data-shape="${shape}"`, 'g')) ?? []).length

/** Contenu textuel de chaque balise <text> du SVG. */
const svgTexts = (svg: string): string[] => [...svg.matchAll(/<text\b[^>]*>(.*?)<\/text>/gs)].map((m) => textOf(m[1]!))

/** Calcul de 100 repetitions (horloge factice), sans autre reglage. */
async function run100(): Promise<void> {
  setRepN(100)
  await runRepetitions(fakeIo().io)
}

describe('charts/jitter.ts : decalage vertical deterministe', () => {
  it('jitter(0) = 0, jitter(1) = 0,618..., toutes les valeurs de 0 a 499 dans [0, 1), meme indice meme valeur', async () => {
    const { jitter } = await import('../src/ui/charts/jitter')
    expect(jitter(0)).toBe(0)
    expect(jitter(1)).toBeCloseTo(0.6180339887, 9)
    for (let i = 0; i < 500; i++) {
      const v = jitter(i)
      expect(v, `jitter(${i})`).toBeGreaterThanOrEqual(0)
      expect(v, `jitter(${i})`).toBeLessThan(1)
      expect(jitter(i)).toBe(v)
    }
  })

  it('n\'utilise jamais le generateur aleatoire du navigateur (ni dans jitter, ni dans le graphique)', () => {
    expect(source('ui/charts/jitter.ts')).not.toContain('Math.random')
    expect(source('ui/RepetitionPlot.svelte')).not.toContain('Math.random')
    expect(source('state/repetitions.svelte.ts')).not.toContain('Math.random')
  })
})

describe('RepetitionPlot : nuage de points (D-14, D-17)', () => {
  it('apres 100 repetitions : trois groupes de deux bandes, un carre creux par estimation naive, un disque par estimation EM', { timeout: 120_000 }, async () => {
    await run100()
    const out = html()
    const svg = plotOf(out)
    expect(svg).toContain('viewBox="0 0 360 288"')
    expect(svg).toContain('role="img"')
    for (const size of REPETITION_SIZES) {
      for (const method of ['naive', 'em']) {
        expect(svg, `bande ${size} ${method}`).toContain(`data-testid="est-rep-points-${size}-${method}"`)
        const count = Number(new RegExp(`data-testid="est-rep-count-${size}-${method}"[^>]*>(\\d+)<`).exec(out)![1])
        const points = chunkOf(svg, `est-rep-points-${size}-${method}`)
        expect(shapes(points, method === 'naive' ? 'square' : 'disc'), `marques ${size} ${method}`).toBe(count)
        expect(shapes(points, method === 'naive' ? 'disc' : 'square')).toBe(0)
      }
    }
    // Une ligne de la vraie valeur, et sous chaque bande un triangle de moyenne.
    expect(svg).toContain('data-testid="est-rep-truth"')
    for (const size of REPETITION_SIZES) {
      for (const method of ['naive', 'em']) expect(shapes(chunkOf(svg, `est-rep-stat-${size}-${method}`), 'triangle')).toBe(1)
    }
    // Les points sont a opacite 0,6 quand rien n'est perime.
    expect(chunkOf(svg, 'est-rep-points-100-naive')).toMatch(/opacity="0\.6"/)
    expect(out).not.toContain('NaN')
  })

  it('deux rendus successifs du meme etat produisent un SVG identique octet pour octet', { timeout: 120_000 }, async () => {
    await run100()
    expect(plotOf(html())).toBe(plotOf(html()))
  })

  it('phi_V avec un J2 qui ne mise jamais : aucune marque, et la phrase est.rep.nodata avec le bon nombre', { timeout: 120_000 }, async () => {
    for (const card of ['V', 'D', 'R'] as const) setEstP2Cursor('bet', card, 0)
    setRepParam('phi_V')
    await run100()
    const out = html()
    const svg = plotOf(out)
    for (const size of REPETITION_SIZES) {
      for (const method of ['naive', 'em']) {
        const points = chunkOf(svg, `est-rep-points-${size}-${method}`)
        expect(shapes(points, 'square') + shapes(points, 'disc'), `${size} ${method}`).toBe(0)
      }
    }
    const sentence = fr['est.rep.nodata'].replace('{k}', '100')
    expect(out.split(sentence).length - 1).toBe(6)
    expect(out).not.toContain('NaN')
  })

  it('IN-09 : une barre ± un ecart-type coupee a 0 ou 1 perd sa butee de ce cote, et une note le dit', { timeout: 120_000 }, async () => {
    setRepParam('theta_D') // vraie valeur 0 : les estimations EM collent a 0, leur ecart-type depasse la moyenne
    await run100()
    const stats = repStats()
    const out = html()
    const svg = plotOf(out)
    let clamped = 0
    let whole = 0
    for (const size of REPETITION_SIZES) {
      for (const method of ['naive', 'em'] as const) {
        const s = stats[size]![method]
        if (s.mean === null || s.sd === null) continue
        const loOpen = s.mean - s.sd < 0
        const hiOpen = s.mean + s.sd > 1
        // Le groupe de la barre seul : le morceau qui suit la derniere bande s'etend jusqu'a la ligne de la vraie valeur.
        const chunk = /<g\b[^>]*class="sd\b[^"]*"[^>]*>[\s\S]*?<\/g>/.exec(chunkOf(svg, `est-rep-stat-${size}-${method}`))![0]
        const lines = (chunk.match(/<line\b/g) ?? []).length
        expect(lines, `${size} ${method}`).toBe(3 - (loOpen ? 1 : 0) - (hiOpen ? 1 : 0))
        expect(chunk).toContain(`data-lo-open="${loOpen}"`)
        expect(chunk).toContain(`data-hi-open="${hiOpen}"`)
        if (loOpen || hiOpen) clamped += 1
        else whole += 1
      }
    }
    expect(clamped, 'au moins une barre coupee').toBeGreaterThan(0)
    expect(whole + clamped).toBeGreaterThan(0)
    expect(out).toContain('data-testid="est-rep-sd-clamped"')
    expect(out).toContain(fr['est.rep.sd.clamped'])
    // Le texte alternatif du graphique le dit aussi.
    const alt = /<p class="visually-hidden[^"]*" id="est-rep-alt">([\s\S]*?)<\/p>/.exec(out)
    expect(alt).not.toBeNull()
    expect(textOf(alt![1]!)).toContain(norm(fr['est.rep.sd.clamped']))
  })

  it('IN-09 : sans barre coupee, ni note ni butee manquante (theta_R, vraie valeur 1/2)', { timeout: 120_000 }, async () => {
    setRepParam('theta_R')
    await run100()
    const stats = repStats()
    const anyClamped = REPETITION_SIZES.some((size) =>
      (['naive', 'em'] as const).some((m) => {
        const s = stats[size]![m]
        return s.mean !== null && s.sd !== null && (s.mean - s.sd < 0 || s.mean + s.sd > 1)
      }),
    )
    expect(anyClamped).toBe(false)
    const out = html()
    expect(out).not.toContain('data-testid="est-rep-sd-clamped"')
    expect(out).not.toContain('data-lo-open="true"')
    expect(out).not.toContain('data-hi-open="true"')
  })

  it('apres un changement de graine : bandeau perime et chaque marque du nuage a l\'opacite 0,3', { timeout: 120_000 }, async () => {
    await run100()
    setEstSeed(99)
    const out = html()
    expect(out).toContain('data-testid="est-rep-stale"')
    const marks = [...plotOf(out).matchAll(/<g\b[^>]*data-shape="[a-z]+"[^>]*>/g)].map((m) => m[0])
    expect(marks.length).toBeGreaterThan(0)
    for (const mark of marks) expect(mark, mark).toMatch(/opacity="0\.3"/)
  })

  it('chaque <text> du SVG est un texte traduit ou une graduation de scale.ts, dans les deux langues', { timeout: 120_000 }, async () => {
    await run100()
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const allowed = new Set<string>([lang === 'fr' ? fr['est.rep.mark.true'] : en['est.rep.mark.true']])
      for (const x of UNIT_TICKS) allowed.add(tickLabel(x, lang))
      for (const size of REPETITION_SIZES) {
        // textOf reduit tous les blancs (U+202F, U+00A0 compris) a une espace ordinaire : les attendus de meme.
        const label = (lang === 'fr' ? fr : en)['est.rep.size'].replace('{n}', formatCount(size, lang))
        const cut = label.lastIndexOf(' ')
        allowed.add(norm(label.slice(0, cut)))
        allowed.add(norm(label.slice(cut + 1)))
      }
      for (const x of UNIT_TICKS) allowed.add(norm(tickLabel(x, lang)))
      const texts = svgTexts(plotOf(html()))
      expect(texts.length).toBeGreaterThan(0)
      for (const text of texts) expect(allowed.has(text), `<text> « ${text} » hors de l'ensemble autorise (${lang})`).toBe(true)
    }
  })

  it('est.rep.reading : ecarts-types et moyennes de la table aux tailles extremes, vraie valeur exacte, jamais « biais » avant l\'indice', { timeout: 120_000 }, async () => {
    await run100()
    const out = html()
    const start = out.indexOf('data-testid="est-rep-reading"')
    expect(start).toBeGreaterThan(-1)
    const block = out.slice(out.lastIndexOf('<', start), out.indexOf('</div>', start))
    const text = textOf(block)
    expect(text).toContain(norm(fr['est.rep.hint']))
    expect(text.replace(norm(fr['est.rep.hint']), '')).not.toMatch(/biais/i)
    expect(text).not.toContain('NaN')
    const stats = repStats()
    const first = REPETITION_SIZES[0]
    const last = REPETITION_SIZES[2]
    const wanted: [string, number | null][] = [
      ['nsd1', stats[first]!.naive.sd],
      ['nsd3', stats[last]!.naive.sd],
      ['nm1', stats[first]!.naive.mean],
      ['nm3', stats[last]!.naive.mean],
      ['esd1', stats[first]!.em.sd],
      ['esd3', stats[last]!.em.sd],
      ['em1', stats[first]!.em.mean],
      ['em3', stats[last]!.em.mean],
    ]
    for (const [key, value] of wanted) {
      const tag = new RegExp(`<[^>]*data-testid="est-rep-reading-${key}"[^>]*>`).exec(block)
      expect(tag, key).not.toBeNull()
      if (value !== null) expect(tag![0], key).toContain(`data-value="${String(value)}"`)
    }
    // La vraie valeur est exacte : un Frac, jamais un flottant.
    const truth = estimation().trueP1.bet.V.toString()
    expect(block).toMatch(new RegExp(`data-testid="est-rep-reading-true"[^>]*>(?:\\s|<!--.*?-->)*<span[^>]*data-value="${truth}"`))
  })
})
