import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SEED,
  GIBBS_TAG,
  SEED_MAX,
  STREAM_TAGS,
  deriveSeed,
  drawRng,
  fmix32,
  parseSeed,
  sfc32,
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
  it('deux graines voisines donnent deux graines derivees distinctes (10 000 graines consecutives)', { timeout: 60_000 }, () => {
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
    expect(new Set(Object.values(STREAM_TAGS)).size).toBe(7)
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

  it('donne des valeurs dans [0, 1)', { timeout: 60_000 }, () => {
    const rng = streamRng(DEFAULT_SEED, 'history')
    for (let i = 0; i < 10000; i++) {
      const v = rng.next()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })
})

// Phase 4 (04-02) : flux truth, deal, play (mulberry32) et generateur sfc32 pour les tirages du posterior.
// Les flux sont « distincts » (graines derivees differentes), jamais « independants » (03-REVIEW IN-01).

describe('flux truth, deal, play et GIBBS_TAG', () => {
  it('etiquettes ASCII : trut, deal, play ; les trois existantes sont inchangees', () => {
    expect(STREAM_TAGS.truth).toBe(0x74727574)
    expect(STREAM_TAGS.deal).toBe(0x6465616c)
    expect(STREAM_TAGS.play).toBe(0x706c6179)
    expect(STREAM_TAGS.history).toBe(0x68697374)
    expect(STREAM_TAGS.match).toBe(0x6d617463)
    expect(STREAM_TAGS.reps).toBe(0x72657073)
    expect(GIBBS_TAG).toBe(0x67696262)
  })

  it('les sept etiquettes et GIBBS_TAG sont deux a deux differentes', () => {
    expect(new Set([...Object.values(STREAM_TAGS), GIBBS_TAG]).size).toBe(8)
  })

  it('la moyenne sur plusieurs J1 a son etiquette `avg` (ASCII sur quatre octets), distincte de toutes les autres et de GIBBS_TAG', () => {
    expect(STREAM_TAGS.avg).toBeGreaterThan(0x20202020)
    expect(STREAM_TAGS.avg).toBeLessThanOrEqual(0x7f7f7f7f)
    const others = [...Object.entries(STREAM_TAGS).filter(([name]) => name !== 'avg').map(([, tag]) => tag), GIBBS_TAG]
    expect(others).not.toContain(STREAM_TAGS.avg)
    // Les graines derivees de deux mille graines consecutives different aussi de celles de chaque autre flux.
    for (let s = 0; s < 2000; s++) {
      const seeds = new Set([STREAM_TAGS.avg, ...others].map((t) => deriveSeed(s, t)))
      expect(seeds.size, `s=${s}`).toBe(others.length + 1)
    }
  })

  it('GIBBS_TAG n\'est pas un flux nomme : streamRng(seed, "gibbs") n\'existe pas', () => {
    expect('gibbs' in STREAM_TAGS).toBe(false)
  })

  it('pour 10 000 graines consecutives, truth, deal, play et gibbs d\'une meme graine sont deux a deux distincts', { timeout: 60_000 }, () => {
    for (let s = 0; s < 10000; s++) {
      const four = new Set([STREAM_TAGS.truth, STREAM_TAGS.deal, STREAM_TAGS.play, GIBBS_TAG].map((t) => deriveSeed(s, t)))
      expect(four.size, `s=${s}`).toBe(4)
    }
  })

  it('streamRng sert truth, deal et play ; ils sont reproductibles et distincts', () => {
    const draws = (stream: 'truth' | 'deal' | 'play', seed: number) => {
      const rng = streamRng(seed, stream)
      return Array.from({ length: 8 }, () => rng.next()).join(',')
    }
    expect(draws('truth', 7)).toBe(draws('truth', 7))
    expect(new Set([draws('truth', 7), draws('deal', 7), draws('play', 7), draws('play', 8)]).size).toBe(4)
  })
})

describe('sfc32 et drawRng (Pitfall 4)', () => {
  /** Oracle : sfc32 de Chris Doty-Humphrey ecrit une seconde fois, avec 12 tours d'echauffement. */
  function reference(a0: number, b0: number, c0: number, d0: number): () => number {
    let a = a0 | 0
    let b = b0 | 0
    let c = c0 | 0
    let d = d0 | 0
    const step = (): number => {
      const t = (((a + b) | 0) + (d = (d + 1) | 0)) | 0
      a = b ^ (b >>> 9)
      b = (c + (c << 3)) | 0
      c = ((c << 21) | (c >>> 11)) + t | 0
      return t >>> 0
    }
    for (let i = 0; i < 12; i++) step()
    return () => step() / 4294967296
  }

  it('est deterministe et concorde avec l\'ecriture de reference', () => {
    const ref = reference(1, 2, 3, 4)
    const x = sfc32(1, 2, 3, 4)
    const y = sfc32(1, 2, 3, 4)
    for (let i = 0; i < 50; i++) {
      const v = x.next()
      expect(v).toBe(y.next())
      expect(v).toBe(ref())
    }
  })

  it('des etats voisins donnent des suites differentes', () => {
    expect(sfc32(1, 2, 3, 4).next()).not.toBe(sfc32(1, 2, 3, 5).next())
  })

  it('drawRng : memes arguments, meme suite', () => {
    const a = drawRng(DEFAULT_SEED, 2, 0)
    const b = drawRng(DEFAULT_SEED, 2, 0)
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next())
  })

  it('changer lane ou index change le premier nombre (1 000 combinaisons toutes differentes)', () => {
    const firsts = new Set<number>()
    for (let lane = 0; lane < 10; lane++) {
      for (let index = 0; index < 100; index++) firsts.add(drawRng(DEFAULT_SEED, lane, index).next())
    }
    expect(firsts.size).toBe(1000)
    expect(drawRng(DEFAULT_SEED, 0, 0).next()).not.toBe(drawRng(DEFAULT_SEED + 1, 0, 0).next())
  })

  it('drawRng ne rend pas un mulberry32 : sa suite differe de celle des flux nommes', () => {
    const first = (r: { next(): number }) => Array.from({ length: 4 }, () => r.next()).join(',')
    const d = first(drawRng(7, 0, 0))
    for (const stream of ['history', 'match', 'reps', 'truth', 'deal', 'play', 'avg'] as const) {
      expect(d).not.toBe(first(streamRng(7, stream)))
    }
  })

  it('sorties dans [0, 1) et chi2 sur 100 000 tirages en 100 cases sous le seuil a 0,1 %', () => {
    const rng = drawRng(DEFAULT_SEED, 0, 0)
    const n = 100000
    const bins = new Array<number>(100).fill(0)
    let inRange = true
    for (let i = 0; i < n; i++) {
      const v = rng.next()
      if (!(v >= 0 && v < 1)) inRange = false
      else bins[Math.floor(v * 100)]++
    }
    expect(inRange).toBe(true)
    const expected = n / 100
    const chi2 = bins.reduce((s, o) => s + (o - expected) ** 2 / expected, 0)
    // Valeur critique du chi2 a 99 degres de liberte au niveau 0,1 % : 148,23 (calculee par la serie de la
    // gamma incomplete, verifiee contre la table du chi2 : 149,449 a 100 degres).
    expect(chi2).toBeLessThan(148.23)
  }, 30000)
})

describe('documentation des flux (IN-01, T-04-03)', () => {
  const source = readFileSync(new URL('../src/core/rng.ts', import.meta.url), 'utf8')

  it('parle de flux « distincts », jamais « independants »', () => {
    expect(source).toContain('distincts')
    expect(source).not.toMatch(/independ|indépend/i)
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
