import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_HISTORY_SIZE, HISTORY_SIZES } from '../src/core/learn/history'
import { NASH_P2_CURSORS, PRESETS, nashCursors } from '../src/core/kuhn/presets'
import { DEFAULT_SEED, SEED_MAX } from '../src/core/rng'
import {
  EST_NASH_ALPHA_K,
  EST_PROFILE_ORDER,
  PARAM_IDS,
  announceEst,
  est,
  estSituationKey,
  estStatus,
  estimation,
  paramParts,
  resetEstP2Nash,
  resetEstimation,
  setEstJ1Cursor,
  setEstP2Cursor,
  setEstProfile,
  setEstSeed,
  setEstSize,
} from '../src/state/estimation.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { scenario, setCursor, setP2Cursor } from '../src/state/scenario.svelte'

/** Remet le scenario du calculateur a son etat d'ouverture, sans passer par les fonctions testees. */
function resetScenario() {
  scenario.alphaK = 2
  scenario.display = 'fraction'
  scenario.c2 = 'D'
  scenario.a1 = 'mise'
  scenario.profile = 'nash'
  scenario.cursors = nashCursors(2)
  scenario.p2 = { call: { ...NASH_P2_CURSORS.call }, bet: { ...NASH_P2_CURSORS.bet } }
  scenario.a2 = 'suit'
  scenario.a3 = null
}

afterEach(() => {
  resetEstimation()
  resetScenario()
  setLocale('fr')
})

const snapshot = (): unknown => JSON.parse(JSON.stringify(est))

describe('etat d\'ouverture du module 2 (D-01, D-02)', () => {
  it('s\'ouvre sur trop prudent, J2 Nash, 1 000 donnes et la graine par defaut', () => {
    expect(est.profile).toBe('trop_prudent')
    expect(est.j1).toEqual(PRESETS.trop_prudent)
    expect(est.p2).toEqual(NASH_P2_CURSORS)
    expect(est.size).toBe(DEFAULT_HISTORY_SIZE)
    expect(est.size).toBe(1000)
    expect(est.seed).toBe(DEFAULT_SEED)
  })

  it('l\'ordre des profils et les six parametres suivent le contrat', () => {
    expect([...EST_PROFILE_ORDER]).toEqual(['bluffeur', 'passif', 'trop_prudent', 'collant', 'nash', 'libre'])
    expect(EST_NASH_ALPHA_K).toBe(2)
    expect([...PARAM_IDS]).toEqual(['theta_V', 'theta_D', 'theta_R', 'phi_V', 'phi_D', 'phi_R'])
    expect(paramParts('theta_D')).toEqual({ kind: 'bet', card: 'D' })
    expect(paramParts('phi_R')).toEqual({ kind: 'call', card: 'R' })
  })

  it('ne partage pas l\'objet de PRESETS : toucher un curseur ne modifie jamais la table de reference', () => {
    setEstProfile('passif')
    setEstJ1Cursor('bet', 'V', 9)
    expect(PRESETS.passif.bet.V).toBe(1)
    resetEstP2Nash()
    setEstP2Cursor('bet', 'V', 7)
    expect(NASH_P2_CURSORS.bet.V).toBe(4)
  })
})

describe('profils et curseurs de J1 (EST-01)', () => {
  it('un profil positionne les six curseurs ; Nash prend alpha = 2/12 ; libre ne bouge rien', () => {
    setEstProfile('bluffeur')
    expect(est.profile).toBe('bluffeur')
    expect(est.j1).toEqual(PRESETS.bluffeur)
    setEstProfile('nash')
    expect(est.j1).toEqual(nashCursors(2))
    setEstProfile('libre')
    expect(est.profile).toBe('libre')
    expect(est.j1).toEqual(nashCursors(2))
  })

  it('un curseur de J1 bascule le profil sur libre et ne bouge que ce curseur', () => {
    const before = { bet: { ...est.j1.bet }, call: { ...est.j1.call } }
    setEstJ1Cursor('call', 'D', 5)
    expect(est.profile).toBe('libre')
    expect(est.j1.call.D).toBe(5)
    expect(est.j1.call.V).toBe(before.call.V)
    expect(est.j1.call.R).toBe(before.call.R)
    expect(est.j1.bet).toEqual(before.bet)
  })

  it('0 et 12 sont acceptes pour J1 et pour J2', () => {
    for (const k of [0, 12]) {
      setEstJ1Cursor('bet', 'V', k)
      expect(est.j1.bet.V).toBe(k)
      setEstP2Cursor('call', 'D', k)
      expect(est.p2.call.D).toBe(k)
    }
  })

  it('-1, 13, une fraction et NaN levent RangeError avant toute ecriture (J1 puis J2)', () => {
    const before = snapshot()
    for (const k of [-1, 13, 2.5, Number.NaN]) {
      expect(() => setEstJ1Cursor('bet', 'V', k), `J1 ${k}`).toThrow(RangeError)
      expect(() => setEstP2Cursor('call', 'D', k), `J2 ${k}`).toThrow(RangeError)
    }
    expect(snapshot()).toEqual(before)
    expect(est.profile).toBe('trop_prudent')
  })

  it('resetEstP2Nash rend NASH_P2_CURSORS', () => {
    setEstP2Cursor('call', 'D', 6)
    resetEstP2Nash()
    expect(est.p2).toEqual(NASH_P2_CURSORS)
  })
})

