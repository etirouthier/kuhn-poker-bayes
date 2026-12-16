import { afterAll, describe, expect, it } from 'vitest'
import { NASH_P2, type P1Cpd } from '../src/core/kuhn/network'
import { countPatterns, type EstHand, type PatternCounts } from '../src/core/learn/patterns'
import { toNumberCpd } from '../src/core/match/script'
import { deriveSeed, mulberry32 } from '../src/core/rng'
import { gibbsPosterior } from '../src/core/posterior/gibbs'
import { posteriorAt } from '../src/core/posterior/posterior'
import { PARAM_IDS, type PriorId } from '../src/core/posterior/priors'
import { drawJ1, observe, stageOneScripts } from '../src/core/posterior/session'
import { mixQuantile } from '../src/core/posterior/special'
import { sufficientStats, toEstHand } from '../src/core/posterior/stats'

// Couverture des intervalles a 95 % a queues egales (D-09), mesuree par simulation avant que la phrase de
// revelation de D-22 (plans 04-13 et 04-15) soit montree. Ce que D-22 affirme : la couverture est vraie EN
// MOYENNE sur les J1 tires de la loi de generation (le prior `spec`, D-01, D-17), pas pour chaque J1 pris un a
// un ; un J1 au bord de sa loi est manque bien plus souvent que 1 fois sur 20 ; un prior trop confiant couvre
// nettement moins. Chaque bande est a au moins 4 erreurs types de 0,95 (par exemple 6 000 intervalles : erreur
// type de l'ordre de 0,003 a 0,004 en tenant compte de la correlation entre les six parametres d'un meme jeu),
// donc un test stable sur ses graines fixes qui echoue signale un defaut du moteur (parametres du prior D-17,
// donnees manquantes au hasard D-11, quantile a queues egales D-09, Gibbs), jamais une bande a elargir.
//
// Mesures de revision avec le moteur du spike sur trois blocs de graines : (a) 0,947 a 0,953 en tout et 0,939 a
// 0,958 par parametre, (b) 0,951 a 0,955, (c) 0,949 a 0,953, (d) 0,383, (e) phi_R manque 41 a 45 % ; 04-RESEARCH
// Q6 donne 0,949 a 0,954 a 30 mains. Les mesures de cette execution sont emises par la ligne `console.info`
// prefixee `[04-07] couverture`, recopiee dans 04-07-SUMMARY.md.
//
// Le test ne lit aucune carte cachee : il ne voit que des `ObservedHand` passees par `toEstHand` (D-11).
const TIMEOUT = 120_000
const P2 = toNumberCpd(NASH_P2)
const EDGE_TAG = 0x65646765
const EDGE_CUT = 0.98

type Case = { truth: P1Cpd<number>; counts: PatternCounts }

const cache = new Map<string, Case>()

/** Vraie valeur d'un parametre dans l'ordre de PARAM_IDS : theta_c = bet[c], phi_c = call[c]. */
function truthOf(cpd: P1Cpd<number>, p: (typeof PARAM_IDS)[number]): number {
  const card = p.slice(-1) as 'V' | 'D' | 'R'
  return p.startsWith('theta_') ? cpd.bet[card] : cpd.call[card]
}

/**
 * J1 tire de la loi de generation (ou son phi_R remplace par `override`), et les effectifs des n premieres
 * mains de l'etape 1 jouees contre Nash, vues par l'apprenant. Memoise : (a) et (d) lisent les memes jeux.
 */
