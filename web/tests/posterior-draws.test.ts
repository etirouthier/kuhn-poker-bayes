import { describe, expect, it } from 'vitest'
import { betaDraw, binomialDraw, gammaDraw } from '../src/core/posterior/draws'
import { betaCdf, lf } from '../src/core/posterior/special'
import { DEFAULT_SEED, drawRng } from '../src/core/rng'

// LIVE-04 : tirages gamma, Beta et binomial pilotes par un Rng explicite, valides par Kolmogorov-Smirnov
// (Beta, contre betaCdf du plan 04-02 tache 1, elle-meme validee contre la somme binomiale exacte) et par
// chi2 (binomiale, contre la loi exacte). Graine fixe : les tests sont deterministes.

/**
 * Valeur critique du chi2 au niveau 0,1 % pour k degres de liberte : approximation de Wilson-Hilferty,
 * k (1 - 2/(9k) + z sqrt(2/(9k)))^3 avec z = 3,0902 (quantile 0,999 de la normale). Ecart a la table du chi2
 * inferieur a 1 % a 8 degres (26,12 exact, 26,3 ici) ; on majore de 3 % pour ne jamais rejeter a tort.
 */
function chi2Critical(k: number): number {
  const t = 2 / (9 * k)
  return 1.03 * k * (1 - t + 3.0902 * Math.sqrt(t)) ** 3
}

describe('betaDraw (Kolmogorov-Smirnov contre betaCdf)', () => {
  const N = 20000
  // Valeur critique de Kolmogorov au niveau 0,1 % : 1,95 / sqrt(n) (grand n).
  const critical = 1.95 / Math.sqrt(N)

  for (const [a, b] of [[1, 3], [2, 2], [19, 1], [40, 300]] as const) {
    it(`Beta(${a}, ${b}) : statistique KS de ${N} tirages sous ${critical.toFixed(4)}`, () => {
      const rng = drawRng(DEFAULT_SEED, 0, 0)
      const xs = Array.from({ length: N }, () => betaDraw(rng, a, b)).sort((x, y) => x - y)
      let d = 0
      for (let i = 0; i < N; i++) {
        const f = betaCdf(xs[i], a, b)
        d = Math.max(d, Math.abs(f - i / N), Math.abs((i + 1) / N - f))
      }
      expect(xs[0]).toBeGreaterThanOrEqual(0)
      expect(xs[N - 1]).toBeLessThanOrEqual(1)
      expect(d).toBeLessThan(critical)
    }, 30000)
  }

  it('refuse des parametres < 1 (RangeError)', () => {
    const rng = drawRng(DEFAULT_SEED, 0, 0)
    expect(() => betaDraw(rng, 0.5, 2)).toThrow(RangeError)
    expect(() => betaDraw(rng, 2, 0)).toThrow(RangeError)
  })
})

describe('binomialDraw (chi2 contre la loi exacte)', () => {
  const N = 100000

  function pmf(n: number, p: number, k: number): number {
    return Math.exp(lf(n) - lf(k) - lf(n - k) + k * Math.log(p) + (n - k) * Math.log1p(-p))
  }

  for (const [n, p] of [[10, 0.3], [41, 0.5], [500, 0.02], [5000, 0.7]] as const) {
    it(`Binomiale(${n}, ${p}) : chi2 sur classes regroupees (effectif attendu >= 5), resultat entier dans [0, n]`, () => {
      const rng = drawRng(DEFAULT_SEED, 1, 0)
      const counts = new Map<number, number>()
      let inSupport = true
      for (let i = 0; i < N; i++) {
        const k = binomialDraw(rng, n, p)
        if (!(Number.isInteger(k) && k >= 0 && k <= n)) inSupport = false
        counts.set(k, (counts.get(k) ?? 0) + 1)
      }
      expect(inSupport).toBe(true)
      // Regroupement : k croissant, une classe se ferme quand son effectif attendu atteint 5 ; le reste de
      // queue (effectif attendu < 5) est fusionne avec la derniere classe fermee.
      const cells: { obs: number; exp: number }[] = []
      let exp = 0
      let obs = 0
      for (let k = 0; k <= n; k++) {
        exp += N * pmf(n, p, k)
        obs += counts.get(k) ?? 0
        if (exp >= 5) {
          cells.push({ obs, exp })
          exp = 0
          obs = 0
        }
      }
      cells[cells.length - 1].obs += obs
      cells[cells.length - 1].exp += exp
      const chi2 = cells.reduce((s, c) => s + (c.obs - c.exp) ** 2 / c.exp, 0)
      expect(cells.length).toBeGreaterThan(3)
      expect(cells.reduce((s, c) => s + c.exp, 0)).toBeCloseTo(N, 3)
      expect(chi2).toBeLessThan(chi2Critical(cells.length - 1))
    }, 60000)
  }

  it('cas limites : n = 0 rend 0, p = 0 rend 0, p = 1 rend n', () => {
    const rng = drawRng(DEFAULT_SEED, 1, 0)
    expect(binomialDraw(rng, 0, 0.5)).toBe(0)
    expect(binomialDraw(rng, 100, 0)).toBe(0)
    expect(binomialDraw(rng, 100, 1)).toBe(100)
    expect(binomialDraw(rng, 5, 0)).toBe(0)
    expect(binomialDraw(rng, 5, 1)).toBe(5)
  })

  it('refuse n non entier ou negatif, p hors de [0, 1] ou NaN (RangeError)', () => {
    const rng = drawRng(DEFAULT_SEED, 1, 0)
    expect(() => binomialDraw(rng, -1, 0.5)).toThrow(RangeError)
    expect(() => binomialDraw(rng, 2.5, 0.5)).toThrow(RangeError)
    expect(() => binomialDraw(rng, 10, 1.5)).toThrow(RangeError)
    expect(() => binomialDraw(rng, 10, -0.1)).toThrow(RangeError)
    expect(() => binomialDraw(rng, 10, Number.NaN)).toThrow(RangeError)
  })
})

describe('gammaDraw (Marsaglia-Tsang)', () => {
  it('refuse shape < 1 (RangeError)', () => {
    const rng = drawRng(DEFAULT_SEED, 2, 0)
    expect(() => gammaDraw(rng, 0.5)).toThrow(RangeError)
    expect(() => gammaDraw(rng, 0)).toThrow(RangeError)
    expect(() => gammaDraw(rng, Number.NaN)).toThrow(RangeError)
  })

  for (const shape of [1, 2.5, 100]) {
    it(`forme ${shape} : moyenne empirique a 4 erreurs types de ${shape}, tirages positifs`, () => {
      const rng = drawRng(DEFAULT_SEED, 2, 0)
      const N = 50000
      let sum = 0
      let positive = true
      for (let i = 0; i < N; i++) {
        const g = gammaDraw(rng, shape)
        if (!(g > 0)) positive = false
        sum += g
      }
      expect(positive).toBe(true)
      // Gamma(shape, 1) : moyenne = variance = shape, erreur type de la moyenne sqrt(shape / N).
      expect(Math.abs(sum / N - shape)).toBeLessThan(4 * Math.sqrt(shape / N))
    }, 30000)
  }
})

describe('determinisme', () => {
  it('memes graines, memes tirages', () => {
    const run = () => {
      const rng = drawRng(DEFAULT_SEED, 3, 0)
      return [gammaDraw(rng, 3), betaDraw(rng, 2, 5), binomialDraw(rng, 300, 0.4), binomialDraw(rng, 30, 0.4)].join(',')
    }
    expect(run()).toBe(run())
  })
})
