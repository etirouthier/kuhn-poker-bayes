import { describe, expect, it } from 'vitest'
import {
  CREDIBLE_LEVEL,
  DENSITY_POINTS,
  EXACT_BUDGET,
  HAND_AXIS_STEPS,
  handAxisMax,
} from '../src/core/posterior/constants'
import { PARAM_IDS, PRIORS, PRIOR_IDS, priorMean, priorStrength } from '../src/core/posterior/priors'
import {
  QUANTILE_MAX_ITER,
  betaCdf,
  betaPdf,
  lBeta,
  lf,
  mixCdf,
  mixMean,
  mixPdf,
  mixQuantile,
  type BetaMixture,
} from '../src/core/posterior/special'
import { floatToRational } from '../src/core/num/dyadic'
import { Rational } from '../src/core/num/rational'

// LIVE-02 / LIVE-04 : priors, Beta regularisee, densite et quantile de melange, valides contre un oracle
// EXACT ecrit ici (jamais recopie du moteur) : la somme binomiale finie en Rational. Pour a, b entiers,
// I_x(a, b) = sum_{j=a}^{a+b-1} C(a+b-1, j) x^j (1-x)^(a+b-1-j).

/** Coefficient binomial exact. */
function binom(n: number, k: number): bigint {
  let r = 1n
  for (let i = 1; i <= k; i++) r = (r * BigInt(n - k + i)) / BigInt(i)
  return r
}

/** I_x(a, b) exact, pour x rationnel : un seul Rational.of sur la somme des numerateurs entiers. */
function exactCdf(x: Rational, a: number, b: number): Rational {
  const n = a + b - 1
  const num = x.n
  const rest = x.d - x.n
  let sum = 0n
  for (let j = a; j <= n; j++) sum += binom(n, j) * num ** BigInt(j) * rest ** BigInt(n - j)
  return Rational.of(sum, x.d ** BigInt(n))
}

/** Quantile exact de Beta(a, b) par bissection sur la grille dyadique k / 2^44, comparaison en Rational. */
function exactQuantile(a: number, b: number, q: Rational): number {
  const D = 1n << 44n
  let lo = 0n
  let hi = D
  while (hi - lo > 1n) {
    const mid = (lo + hi) / 2n
    if (exactCdf(Rational.of(mid, D), a, b).cmp(q) < 0) lo = mid
    else hi = mid
  }
  return Number(hi) / Number(D)
}

function oneComponent(a: number, b: number): BetaMixture {
  return { w: Float64Array.of(1), a: Float64Array.of(a), b: Float64Array.of(b) }
}

describe('priors (D-17, LIVE-02 ordering)', () => {
  it('PRIOR_IDS = spec, flat, wrong et PARAM_IDS dans l\'ordre theta_V ... phi_R', () => {
    expect([...PRIOR_IDS]).toEqual(['spec', 'flat', 'wrong'])
    expect(PARAM_IDS).toEqual(['theta_V', 'theta_D', 'theta_R', 'phi_V', 'phi_D', 'phi_R'])
  })

  it('valeurs de D-17 : spec(1,3), wrong(19,1), flat(1,1)', () => {
    expect(PRIORS.spec.theta_V).toEqual({ a: 1, b: 3 })
    expect(PRIORS.spec.theta_D).toEqual({ a: 2, b: 2 })
    expect(PRIORS.spec.phi_R).toEqual({ a: 3, b: 1 })
    expect(PRIORS.wrong.theta_R).toEqual({ a: 19, b: 1 })
    expect(PRIORS.wrong.phi_V).toEqual({ a: 1, b: 19 })
    expect(PRIORS.flat.phi_D).toEqual({ a: 1, b: 1 })
  })

  it('chaque parametre est une Beta a parametres entiers >= 1 ; les priors sont geles', () => {
    for (const id of PRIOR_IDS) {
      expect(Object.isFrozen(PRIORS[id])).toBe(true)
      for (const p of PARAM_IDS) {
        const { a, b } = PRIORS[id][p]
        expect(Number.isInteger(a) && a >= 1).toBe(true)
        expect(Number.isInteger(b) && b >= 1).toBe(true)
        expect(Object.isFrozen(PRIORS[id][p])).toBe(true)
      }
    }
    expect(Object.isFrozen(PRIORS)).toBe(true)
  })

  it('la moyenne a priori est la fraction exacte a/(a+b)', () => {
    expect(priorMean('spec', 'theta_D').eq(Rational.of(1, 2))).toBe(true)
    expect(priorMean('wrong', 'phi_V').eq(Rational.of(1, 20))).toBe(true)
    expect(priorMean('spec', 'theta_V').toString()).toBe('1/4')
    expect(priorMean('wrong', 'theta_R').toString()).toBe('19/20')
    expect(priorStrength('spec', 'phi_R')).toBe(4)
    expect(priorStrength('wrong', 'theta_V')).toBe(20)
    expect(priorStrength('flat', 'phi_D')).toBe(2)
  })
})

