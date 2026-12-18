import { describe, expect, it } from 'vitest'
import { floatToRational } from '../src/core/num/dyadic'
import { Rational } from '../src/core/num/rational'
import { CARDS, NASH_P2, nashP1, type Card, type P2Cpd } from '../src/core/kuhn/network'
import { PRESETS, toP1Cpd } from '../src/core/kuhn/presets'
import { mulberry32, type Rng } from '../src/core/rng'
import {
  NEAR_MARGIN,
  classifyMargin,
  oracleStrategy,
  preparedStrategy,
  situationProbability,
  strategyValue,
  type EstimateInput,
  type ParamName,
  type Prepared,
} from '../src/core/match/prepared'

// Regle des coins, seuil de marge, repli Nash et invariants de l'oracle (EST-07, D-06, D-08, D-16, D-17).

type Maybe = Record<Card, number | null>
const all = (v: number | null): Maybe => ({ V: v, D: v, R: v })
const estimate = (theta: Maybe, phi: Maybe): EstimateInput => ({ theta, phi })

/** Decision d'une situation, sans la marge : ce que la valeur de depart peut changer. */
const key = (p: Prepared, i: number): string => {
  const s = p.situations[i]
  return s.impossible ? 'impossible' : `${s.actions.join('+')}|${s.tie}`
}

describe('floatToRational : bornes', () => {
  it('leve RangeError pour NaN et les infinis', () => {
    expect(() => floatToRational(Number.NaN)).toThrow(RangeError)
    expect(() => floatToRational(Number.POSITIVE_INFINITY)).toThrow(RangeError)
    expect(() => floatToRational(Number.NEGATIVE_INFINITY)).toThrow(RangeError)
  })

  it('aller-retour toNumber sur 10 000 doubles de [0, 1], denominateur puissance de deux', { timeout: 60_000 }, () => {
    const rng = mulberry32(2026)
    for (let i = 0; i < 10_000; i++) {
      const x = rng.next()
      const r = floatToRational(x)
      expect(r.toNumber()).toBe(x)
      expect(r.d & (r.d - 1n), `${x} : denominateur ${r.d}`).toBe(0n)
    }
  })
})

describe('estimation invalide : jamais une strategie calculee sur NaN', () => {
  it('NaN, infini ou hors de [0, 1] leve RangeError', () => {
    const base = (): EstimateInput => estimate(all(0.5), all(0.5))
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, -0.1, 1.5]) {
      const a = base()
      a.theta.V = bad
      expect(() => preparedStrategy(a), `theta_V = ${bad}`).toThrow(RangeError)
      const b = base()
      b.phi.R = bad
      expect(() => preparedStrategy(b), `phi_R = ${bad}`).toThrow(RangeError)
    }
  })
})

describe('classifyMargin : seuil exact', () => {
  it('marge nulle : egalite, pas pres de zero', () => {
    expect(classifyMargin(Rational.ZERO)).toEqual({ tie: true, near: false })
  })

  it('marge non nulle inferieure a 1/1000 : near', () => {
    expect(classifyMargin(Rational.of(1, 2000))).toEqual({ tie: false, near: true })
    expect(classifyMargin(Rational.of(999, 1_000_000))).toEqual({ tie: false, near: true })
    expect(classifyMargin(Rational.of(1, 10 ** 12))).toEqual({ tie: false, near: true })
  })

  it('marge de 1/1000 ou plus : un nombre, pas near', () => {
    expect(NEAR_MARGIN.toString()).toBe('1/1000')
    expect(classifyMargin(Rational.of(1, 1000))).toEqual({ tie: false, near: false })
    expect(classifyMargin(Rational.of(1, 999))).toEqual({ tie: false, near: false })
    expect(classifyMargin(Rational.ONE)).toEqual({ tie: false, near: false })
  })

  it('situation impossible : ni egalite ni near', () => {
    expect(classifyMargin(null)).toEqual({ tie: false, near: false })
  })
})

