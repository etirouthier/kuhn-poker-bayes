import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SEED,
  SEED_MAX,
  STREAM_TAGS,
  deriveSeed,
  fmix32,
  parseSeed,
  streamRng,
} from '../src/core/rng'

// WEB-05 : trois flux separes derives d'une graine (historique, match, repetitions), lus sequentiellement.
// Jamais une graine par donne ni par repetition (D-13) : deriveSeed est bijectif pour une etiquette fixe.

describe('fmix32', () => {
  it('est le finaliseur de murmur3 (valeurs connues)', () => {
    expect(fmix32(0)).toBe(0)
    expect(fmix32(1)).toBe(0x514e28b7)
  })

  it('reste dans [0, 2^32)', () => {
    for (const x of [0, 1, 2 ** 31, 2 ** 32 - 1, 123456789]) {
      const y = fmix32(x)
      expect(Number.isInteger(y)).toBe(true)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(SEED_MAX)
    }
  })
})

describe('deriveSeed', () => {
  it('deux graines voisines donnent deux graines derivees distinctes (10 000 graines consecutives)', () => {
    for (const tag of Object.values(STREAM_TAGS)) {
      const seen = new Set<number>()
      for (let s = 0; s < 10000; s++) {
        const a = deriveSeed(s, tag)
        expect(a, `s=${s}`).not.toBe(deriveSeed(s + 1, tag))
        seen.add(a)
      }
      expect(seen.size).toBe(10000)
    }
  })

  it('les trois etiquettes d\'une meme graine donnent trois graines differentes', () => {
    for (let s = 0; s < 1000; s++) {
      const three = new Set([STREAM_TAGS.history, STREAM_TAGS.match, STREAM_TAGS.reps].map((t) => deriveSeed(s, t)))
      expect(three.size, `s=${s}`).toBe(3)
    }
    expect(new Set(Object.values(STREAM_TAGS)).size).toBe(3)
  })

  it('accepte les bornes de graine et reste un entier non signe de 32 bits', () => {
    for (const s of [0, 1, SEED_MAX - 1, SEED_MAX]) {
      const d = deriveSeed(s, STREAM_TAGS.history)
      expect(Number.isInteger(d)).toBe(true)
      expect(d).toBeGreaterThanOrEqual(0)
      expect(d).toBeLessThanOrEqual(SEED_MAX)
    }
  })
})

describe('streamRng', () => {
  const draws = (seed: number, stream: 'history' | 'match' | 'reps') => {
    const rng = streamRng(seed, stream)
    return Array.from({ length: 8 }, () => rng.next())
  }

  it('est reproductible pour une graine et un flux', () => {
    expect(draws(7, 'history')).toEqual(draws(7, 'history'))
  })

  it('les trois flux d\'une meme graine sont distincts, et deux graines voisines aussi', () => {
    const streams = [draws(7, 'history'), draws(7, 'match'), draws(7, 'reps'), draws(8, 'history')]
    expect(new Set(streams.map((d) => d.join(','))).size).toBe(4)
  })

  it('donne des valeurs dans [0, 1)', () => {
    const rng = streamRng(DEFAULT_SEED, 'history')
    for (let i = 0; i < 10000; i++) {
      const v = rng.next()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
})

describe('parseSeed', () => {
  it('accepte exactement les entiers decimaux de 0 a SEED_MAX', () => {
    expect(SEED_MAX).toBe(4294967295)
    expect(parseSeed('0')).toBe(0)
    expect(parseSeed('7')).toBe(7)
    expect(parseSeed('2026')).toBe(2026)
    expect(parseSeed('4294967295')).toBe(4294967295)
    expect(parseSeed('0000000012')).toBe(12)
  })

  it('refuse SEED_MAX + 1, les textes vides, les espaces, les signes, les separateurs et plus de 10 chiffres', () => {
    for (const bad of ['4294967296', '', ' ', ' 12', '12 ', '-1', '+1', '1e3', '1.5', '1,5', '1_000', '12345678901', '0x10', 'abc', '١٢']) {
      expect(parseSeed(bad), JSON.stringify(bad)).toBeNull()
    }
  })

  it('DEFAULT_SEED est une graine valide', () => {
    expect(DEFAULT_SEED).toBe(2026)
    expect(parseSeed(String(DEFAULT_SEED))).toBe(DEFAULT_SEED)
  })
})
