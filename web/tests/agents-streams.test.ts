import { describe, expect, it } from 'vitest'
import { AGENT_EPS, AGENT_LANES, VOI_HORIZONS, type AgentId, type VoiHorizon } from '../src/core/agents/constants'
import { agentPosterior, type AgentPosterior } from '../src/core/agents/moments'
import { agentStep, chooseGreedy, type AgentDecision } from '../src/core/agents/step'
import { predictiveValues } from '../src/core/agents/values'
import type { A1 } from '../src/core/kuhn/calculator'
import { legalA2, type Card } from '../src/core/kuhn/network'
import type { A2 } from '../src/core/kuhn/payoff'
import { PATTERN_SLOTS, type PatternCounts } from '../src/core/learn/patterns'
import { valueOf } from '../src/core/posterior/actionValue'
import { drawRng } from '../src/core/rng'

// Flux aleatoires separes des agents (05-RESEARCH Pitfalls 7 et 11, T-05-12, T-05-37) : un flux par agent et par main,
// ordre de tirage fixe, flag d'exploration unique, raison derivee du flag.
const NO_HANDS: PatternCounts = new Array<number>(PATTERN_SLOTS).fill(0)
const SEED = 2026
const N = 2000

function inputOf(k: number, c2: Card, a1: A1, horizon: VoiHorizon = 50, posterior?: AgentPosterior) {
  return { k, seed: SEED, c2, a1, counts: NO_HANDS, prior: 'spec' as const, posterior: posterior ?? agentPosterior(NO_HANDS, 'spec', SEED), horizon }
}

/** `n` decisions d'un agent sur n mains consecutives dans un meme contexte (le posterior ne depend pas de k). */
function decisions(agent: AgentId, c2: Card, a1: A1, n = N): AgentDecision[] {
  const posterior = agentPosterior(NO_HANDS, 'spec', SEED)
  return Array.from({ length: n }, (_, k) => agentStep(agent, inputOf(k, c2, a1, 50, posterior)))
}

function epsDraw(d: AgentDecision): { uEps: number; uAct: number } {
  if (d.draw === null || d.draw.kind !== 'eps') throw new Error('tirage eps attendu')
  return d.draw
}

const band = (p: number): number => 4 * Math.sqrt((p * (1 - p)) / N)

describe('epsilon-glouton : son propre flux, frequences et raisons', () => {
  // (D, check) au depart : B = { check 0,5, mise 0,625 } : pas d'egalite, l'argmax B est mise. Calcule a la demande :
  // une erreur du moteur doit echouer le test qui la subit, pas la collecte du fichier.
  let memo: AgentDecision[] | null = null
  const lazy = (): AgentDecision[] => (memo ??= decisions('eps', 'D', 'check'))

  it('le tirage est le flux AGENT_LANES.eps : uEps puis uAct, toujours deux uniformes consommes', () => {
    const list = lazy()
    for (const k of [0, 1, 7, 1999]) {
      const r = drawRng(SEED, AGENT_LANES.eps, k)
      const uEps = r.next()
      const uAct = r.next()
      expect(epsDraw(list[k]!)).toEqual({ kind: 'eps', uEps, uAct })
    }
  })

  it(`frequence de uEps < AGENT_EPS : ${AGENT_EPS} a 4 sigma sur ${N} mains`, () => {
    const f = lazy().filter((d) => epsDraw(d).uEps < AGENT_EPS).length / N
    expect(Math.abs(f - AGENT_EPS)).toBeLessThanOrEqual(band(AGENT_EPS))
  })

  it('frequence des coups d\'exploration (action differente de l\'argmax B) : 0,05 a 4 sigma', () => {
    const f = lazy().filter((d) => d.explore === true).length / N
    expect(Math.abs(f - 0.05)).toBeLessThanOrEqual(band(0.05))
  })

  it('la phrase et le decompte decrivent le meme evenement, a chaque main', () => {
    let exploreCount = 0
    let reasonCount = 0
    let drawn = 0
    for (const d of lazy()) {
      const { uEps } = epsDraw(d)
      expect(d.reason === 'eps.explore', `k=${d.k}`).toBe(d.explore === true)
      if (uEps >= AGENT_EPS) expect(d.reason, `k=${d.k}`).toBe(d.tie ? 'tie' : 'eps.exploit')
      else expect(d.reason, `k=${d.k}`).toBe(d.explore === true ? 'eps.explore' : 'eps.drawn')
      if (d.reason === 'eps.drawn') {
        expect(uEps).toBeLessThan(AGENT_EPS)
        expect(d.explore).toBe(false)
        drawn += 1
      }
      if (d.explore === true) exploreCount += 1
      if (d.reason === 'eps.explore') reasonCount += 1
    }
    expect(reasonCount).toBe(exploreCount)
    expect(Math.abs(drawn / N - 0.05)).toBeLessThanOrEqual(band(0.05))
  })

  it('l\'exploration est une action differente de argmax B : l\'action tiree vaut legal[floor(uAct * 2)]', () => {
    const legal = legalA2('check') as readonly A2[]
    for (const d of lazy()) {
      const { uEps, uAct } = epsDraw(d)
      if (uEps < AGENT_EPS) expect(d.played, `k=${d.k}`).toBe(legal[Math.floor(uAct * 2)])
      else expect(d.played, `k=${d.k}`).toBe('mise')
      expect(d.entries.every((e) => e.bonus === null && e.total === null)).toBe(true)
    }
  })

  it('l\'exploration n\'existe pas a egalite de B : (D, mise) au depart, un tirage declenche est eps.drawn, jamais eps.explore', () => {
    const tied = decisions('eps', 'D', 'mise')
    const triggered = tied.filter((d) => epsDraw(d).uEps < AGENT_EPS)
    expect(triggered.length).toBeGreaterThan(50)
    for (const d of triggered) {
      expect(d.explore, `k=${d.k}`).toBe(false)
      expect(d.reason, `k=${d.k}`).toBe('eps.drawn')
    }
    // Sans tirage et a egalite de B, l'action est tiree au sort entre deux valeurs egales : la raison est `tie`, jamais « plus grande valeur » (WR-B04).
    for (const d of tied.filter((x) => epsDraw(x).uEps >= AGENT_EPS)) expect(d.reason).toBe('tie')
    expect(tied.some((d) => d.reason === 'eps.explore')).toBe(false)
  })
})

