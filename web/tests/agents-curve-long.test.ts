import { describe, expect, it, vi } from 'vitest'
import { render } from 'svelte/server'
import { handAxisMax } from '../src/core/posterior/constants'

// Une longue partie tracee par AgentCurve (plan 05-11, tache 2) : le store des agents est remplace par des series synthetiques de
// 2 500 mains (une vraie partie de cette longueur prendrait des minutes aux cinq agents). Le composant doit borner le nombre de
// points de chaque trait par `envelope` et suivre `handAxisMax`.

const HANDS = 2500
const wave = (phase: number, drift: number): number[] => Array.from({ length: HANDS }, (_, i) => Math.round(8 * Math.sin(i / (30 + phase)) + i * drift))
const rising = (rate: number): number[] => Array.from({ length: HANDS }, (_, i) => (i + 1) * rate)

vi.mock('../src/state/agents.svelte', () => {
  const gain = (agent: string): number[] => wave(agent.length, 0.01)
  return {
    agents: { series: { you: true, plugin: true, bayes: true, eps: true, ts: true, voi: true, oracle: true }, computed: 2500, horizon: 50, cursor: null },
    shownHand: () => 1200,
    agentGainSeries: (agent: string) => gain(agent),
    regretSeries: (agent: string) => rising(0.01 + agent.length / 1000),
    learnerRegretSeries: () => rising(0.02),
    oracleGainSeries: () => wave(3, 0.02),
  }
})
vi.mock('../src/state/liveplay.svelte', () => ({
  gainSeries: () => ({ you: wave(1, 0.005), nash: [] }),
  cumulativeGains: () => ({ you: 0, nash: 0, hands: HANDS }),
}))

const { default: AgentCurve } = await import('../src/ui/AgentCurve.svelte')

const attrOf = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null
const tagOf = (markup: string, testid: string): string => new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)![0]
const pointsOf = (markup: string, testid: string): number => (attrOf(tagOf(markup, testid), 'points') ?? '').trim().split(/\s+/).length

describe('AgentCurve sur une partie de 2 500 mains (envelope, handAxisMax)', () => {
  for (const metric of ['gain', 'regret'] as const) {
    it(`${metric} : chaque trait garde au plus deux points par colonne du graphique, l'axe va a handAxisMax`, () => {
      const out = render(AgentCurve, { props: { metric } }).body
      const ids = metric === 'gain' ? ['you', 'plugin', 'bayes', 'eps', 'ts', 'voi', 'oracle'] : ['you', 'plugin', 'bayes', 'eps', 'ts', 'voi']
      for (const id of ids) {
        const points = pointsOf(out, `ag-curve-${metric}-line-${id}`)
        expect(points, id).toBeGreaterThan(100)
        // 360 colonnes : au plus deux points chacune, plus les deux extremites.
        expect(points, id).toBeLessThanOrEqual(2 * 360 + 2)
      }
      expect(attrOf(tagOf(out, `ag-curve-${metric}`), 'data-axis-max')).toBe(String(handAxisMax(HANDS)))
      expect(attrOf(tagOf(out, `ag-curve-${metric}`), 'data-hand')).toBe('1200')
    })
  }
})
