import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { AGENT_EPS, AGENT_IDS, VOI_DEFAULT_HORIZON } from '../src/core/agents/constants'
import { agentStep } from '../src/core/agents/step'
import { Rational } from '../src/core/num/rational'
import { PosteriorError } from '../src/core/posterior/error'
import { stageTwoScripts } from '../src/core/posterior/session'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { agentRecords, agents, agentsReady, resetAgents, setCursor } from '../src/state/agents.svelte'
import type { BatchIo } from '../src/state/batches'
import { live, resetLive, revealLive } from '../src/state/live.svelte'
import { decide, learnerContexts, nextHand, play, resetLivePlay } from '../src/state/liveplay.svelte'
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
  resetAgents()
  setLocale('fr')
})
afterEach(() => {
  resetLive()
  resetLivePlay()
  resetAgents()
  setLocale('fr')
})

type IoFactory = (isCancelled: () => boolean, onProgress: (done: number, total: number) => void) => BatchIo

/** Executeur de test : horloge a pas fixe, cession immediate (comme `agents-store.test.ts`). */
const syncIo: IoFactory = (isCancelled, onProgress) => {
  let ticks = 0
  return { now: () => (ticks += 1), yieldToUi: () => Promise.resolve(), isCancelled, onProgress }
}

/** Executeur differe : la cession n'aboutit qu'apres `release()` (un navigateur qui n'a pas encore rendu la main). */
function deferredIo(): { io: IoFactory; release(): void } {
  let open = false
  const waiting: (() => void)[] = []
  const io: IoFactory = (isCancelled, onProgress) => {
    let ticks = 0
    return {
      now: () => (ticks += 1),
      yieldToUi: () => (open ? Promise.resolve() : new Promise<void>((resolve) => void waiting.push(resolve))),
      isCancelled,
      onProgress,
    }
  }
  return {
    io,
    release: () => {
      open = true
      for (const w of waiting.splice(0)) w()
    },
  }
}

/** Partie a scripts explicites, store des agents a executeur synchrone : tout est determine par la graine. */
function freshGame(): void {
  resetLive()
  resetLivePlay({ scripts: stageTwoScripts(live.seed, 20), schedule: (task) => task() })
  resetAgents({ io: syncIo })
}

/** L'apprenant joue `n` mains (premiere action legale, puis seconde, en alternance) et les agents les rattrapent. */
async function playAndFlush(n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    decide(play.current!.legal[i % 2]!)
    nextHand()
  }
  await agentsReady()
}

/** Balisage de #agents-gain (de sa balise ouvrante a la sous-section suivante). */
function gainSection(markup: string): string {
  const start = markup.indexOf('id="agents-gain"')
  return markup.slice(start, markup.indexOf('id="agents-moyenne"', start))
}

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
        fr[`agents.a.${agent}.rule`].replace('{base}', base).replaceAll('{h}', horizon),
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

describe('revelation depuis #agents-gain (plan 05-14, D-06 amende)', () => {
  it('la page entiere contient lv-reveal-agents une seule fois, avant et apres la revelation', () => {
    expect(render(App).body.split('data-testid="lv-reveal-agents"').length - 1).toBe(1)
    revealLive()
    expect(render(App).body.split('data-testid="lv-reveal-agents"').length - 1).toBe(1)
  })

  it('avant « Reveler J1 », #agents-gain montre l\'indication ; apres, le texte « J1 est revele » a la place', () => {
    const before = gainSection(html())
    expect(before).toContain(fr['agents.reveal.hint'])
    expect(before).not.toContain(fr['live.reveal.done'])
    revealLive()
    const after = gainSection(html())
    expect(after).toContain(fr['live.reveal.done'])
    expect(after).not.toContain(fr['agents.reveal.hint'])
  })

  it('les trois emplacements de la revelation partagent un seul etat (`live.revealed`)', () => {
    const out = render(App).body
    expect(out).toContain('data-testid="lv-reveal-play"')
    expect(out).toContain('data-testid="lv-reveal-agents"')
    revealLive()
    const done = render(App).body
    expect(done.split(fr['live.reveal.done']).length - 1).toBeGreaterThanOrEqual(3)
  })
})

