import { describe, expect, it } from 'vitest'
import { HIST_BINS, type Method } from '../src/core/posterior/constants'
import { posteriorAt, priorDensity } from '../src/core/posterior/posterior'
import {
  DENSITY_BOX,
  bandAreaPath,
  bandLinePath,
  bandSegments,
  densityHeightAt,
  densityPath,
  densityScale,
  densityX,
  densityY,
  switchX,
  type BandLike,
} from '../src/ui/charts/posterior'

// Geometrie pure des graphiques du posterior : echelle commune, courbe exacte, escalier ferme de Gibbs, segments de bande.
// Aucun nombre affiche ici : on verifie des traces, jamais une valeur de donnee.

const ZEROS = new Array<number>(60).fill(0)

/** Escalier de Gibbs : HIST_BINS + 1 bords, HIST_BINS hauteurs. */
function histogram(): { xs: Float64Array; ys: Float64Array } {
  const xs = Float64Array.from({ length: HIST_BINS + 1 }, (_, i) => i / HIST_BINS)
  const ys = Float64Array.from({ length: HIST_BINS }, (_, i) => 0.5 + (i % 7) * 0.4)
  return { xs, ys }
}

const numbersIn = (path: string): number[] => (path.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)

describe('densityScale : echelle verticale commune au prior et au posterior', () => {
  it('rend le maximum des deux courbes', () => {
    expect(densityScale([1, 2, 3], [0.5, 4])).toBe(4)
    expect(densityScale([5, 1], [0.5, 4])).toBe(5)
  })

  it('deux densites nulles donnent 1 (aucune division par zero)', () => {
    expect(densityScale([0, 0], [0])).toBe(1)
  })

  it('une valeur non finie ou negative leve une RangeError', () => {
    expect(() => densityScale([1, Number.NaN], [1])).toThrow(RangeError)
    expect(() => densityScale([1], [Number.POSITIVE_INFINITY])).toThrow(RangeError)
    expect(() => densityScale([-1], [1])).toThrow(RangeError)
  })

  it('le prior et le posterior reels d\'une carte partagent un maximum fini', () => {
    const prior = priorDensity('spec', 'theta_V')
    const post = posteriorAt(ZEROS, 'spec', 0).params.theta_V.density
    const scale = densityScale(prior.ys, post.ys)
    expect(Number.isFinite(scale)).toBe(true)
    expect(scale).toBeGreaterThan(0)
    expect(scale).toBeGreaterThanOrEqual(Math.max(...prior.ys))
    expect(scale).toBeGreaterThanOrEqual(Math.max(...post.ys))
  })
})