describe('egalite exacte : la raison dit l\'egalite, jamais « plus grande valeur » (WR-B04, IN-A01)', () => {
  it('eps et ts : `tie` et pas d\'exploration => raison `tie` ; sinon la raison de leur regle', () => {
    for (const agent of ['eps', 'ts'] as const) {
      const list = decisions(agent, 'D', 'mise', 300)
      for (const d of list) {
        if (d.reason === 'tie') {
          expect(d.tie, `${agent} k=${d.k}`).toBe(true)
          expect(d.explore, `${agent} k=${d.k}`).toBe(false)
        }
        if (d.tie && d.explore !== true) expect(d.reason, `${agent} k=${d.k}`).toBe('tie')
      }
    }
    // Le depart (D, mise) est une egalite de B : l'epsilon-glouton hors tirage la rencontre.
    expect(decisions('eps', 'D', 'mise', 300).some((d) => d.reason === 'tie')).toBe(true)
  })
})

describe('Thompson : un seul tirage joint par main, sur sa voie', () => {
  it('draw.kind ts, six valeurs dans [0, 1], et les valeurs affichees sont valueOf a ce tirage', () => {
    const posterior = agentPosterior(NO_HANDS, 'spec', SEED)
    for (const [c2, a1] of [['D', 'check'], ['V', 'mise'], ['R', 'check'], ['D', 'mise']] as const) {
      for (let k = 0; k < 20; k++) {
        const d = agentStep('ts', inputOf(k, c2, a1, 50, posterior))
        if (d.draw === null || d.draw.kind !== 'ts') throw new Error('tirage ts attendu')
        const { theta, phi } = d.draw
        for (const v of [theta.V, theta.D, theta.R, phi.V, phi.D, phi.R]) {
          expect(v).toBeGreaterThanOrEqual(0)
          expect(v).toBeLessThanOrEqual(1)
        }
        expect(d.reason).toBe(d.tie && d.explore !== true ? 'tie' : 'ts')
        expect(d.entries.map((e) => e.action)).toEqual(legalA2(a1))
        for (const e of d.entries) {
          expect(e.value).toBe(valueOf(c2, a1, e.action, theta, phi))
          expect(e.bonus).toBeNull()
          expect(e.total).toBeNull()
        }
        // Joue l'argmax des valeurs sous ce tirage.
        expect(d.played).toBe(chooseGreedy(d.entries, drawRng(SEED, AGENT_LANES.tie, k).next()).action)
      }
    }
  })

  it('sampleJoint est appele une seule fois par decision, avec le flux AGENT_LANES.ts', () => {
    const posterior = agentPosterior(NO_HANDS, 'spec', SEED)
    for (const k of [0, 3, 41]) {
      let calls = 0
      const firsts: number[] = []
      const spy: AgentPosterior = {
        ...posterior,
        sampleJoint: (rng) => {
          calls += 1
          // La valeur lue ici est la premiere du flux de l'agent : on la compare a la voie documentee.
          const probe = drawRng(SEED, AGENT_LANES.ts, k).next()
          firsts.push(probe)
          return posterior.sampleJoint(rng)
        },
      }
      const d = agentStep('ts', inputOf(k, 'D', 'check', 50, spy))
      expect(calls, `k=${k}`).toBe(1)
      const direct = posterior.sampleJoint(drawRng(SEED, AGENT_LANES.ts, k))
      expect(d.draw).toEqual({ kind: 'ts', theta: direct.theta, phi: direct.phi })
    }
  })

  it('Thompson explore selon la definition commune : action differente de argmax B, jamais a egalite de B', () => {
    const posterior = agentPosterior(NO_HANDS, 'spec', SEED)
    let explored = 0
    for (let k = 0; k < 400; k++) {
      const d = agentStep('ts', inputOf(k, 'D', 'check', 50, posterior))
      const base = chooseGreedy(predictiveValues(posterior.moments, 'D', 'check'), drawRng(SEED, AGENT_LANES.tie, k).next())
      expect(d.explore, `k=${k}`).toBe(d.played !== base.action)
      if (d.explore) explored += 1
    }
    // Un prior a faible information : Thompson quitte l'argmax B sur une partie des mains, pas sur toutes ni sur aucune.
    expect(explored).toBeGreaterThan(0)
    expect(explored).toBeLessThan(400)
    for (const d of Array.from({ length: 300 }, (_, k) => agentStep('ts', inputOf(k, 'D', 'mise', 50, posterior)))) {
      expect(d.explore, `(D, mise) k=${d.k}`).toBe(false)
    }
  })
})

