import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'svelte/server'
import * as posteriorModule from '../src/core/posterior/posterior'
import { fr } from '../src/i18n/fr'
import { live, liveStatus, resetLive } from '../src/state/live.svelte'
import { setLocale } from '../src/state/locale.svelte'
import App from '../src/App.svelte'
import {
  currentPosterior,
  decide,
  nextHand,
  play,
  playBandPoints,
  playReady,
  posteriorFailed,
  resetLivePlay,
} from '../src/state/liveplay.svelte'

// WR-B04 : le remplissage d'un point de bande manquant (une main jouee avant la fin du calcul de la precedente) est dans son
// propre essai : sa panne ne devient pas une panne du posterior, qui reste affiche. Le moteur est enveloppe pour qu'un seul
// appel echoue : celui qui calcule le posterior de la premiere main, appele en rattrapage apres la deuxieme.

const state = vi.hoisted(() => ({ failAt: -1 }))

vi.mock('../src/core/posterior/posterior', async (importOriginal) => {
  const actual = await importOriginal<typeof posteriorModule>()
  return {
    ...actual,
    posteriorAt: (counts: number[], prior: Parameters<typeof actual.posteriorAt>[1], seed: number) => {
      if (counts.reduce((a, b) => a + b, 0) === state.failAt) throw new RangeError('panne simulee')
      return actual.posteriorAt(counts, prior, seed)
    },
  }
})

beforeEach(() => {
  state.failAt = -1
  resetLive()
  resetLivePlay()
  setLocale('fr')
})
afterEach(() => {
  state.failAt = -1
  resetLive()
  resetLivePlay()
  setLocale('fr')
})

describe('WR-B04 : le rattrapage des bandes a son propre rapport d\'erreur', () => {
  it('un point manquant qui echoue : bandsError pose, le posterior de la derniere main reste affiche, aucune erreur de posterior', async () => {
    await playReady()
    decide(play.current!.legal[0]!)
    nextHand()
    decide(play.current!.legal[0]!)
    // Deux mains jouees sans attendre : le posterior de la premiere main (1 main au total) est a rattraper.
    state.failAt = 1
    await playReady()
    expect(play.bandsError).not.toBeNull()
    expect(play.error).toBeNull()
    expect(posteriorFailed()).toBe(false)
    expect(currentPosterior()).not.toBeNull()
    expect(playBandPoints('theta_V')).toHaveLength(0)
    expect(liveStatus.text).toBe(fr['live.err.compute'].replace('{k}', String(play.hand)))
    expect(live.locked).toBe(true)
  })
})

describe('WR-B04 : la page montre l\'erreur du posterior de l\'etape 2, pas « calcul en cours »', () => {
  it('posterior en erreur : chaque densite et la table disent live.err.compute, aucune ne dit live.busy', async () => {
    state.failAt = 0
    await playReady()
    expect(posteriorFailed()).toBe(true)
    const out = render(App).body
    const start = out.indexOf('id="live-posterior"')
    const section = out.slice(start, out.indexOf('id="live-gain"'))
    expect(section.match(/data-testid="lv-s2-density-[a-zA-Z_]+-error"/g)).toHaveLength(6)
    expect(section).not.toMatch(/data-testid="lv-s2-density-[a-zA-Z_]+-busy"/)
    expect(section).not.toContain(fr['live.busy'].replace('{k}', '0'))
    expect(section).toContain(fr['live.err.compute'].replace('{k}', '0').replace(/&/g, '&amp;'))
  })
})