function simulateCase(seed: number, n: number, override?: { phiR: number }): Case {
  const key = `${seed}:${n}:${override?.phiR ?? ''}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const drawn = drawJ1(seed)
  const truth: P1Cpd<number> = override === undefined ? drawn : { bet: drawn.bet, call: { ...drawn.call, R: override.phiR } }
  const hands: EstHand[] = stageOneScripts(seed, n).map((s) => toEstHand(observe(truth, P2, s).observed))
  const made = { truth, counts: countPatterns(hands) }
  cache.set(key, made)
  return made
}

type Share = { hits: number; total: number; perParam: Record<string, { hits: number; total: number }> }

function emptyShare(): Share {
  const perParam: Share['perParam'] = {}
  for (const p of PARAM_IDS) perParam[p] = { hits: 0, total: 0 }
  return { hits: 0, total: 0, perParam }
}

/** A truth is covered when lo <= v <= hi, bounds included (the rule of the reveal, D-03). */
function tally(share: Share, p: string, v: number, lo: number, hi: number): void {
  const inside = lo <= v && v <= hi
  share.total += 1
  share.perParam[p]!.total += 1
  if (inside) {
    share.hits += 1
    share.perParam[p]!.hits += 1
  }
}

function rate(s: { hits: number; total: number }): number {
  return s.hits / s.total
}

function exactShare(prior: PriorId, seeds: number, n: number): Share {
  const share = emptyShare()
  for (let seed = 1; seed <= seeds; seed++) {
    const { truth, counts } = simulateCase(seed, n)
    const r = posteriorAt(counts, prior, seed)
    expect(r.method, `graine ${seed}`).toBe('exact')
    for (const p of PARAM_IDS) tally(share, p, truthOf(truth, p), r.params[p].lo, r.params[p].hi)
  }
  return share
}

const measured: Record<string, string> = {}

afterAll(() => {
  const line = Object.entries(measured)
    .map(([k, v]) => `${k} ${v}`)
    .join(' ; ')
  console.info(`[04-07] couverture ${line}`)
})

const fmt = (x: number): string => x.toFixed(3)

describe('couverture des intervalles a 95 % sur des J1 tires de la loi de generation (D-22, LIVE-02)', () => {
  it('(a) prior spec, exact, 30 mains, 1 000 J1 : 6 000 intervalles dans [0,935 ; 0,965], chaque parametre dans [0,92 ; 0,98]', { timeout: TIMEOUT }, () => {
    const share = exactShare('spec', 1000, 30)
    expect(share.total).toBe(6000)
    const overall = rate(share)
    measured['(a) exact n=30'] =
      `${fmt(overall)} en tout, par parametre ${PARAM_IDS.map((p) => `${p} ${fmt(rate(share.perParam[p]!))}`).join(' ')}`
    expect(overall).toBeGreaterThanOrEqual(0.935)
    expect(overall).toBeLessThanOrEqual(0.965)
    for (const p of PARAM_IDS) {
      const r = rate(share.perParam[p]!)
      expect(r, p).toBeGreaterThanOrEqual(0.92)
      expect(r, p).toBeLessThanOrEqual(0.98)
    }
  })

  it('(b) prior spec, exact, 100 mains, 400 J1 : 2 400 intervalles dans [0,93 ; 0,97]', { timeout: TIMEOUT }, () => {
    const share = exactShare('spec', 400, 100)
    expect(share.total).toBe(2400)
    const overall = rate(share)
    measured['(b) exact n=100'] = fmt(overall)
    expect(overall).toBeGreaterThanOrEqual(0.93)
    expect(overall).toBeLessThanOrEqual(0.97)
  })

  it('(c) prior spec, Gibbs force, 100 mains, 300 J1 : 1 800 intervalles dans [0,925 ; 0,975]', { timeout: TIMEOUT }, () => {
    const share = emptyShare()
    for (let seed = 1; seed <= 300; seed++) {
      const { truth, counts } = simulateCase(seed, 100)
      const g = gibbsPosterior(sufficientStats(counts), 'spec', seed)
      for (const p of PARAM_IDS) {
        const m = g.marginal(p)
        tally(share, p, truthOf(truth, p), mixQuantile(m, 0.025), mixQuantile(m, 0.975))
      }
    }
    expect(share.total).toBe(1800)
    const overall = rate(share)
    measured['(c) gibbs n=100'] = fmt(overall)
    expect(overall).toBeGreaterThanOrEqual(0.925)
    expect(overall).toBeLessThanOrEqual(0.975)
  })

  it('(d) prior wrong (trop confiant), 30 mains, 300 J1 : au plus 0,80 ; la phrase de revelation ne promet rien avec ce prior', { timeout: TIMEOUT }, () => {
    const share = exactShare('wrong', 300, 30)
    expect(share.total).toBe(1800)
    const overall = rate(share)
    measured['(d) wrong n=30'] = fmt(overall)
    expect(overall).toBeLessThanOrEqual(0.8)
  })

  it('(e) phi_R tire au-dela de 0,98 : l intervalle le manque au moins 25 % des fois', { timeout: TIMEOUT }, () => {
    let missed = 0
    const sets = 300
    for (let seed = 1; seed <= sets; seed++) {
      // Beta(3, 1) conditionnee a phi_R > 0,98 : la fonction de repartition de Beta(3, 1) est x^3.
      const u = mulberry32(deriveSeed(seed, EDGE_TAG)).next()
      const v = Math.cbrt(EDGE_CUT ** 3 + u * (1 - EDGE_CUT ** 3))
      expect(v).toBeGreaterThan(EDGE_CUT)
      expect(v).toBeLessThan(1)
      const { counts } = simulateCase(seed, 30, { phiR: v })
      const r = posteriorAt(counts, 'spec', seed)
      const { lo, hi } = r.params.phi_R
      if (!(lo <= v && v <= hi)) missed += 1
    }
    const rateMissed = missed / sets
    measured['(e) phi_R > 0,98 manque'] = fmt(rateMissed)
    expect(rateMissed).toBeGreaterThanOrEqual(0.25)
  })
})