describe('repli Nash dans une situation impossible (D-16)', () => {
  // theta_V = theta_D = 0 : J2 avec R face a une mise voit une observation de probabilite nulle.
  const est = estimate({ V: 0, D: 0, R: 0.5 }, all(0.5))
  const impossibleIndex = 4 // R / mise

  it('marque impossible, marge nulle, sans action, et joue Nash', () => {
    const p = preparedStrategy(est)
    const s = p.situations[impossibleIndex]
    expect({ c2: s.c2, a1: s.a1 }).toEqual({ c2: 'R', a1: 'mise' })
    expect(s.impossible).toBe(true)
    expect(s.margin).toBeNull()
    expect(s.actions).toEqual([])
    expect(s.tie).toBe(false)
    expect(s.near).toBe(false)
    expect(p.cpd.call.R.toString()).toBe(NASH_P2.call.R.toString())
    expect(s.p.toString()).toBe(NASH_P2.call.R.toString())
  })

  it('joue le repli donne, pas une valeur codee en dur', () => {
    const fallback: P2Cpd<Rational> = { call: { ...NASH_P2.call, R: Rational.of(1, 5) }, bet: NASH_P2.bet }
    const p = preparedStrategy(est, fallback)
    expect(p.situations[impossibleIndex].p.toString()).toBe('1/5')
    expect(p.cpd.call.R.toString()).toBe('1/5')
  })

  it('les autres situations restent decidees', () => {
    const p = preparedStrategy(est)
    expect(p.situations.filter((s) => s.impossible)).toHaveLength(1)
  })
})

describe('situationProbability : probabilite exacte d\'une situation de J2 sous une CPD de J1 (WR-02)', () => {
  it('Nash alpha = 1/6 : (R, mise) vaut 1/6 · (1/6 + 0) et (V, check) vaut 1/6 · (1 + 1/2)', () => {
    const p1 = nashP1(Rational.of(1, 6))
    // theta_V = alpha = 1/6, theta_D = 0, theta_R = 3 alpha = 1/2
    expect(situationProbability(p1, 'R', 'mise').toString()).toBe('1/36')
    expect(situationProbability(p1, 'V', 'check').toString()).toBe('1/4')
  })

  it('les douze situations-probabilites d\'un J1 somment a 1', () => {
    for (const p1 of [nashP1(Rational.of(1, 3)), toP1Cpd(PRESETS.trop_prudent), toP1Cpd(PRESETS.bluffeur)]) {
      let total = Rational.ZERO
      for (const c2 of CARDS) for (const a1 of ['mise', 'check'] as const) total = total.add(situationProbability(p1, c2, a1))
      expect(total.toString()).toBe('1')
    }
  })

  it('theta_V = theta_D = 0 : (R, mise) a une probabilite nulle, et c\'est exactement la situation impossible de l\'oracle', () => {
    const p1 = toP1Cpd({ ...PRESETS.trop_prudent, bet: { V: 0, D: 0, R: 6 } })
    expect(situationProbability(p1, 'R', 'mise').isZero()).toBe(true)
    const oracle = oracleStrategy(p1)
    expect(oracle.situations.filter((s) => s.impossible).map((s) => `${s.c2}-${s.a1}`)).toEqual(['R-mise'])
  })

  it('sur toute la grille des theta en douziemes (13^3 J1), probabilite nulle <=> situation impossible pour l\'oracle', { timeout: 60_000 }, () => {
    for (let v = 0; v <= 12; v++) {
      for (let d = 0; d <= 12; d++) {
        for (let r = 0; r <= 12; r++) {
          const p1 = toP1Cpd({ bet: { V: v, D: d, R: r }, call: { V: 4, D: 6, R: 12 } })
          for (const s of oracleStrategy(p1).situations) {
            expect(situationProbability(p1, s.c2, s.a1).isZero(), `${v} ${d} ${r} ${s.c2} ${s.a1}`).toBe(s.impossible)
          }
        }
      }
    }
  })
})