describe('densityPath : courbe lisse en exact, escalier ferme en Gibbs', () => {
  it('la courbe exacte passe par les 103 points, de gauche a droite, dans le cadre', () => {
    const prior = priorDensity('spec', 'phi_R')
    expect(prior.xs.length).toBe(103)
    const d = densityPath(prior.xs, prior.ys, densityScale(prior.ys, []), false)
    expect(d.startsWith('M')).toBe(true)
    expect(d.match(/L/g)?.length).toBe(102)
    expect(d).not.toContain('NaN')
    expect(d).not.toContain('Z')
    const values = numbersIn(d)
    const xsPx = values.filter((_, i) => i % 2 === 0)
    const ysPx = values.filter((_, i) => i % 2 === 1)
    expect(Math.min(...xsPx)).toBe(DENSITY_BOX.left)
    expect(Math.max(...xsPx)).toBe(DENSITY_BOX.right)
    expect(xsPx).toEqual([...xsPx].sort((a, b) => a - b))
    expect(Math.min(...ysPx)).toBeGreaterThanOrEqual(DENSITY_BOX.top)
    expect(Math.max(...ysPx)).toBeLessThanOrEqual(DENSITY_BOX.base)
  })

  it('le sommet de la courbe touche le haut du cadre quand l\'echelle est son maximum', () => {
    const prior = priorDensity('spec', 'theta_R')
    const scale = densityScale(prior.ys, [])
    const ysPx = numbersIn(densityPath(prior.xs, prior.ys, scale, false)).filter((_, i) => i % 2 === 1)
    expect(Math.min(...ysPx)).toBe(DENSITY_BOX.top)
  })

  it('l\'escalier de Gibbs est ferme et a exactement HIST_BINS marches', () => {
    const { xs, ys } = histogram()
    const d = densityPath(xs, ys, densityScale(ys, []), true)
    expect(d.startsWith(`M${DENSITY_BOX.left},${DENSITY_BOX.base}V`)).toBe(true)
    expect(d.endsWith(`V${DENSITY_BOX.base}Z`)).toBe(true)
    expect(d.match(/H/g)?.length).toBe(HIST_BINS)
    expect(d.match(/V/g)?.length).toBe(HIST_BINS + 1)
    expect(d).not.toMatch(/[LCQS]/)
    expect(d).not.toContain('NaN')
  })

  it('l\'escalier ne deborde jamais de [0 ; 1] meme avec des cases aux bords', () => {
    const { xs, ys } = histogram()
    ys[0] = 50
    ys[HIST_BINS - 1] = 50
    const d = densityPath(xs, ys, densityScale(ys, []), true)
    expect(d).not.toContain('NaN')
    const horizontal = [...d.matchAll(/H(-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]))
    expect(Math.min(...horizontal)).toBeGreaterThanOrEqual(DENSITY_BOX.left)
    expect(Math.max(...horizontal)).toBeLessThanOrEqual(DENSITY_BOX.right)
  })

  it('une valeur non finie, une echelle nulle ou des longueurs incoherentes levent une RangeError', () => {
    const { xs, ys } = histogram()
    const bad = Float64Array.from(ys)
    bad[3] = Number.NaN
    expect(() => densityPath(xs, bad, 1, true)).toThrow(RangeError)
    expect(() => densityPath([0, 0.5, Number.NaN], [1, 1, 1], 1, false)).toThrow(RangeError)
    expect(() => densityPath(xs, ys, 0, true)).toThrow(RangeError)
    expect(() => densityPath(xs, ys, Number.NaN, true)).toThrow(RangeError)
    expect(() => densityPath(xs.slice(1), ys, 1, true)).toThrow(RangeError)
    expect(() => densityPath([0, 1], [1], 1, false)).toThrow(RangeError)
  })

  it('densityX et densityY bornent leur resultat au cadre', () => {
    expect(densityX(0)).toBe(DENSITY_BOX.left)
    expect(densityX(1)).toBe(DENSITY_BOX.right)
    expect(densityX(-3)).toBe(DENSITY_BOX.left)
    expect(densityY(0, 2)).toBe(DENSITY_BOX.base)
    expect(densityY(2, 2)).toBe(DENSITY_BOX.top)
    expect(densityY(9, 2)).toBe(DENSITY_BOX.top)
    expect(() => densityY(Number.NaN, 2)).toThrow(RangeError)
  })

  it('densityHeightAt interpole la courbe exacte et lit la case de l\'escalier', () => {
    expect(densityHeightAt([0, 0.5, 1], [0, 2, 0], 0.25, false)).toBeCloseTo(1, 12)
    expect(densityHeightAt([0, 0.5, 1], [0, 2, 0], 1, false)).toBe(0)
    expect(densityHeightAt([0, 0.5, 1], [3, 7], 0.2, true)).toBe(3)
    expect(densityHeightAt([0, 0.5, 1], [3, 7], 0.5, true)).toBe(7)
    expect(densityHeightAt([0, 0.5, 1], [3, 7], 1, true)).toBe(7)
  })
})

function point(k: number, method: Method): BandLike {
  return { k, method, mean: 0.5, lo: 0.25, hi: 0.75 }
}