describe('avant « Reveler J1 » : seulement les regles, les reglages et le nombre de mains (LIVE-08, T-05-35)', () => {
  it('avec trois mains jouees, #agents montre agents.hidden.* sans aucun nombre ni nom d\'action d\'agent', async () => {
    freshGame()
    await playAndFlush(3)
    expect(live.revealed).toBe(false)
    const out = html()
    expect(out).toContain(fr['agents.hidden.title'])
    expect(out).toContain(fr['agents.hidden.body'].replace('{n}', '3'))
    expect(out).not.toContain(fr['agents.empty.title'])
    for (const hook of ['data-value', 'data-source', 'ag-scrub', 'ag-hand-', 'ag-played-', 'ag-gain-']) expect(out, hook).not.toContain(hook)
    // Aucune action jouee par un agent : ni le mot `agents.played`, ni « action » rendue dans une carte.
    expect(out).not.toContain(fr['agents.played'])
    const why = out.slice(out.indexOf('id="agents-why"'), out.indexOf('id="agents-gain"'))
    expect(why).not.toMatch(/«\s*(mise|check|suit|couche)\s*»/)
    // Les regles et les reglages restent visibles.
    for (const agent of AGENT_IDS) expect(cardOf(out, agent)).toContain(fr[`agents.a.${agent}.name`])
  })
})