describe('constantes', () => {
  it('EXACT_BUDGET et les pas de l\'axe des mains', () => {
    expect(EXACT_BUDGET).toBe(1_000_000)
    expect([...HAND_AXIS_STEPS]).toEqual([25, 50, 100, 200, 500])
    expect(CREDIBLE_LEVEL).toBe(0.95)
    expect(DENSITY_POINTS).toBe(101)
  })

  it('handAxisMax : plus petit pas >= max(position, 1), puis 1-2-5 sans fin', () => {
    expect(handAxisMax(0)).toBe(25)
    expect(handAxisMax(25)).toBe(25)
    expect(handAxisMax(26)).toBe(50)
    expect(handAxisMax(500)).toBe(500)
    expect(handAxisMax(501)).toBe(1000)
    expect(handAxisMax(1001)).toBe(2000)
    expect(handAxisMax(2001)).toBe(5000)
    expect(handAxisMax(5001)).toBe(10000)
    expect(handAxisMax(10001)).toBe(20000)
    expect(handAxisMax(50001)).toBe(100000)
  })

  it('WR-A01 : une position non finie leve une RangeError au lieu de boucler sans fin', () => {
    expect(() => handAxisMax(Number.NaN)).toThrow(RangeError)
    expect(() => handAxisMax(Number.POSITIVE_INFINITY)).toThrow(RangeError)
    expect(() => handAxisMax(Number.NEGATIVE_INFINITY)).toThrow(RangeError)
    expect(() => handAxisMax(undefined as unknown as number)).toThrow(RangeError)
    expect(handAxisMax(-3)).toBe(25)
  })
})

describe('lf et lBeta', () => {
  it('lf(k) = log k! (valeurs exactes connues)', () => {
    expect(lf(0)).toBe(0)
    expect(lf(1)).toBe(0)
    expect(lf(5)).toBeCloseTo(Math.log(120), 13)
    expect(lf(10)).toBeCloseTo(Math.log(3628800), 12)
  })

  it('lBeta(a, b) = log B(a, b) ; refuse les parametres non entiers ou < 1', () => {
    expect(lBeta(1, 3)).toBeCloseTo(-Math.log(3), 13) // B(1, 3) = 1/3
    expect(lBeta(2, 2)).toBeCloseTo(-Math.log(6), 13) // B(2, 2) = 1/6
    expect(() => lBeta(0, 3)).toThrow(RangeError)
    expect(() => lBeta(2.5, 3)).toThrow(RangeError)
    expect(() => lBeta(2, -1)).toThrow(RangeError)
  })
})