describe('bandSegments : segments contigus de meme methode', () => {
  const exactThenGibbs = [...[0, 1, 2, 3].map((k) => point(k, 'exact')), ...[4, 5, 6].map((k) => point(k, 'gibbs'))]

  it('une serie exacte donne un seul segment exact', () => {
    const segments = bandSegments([0, 1, 2].map((k) => point(k, 'exact')), 25)
    expect(segments.map((s) => s.method)).toEqual(['exact'])
    expect(segments[0]!.points.map((p) => p.k)).toEqual([0, 1, 2])
  })

  it('exact puis Gibbs donne deux segments qui se touchent a la bascule', () => {
    const segments = bandSegments(exactThenGibbs, 25)
    expect(segments.map((s) => s.method)).toEqual(['exact', 'gibbs'])
    expect(segments[0]!.points.at(-1)!.k).toBe(3)
    expect(segments[1]!.points[0]!.k).toBe(3)
    expect(segments[1]!.points.map((p) => p.k)).toEqual([3, 4, 5, 6])
  })

  it('une serie qui revient a l\'exact (autre situation) redonne un segment par changement de methode', () => {
    const series = [point(0, 'exact'), point(1, 'gibbs'), point(2, 'gibbs'), point(3, 'exact')]
    expect(bandSegments(series, 25).map((s) => s.method)).toEqual(['exact', 'gibbs', 'exact'])
  })

  it('aucun point au-dela de l\'axe', () => {
    const segments = bandSegments(exactThenGibbs, 4)
    const ks = segments.flatMap((s) => s.points.map((p) => p.k))
    expect(Math.max(...ks)).toBe(4)
  })

  it('une serie vide ne donne aucun segment', () => {
    expect(bandSegments([], 25)).toEqual([])
  })

  it('mains non croissantes ou valeur non finie : RangeError', () => {
    expect(() => bandSegments([point(2, 'exact'), point(1, 'exact')], 25)).toThrow(RangeError)
    expect(() => bandSegments([point(1, 'exact'), point(1, 'exact')], 25)).toThrow(RangeError)
    expect(() => bandSegments([{ ...point(0, 'exact'), mean: Number.NaN }], 25)).toThrow(RangeError)
    expect(() => bandSegments([point(0, 'exact')], Number.NaN)).toThrow(RangeError)
  })
})

describe('switchX : la premiere main calculee en Gibbs', () => {
  it('rend la position de la premiere main Gibbs, null si tout est exact', () => {
    expect(switchX([0, 1, 2, 3].map((k) => point(k, 'exact')))).toBeNull()
    expect(switchX([point(0, 'exact'), point(1, 'exact'), point(2, 'gibbs'), point(3, 'gibbs')])).toBe(2)
    expect(switchX([])).toBeNull()
  })
})

describe('bandAreaPath et bandLinePath', () => {
  const sx = (k: number): number => 10 + k * 2
  const sy = (v: number): number => 100 - v * 100
  const points = [point(0, 'exact'), point(1, 'exact'), point(2, 'exact')]

  it('l\'aire est fermee : la borne haute aller, la borne basse retour', () => {
    const d = bandAreaPath(points, sx, sy)
    expect(d).toBe('M10,25L12,25L14,25L14,75L12,75L10,75Z')
  })

  it('la ligne suit le champ demande, du premier au dernier point', () => {
    expect(bandLinePath(points, sx, sy, 'mean')).toBe('M10,50L12,50L14,50')
    expect(bandLinePath(points, sx, sy, 'lo')).toBe('M10,75L12,75L14,75')
  })

  it('moins de deux points : RangeError (un point est un disque et une barre, pas une aire)', () => {
    expect(() => bandAreaPath([point(0, 'exact')], sx, sy)).toThrow(RangeError)
    expect(() => bandLinePath([], sx, sy, 'mean')).toThrow(RangeError)
  })
})