describe('valeur de depart : parametre sans donnee (D-06)', () => {
  it('un parametre null entre a 1/2 : meme strategie que 0,5, et il est nomme', () => {
    const withNull = preparedStrategy(estimate({ V: 0.2, D: null, R: 0.7 }, { V: 0, D: 0.9, R: null }))
    const withHalf = preparedStrategy(estimate({ V: 0.2, D: 0.5, R: 0.7 }, { V: 0, D: 0.9, R: 0.5 }))
    for (const c of CARDS) {
      expect(withNull.cpd.call[c].toString()).toBe(withHalf.cpd.call[c].toString())
      expect(withNull.cpd.bet[c].toString()).toBe(withHalf.cpd.bet[c].toString())
    }
    expect([...withNull.usedStart].sort()).toEqual(['phi_R', 'theta_D'])
    expect(withHalf.usedStart).toEqual([])
  })

  it('phi entierement sans donnee : aucune situation face a une mise n en depend', () => {
    const p = preparedStrategy(estimate({ V: 0.5, D: 0, R: 0.5 }, all(null)))
    for (const s of p.situations.filter((x) => x.a1 === 'mise')) {
      expect(s.dependsOnStart, `${s.c2}/mise`).toBe(false)
      expect(s.startParams).toEqual([])
    }
  })

  it('phi entierement sans donnee : startParams d une situation check = phi_c de l adversaire, sans theta connu', () => {
    const p = preparedStrategy(estimate({ V: 0.5, D: 0, R: 0.5 }, all(null)))
    const dependent = p.situations.filter((s) => s.a1 === 'check' && s.dependsOnStart)
    expect(dependent.length).toBeGreaterThan(0)
    for (const s of dependent) {
      expect(s.startParams.length, `${s.c2}/check`).toBeGreaterThan(0)
      for (const name of s.startParams) {
        expect(name.startsWith('phi_'), name).toBe(true)
        expect(name.endsWith(`_${s.c2}`), `${name} ne doit pas porter la carte de J2`).toBe(false)
      }
    }
  })

  it('startParams nomme theta_c sans donnee (c != c2) et reste vide quand la decision est stable', () => {
    const p = preparedStrategy(estimate({ V: null, D: 0.3, R: 0.6 }, all(0.5)))
    for (const s of p.situations) {
      if (!s.dependsOnStart) expect(s.startParams, `${s.c2}/${s.a1}`).toEqual([])
      for (const name of s.startParams) {
        expect(name.startsWith('theta_') || name.startsWith('phi_')).toBe(true)
        expect(name.endsWith(`_${s.c2}`), name).toBe(false)
        expect(p.usedStart).toContain(name)
      }
    }
  })

  /** Estimation aleatoire : chaque parametre est continu ou pris dans {0, 1/4, 1/2, 1} ; k parametres sans donnee. */
  function randomEstimate(rng: Rng, nullCount: number): { est: EstimateInput; nulls: ParamName[] } {
    const names: ParamName[] = CARDS.flatMap((c) => [`theta_${c}`, `phi_${c}`] as ParamName[])
    const picked = new Set<ParamName>()
    while (picked.size < nullCount) picked.add(names[Math.floor(rng.next() * names.length)])
    const value = (): number => (rng.next() < 0.35 ? [0, 0.25, 0.5, 1][Math.floor(rng.next() * 4)] : rng.next())
    const make = (kind: 'theta' | 'phi'): Maybe => {
      const m: Maybe = { V: 0, D: 0, R: 0 }
      for (const c of CARDS) m[c] = picked.has(`${kind}_${c}` as ParamName) ? null : value()
      return m
    }
    return { est: estimate(make('theta'), make('phi')), nulls: [...picked] }
  }

  const replaced = (est: EstimateInput, nulls: readonly ParamName[], at: (i: number) => number): EstimateInput => {
    const out: EstimateInput = { theta: { ...est.theta }, phi: { ...est.phi } }
    nulls.forEach((name, i) => {
      const card = name.slice(name.indexOf('_') + 1) as Card
      if (name.startsWith('theta_')) out.theta[card] = at(i)
      else out.phi[card] = at(i)
    })
    return out
  }

  it('balayage : independant de la valeur de depart <=> meme decision pour 21 valeurs de remplacement', () => {
    const rng = mulberry32(7)
    let independent = 0
    let dependent = 0
    for (let n = 0; n < 200; n++) {
      const { est, nulls } = randomEstimate(rng, 1 + (n % 2))
      const base = preparedStrategy(est)
      // la meme valeur de remplacement pour tous les parametres sans donnee, 0, 1/20, ..., 1 ; puis les coins {0,1}^k
      const grid: Prepared[] = []
      for (let k = 0; k <= 20; k++) grid.push(preparedStrategy(replaced(est, nulls, () => k / 20)))
      const corners: Prepared[] = []
      for (let mask = 0; mask < 1 << nulls.length; mask++) {
        corners.push(preparedStrategy(replaced(est, nulls, (j) => (mask >> j) & 1)))
      }
      for (let i = 0; i < 6; i++) {
        const s = base.situations[i]
        const where = `essai ${n} ${s.c2}/${s.a1} : ${JSON.stringify(est)}`
        if (!s.dependsOnStart) {
          independent += 1
          expect(new Set(grid.map((p) => key(p, i))), where).toHaveProperty('size', 1)
        } else {
          dependent += 1
          // aux coins : au moins deux decisions differentes
          expect(new Set(corners.map((p) => key(p, i))).size, where).toBeGreaterThanOrEqual(2)
        }
      }
    }
    // le balayage rencontre les deux cas (une garde contre un balayage vide)
    expect(independent).toBeGreaterThan(100)
    expect(dependent).toBeGreaterThan(10)
  }, 120_000)

  it('tie, near et marge sont coherents avec classifyMargin sur tout le balayage', { timeout: 60_000 }, () => {
    const rng = mulberry32(11)
    let compared = 0
    for (let n = 0; n < 100; n++) {
      const { est } = randomEstimate(rng, n % 3)
      for (const s of preparedStrategy(est).situations) {
        const c = classifyMargin(s.margin)
        expect({ tie: s.tie, near: s.near }, `${s.c2}/${s.a1}`).toEqual(c)
        compared += 1
      }
    }
    expect(compared).toBe(600)
  })
})

