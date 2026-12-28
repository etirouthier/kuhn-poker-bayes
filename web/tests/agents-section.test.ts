import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { AGENT_EPS, AGENT_IDS, VOI_DEFAULT_HORIZON } from '../src/core/agents/constants'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { resetLive } from '../src/state/live.svelte'
import { resetLivePlay } from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'
import App from '../src/App.svelte'
import Agents from '../src/ui/Agents.svelte'
import { formatCount, formatFloat } from '../src/ui/format'

// Rendu serveur de la section #agents (plan 05-02) : les cinq regles dans l'ordre fixe, l'etat vide, et aucun nombre d'agent
// avant « Reveler J1 » (D-06 amende) : ni `data-value`, ni `data-source`. Le module lit le store de l'etape 2 en lecture seule.

const html = (): string => render(Agents).body

beforeEach(() => {
  resetLive()
  resetLivePlay()
  setLocale('fr')
})
afterEach(() => {
  resetLive()
  resetLivePlay()
  setLocale('fr')
})

/** Balisage de la carte d'un agent (de son `<article>` ouvrant a sa fermeture). */
function cardOf(markup: string, agent: string): string {
  const start = markup.indexOf(`data-testid="ag-card-${agent}"`)
  if (start === -1) throw new Error(`carte ${agent} absente`)
  const open = markup.lastIndexOf('<article', start)
  return markup.slice(open, markup.indexOf('</article>', start) + '</article>'.length)
}