describe('apres « Reveler J1 » : la main, l\'action jouee et le gain de chaque agent (LIVE-07, D-02, D-05)', () => {
  it('chaque carte, dans l\'ordre fixe, montre la main 3 de l\'apprenant, l\'action jouee et le gain signe', async () => {
    freshGame()
    await playAndFlush(3)
    const before = html()
    revealLive()
    const out = html()
    const learner = learnerContexts()[2]!
    const row = agentRecords(3)!
    expect(Object.keys(row)).toEqual([...AGENT_IDS])
    const at = AGENT_IDS.map((a) => out.indexOf(`data-testid="ag-hand-${a}"`))
    expect(at.every((p) => p > -1), JSON.stringify(at)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    for (const agent of AGENT_IDS) {
      const card = cardOf(out, agent)
      const r = row[agent]!
      // Meme donne que l'apprenant : la meme carte de J2 et le meme coup de J1.
      expect(r.c2).toBe(learner.c2)
      expect(r.a1).toBe(learner.a1)
      expect(card, agent).toContain(
        fr['agents.why.hand'].replace('{k}', '3').replace('{c2}', fr[`card.${learner.c2}.name`]).replace('{moves}', fr[`action.${learner.a1}`]),
      )
      expect(card, agent).toContain(`« ${fr[`action.${r.played}`]} » ${fr['agents.played']}`)
      expect(card, agent).toMatch(new RegExp(`data-testid="ag-gain-${agent}"[\\s\\S]*?data-value="${Rational.of(r.gain).toString()}"`))
      expect(card, agent).toContain(fr['agents.hand.gain'].split('{gain}')[0]!)
      // L'action jouee n'est pas une recommandation : ni gras, ni couleur, ni fond dans son balisage (D-05, T-05-36).
      const played = card.slice(card.indexOf(`data-testid="ag-played-${agent}"`), card.indexOf('</p>', card.indexOf(`data-testid="ag-played-${agent}"`)))
      expect(played).not.toMatch(/<(b|strong|mark)\b|style=|font-weight/)
    }
    // Avant la revelation, aucune de ces donnees n'etait dans le DOM.
    expect(before).not.toContain('ag-played-')
    expect(before).not.toContain('ag-hand-')
  })

  it('en anglais, la main, l\'action jouee et le gain sont ceux de la langue', async () => {
    freshGame()
    await playAndFlush(2)
    revealLive()
    setLocale('en')
    const out = html()
    const r = agentRecords(2)!.plugin!
    expect(cardOf(out, 'plugin')).toContain(`« ${en[`action.${r.played}`]} » ${en['agents.played']}`)
    expect(cardOf(out, 'plugin')).toContain(
      en['agents.why.hand'].replace('{k}', '2').replace('{c2}', en[`card.${r.c2}.name`]).replace('{moves}', en[`action.${r.a1}`]),
    )
  })

  it('sans main jouee, meme revele, l\'etat vide reste et aucune carte ne porte de donnee d\'agent', () => {
    freshGame()
    revealLive()
    const out = html()
    expect(out).toContain(fr['agents.empty.title'])
    expect(out).not.toContain('ag-hand-')
    expect(out).not.toContain(fr['agents.hidden.title'])
  })
})

/** La balise `<input>` d'un `data-testid` donne (rendu serveur). */
function inputOf(markup: string, testid: string): string {
  const at = markup.indexOf(`data-testid="${testid}"`)
  if (at === -1) throw new Error(`${testid} absent`)
  const open = markup.lastIndexOf('<input', at)
  return markup.slice(open, markup.indexOf('>', at) + 1)
}

/** Sous-section #agents-why (de sa balise ouvrante a #agents-gain). */
function whySection(markup: string): string {
  const start = markup.indexOf('id="agents-why"')
  return markup.slice(start, markup.indexOf('id="agents-gain"', start))
}

describe('curseur de main partage (LIVE-08, plan 05-14 tache 2)', () => {
  it('apres la revelation, ag-scrub-why est un curseur natif de 0 a 3, valeur 3, etiquete, avec son texte', async () => {
    freshGame()
    await playAndFlush(3)
    revealLive()
    const out = html()
    const tag = inputOf(out, 'ag-scrub-why')
    expect(tag).toContain('type="range"')
    expect(tag).toMatch(/min="0"/)
    expect(tag).toMatch(/max="3"/)
    expect(tag).toMatch(/value="3"/)
    expect(tag).toContain(`aria-label="${fr['agents.cursor.label']}"`)
    expect(whySection(out)).toContain(fr['agents.cursor.at'].replace('{k}', '3').replace('{n}', '3'))
    // Le curseur ouvre #agents-why, avant les cartes.
    expect(out.indexOf('data-testid="ag-scrub-why"')).toBeLessThan(out.indexOf('data-testid="ag-card-plugin"'))
    expect(out.split('data-testid="ag-scrub-why"').length - 1).toBe(1)
  })

  it('avant la revelation, aucun curseur (meme avec des mains jouees)', async () => {
    freshGame()
    await playAndFlush(3)
    expect(html()).not.toContain('ag-scrub-why')
    expect(render(App).body).not.toContain('ag-scrub')
  })

  it('setCursor(1) montre la main 1 aux cinq cartes ; setCursor(null) suit la derniere main', async () => {
    freshGame()
    await playAndFlush(3)
    revealLive()
    setCursor(1)
    const first = html()
    expect(inputOf(first, 'ag-scrub-why')).toMatch(/value="1"/)
    expect(whySection(first)).toContain(fr['agents.cursor.at'].replace('{k}', '1').replace('{n}', '3'))
    const row = agentRecords(1)!
    for (const agent of AGENT_IDS) {
      const card = cardOf(first, agent)
      expect(card, agent).toContain(`data-hand="1"`)
      expect(card, agent).toContain(`« ${fr[`action.${row[agent]!.played}`]} » ${fr['agents.played']}`)
    }
    setCursor(null)
    const last = html()
    expect(inputOf(last, 'ag-scrub-why')).toMatch(/value="3"/)
    for (const agent of AGENT_IDS) expect(cardOf(last, agent), agent).toContain('data-hand="3"')
  })

  it('une main de plus, le curseur au dernier suit ; un curseur deplace reste ou l\'apprenant l\'a mis', async () => {
    freshGame()
    await playAndFlush(2)
    revealLive()
    setCursor(1)
    await playAndFlush(1)
    expect(inputOf(html(), 'ag-scrub-why')).toMatch(/max="3"/)
    expect(inputOf(html(), 'ag-scrub-why')).toMatch(/value="1"/)
    setCursor(null)
    expect(agents.cursor).toBeNull()
    expect(inputOf(html(), 'ag-scrub-why')).toMatch(/value="3"/)
  })

  it('le curseur est borne aux mains calculees : un agent en retard limite la plage', async () => {
    const deferred = deferredIo()
    freshGame()
    resetAgents({ io: deferred.io })
    for (let i = 0; i < 2; i++) {
      decide(play.current!.legal[i % 2]!)
      nextHand()
    }
    revealLive()
    // Aucune main calculee par tous les agents : pas de curseur, mais le retard est dit.
    const out = html()
    expect(out).not.toContain('ag-scrub-why')
    deferred.release()
    await agentsReady()
    expect(inputOf(html(), 'ag-scrub-why')).toMatch(/max="2"/)
  })
})

describe('etats vide, retard et erreur (D-02, LIVE-08)', () => {
  it('sans main d\'etape 2, meme revele : agents.empty.* et aucun curseur', () => {
    freshGame()
    revealLive()
    const out = html()
    expect(out).toContain(fr['agents.empty.title'])
    expect(out).toContain(fr['agents.empty.body'])
    expect(out).not.toContain('ag-scrub-why')
  })

  it('agents en retard : agents.lag dans #agents-why, avec les mains calculees et les mains jouees ; plus rien une fois a jour', async () => {
    const deferred = deferredIo()
    freshGame()
    resetAgents({ io: deferred.io })
    for (let i = 0; i < 3; i++) {
      decide(play.current!.legal[i % 2]!)
      nextHand()
    }
    expect(agents.computed).toBeLessThan(3)
    const lagging = whySection(html())
    expect(lagging).toContain(fr['agents.lag'].replace('{k}', '0').replace('{n}', '3'))
    deferred.release()
    await agentsReady()
    expect(agents.computed).toBe(3)
    expect(whySection(html())).not.toContain(fr['agents.lag'].split('{k}')[0]!)
  })

  it('annonce de statut : une seule zone role="status" dans #agents, qui porte le texte du store', async () => {
    const deferred = deferredIo()
    freshGame()
    resetAgents({ io: deferred.io })
    for (let i = 0; i < 2; i++) {
      decide(play.current!.legal[i % 2]!)
      nextHand()
    }
    const out = html()
    expect(out.split('role="status"').length - 1).toBe(1)
    expect(out).toMatch(/role="status"[^>]*data-testid="ag-status"[^>]*>[^<]*Les agents/)
    deferred.release()
    await agentsReady()
  })

  it('un agent en erreur montre agents.err.agent dans sa carte, les quatre autres cartes restent rendues', async () => {
    freshGame()
    resetAgents({
      io: syncIo,
      step: (agent, input) => {
        if (agent === 'ts' && input.k === 1) throw new PosteriorError('impossible', 'panne simulee')
        return agentStep(agent, input)
      },
    })
    await playAndFlush(3)
    expect(agents.errors.ts).toEqual({ k: 2, kind: 'impossible' })
    revealLive()
    const out = html()
    const err = fr['agents.err.agent'].replace('{k}', '2')
    expect(cardOf(out, 'ts')).toContain(err)
    expect(cardOf(out, 'ts')).not.toContain('ag-hand-ts')
    expect(out.split(err).length - 1).toBe(1)
    for (const agent of AGENT_IDS) {
      if (agent === 'ts') continue
      expect(cardOf(out, agent), agent).not.toContain(fr['agents.err.agent'].split('{k}')[0]!)
    }
  })

  it('avant la revelation, l\'arret d\'un agent ne se lit pas non plus dans #agents (il dependrait des cartes de J1)', async () => {
    freshGame()
    resetAgents({
      io: syncIo,
      step: (agent, input) => {
        if (agent === 'ts' && input.k === 1) throw new PosteriorError('impossible', 'panne simulee')
        return agentStep(agent, input)
      },
    })
    await playAndFlush(3)
    expect(html()).not.toContain(fr['agents.err.agent'].split('{k}')[0]!)
  })
})