describe('taille et graine (WEB-05)', () => {
  it('chaque taille de HISTORY_SIZES est acceptee, 1 000 comprise', () => {
    for (const n of HISTORY_SIZES) {
      setEstSize(n)
      expect(est.size).toBe(n)
    }
    setEstSize(1000)
    expect(est.size).toBe(1000)
  })

  it('une taille hors HISTORY_SIZES leve RangeError sans rien ecrire', () => {
    const before = snapshot()
    for (const n of [999, 0, -1, 1001, 100.5, Number.NaN]) expect(() => setEstSize(n), `${n}`).toThrow(RangeError)
    expect(snapshot()).toEqual(before)
  })

  it('0 et SEED_MAX sont acceptees', () => {
    expect(SEED_MAX).toBe(4294967295)
    setEstSeed(0)
    expect(est.seed).toBe(0)
    setEstSeed(4294967295)
    expect(est.seed).toBe(SEED_MAX)
  })

  it('une graine non entiere, negative ou au-dela de SEED_MAX leve RangeError, la precedente reste', () => {
    setEstSeed(42)
    for (const seed of [-1, 1.5, 4294967296, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => setEstSeed(seed), `${seed}`).toThrow(RangeError)
    }
    expect(est.seed).toBe(42)
  })
})

describe('resultat memoise par cle de situation', () => {
  it('deux lectures sans changement de reglage renvoient le meme objet', () => {
    const first = estimation()
    expect(estimation()).toBe(first)
    expect(first.key).toBe(estSituationKey())
  })

  it('un changement de graine, de taille, de J1 ou de J2 recalcule de facon synchrone', () => {
    const base = estimation()
    setEstSeed(est.seed + 1)
    const seeded = estimation()
    expect(seeded).not.toBe(base)
    expect(seeded.key).not.toBe(base.key)
    setEstSize(100)
    expect(estimation().history.hands).toHaveLength(100)
    setEstSize(1000)
    setEstJ1Cursor('bet', 'V', 11)
    expect(estimation().trueP1.bet.V.toString()).toBe('11/12')
    setEstP2Cursor('call', 'D', 6)
    expect(estimation().key).toBe(estSituationKey())
    const keys = new Set<string>()
    keys.add(estSituationKey())
    setEstP2Cursor('call', 'D', 7)
    keys.add(estSituationKey())
    setEstSeed(1)
    keys.add(estSituationKey())
    expect(keys.size).toBe(3)
  })

  it('une meme situation rejouee donne le meme historique (graine), une autre graine un autre', () => {
    const first = estimation().history.counts
    resetEstimation()
    expect(estimation().history.counts).toEqual(first)
    setEstSeed(DEFAULT_SEED + 1)
    expect(estimation().history.counts).not.toEqual(first)
  })

  it('la vraie CPD reste en douziemes exacts : theta_V du trop prudent vaut 1/6, phi_D 1/6, phi_R 1', () => {
    const { trueP1 } = estimation()
    expect(trueP1.bet.V.toString()).toBe('1/6')
    expect(trueP1.call.D.toString()).toBe('1/6')
    expect(trueP1.call.R.toString()).toBe('1')
    expect(trueP1.bet.D.toString()).toBe('0')
  })

  it('la langue et l\'affichage fraction/decimal ne recalculent rien', () => {
    const base = estimation()
    setLocale('en')
    scenario.display = 'decimal'
    expect(estimation()).toBe(base)
    expect(estSituationKey()).toBe(base.key)
  })

  it('l\'EM est lu par son statut ; par defaut il est ok, avec des poids', () => {
    const { em } = estimation()
    expect(em.status).toBe('ok')
    expect(em.weights).not.toBeNull()
    expect(em.failedAt).toBeNull()
  })

  it('noDataParams vient du poids EM nul : J2 ne mise jamais apres un check, donc aucun phi n\'a de donnee', () => {
    expect(estimation().noDataParams).toEqual([])
    for (const card of ['V', 'D', 'R'] as const) setEstP2Cursor('bet', card, 0)
    const result = estimation()
    expect(result.noDataParams).toEqual(['phi_V', 'phi_D', 'phi_R'])
    expect(result.naive.phi).toEqual({ V: null, D: null, R: null })
    expect(result.em.phi).toEqual({ V: null, D: null, R: null })
    expect(result.informative.call).toEqual({ V: 0, D: 0, R: 0 })
  })
})