describe('betaCdf contre la somme binomiale exacte (Rational)', () => {
  const XS: [number, Rational][] = [
    [0.05, Rational.of(1, 20)],
    [0.25, Rational.of(1, 4)],
    [0.5, Rational.of(1, 2)],
    [0.75, Rational.of(3, 4)],
    [0.95, Rational.of(19, 20)],
  ]

  it('1e-12 pres pour tous les a, b de 1 a 30 et x dans {0,05 ; 0,25 ; 0,5 ; 0,75 ; 0,95}', () => {
    let worst = 0
    for (let a = 1; a <= 30; a++) {
      for (let b = 1; b <= 30; b++) {
        for (const [x, xr] of XS) {
          const err = Math.abs(betaCdf(x, a, b) - exactCdf(xr, a, b).toNumber())
          if (err > worst) worst = err
          expect(err, `a=${a} b=${b} x=${x}`).toBeLessThanOrEqual(1e-12)
        }
      }
    }
    expect(worst).toBeLessThanOrEqual(1e-12)
  })

  it('bornes : 0 sous 0, 1 au-dessus de 1, parametres invalides refuses', () => {
    expect(betaCdf(0, 2, 3)).toBe(0)
    expect(betaCdf(-1, 2, 3)).toBe(0)
    expect(betaCdf(1, 2, 3)).toBe(1)
    expect(betaCdf(2, 2, 3)).toBe(1)
    expect(() => betaCdf(0.5, 0, 3)).toThrow(RangeError)
  })

  it('grands parametres : concorde avec la somme exacte pour a + b = 200 (symetrie de la queue)', () => {
    const xr = Rational.of(2, 5)
    for (const [a, b] of [[60, 140], [100, 100], [140, 60]] as const) {
      expect(Math.abs(betaCdf(0.4, a, b) - exactCdf(xr, a, b).toNumber())).toBeLessThanOrEqual(1e-12)
    }
  })
})

describe('betaPdf (Pitfall 6 : limites aux bords)', () => {
  it('betaPdf(0, 1, 3) = 3, betaPdf(1, 3, 1) = 3, betaPdf(0, 2, 2) = 0', () => {
    expect(betaPdf(0, 1, 3)).toBeCloseTo(3, 12)
    expect(betaPdf(1, 3, 1)).toBeCloseTo(3, 12)
    expect(betaPdf(0, 2, 2)).toBe(0)
    expect(betaPdf(1, 2, 2)).toBe(0)
    expect(betaPdf(0, 3, 1)).toBe(0)
    expect(betaPdf(1, 1, 3)).toBe(0)
    expect(betaPdf(-0.1, 1, 3)).toBe(0)
    expect(betaPdf(1.1, 1, 3)).toBe(0)
  })

  it('l\'interieur : Beta(2, 2) vaut 6 x (1 - x), Beta(1, 1) vaut 1', () => {
    expect(betaPdf(0.5, 2, 2)).toBeCloseTo(1.5, 13)
    expect(betaPdf(0.25, 2, 2)).toBeCloseTo(6 * 0.25 * 0.75, 13)
    expect(betaPdf(0.3, 1, 1)).toBeCloseTo(1, 13)
  })

  it('mixPdf n\'est jamais NaN sur [0, 1], bords compris, pour les dix-huit priors', () => {
    for (const id of PRIOR_IDS) {
      for (const p of PARAM_IDS) {
        const { a, b } = PRIORS[id][p]
        const m = oneComponent(a, b)
        for (let i = 0; i <= 102; i++) {
          const v = mixPdf(m, i / 102)
          expect(Number.isNaN(v) || !Number.isFinite(v), `${id} ${p} i=${i}`).toBe(false)
          expect(v).toBeGreaterThanOrEqual(0)
        }
      }
    }
  })
})

