import { describe, expect, it } from 'vitest'
import { CARDS, NASH_P2 } from '../src/core/kuhn/network'
import { countPatterns } from '../src/core/learn/patterns'
import type { ParamName } from '../src/core/match/prepared'
import { toNumberCpd } from '../src/core/match/script'
import { learningStates, type LearnState } from '../src/core/posterior/learning'
import { posteriorAt } from '../src/core/posterior/posterior'
import { PARAM_IDS, PRIORS } from '../src/core/posterior/priors'
import { drawJ1, observe, openStageTwo, resolveStageTwo, stageOneScripts, stageTwoScripts } from '../src/core/posterior/session'
import { toEstHand, type ObservedHand } from '../src/core/posterior/stats'

// Indicateur d'apprentissage LIVE-10. Le reference est un parcours direct des mains ecrit dans le test :
// il ne lit pas les comptes de motifs, donc il ne partage rien avec le moteur.

const SEED = 2026
const NASH = toNumberCpd(NASH_P2)

/** Etat et effectifs attendus, par parcours main par main. */
function reference(hands: readonly ObservedHand[]): Record<ParamName, LearnState> {
  const out = {} as Record<ParamName, LearnState>
  for (const c of CARDS) {
    // theta_c : J1 joue toujours en premier ; une main peut etre une main de c si la carte de J2 n'est pas c
    const withC = hands.filter((h) => h.c2 !== c)
    out[`theta_${c}`] = {
      state: 'always',
      shown: hands.filter((h) => h.shown && h.c1 === c).length,
      hidden: withC.filter((h) => !h.shown).length,
      occasions: withC.length,
    }
    // phi_c : occasion = J1 a checke et la carte de J2 n'est pas c ; nourrie si J2 a mise apres ce check
    const occasions = withC.filter((h) => h.a1 === 'check')
    const fed = occasions.filter((h) => h.a2 === 'mise').length
    out[`phi_${c}`] = {
      state: occasions.length === 0 ? 'pending' : fed > 0 ? 'fed' : 'unfed',
      shown: hands.filter((h) => h.shown && h.a1 === 'check' && h.a2 === 'mise' && h.c1 === c).length,
      hidden: occasions.filter((h) => !h.shown).length,
      occasions: occasions.length,
    }
  }
  return out
}

function stats(hands: readonly ObservedHand[]) {
  return learningStates(countPatterns(hands.map(toEstHand)))
}

function stageOneHands(seed: number, n: number): ObservedHand[] {
  const p1 = drawJ1(seed)
  return stageOneScripts(seed, n).map((s) => observe(p1, NASH, s).observed)
}