describe('oracle : la meilleure reponse a la vraie CPD', () => {
  it('bluffeur : valeur 1/6, egalite V/check donc probabilite 1/2', () => {
    const p1 = toP1Cpd(PRESETS.bluffeur)
    const oracle = oracleStrategy(p1)
    expect(strategyValue(p1, oracle.cpd).toString()).toBe('1/6')
    expect(oracle.cpd.bet.V.toString()).toBe('1/2')
    const s = oracle.situations.find((x) => x.c2 === 'V' && x.a1 === 'check')
    expect(s?.tie).toBe(true)
    expect(s?.margin?.toString()).toBe('0')
    expect(oracle.usedStart).toEqual([])
    expect(oracle.situations.every((x) => !x.dependsOnStart && x.startParams.length === 0)).toBe(true)
  })

  it('l oracle ne gagne jamais moins que Nash, et vaut la meilleure reponse', () => {
    for (const preset of Object.values(PRESETS)) {
      const p1 = toP1Cpd(preset)
      const oracle = strategyValue(p1, oracleStrategy(p1).cpd)
      expect(oracle.cmp(strategyValue(p1, NASH_P2)) >= 0).toBe(true)
    }
  })

  it('a Nash alpha = 1/6 : Nash, oracle et prepare ont la meme valeur exacte (rien a exploiter)', () => {
    const p1 = nashP1(Rational.of(1, 6))
    const nash = strategyValue(p1, NASH_P2)
    const oracle = strategyValue(p1, oracleStrategy(p1).cpd)
    expect(nash.toString()).toBe('1/18')
    expect(oracle.toString()).toBe('1/18')
    // la vraie CPD en flottants : 1/6 n'est pas un double, le prepare casse ses egalites autrement, mais la valeur ne bouge pas
    const asFloats = estimate(
      { V: 1 / 6, D: 0, R: 0.5 },
      { V: 0, D: 0.5, R: 1 },
    )
    expect(strategyValue(p1, preparedStrategy(asFloats).cpd).toString()).toBe('1/18')
  })
})