describe('section #agents : structure (D-04)', () => {
  it('porte #agents, son titre, sa navigation interne et les trois sous-sections', () => {
    const out = html()
    expect(out).toContain('id="agents"')
    expect(out).toContain(fr['agents.title'])
    for (const id of ['agents-why', 'agents-gain', 'agents-moyenne']) {
      expect(out, id).toContain(`id="${id}"`)
      expect(out, id).toContain(`href="#${id}"`)
    }
    expect(out).toContain(fr['agents.gain.title'])
    expect(out).toContain(fr['agents.avg.title'])
    expect(out).toContain(fr['agents.nav.aria'])
    expect(out).not.toContain('NaN')
  })

  it('aucun id HTML en double dans la section', () => {
    const ids = [...html().matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!)
    expect(ids.length).toBeGreaterThan(5)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('les sous-sections viennent dans l\'ordre why, gain, moyenne', () => {
    const out = html()
    const at = ['agents-why', 'agents-gain', 'agents-moyenne'].map((id) => out.indexOf(`<section id="${id}"`))
    expect(at.every((p) => p > -1)).toBe(true)
    expect(at[0]!).toBeLessThan(at[1]!)
    expect(at[1]!).toBeLessThan(at[2]!)
  })
})

describe('les cinq agents : ordre fixe, jamais trie (LIVE-07, LIVE-08, D-11, D-12)', () => {
  it('l\'ordre est plug-in, bayesien, epsilon-glouton, Thompson, valeur de l\'information', () => {
    expect([...AGENT_IDS]).toEqual(['plugin', 'bayes', 'eps', 'ts', 'voi'])
  })

  for (const lang of ['fr', 'en'] as const) {
    it(`les cinq noms apparaissent dans l'ordre de AGENT_IDS (${lang})`, () => {
      setLocale(lang)
      const dict = lang === 'fr' ? fr : en
      const out = html()
      const at = AGENT_IDS.map((agent) => out.indexOf(`>${dict[`agents.a.${agent}.name`]}</h4>`))
      expect(at.every((p) => p > -1), JSON.stringify(at)).toBe(true)
      expect([...at].sort((a, b) => a - b)).toEqual(at)
    })
  }

  it('chaque agent a son nom, sa regle et son reglage : epsilon fixe, horizon de la valeur de l\'information, aucun sinon', () => {
    const out = html()
    const base = fr['agents.a.bayes.short']
    const eps = formatFloat(AGENT_EPS, 1, 'fr')
    const horizon = formatCount(VOI_DEFAULT_HORIZON, 'fr')
    for (const agent of AGENT_IDS) {
      const card = cardOf(out, agent)
      expect(card, agent).toContain(fr[`agents.a.${agent}.name`])
      expect(card, agent).toContain(
        fr[`agents.a.${agent}.rule`].replace('{base}', base).replace('{h}', horizon),
      )
    }
    expect(cardOf(out, 'eps')).toContain(fr['agents.eps.fixed'].replace('{eps}', eps))
    expect(cardOf(out, 'eps')).toContain(fr['agents.eps.note'])
    for (const agent of ['plugin', 'bayes', 'ts'] as const) expect(cardOf(out, agent)).toContain(fr['agents.setting.none'])
    expect(cardOf(out, 'voi')).toContain(fr['agents.horizon.option'].replace('{h}', horizon))
  })

  it('le nom de l\'agent valeur de l\'information n\'apparait jamais sans un horizon dans la meme carte', () => {
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const dict = lang === 'fr' ? fr : en
      const out = html()
      const card = cardOf(out, 'voi')
      expect(card).toContain(dict['agents.a.voi.name'])
      expect(card).toContain(dict['agents.horizon.option'].replace('{h}', formatCount(VOI_DEFAULT_HORIZON, lang)))
      // Hors de sa carte, le nom n'est le titre d'aucun autre bloc de la section.
      expect(out.replace(card, '')).not.toContain(`>${dict['agents.a.voi.name']}</h4>`)
    }
  })

  it('les regles amendees ne promettent aucun contraste frequent ni aucune victoire (honnetete)', () => {
    for (const dict of [fr, en]) {
      for (const agent of AGENT_IDS) {
        const rule = dict[`agents.a.${agent}.rule`]
        expect(rule).not.toMatch(/souvent|often|toujours mieux|always better|gagne|wins/i)
      }
    }
    // La regle bayesienne decrit l'esperance predictive (B), pas la valeur M de D-18 de la phase 4.
    expect(fr['agents.a.bayes.rule']).toContain('espérance prédictive')
    expect(en['agents.a.bayes.rule']).toContain('predictive expectation')
  })
})

describe('etat vide et information cachee (LIVE-08 empty, D-06 amende)', () => {
  it('l\'etat vide partage est rendu une seule fois, en tete de #agents-why', () => {
    const out = html()
    expect(out.split(fr['agents.empty.title']).length - 1).toBe(1)
    expect(out.split(fr['agents.empty.body']).length - 1).toBe(1)
    const why = out.indexOf('id="agents-why"')
    expect(out.indexOf('data-testid="ag-empty"')).toBeGreaterThan(why)
    expect(out.indexOf('data-testid="ag-empty"')).toBeLessThan(out.indexOf('data-testid="ag-card-plugin"'))
  })

  it('avant « Reveler J1 », le DOM de #agents ne contient aucun nombre d\'agent : ni data-value ni data-source', () => {
    for (const lang of ['fr', 'en'] as const) {
      setLocale(lang)
      const out = html()
      expect(out, lang).not.toContain('data-value')
      expect(out, lang).not.toContain('data-source')
    }
  })

  it('le texte de la revelation est celui de D-06 amende : choix, valeurs, gains et regrets des agents, et votre regret', () => {
    expect(fr['agents.reveal.hint']).toContain('Révéler J1')
    expect(fr['agents.reveal.hint']).toContain('regrets')
    expect(en['agents.reveal.hint']).toContain('Reveal P1')
    expect(en['agents.reveal.hint']).toContain('regrets')
  })
})

describe('la page : lien de navigation, ids uniques, une carte par agent (plan 05-02, tache 2)', () => {
  it('la page entiere contient href="#agents" apres href="#jouer-j2", et la section apres #jouer-j2', () => {
    const out = render(App).body
    expect(out).toContain(fr['nav.agents'])
    expect(out.indexOf('href="#agents"')).toBeGreaterThan(out.indexOf('href="#jouer-j2"'))
    expect(out.indexOf('href="#jouer-j2"')).toBeGreaterThan(-1)
    expect(out.indexOf('id="agents"')).toBeGreaterThan(out.indexOf('id="jouer-j2"'))
    expect(out.split('href="#agents"').length - 1).toBe(1)
    expect(out).not.toContain('NaN')
  })

  it('aucun id HTML en double dans la page entiere', () => {
    const ids = [...render(App).body.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!)
    const seen = new Set<string>()
    const dup = ids.filter((id) => (seen.has(id) ? true : (seen.add(id), false)))
    expect(dup).toEqual([])
  })

  it('une seule <article> par agent dans #agents, dans l\'ordre fixe', () => {
    const out = html()
    const articles = [...out.matchAll(/<article\b[^>]*data-agent="([^"]+)"/g)].map((m) => m[1])
    expect(articles).toEqual([...AGENT_IDS])
    expect(out.split('<article').length - 1).toBe(AGENT_IDS.length)
    for (const agent of AGENT_IDS) expect(out.split(`data-testid="ag-card-${agent}"`).length - 1).toBe(1)
  })

  it('chaque carte est nommee par son titre (aria-labelledby pointe sur un id present)', () => {
    const out = html()
    for (const agent of AGENT_IDS) {
      expect(cardOf(out, agent)).toContain(`aria-labelledby="agent-${agent}-name"`)
      expect(out).toContain(`id="agent-${agent}-name"`)
    }
  })
})
