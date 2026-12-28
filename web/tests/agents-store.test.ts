import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AGENT_IDS } from '../src/core/agents/constants'
import { stageTwoScripts } from '../src/core/posterior/session'
import { agentRecords, agentStartCounts, resetAgents } from '../src/state/agents.svelte'
import { countsAt, live, livePlayer, requestPosition, resetLive, revealLive } from '../src/state/live.svelte'
import { decide, learnerContexts, nextHand, play, resetLivePlay, restartGame, stageTwoDeals } from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'

// Store des agents : chaque main terminee par l'apprenant est rejouee par les cinq agents sur la meme donne, a partir du posterior
// de l'etape 1 gele par la partie. Scripts explicites (prise `scripts` de `resetLivePlay`) : la partie est entierement determinee.

const SCRIPTS = 40

function fresh(): void {
  resetLive()
  resetLivePlay({ scripts: stageTwoScripts(live.seed, SCRIPTS), schedule: (task) => task() })
  resetAgents()
  setLocale('fr')
}

beforeEach(fresh)
afterEach(() => {
  resetLive()
  resetLivePlay()
  resetAgents()
  setLocale('fr')
})

/** Joue `n` mains : la premiere action legale, puis la seconde, en alternance. */
function playHands(n: number): void {
  for (let i = 0; i < n; i++) {
    decide(play.current!.legal[i % 2]!)
    nextHand()
  }
}

describe('les cinq agents jouent la donne de l\'apprenant (D-02)', () => {
  it('apres trois mains, chaque agent a trois enregistrements, sur les memes c2 et a1 que l\'apprenant', () => {
    playHands(3)
    revealLive()
    const learner = learnerContexts()
    expect(learner).toHaveLength(3)
    for (let k = 1; k <= 3; k++) {
      const row = agentRecords(k)!
      expect(Object.keys(row)).toEqual([...AGENT_IDS])
      for (const a of AGENT_IDS) {
        expect(row[a]!.c2).toBe(learner[k - 1]!.c2)
        expect(row[a]!.a1).toBe(learner[k - 1]!.a1)
        expect(row[a]!.k).toBe(k - 1)
        expect(row[a]!.agent).toBe(a)
      }
    }
    expect(agentRecords(4)).toBeNull()
  })

  it('stageTwoDeals rend les mains terminees dans l\'ordre, avec les memes c2 et a1 que learnerContexts', () => {
    playHands(4)
    const deals = stageTwoDeals()
    const learner = learnerContexts()
    expect(deals.map((d) => d.k)).toEqual([0, 1, 2, 3])
    expect(deals.map((d) => [d.c2, d.a1])).toEqual(learner.map((l) => [l.c2, l.a1]))
    // La donne ne porte ni script ni carte de J1 : seulement k, c2, a1 et resolve.
    expect(Object.keys(deals[0]!).sort()).toEqual(['a1', 'c2', 'k', 'resolve'])
  })

  it('un agent qui se couche (ou dont J1 se couche) n\'observe pas la carte de J1 sur cette main', () => {
    playHands(SCRIPTS - 2)
    revealLive()
    let folds = 0
    let shown = 0
    for (let k = 1; k <= SCRIPTS - 2; k++) {
      const row = agentRecords(k)!
      for (const a of AGENT_IDS) {
        const r = row[a]!
        if (r.a1 === 'mise' && r.played === 'couche') {
          folds += 1
          expect(r.observed.shown, `${a} main ${k}`).toBe(false)
          expect('c1' in r.observed, `${a} main ${k}`).toBe(false)
        }
        if (r.observed.shown) shown += 1
      }
    }
    expect(folds).toBeGreaterThan(0)
    expect(shown).toBeGreaterThan(0)
  })

  it('le plug-in et le predictif gardent les memes observations tant qu\'ils jouent la meme action', () => {
    playHands(SCRIPTS - 2)
    revealLive()
    let same = 0
    for (let k = 1; k <= SCRIPTS - 2; k++) {
      const row = agentRecords(k)!
      if (row.plugin!.played !== row.bayes!.played) break
      expect(row.plugin!.observed).toEqual(row.bayes!.observed)
      expect(row.plugin!.gain).toBe(row.bayes!.gain)
      same += 1
    }
    expect(same).toBeGreaterThan(0)
  })

  it('chaque agent decide depuis ses propres comptes : le gain enregistre est celui de son action sur la donne commune', () => {
    playHands(6)
    revealLive()
    for (let k = 1; k <= 6; k++) {
      for (const a of AGENT_IDS) {
        const r = agentRecords(k)![a]!
        expect(Number.isInteger(r.gain)).toBe(true)
        expect(r.gain).toBeGreaterThanOrEqual(-2)
        expect(r.gain).toBeLessThanOrEqual(2)
        // L'action observee est celle que l'agent a jouee.
        expect(r.observed.a2).toBe(r.played)
      }
    }
  })
})

describe('depart des agents et remise a zero (D-01, D-02)', () => {
  it('restartGame vide les cinq historiques', () => {
    playHands(3)
    revealLive()
    expect(agentRecords(1)).not.toBeNull()
    restartGame()
    expect(agentRecords(1)).toBeNull()
    expect(agentStartCounts()).toBeNull()
    playHands(1)
    expect(Object.keys(agentRecords(1)!)).toEqual([...AGENT_IDS])
    expect(agentRecords(2)).toBeNull()
  })

  it('resetLivePlay remet aussi les agents a zero', () => {
    playHands(2)
    resetLivePlay({ scripts: stageTwoScripts(live.seed, SCRIPTS), schedule: (task) => task() })
    revealLive()
    expect(agentRecords(1)).toBeNull()
  })

  it('apres la premiere main, requestPosition et le lecteur ne bougent plus : le depart des agents est inchange', async () => {
    await requestPosition(12)
    livePlayer.goto(12)
    expect(live.position).toBe(12)
    decide(play.current!.legal[0]!)
    expect(live.locked).toBe(true)
    const start = agentStartCounts()!
    expect(start).toEqual(countsAt(12))
    nextHand()
    await requestPosition(20)
    livePlayer.goto(20)
    expect(live.position).toBe(12)
    playHands(2)
    expect(agentStartCounts()).toEqual(start)
    expect(agentStartCounts()).toEqual(countsAt(12))
  })

  it('le depart est une copie : modifier le tableau rendu ne change pas celui des agents', () => {
    playHands(1)
    const a = agentStartCounts()!
    ;(a as number[])[0] = 999
    expect(agentStartCounts()![0]).not.toBe(999)
  })
})