describe('learningStates : cas simples', () => {
  it('zero main : theta always (0, 0), phi pending, aucune occasion', () => {
    const states = stats([])
    for (const c of CARDS) {
      expect(states[`theta_${c}`]).toEqual({ state: 'always', shown: 0, hidden: 0, occasions: 0 })
      expect(states[`phi_${c}`]).toEqual({ state: 'pending', shown: 0, hidden: 0, occasions: 0 })
    }
  })

  it('une main check-mise-couche avec c2 = V : phi_D et phi_R fed, phi_V pending ; hidden vaut 1', () => {
    const hand: ObservedHand = { c2: 'V', a1: 'check', a2: 'mise', a3: 'couche', shown: false }
    const states = stats([hand])
    expect(states.phi_V.state).toBe('pending')
    expect(states.phi_V.occasions).toBe(0)
    for (const c of ['D', 'R'] as const) {
      expect(states[`phi_${c}`].state).toBe('fed')
      expect(states[`phi_${c}`].hidden).toBe(1)
      expect(states[`phi_${c}`].shown).toBe(0)
      expect(states[`phi_${c}`].occasions).toBe(1)
    }
    // theta : la main est cachee, elle compte pour D et R (la carte de J2 n'est pas la leur)
    expect(states.theta_V).toEqual({ state: 'always', shown: 0, hidden: 0, occasions: 0 })
    expect(states.theta_D).toEqual({ state: 'always', shown: 0, hidden: 1, occasions: 1 })
  })

  it('un check de J1 sans mise de J2 est une occasion non nourrie : unfed', () => {
    const hand: ObservedHand = { c2: 'R', a1: 'check', a2: 'check', a3: null, shown: true, c1: 'V' }
    const states = stats([hand])
    expect(states.phi_R.state).toBe('pending')
    expect(states.phi_V.state).toBe('unfed')
    expect(states.phi_D.state).toBe('unfed')
    expect(states.phi_V.occasions).toBe(1)
    expect(states.theta_V.shown).toBe(1)
  })

  it('une main montree qui nourrit phi compte dans shown de la carte de J1', () => {
    const hand: ObservedHand = { c2: 'D', a1: 'check', a2: 'mise', a3: 'suit', shown: true, c1: 'R' }
    const states = stats([hand])
    expect(states.phi_R.shown).toBe(1)
    expect(states.phi_R.state).toBe('fed')
    expect(states.phi_V.state).toBe('fed')
    expect(states.phi_V.shown).toBe(0)
    // J2 tient D : il n'y a aucune occasion d'apprendre phi_D dans cette main
    expect(states.phi_D.state).toBe('pending')
  })
})

describe('learningStates sur l etape 1 sous Nash : comparee a un decompte direct des mains (jamais a une valeur en dur)', () => {
  it('500 mains de la graine 2026 : etats et effectifs egaux au decompte', () => {
    const hands = stageOneHands(SEED, 500)
    expect(stats(hands)).toEqual(reference(hands))
  })

  it('quelques graines et quelques longueurs, y compris des debuts de partie', () => {
    for (const seed of [0, 1, 7, 42, 2026, 99999]) {
      for (const n of [1, 3, 10, 25, 100, 250]) {
        const hands = stageOneHands(seed, n)
        expect(stats(hands)).toEqual(reference(hands))
      }
    }
  })

  it('les trois etats de phi se rencontrent : l etat n est pas code en dur', () => {
    const seen = new Set<string>()
    for (let seed = 0; seed < 100; seed++) {
      for (const n of [1, 2, 5]) {
        for (const id of PARAM_IDS) seen.add(stats(stageOneHands(seed, n))[id].state)
      }
    }
    expect(seen).toEqual(new Set(['always', 'pending', 'fed', 'unfed']))
  })
})

describe('learningStates avec une strategie qui ne mise jamais apres un check (etape 2, LIVE-10)', () => {
  const p1 = drawJ1(SEED)
  const hands: ObservedHand[] = stageTwoScripts(SEED, 20).map((s) => {
    const { a1, legal } = openStageTwo(p1, s)
    // J2 ne mise jamais apres un check ; face a une mise de J1 il se couche
    const a2 = a1 === 'check' ? 'check' : legal.includes('couche') ? 'couche' : 'check'
    return resolveStageTwo(p1, s, a2).observed
  })

  it('chaque phi a des occasions et l etat unfed, egaux au decompte', () => {
    const states = stats(hands)
    for (const c of CARDS) {
      expect(states[`phi_${c}`].occasions).toBeGreaterThan(0)
      expect(states[`phi_${c}`].state).toBe('unfed')
    }
    expect(states).toEqual(reference(hands))
  })

  it('la moyenne de phi_c sous posteriorAt sur ces seules mains est a / (a + b) du prior (1e-15)', () => {
    const counts = countPatterns(hands.map(toEstHand))
    for (const prior of ['spec', 'flat', 'wrong'] as const) {
      const post = posteriorAt(counts, prior, SEED)
      for (const c of CARDS) {
        const { a, b } = PRIORS[prior][`phi_${c}`]
        expect(Math.abs(post.params[`phi_${c}`].mean - a / (a + b))).toBeLessThan(1e-15)
      }
    }
  })
})