describe('mixMean et intervalle a 95 % a la main 0 (LIVE-02 empty)', () => {
  it('mixMean d\'un prior = a/(a+b) a 1e-15 pres', () => {
    for (const id of PRIOR_IDS) {
      for (const p of PARAM_IDS) {
        const { a, b } = PRIORS[id][p]
        expect(Math.abs(mixMean(oneComponent(a, b)) - priorMean(id, p).toNumber())).toBeLessThanOrEqual(1e-15)
      }
    }
  })

  it('mixQuantile(0,025) et (0,975) d\'un prior : 1e-12 pres de la bissection sur la somme exacte', () => {
    const lowQ = Rational.of(1, 40)
    const highQ = Rational.of(39, 40)
    const cases: [number, number][] = [[1, 3], [2, 2], [3, 1], [1, 1], [1, 19], [19, 1]]
    for (const [a, b] of cases) {
      const m = oneComponent(a, b)
      expect(Math.abs(mixQuantile(m, 0.025) - exactQuantile(a, b, lowQ)), `Beta(${a}, ${b}) 2,5 %`).toBeLessThanOrEqual(1e-12)
      expect(Math.abs(mixQuantile(m, 0.975) - exactQuantile(a, b, highQ)), `Beta(${a}, ${b}) 97,5 %`).toBeLessThanOrEqual(1e-12)
    }
  })

  it('mixCdf et mixQuantile sont coherents : F(quantile) = q', () => {
    const m = oneComponent(2, 2)
    for (const q of [0.025, 0.5, 0.975]) expect(Math.abs(mixCdf(m, mixQuantile(m, q)) - q)).toBeLessThan(1e-13)
  })
})

describe('mixQuantile garde (Pitfall 5, T-04-04)', () => {
  const bimodal: BetaMixture = {
    w: Float64Array.of(0.5, 0.5),
    a: Float64Array.of(2, 40),
    b: Float64Array.of(40, 2),
  }

  /** F du melange bimodal, oracle exact en Rational au point flottant x (conversion exacte). */
  function oracleBimodalCdf(x: number): number {
    const xr = floatToRational(x)
    return 0.5 * exactCdf(xr, 2, 40).toNumber() + 0.5 * exactCdf(xr, 40, 2).toNumber()
  }

  it('melange de Beta(2, 40) et Beta(40, 2) : F(quantile) a 1e-12 de q, en au plus 60 iterations', () => {
    for (const q of [0.025, 0.5, 0.975]) {
      const stats = { iterations: 0 }
      const x = mixQuantile(bimodal, q, stats)
      expect(Number.isFinite(x) && x >= 0 && x <= 1).toBe(true)
      expect(stats.iterations).toBeGreaterThan(0)
      expect(stats.iterations).toBeLessThanOrEqual(QUANTILE_MAX_ITER)
      expect(QUANTILE_MAX_ITER).toBe(60)
      expect(Math.abs(oracleBimodalCdf(x) - q), `q=${q}`).toBeLessThanOrEqual(1e-12)
    }
  })

  it('renvoie toujours un nombre fini de [0, 1], y compris aux queues extremes et aux bornes de q', () => {
    for (const q of [1e-12, 1e-6, 0.001, 0.999, 1 - 1e-6, 1 - 1e-12]) {
      const x = mixQuantile(bimodal, q)
      expect(Number.isFinite(x) && x >= 0 && x <= 1, `q=${q}`).toBe(true)
    }
    expect(mixQuantile(bimodal, 0)).toBe(0)
    expect(mixQuantile(bimodal, 1)).toBe(1)
    expect(() => mixQuantile(bimodal, Number.NaN)).toThrow(RangeError)
  })

  it('ecarte les composantes de masse cumulee < QUANTILE_MASS_EPS sans changer le quantile', () => {
    const tiny: BetaMixture = {
      w: Float64Array.of(1 - 5e-14, 3e-14, 2e-14),
      a: Float64Array.of(2, 30, 1),
      b: Float64Array.of(2, 1, 30),
    }
    const plain = oneComponent(2, 2)
    expect(Math.abs(mixQuantile(tiny, 0.975) - mixQuantile(plain, 0.975))).toBeLessThanOrEqual(1e-11)
  })

  it('un melange vide est refuse', () => {
    expect(() => mixQuantile({ w: new Float64Array(0), a: new Float64Array(0), b: new Float64Array(0) }, 0.5)).toThrow(RangeError)
  })
})
