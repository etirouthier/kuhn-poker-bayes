import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { REPETITIONS, REPETITION_SIZES } from '../src/core/learn/repetitions'
import { fr } from '../src/i18n/fr'
import { PARAM_IDS, estimation, resetEstimation, setEstSeed, setEstSize } from '../src/state/estimation.svelte'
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