describe('flux separes : reproductibles, par main, et independants des reglages des autres agents', () => {
  const posterior = agentPosterior(NO_HANDS, 'spec', SEED)

  it('meme graine et meme k : meme decision et meme tirage ; k different : tirages differents', () => {
    for (const agent of ['eps', 'ts'] as const) {
      const a = agentStep(agent, inputOf(5, 'D', 'check', 50, posterior))
      const b = agentStep(agent, inputOf(5, 'D', 'check', 50, posterior))
      expect(b).toEqual(a)
      const c = agentStep(agent, inputOf(6, 'D', 'check', 50, posterior))
      expect(c.draw).not.toEqual(a.draw)
    }
  })

  it('changer l\'horizon de 10 a 200 ne change ni uEps, ni uAct, ni le tirage de Thompson, ni l\'uniforme d\'egalite', () => {
    for (let k = 0; k < 30; k++) {
      for (const agent of ['eps', 'ts'] as const) {
        const short = agentStep(agent, inputOf(k, 'D', 'check', VOI_HORIZONS[0], posterior))
        const long = agentStep(agent, inputOf(k, 'D', 'check', VOI_HORIZONS[2], posterior))
        expect(long, `${agent} k=${k}`).toEqual(short)
      }
      // L'egalite de B en (D, mise) est tranchee par le meme uniforme commun a tous les horizons.
      const ties = VOI_HORIZONS.map((h) => agentStep('bayes', inputOf(k, 'D', 'mise', h, posterior)).played)
      expect(new Set(ties).size).toBe(1)
      expect(ties[0]).toBe(chooseGreedy(predictiveValues(posterior.moments, 'D', 'mise'), drawRng(SEED, AGENT_LANES.tie, k).next()).action)
    }
  })

  it('les voies 16 a 19 sont distinctes : egalite, epsilon, Thompson, tirages du VOI', () => {
    expect(new Set(Object.values(AGENT_LANES)).size).toBe(4)
    expect(AGENT_LANES).toEqual({ tie: 16, eps: 17, ts: 18, voi: 19 })
    for (let k = 0; k < 50; k++) {
      const firsts = Object.values(AGENT_LANES).map((lane) => drawRng(SEED, lane, k).next())
      expect(new Set(firsts).size, `k=${k}`).toBe(4)
    }
  })

  it('deux agents ne partagent aucune sortie : les tirages de eps et de ts ne se recouvrent pas', () => {
    const epsFirst = new Set<number>()
    const tsFirst = new Set<number>()
    for (let k = 0; k < 200; k++) {
      epsFirst.add(drawRng(SEED, AGENT_LANES.eps, k).next())
      tsFirst.add(drawRng(SEED, AGENT_LANES.ts, k).next())
    }
    for (const v of tsFirst) expect(epsFirst.has(v)).toBe(false)
  })
})