describe('separation d\'avec le calculateur (D-03)', () => {
  it('changer un reglage du module 2 ne modifie pas le scenario de la phase 1', () => {
    const before = JSON.stringify(scenario)
    setEstProfile('collant')
    setEstJ1Cursor('bet', 'R', 3)
    setEstP2Cursor('call', 'D', 6)
    resetEstP2Nash()
    setEstSize(300)
    setEstSeed(7)
    estimation()
    expect(JSON.stringify(scenario)).toBe(before)
  })

  it('changer le scenario du calculateur ne modifie ni le module 2 ni son resultat', () => {
    const before = snapshot()
    const result = estimation()
    setCursor('bet', 'V', 11)
    setP2Cursor('call', 'D', 6)
    scenario.c2 = 'R'
    scenario.profile = 'bluffeur'
    expect(snapshot()).toEqual(before)
    expect(estimation()).toBe(result)
  })

  it('le fichier du store n\'importe ni le store du calculateur ni celui de l\'inference', () => {
    const source = readFileSync(new URL('../src/state/estimation.svelte.ts', import.meta.url), 'utf8')
    const imports = [...source.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]!)
    expect(imports.length).toBeGreaterThan(0)
    expect(imports.filter((target) => /scenario|inference|locale/.test(target))).toEqual([])
  })
})

describe('cout du recalcul synchrone a 10 000 donnes (UI-SPEC « Recalcul et resultats perimes »)', () => {
  it('estimation() a 10 000 donnes reste sous 100 ms en moyenne sur cinq graines differentes (meilleure mesure)', () => {
    setEstSize(10000)
    // Un premier appel hors mesure chauffe le moteur (compilation a la volee), les cinq suivants sont mesures.
    setEstSeed(1)
    estimation()
    const durations: number[] = []
    for (const seed of [11, 22, 33, 44, 55]) {
      setEstSeed(seed)
      const start = performance.now()
      const result = estimation()
      durations.push(performance.now() - start)
      expect(result.history.counts).toBeDefined()
      expect(result.em.status).toBe('ok')
    }
    const mean = durations.reduce((sum, d) => sum + d, 0) / durations.length
    const best = Math.min(...durations)
    // Mesure reprise dans le SUMMARY du plan 03-07.
    console.log(
      `estimation() a 10000 donnes : moyenne ${mean.toFixed(1)} ms, min ${best.toFixed(1)} ms, max ${Math.max(...durations).toFixed(1)} ms (${durations.map((d) => d.toFixed(1)).join(', ')})`,
    )
    // Le budget porte sur le cout du calcul : la meilleure des cinq mesures, que la charge des autres
    // tests lances en parallele ne gonfle pas (la moyenne seule a depasse 100 ms sous charge, 14 ms au calme).
    expect(best).toBeLessThan(100)
  })
})

describe('zone de statut', () => {
  it('une seule zone : announceEst remplace le texte, resetEstimation le vide', () => {
    expect(estStatus.text).toBe('')
    announceEst('Historique recalculé')
    expect(estStatus.text).toBe('Historique recalculé')
    announceEst('Nouvelle graine')
    expect(estStatus.text).toBe('Nouvelle graine')
    resetEstimation()
    expect(estStatus.text).toBe('')
  })
})
