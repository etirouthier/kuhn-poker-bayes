import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CARDS, type Card } from '../src/core/kuhn/network'
import { countPatterns, type EstHand } from '../src/core/learn/patterns'
import { em, informativeCounts, naive } from '../src/core/learn/estimate'

// Le naif et l'EM web par motifs contre la reference Python : naif a l'identique (toBe, null compris),
// parametres a 1e-12, log-vraisemblance a 1e-10, iteration d'arret et drapeau converged identiques.

type Cpd = Record<Card, number>
type MaybeCpd = Record<Card, number | null>
type Trace = { k: number; loglik: number; theta: Cpd; phi: Cpd }[]
type WeightPair = Record<Card, [number, number]>

const read = <T>(name: string): T => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf-8')) as T

const datasets = read<{ datasets: { name: string; hands: EstHand[] }[] }>('datasets.json')
const estimators = read<{
  results: {
    dataset: string
    naive: { theta: MaybeCpd; phi: MaybeCpd }
    em_ml: { iterations: number; trace: Trace }
  }[]
}>('estimators.json')
const emStop = read<{
  tol: number
  cases: {
    name: string
    hands: EstHand[]
    iterations: number
    stop_k: number
    converged: boolean
    theta: MaybeCpd
    phi: MaybeCpd
    no_data: { theta: Card[]; phi: Card[] }
    trace: Trace
    informative: { bet: Record<Card, number>; call: Record<Card, number> }
    weights: { bet: WeightPair; call: WeightPair }
    naive: { theta: MaybeCpd; phi: MaybeCpd }
  }[]
}>('em_stop.json')

const PARAM_TOL = 1e-12
const LOGLIK_TOL = 1e-10

let compared = 0
function close(got: number, want: number, tol: number, what: string): void {
  compared += 1
  expect(Math.abs(got - want), `${what} : ${got} contre ${want}`).toBeLessThanOrEqual(tol)
}

function sameTrace(got: { k: number; loglik: number; theta: Cpd; phi: Cpd }[], want: Trace, label: string): void {
  expect(got.map((s) => s.k), `${label} : indices k`).toEqual(want.map((s) => s.k))
  for (const [i, w] of want.entries()) {
    const g = got[i]!
    close(g.loglik, w.loglik, LOGLIK_TOL, `${label} k=${w.k} loglik`)
    for (const c of CARDS) {
      close(g.theta[c], w.theta[c], PARAM_TOL, `${label} k=${w.k} theta_${c}`)
      close(g.phi[c], w.phi[c], PARAM_TOL, `${label} k=${w.k} phi_${c}`)
    }
  }
}

describe('golden estimateurs : lecture des fixtures', () => {
  it('lit 3 jeux de donnees, 3 resultats et 5 cas d\'arret (une fixture tronquee ne passe pas)', () => {
    expect(datasets.datasets).toHaveLength(3)
    expect(estimators.results).toHaveLength(3)
    expect(emStop.cases).toHaveLength(5)
    expect(emStop.tol).toBe(1e-9)
  })
})

describe('golden naif : identique a Python (toBe, null compris)', () => {
  const sets = [
    ...datasets.datasets.map((d) => ({ name: d.name, hands: d.hands, want: estimators.results.find((r) => r.dataset === d.name)!.naive })),
    ...emStop.cases.map((c) => ({ name: c.name, hands: c.hands, want: c.naive })),
  ]
  for (const s of sets) {
    it(s.name, () => {
      const got = naive(countPatterns(s.hands))
      for (const c of CARDS) {
        expect(got.theta[c], `theta_${c}`).toBe(s.want.theta[c])
        expect(got.phi[c], `phi_${c}`).toBe(s.want.phi[c])
        compared += 2
      }
    })
  }
})

describe('golden EM a nombre d\'iterations fixe (tol = 0)', () => {
  for (const r of estimators.results) {
    it(r.dataset, () => {
      const hands = datasets.datasets.find((d) => d.name === r.dataset)!.hands
      const got = em(countPatterns(hands), { maxIterations: r.em_ml.iterations, tol: 0 })
      expect(got.status).toBe('ok')
      expect(got.trace).toHaveLength(r.em_ml.iterations + 1)
      expect(got.stopK).toBe(r.em_ml.iterations)
      expect(got.converged).toBe(false)
      sameTrace(got.trace, r.em_ml.trace, r.dataset)
    })
  }
})

describe('golden EM avec critere d\'arret (em_stop.json)', () => {
  for (const c of emStop.cases) {
    describe(c.name, () => {
      const counts = countPatterns(c.hands)
      const got = em(counts, { maxIterations: c.iterations, tol: emStop.tol })

      it('s\'arrete a la meme iteration, meme drapeau converged', () => {
        expect(got.status).toBe('ok')
        expect(got.stopK).toBe(c.stop_k)
        expect(got.converged).toBe(c.converged)
        compared += 1
      })

      it('trace : parametres a 1e-12, log-vraisemblance a 1e-10', () => {
        expect(got.trace).toHaveLength(c.stop_k + 1)
        sameTrace(got.trace, c.trace, c.name)
      })

      it('parametres finaux : null pour un parametre sans donnee, jamais 0, 1/2 ni NaN', () => {
        expect(got.noData).toEqual(c.no_data)
        for (const card of CARDS) {
          for (const [name, mine, want] of [
            ['theta', got.theta[card], c.theta[card]],
            ['phi', got.phi[card], c.phi[card]],
          ] as const) {
            if (want === null) expect(mine, `${name}_${card}`).toBeNull()
            else close(mine as number, want, PARAM_TOL, `${name}_${card} final`)
          }
        }
      })

      it('comptes informatifs : entiers egaux', () => {
        const info = informativeCounts(counts)
        for (const card of CARDS) {
          expect(info.bet[card]).toBe(c.informative.bet[card])
          expect(info.call[card]).toBe(c.informative.call[card])
          expect(Number.isInteger(info.bet[card])).toBe(true)
          compared += 2
        }
      })

      it('poids totaux de l\'EM a 1e-12', () => {
        expect(got.weights).not.toBeNull()
        if (got.weights === null) return
        for (const card of CARDS) {
          for (const i of [0, 1] as const) {
            close(got.weights.bet[card][i], c.weights.bet[card][i], PARAM_TOL, `bet ${card}[${i}]`)
            close(got.weights.call[card][i], c.weights.call[card][i], PARAM_TOL, `call ${card}[${i}]`)
          }
        }
      })
    })
  }

  it('le cas capte a 20 iterations n\'est pas converge', () => {
    const capped = emStop.cases.find((c) => c.iterations === 20)!
    expect(capped.converged).toBe(false)
    expect(capped.stop_k).toBe(20)
  })

  it('le cas "J2 ne mise jamais apres un check" : phi final nul pour les trois cartes', () => {
    const c = emStop.cases.find((x) => x.name.includes('j2_jamais_mise'))!
    const got = em(countPatterns(c.hands), { maxIterations: c.iterations, tol: emStop.tol })
    expect(got.phi).toEqual({ V: null, D: null, R: null })
    expect(got.noData.phi).toEqual(['V', 'D', 'R'])
  })

  it('tol = 0 : exactement 200 iterations, jamais converge', () => {
    const c = emStop.cases[0]!
    const got = em(countPatterns(c.hands), { tol: 0 })
    expect(got.trace).toHaveLength(201)
    expect(got.stopK).toBe(200)
    expect(got.converged).toBe(false)
  })

  it('a compare des centaines de valeurs (un tableau vide ne passe pas)', () => {
    expect(compared).toBeGreaterThan(500)
  })
})
