import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { Rational } from '../src/core/num/rational'
import { nashCursors } from '../src/core/kuhn/presets'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import {
  ctBubble,
  ctPlayer,
  ctSituationKey,
  ctTrace,
  moveFree,
  setOrderMode,
  veBubble,
  vePlayer,
  veOrderCosts,
  veSituationKey,
  veTrace,
} from '../src/state/inference.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { scenario, setCursor } from '../src/state/scenario.svelte'
import Inference from '../src/ui/Inference.svelte'
import SizeTable from '../src/ui/SizeTable.svelte'

// Rendu serveur de la section #inference : le module lit le scenario du calculateur, ne l'ecrit jamais.

const html = (): string => render(Inference).body

/** Premiere balise ouvrante portant ce data-testid. */
function tagOf(markup: string, testid: string): string {
  const found = new RegExp(`<[^>]*data-testid="${testid}"[^>]*>`).exec(markup)
  if (found === null) throw new Error(`data-testid="${testid}" absent du rendu`)
  return found[0]
}

const fill = (text: string, params: Record<string, string>): string =>
  text.replace(/\{(\w+)\}/g, (whole, name: string) => params[name] ?? whole)

function resetScenario() {
  scenario.alphaK = 2
  scenario.display = 'fraction'
  scenario.c2 = 'D'
  scenario.a1 = 'mise'
  scenario.profile = 'nash'
  scenario.cursors = nashCursors(2)
  setOrderMode('topo')
  vePlayer.reset()
  veBubble.open = null
  ctPlayer.reset()
  ctBubble.open = null
  setLocale('fr')
}

beforeEach(resetScenario)
afterEach(resetScenario)

describe('section #inference, scenario par defaut (Nash, Dame, mise)', () => {
  it('rend la section, la sous-section d\'elimination et la premiere etape', () => {
    const out = html()
    expect(out).toContain('id="inference"')
    expect(out).toContain('id="inf-elimination"')
    const caption = tagOf(out, 've-caption')
    expect(caption).toContain('data-step="0"')
    expect(caption).toContain('data-kind="start"')
    expect(out).toContain(fr['ve.s.start.t'])
    expect(out).toContain(fr['ve.title'])
  })

  it('reprend la situation du calculateur : carte de J2, action de J1, profil, et le lien pour la modifier', () => {
    const out = html()
    expect(out).toContain(fill(fr['inf.recap.text'], { card: 'Dame', action: 'mise', profile: 'Nash' }))
    expect(out).toContain('href="#calculateur"')
    scenario.c2 = 'R'
    scenario.a1 = 'check'
    expect(html()).toContain(fill(fr['inf.recap.text'], { card: 'Roi', action: 'check', profile: 'Nash' }))
  })

  it('Precedent est aria-disabled au debut, sans attribut disabled ; Suivant est actif', () => {
    const out = html()
    const prev = tagOf(out, 've-prev')
    expect(prev).toContain('aria-disabled="true"')
    expect(prev).not.toMatch(/\sdisabled(=|\s|>)/)
    const next = tagOf(out, 've-next')
    expect(next).not.toContain('aria-disabled')
    expect(next).not.toMatch(/\sdisabled(=|\s|>)/)
    expect(out).toContain(fill(fr['ctl.step'], { k: '1', n: String(veTrace().steps.length) }))
  })

  it('a la derniere etape, Suivant est aria-disabled et Precedent actif ; la normalisation est montree', () => {
    vePlayer.goto(veTrace().steps.length - 1)
    const out = html()
    expect(tagOf(out, 've-next')).toContain('aria-disabled="true"')
    expect(tagOf(out, 've-next')).not.toMatch(/\sdisabled(=|\s|>)/)
    expect(tagOf(out, 've-prev')).not.toContain('aria-disabled')
    expect(tagOf(out, 've-caption')).toContain('data-kind="normalise"')
    expect(out).toContain(fr['ve.s.normalise.t'])
  })

  it('une etape ou plusieurs facteurs sont reunis dit combien ; une etape a un seul facteur le dit aussi', () => {
    const trace = veTrace()
    const several = trace.steps.findIndex((s) => s.kind === 'gather' && !s.single)
    const single = trace.steps.findIndex((s) => s.kind === 'gather' && s.single)
    expect(several).toBeGreaterThanOrEqual(0)
    expect(single).toBeGreaterThanOrEqual(0)

    vePlayer.goto(several)
    const many = html()
    expect(many).toContain(
      fill(fr['ve.s.gather.c'], {
        v: 'A2',
        count: String(trace.steps[several]!.involved.length),
        name: 'π_1',
        scope: 'C1, A2, A3',
      }),
    )

    vePlayer.goto(single)
    const one = html()
    expect(one).toContain(fill(fr['ve.s.gather.one'], { v: 'A3', name: 'τ_1', scope: 'C1, A3' }))
    const pluralStart = fr['ve.s.gather.c'].slice(0, fr['ve.s.gather.c'].indexOf('{count}'))
    expect(one).not.toContain(fill(pluralStart, { v: 'A3' }))
    expect(many).toContain(fill(pluralStart, { v: 'A2' }))
  })

  it('la bascule de langue garde l\'etape et traduit le titre et la phrase', () => {
    vePlayer.goto(3)
    expect(tagOf(html(), 've-caption')).toContain('data-step="3"')
    setLocale('en')
    const out = html()
    expect(tagOf(out, 've-caption')).toContain('data-step="3"')
    expect(out).toContain(fill(en['ve.s.sum.t'], { v: 'A2' }))
    expect(out).not.toContain(fill(fr['ve.s.sum.t'], { v: 'A2' }))
  })

  it('le module n\'ecrit pas le scenario : il est identique avant et apres chaque rendu', () => {
    const before = JSON.stringify(scenario)
    html()
    vePlayer.goto(5)
    html()
    setLocale('en')
    html()
    expect(JSON.stringify(scenario)).toBe(before)
  })
})

describe('section #inference, observation impossible', () => {
  // J1 ne mise jamais avec le Valet ni la Dame ; J2 a le Roi et observe une mise.
  function makeImpossible() {
    setCursor('bet', 'V', 0)
    setCursor('bet', 'D', 0)
    scenario.c2 = 'R'
    scenario.a1 = 'mise'
  }

  it('la derniere etape est « Normalisation refusee », sans posterior ni NaN', () => {
    makeImpossible()
    const trace = veTrace()
    expect(trace.posterior).toBeNull()
    vePlayer.goto(trace.steps.length - 1)
    const out = html()
    expect(tagOf(out, 've-caption')).toContain('data-kind="impossible"')
    expect(out).toContain(fr['ve.s.impossible.t'])
    expect(out).toContain(fr['ve.s.impossible.c'])
    expect(out).not.toContain('NaN')
    expect(out).not.toContain(fr['ve.s.normalise.t'])
  })

  it('le module n\'a pas d\'etat vide : une etape s\'affiche meme pour une situation impossible', () => {
    makeImpossible()
    const out = html()
    expect(tagOf(out, 've-caption')).toContain('data-step="0"')
    expect(out).toContain(fr['ve.s.start.t'])
  })

  it('une etape gardee dans le lecteur reste bornee quand la trace change', () => {
    vePlayer.goto(veTrace().steps.length - 1)
    expect(vePlayer.step).toBe(veTrace().steps.length - 1)
    makeImpossible()
    expect(vePlayer.step).toBeLessThanOrEqual(veTrace().steps.length - 1)
    expect(() => html()).not.toThrow()
  })
})

describe('section #inference, barre de controle (WEB-06)', () => {
  it('s\'ouvre a l\'etape 0, en pause, vitesse normale, mouvement complet : aucune lecture automatique', () => {
    const group = tagOf(html(), 've-controls')
    expect(group).toContain('role="group"')
    expect(group).toContain('data-step="0"')
    expect(group).toContain('data-playing="false"')
    expect(group).toContain('data-speed="normal"')
    expect(group).toContain('data-motion="full"')
    expect(vePlayer.playing).toBe(false)
  })

  it('le bouton primaire dit « Lancer l\'animation », puis « Pause » en lecture, puis « Rejouer » a la fin', () => {
    expect(html()).toContain(fr['ctl.play'])
    vePlayer.play()
    const playing = html()
    expect(tagOf(playing, 've-controls')).toContain('data-playing="true"')
    expect(playing).toContain(fr['ctl.pause'])
    vePlayer.pause()
    vePlayer.goto(veTrace().steps.length - 1)
    const end = html()
    expect(end).toContain(fr['ctl.replay'])
    expect(tagOf(end, 've-controls')).toContain('data-playing="false"')
  })

  it('les trois vitesses nommees sont des pastilles radio, « Normale » cochee', () => {
    const out = html()
    for (const speed of ['slow', 'normal', 'fast'] as const) {
      expect(tagOf(out, `ve-speed-${speed}`)).toContain('type="radio"')
      expect(out).toContain(fr[`ctl.speed.${speed}`])
    }
    expect(tagOf(out, 've-speed-normal')).toContain('checked')
    expect(tagOf(out, 've-speed-fast')).not.toContain('checked')
    vePlayer.setSpeed('fast')
    const fast = html()
    expect(tagOf(fast, 've-controls')).toContain('data-speed="fast"')
    expect(tagOf(fast, 've-speed-fast')).toContain('checked')
    vePlayer.setSpeed('normal')
  })

  it('la vitesse choisie porte une coche en plus de la couleur (WEB-08), et une seule', () => {
    const out = html()
    const pills = [...out.matchAll(/<label\b[^>]*class="[^"]*segment[^"]*"[^>]*>([\s\S]*?)<\/label>/g)].filter((m) =>
      m[1]!.includes('data-testid="ve-speed-'),
    )
    expect(pills.length).toBe(3)
    const ticked = pills.filter((m) => m[1]!.includes('class="tick'))
    expect(ticked.length).toBe(1)
    expect(ticked[0]![1]).toContain('ve-speed-normal')
  })

  it('le curseur d\'etape va de 0 a la derniere etape et dit sa position', () => {
    const last = veTrace().steps.length - 1
    vePlayer.goto(2)
    const scrub = tagOf(html(), 've-scrub')
    expect(scrub).toContain('type="range"')
    expect(scrub).toContain('min="0"')
    expect(scrub).toContain(`max="${last}"`)
    expect(scrub).toContain(`aria-label="${fr['ctl.scrub']}"`)
    const spoken = fill(fr['ctl.step.text'], { k: '3', n: String(last + 1), title: '' })
    expect(scrub).toContain(`aria-valuetext="${spoken}`)
  })

  it('la legende est annoncee (polite) en pause et muette (off) en lecture', () => {
    expect(tagOf(html(), 've-caption')).toContain('aria-live="polite"')
    vePlayer.play()
    expect(tagOf(html(), 've-caption')).toContain('aria-live="off"')
    vePlayer.pause()
    expect(tagOf(html(), 've-caption')).toContain('aria-live="polite"')
  })

  it('la zone de statut annonce l\'evenement courant, dans la langue active', () => {
    vePlayer.prev()
    expect(html()).toContain(fr['ctl.at.start'])
    setLocale('en')
    expect(html()).toContain(en['ctl.at.start'])
  })

  it('le bouton primaire n\'est jamais desactive (aucun attribut disabled), meme a la derniere etape', () => {
    expect(tagOf(html(), 've-play')).not.toMatch(/\sdisabled(=|\s|>)/)
    vePlayer.goto(veTrace().steps.length - 1)
    expect(tagOf(html(), 've-play')).not.toMatch(/\sdisabled(=|\s|>)/)
  })
})

describe('cle de situation de l\'animation', () => {
  it('change avec la carte de J2, l\'action de J1, le profil, alpha et chaque curseur', () => {
    const base = veSituationKey()
    scenario.c2 = 'R'
    expect(veSituationKey()).not.toBe(base)
    scenario.c2 = 'D'
    scenario.a1 = 'check'
    expect(veSituationKey()).not.toBe(base)
    scenario.a1 = 'mise'
    scenario.profile = 'bluffeur'
    expect(veSituationKey()).not.toBe(base)
    scenario.profile = 'nash'
    scenario.alphaK = 3
    expect(veSituationKey()).not.toBe(base)
    scenario.alphaK = 2
    setCursor('bet', 'V', 0)
    expect(veSituationKey()).not.toBe(base)
  })

  it('ne change ni avec l\'affichage fraction/decimal ni avec la langue : l\'etape est conservee', () => {
    vePlayer.syncSituation(veSituationKey())
    vePlayer.goto(4)
    scenario.display = 'decimal'
    setLocale('en')
    expect(vePlayer.syncSituation(veSituationKey())).toBe(false)
    expect(vePlayer.step).toBe(4)
  })

  it('changer la situation remet l\'animation a l\'etape 0, en pause, et annonce ctl.reset.auto', () => {
    vePlayer.syncSituation(veSituationKey())
    vePlayer.play()
    vePlayer.goto(3)
    scenario.c2 = 'R'
    expect(vePlayer.syncSituation(veSituationKey())).toBe(true)
    expect(vePlayer.step).toBe(0)
    expect(vePlayer.playing).toBe(false)
    expect(html()).toContain(fr['ctl.reset.auto'])
  })
})

describe('mouvement (WEB-08), rendu serveur sans preference de reduction', () => {
  it('pose data-motion="full" sur la sous-section d\'elimination et sur la barre de controle, sans mention', () => {
    const out = html()
    expect(tagOf(out, 've-controls')).toContain('data-motion="full"')
    expect(/<section[^>]*id="inf-elimination"[^>]*>/.exec(out)?.[0]).toContain('data-motion="full"')
    expect(out).not.toContain(fr['ctl.reduced'])
    expect(out).not.toContain(en['ctl.reduced'])
  })
})

describe('section #inference, bulle d\'un facteur (INF-04)', () => {
  const bubbleTag = (markup: string): string | null =>
    new RegExp('<[^>]*data-testid="ve-bubble"[^>]*>').exec(markup)?.[0] ?? null

  it('aucune bulle a l\'ouverture ; les facteurs de l\'etagere sont des boutons et la zone de statut de la bulle est vide', () => {
    const out = html()
    expect(bubbleTag(out)).toBeNull()
    expect(tagOf(out, 've-chip-f_C1')).toMatch(/^<button\b/)
    expect(tagOf(out, 've-bubble-status')).toContain('role="status"')
    expect(out).toContain(fr['fac.shelf.hint'])
  })

  it('une bulle ouverte sur un facteur vivant est rendue sous l\'etagere, avec le facteur de la trace', () => {
    vePlayer.goto(3)
    veBubble.open = 'tau_1'
    const out = html()
    expect(bubbleTag(out)).toContain('data-factor="tau_1"')
    expect(out.indexOf('data-testid="ve-shelf"')).toBeLessThan(out.indexOf('data-testid="ve-bubble"'))
    expect(tagOf(out, 've-chip-tau_1')).toContain('aria-expanded="true"')
  })

  it('un facteur qui n\'existe pas (encore ou plus) a l\'etape courante n\'a pas de bulle', () => {
    veBubble.open = 'tau_1'
    vePlayer.goto(0)
    expect(bubbleTag(html())).toBeNull()
    vePlayer.goto(5)
    expect(bubbleTag(html())).toBeNull()
  })
})

describe('section #inference, ordre d\'elimination et tailles (INF-05)', () => {
  const blockOf = (markup: string, tag: string, testid: string): string =>
    new RegExp(`<${tag}[^>]*data-testid="${testid}"[^>]*>[\\s\\S]*?</${tag}>`).exec(markup)?.[0] ?? ''
  const rowOf = (markup: string, id: string): string => blockOf(markup, 'tr', `ve-sizes-row-${id}`)
  const cells = (size: number): string => fill(fr['ve.sizes.cells'], { size: String(size) })

  it('propose trois pastilles radio, la topologique cochee, et aucune liste libre', () => {
    const out = html()
    for (const m of ['topo', 'inverse', 'libre'] as const) {
      expect(tagOf(out, `ve-order-${m}`)).toContain('type="radio"')
      expect(out).toContain(fr[`ve.order.${m}`])
    }
    expect(tagOf(out, 've-order-topo')).toContain('checked')
    expect(tagOf(out, 've-order-inverse')).not.toContain('checked')
    expect(out).toContain(fr['ve.order.hint'])
    expect(out).toContain(fill(fr['ve.order.current'], { order: 'A2 → A3' }))
    expect(out).not.toContain('data-testid="ve-order-list"')
    // L'ordre est place avant les controles du lecteur.
    expect(out.indexOf('data-testid="ve-order"')).toBeLessThan(out.indexOf('data-testid="ve-controls"'))
  })

  it('le mode inverse coche sa pastille et nomme la sequence venue du moteur', () => {
    setOrderMode('inverse')
    const out = html()
    expect(tagOf(out, 've-order-inverse')).toContain('checked')
    expect(out).toContain(fill(fr['ve.order.current'], { order: 'A3 → A2' }))
  })

  it('le mode libre liste les variables, avec monter et descendre en aria-disabled aux bornes (jamais disabled)', () => {
    setOrderMode('inverse')
    setOrderMode('libre')
    const out = html()
    const list = blockOf(out, 'ol', 've-order-list')
    expect(list.indexOf('ve-order-item-A3')).toBeGreaterThanOrEqual(0)
    expect(list.indexOf('ve-order-item-A3')).toBeLessThan(list.indexOf('ve-order-item-A2'))
    expect(tagOf(out, 've-order-up-A3')).toContain('aria-disabled="true"')
    expect(tagOf(out, 've-order-down-A3')).not.toContain('aria-disabled')
    expect(tagOf(out, 've-order-up-A2')).not.toContain('aria-disabled')
    expect(tagOf(out, 've-order-down-A2')).toContain('aria-disabled="true"')
    for (const id of ['up-A3', 'down-A3', 'up-A2', 'down-A2']) {
      expect(tagOf(out, `ve-order-${id}`)).not.toMatch(/\sdisabled(=|\s|>)/)
    }
    expect(tagOf(out, 've-order-up-A3')).toContain(`aria-label="${fill(fr['ve.order.up'], { v: 'A3' })}"`)
    expect(tagOf(out, 've-order-status')).toContain('role="status"')
    expect(moveFree(0, 1)).toBe(true)
    expect(html()).toContain(fill(fr['ve.order.current'], { order: 'A2 → A3' }))
  })

  it('la comparaison a deux lignes ; la pastille « plus econome » est sur l\'ordre inverse seulement, sans egalite', () => {
    const out = html()
    expect(rowOf(out, 'topo')).not.toBe('')
    expect(rowOf(out, 'inverse')).not.toBe('')
    expect(out).not.toContain('data-testid="ve-sizes-row-libre"')
    expect(rowOf(out, 'inverse')).toContain(fr['ve.sizes.best'])
    expect(rowOf(out, 'topo')).not.toContain(fr['ve.sizes.best'])
    expect(out).not.toContain('data-testid="ve-sizes-tie"')
    expect(out).not.toContain(fr['ve.sizes.tie'])
  })

  it('les lignes de comparaison montrent les entiers du moteur et marquent l\'ordre choisi', () => {
    const out = html()
    const costs = veOrderCosts()
    for (const entry of costs) {
      const row = rowOf(out, entry.id)
      expect(row).toContain(cells(entry.cost.maxSize))
      expect(row).toContain(cells(entry.cost.createdTotal))
    }
    // Plus grand facteur et total de la reference : (36, 48) puis (36, 27).
    expect(rowOf(out, 'topo')).toContain(cells(48))
    expect(rowOf(out, 'inverse')).toContain(cells(27))
    expect(rowOf(out, 'topo')).toContain(fr['ve.sizes.current'])
    expect(rowOf(out, 'inverse')).not.toContain(fr['ve.sizes.current'])
    setOrderMode('inverse')
    const inverse = html()
    expect(rowOf(inverse, 'inverse')).toContain(fr['ve.sizes.current'])
    expect(rowOf(inverse, 'topo')).not.toContain(fr['ve.sizes.current'])
  })

  it('la table de l\'ordre choisi a une ligne par variable, avec produit et resultat', () => {
    const out = html()
    expect(blockOf(out, 'tr', 've-sizes-step-A2')).toContain(cells(36))
    expect(blockOf(out, 'td', 've-sizes-product-A2')).toContain('data-factor="pi_1"')
    expect(blockOf(out, 'td', 've-sizes-result-A2')).toContain('data-factor="tau_1"')
    expect(out.indexOf('ve-sizes-step-A2')).toBeLessThan(out.indexOf('ve-sizes-step-A3'))
    // Une etape a facteur unique : « aucun » produit, puis le facteur somme et sa taille.
    const single = blockOf(out, 'td', 've-sizes-product-A3')
    expect(single).toContain(fr['ve.sizes.none'])
    expect(single).toContain('data-factor="tau_1"')
    expect(single).toContain(cells(9))
    expect(out).toContain(fr['ve.sizes.bar.note'])
    expect(out).toContain(fr['ve.sizes.def'])
  })

  it('avec l\'ordre inverse, A3 est en premier : aucun produit, le facteur unique f_A3|e de 36 cases', () => {
    setOrderMode('inverse')
    const out = html()
    expect(out.indexOf('ve-sizes-step-A3')).toBeLessThan(out.indexOf('ve-sizes-step-A2'))
    const product = blockOf(out, 'td', 've-sizes-product-A3')
    expect(product).toContain(fr['ve.sizes.none'])
    expect(product).toContain('data-factor="f_A3|e"')
    expect(product).toContain(cells(36))
    // La formule de la taille vient des domaines de la trace, en texte masque.
    expect(product).toContain(fill(fr['fac.size.var'], { v: 'C1', n: '3' }))
    expect(product).toContain('title=')
  })

  it('la ligne de l\'etape courante porte aria-current et « en cours » ; les autres restent lisibles', () => {
    expect(html()).not.toContain('aria-current="step"')
    vePlayer.goto(3)
    const out = html()
    const a2 = blockOf(out, 'tr', 've-sizes-step-A2')
    const a3 = blockOf(out, 'tr', 've-sizes-step-A3')
    expect(a2).toContain('aria-current="step"')
    expect(a2).toContain(fr['ve.sizes.now'])
    expect(a3).not.toContain('aria-current')
    expect(a3).not.toContain(fr['ve.sizes.now'])
    vePlayer.goto(4)
    const next = html()
    expect(blockOf(next, 'tr', 've-sizes-step-A3')).toContain('aria-current="step"')
    expect(blockOf(next, 'tr', 've-sizes-step-A2')).not.toContain('aria-current')
  })

  it('des couts egaux affichent « tailles egales », sans aucune pastille (T-02-12)', () => {
    const [first] = veOrderCosts()
    const equal = veOrderCosts().map((entry) => ({ ...entry, cost: first!.cost }))
    const out = render(SizeTable, { props: { trace: veTrace(), step: 0, costs: equal } }).body
    expect(tagOf(out, 've-sizes-tie')).toContain('<p')
    expect(out).toContain(fr['ve.sizes.tie'])
    expect(out).not.toContain(fr['ve.sizes.best'])
    expect(out).not.toContain('data-best="true"')
  })

  it('la barre est proportionnelle : la plus grande taille remplit la barre, les autres moins', () => {
    const out = html()
    expect(blockOf(out, 'td', 've-sizes-product-A2')).toContain('width: 100%')
    const result = blockOf(out, 'td', 've-sizes-result-A2')
    expect(result).toContain('width: 25%')
    expect(result).not.toContain('width: 100%')
  })

  it('suit la langue : textes anglais, memes entiers', () => {
    setLocale('en')
    const out = html()
    expect(out).toContain(en['ve.sizes.title'])
    expect(out).toContain(en['ve.order.hint'])
    expect(rowOf(out, 'inverse')).toContain(en['ve.sizes.best'])
    expect(rowOf(out, 'inverse')).toContain(fill(en['ve.sizes.cells'], { size: '27' }))
    expect(out).not.toContain(fr['ve.sizes.title'])
  })

  it('changer l\'ordre remet l\'animation a l\'etape 0, en pause, et annonce ctl.reset.auto', () => {
    vePlayer.syncSituation(veSituationKey())
    vePlayer.play()
    vePlayer.goto(3)
    setOrderMode('inverse')
    expect(vePlayer.syncSituation(veSituationKey())).toBe(true)
    expect(vePlayer.step).toBe(0)
    expect(vePlayer.playing).toBe(false)
    expect(html()).toContain(fr['ctl.reset.auto'])
  })

  it('la figure suit l\'ordre : avec l\'ordre inverse, la somme de A2 n\'a aucun arc en flux', () => {
    setOrderMode('inverse')
    const trace = veTrace()
    const sumA2 = trace.steps.findIndex((s) => s.kind === 'sum' && s.focus === 'A2')
    expect(sumA2).toBe(5)
    vePlayer.goto(sumA2)
    const out = html()
    expect(tagOf(out, 've-caption')).toContain('data-kind="sum"')
    expect(out).not.toContain('data-state="flow"')
  })
})

// ---- Arbre de cliques (INF-06, WEB-06) -----------------------------------------------------------------------

describe('section #inference, sous-section #inf-cliques (INF-06)', () => {
  const sectionOf = (markup: string): string => /<section[^>]*id="inf-cliques"[\s\S]*?<\/section>\s*<\/section>/.exec(markup)?.[0] ?? ''
  const absorbIntoFirst = (): number => ctTrace().steps.findIndex((s) => s.kind === 'absorb' && s.calibrated)

  it('rend la sous-section apres l\'elimination, avec son lien de navigation, son titre, son introduction et sa figure', () => {
    const out = html()
    expect(out).toContain('id="inf-cliques"')
    expect(out.indexOf('id="inf-elimination"')).toBeLessThan(out.indexOf('id="inf-cliques"'))
    expect(new RegExp(`<a href="#inf-cliques"[^>]*>${fr['inf.nav.cliques']}</a>`).test(out)).toBe(true)
    expect(out).toContain(fr['ct.title'])
    expect(out).toContain(fr['ct.intro'])
    expect(tagOf(out, 'ct-figure')).toContain('role="img"')
    expect(tagOf(out, 'ct-figure')).toContain('aria-labelledby="ct-caption-title"')
    expect(tagOf(out, 'ct-caption')).toContain('data-step="0"')
    expect(tagOf(out, 'ct-caption')).toContain('data-kind="start"')
    expect(out).toContain(fr['ct.s.start.t'])
    expect(tagOf(out, 'ct-shelf')).toContain('<section')
  })

  it('le lecteur des cliques a les memes controles que celui de l\'elimination, prefixes ct', () => {
    const out = html()
    for (const id of ['reset', 'prev', 'play', 'next', 'scrub', 'status', 'speed-slow', 'speed-normal', 'speed-fast']) {
      expect(out, id).toContain(`data-testid="ct-${id}"`)
    }
    const group = tagOf(out, 'ct-controls')
    expect(group).toContain('data-step="0"')
    expect(group).toContain('data-playing="false"')
    expect(group).toContain('data-speed="normal"')
    expect(tagOf(out, 'ct-prev')).toContain('aria-disabled="true"')
    expect(tagOf(out, 'ct-prev')).not.toMatch(/\sdisabled(=|\s|>)/)
  })

  it('la note de taille donne les tailles des cliques et du separateur lues dans la trace', () => {
    const trace = ctTrace()
    const cells = (size: number): string => fill(fr['ve.sizes.cells'], { size: String(size) })
    const sizes = [...new Set(trace.cliques.map((c) => c.size))].map(cells).join(', ')
    expect(html()).toContain(fill(fr['ct.size.note'], { clique: sizes, sep: cells(trace.separator.size) }))
  })

  it('la mention « coherentes » et l\'etat des boites n\'apparaissent qu\'a l\'absorption qui etablit la coherence', () => {
    const trace = ctTrace()
    expect(trace.calibrated).toBe(true)
    const calibratedAt = absorbIntoFirst()
    expect(calibratedAt).toBeGreaterThan(0)
    for (let k = 0; k < calibratedAt; k += 1) {
      ctPlayer.goto(k)
      const out = html()
      expect(out, `etape ${k}`).not.toContain(fr['ct.s.calibrated'])
      expect(tagOf(out, 'ct-clique-1'), `etape ${k}`).not.toContain('data-state="calibrated"')
    }
    ctPlayer.goto(calibratedAt)
    const out = html()
    expect(tagOf(out, 'ct-caption')).toContain('data-kind="absorb"')
    expect(out).toContain(fr['ct.s.calibrated'])
    expect(tagOf(out, 'ct-clique-1')).toContain('data-state="calibrated"')
    expect(tagOf(out, 'ct-clique-2')).toContain('data-state="calibrated"')
  })

  it('les messages circulent dans le bon ordre : 1-2 d\'abord, puis 2-1', () => {
    ctPlayer.goto(1)
    let out = html()
    expect(tagOf(out, 'ct-msg-1-2')).toContain('data-state="flow"')
    expect(tagOf(out, 'ct-msg-2-1')).toContain('data-state="idle"')
    ctPlayer.goto(3)
    out = html()
    expect(tagOf(out, 'ct-msg-1-2')).toContain('data-state="done"')
    expect(tagOf(out, 'ct-msg-2-1')).toContain('data-state="flow"')
  })

  it('les deux lecteurs sont independants : avancer l\'un ne bouge pas l\'autre', () => {
    vePlayer.goto(3)
    let out = html()
    expect(tagOf(out, 've-controls')).toContain('data-step="3"')
    expect(tagOf(out, 'ct-controls')).toContain('data-step="0"')
    vePlayer.reset()
    ctPlayer.goto(2)
    out = html()
    expect(tagOf(out, 've-controls')).toContain('data-step="0"')
    expect(tagOf(out, 'ct-controls')).toContain('data-step="2"')
  })

  it('changer l\'ordre d\'elimination ne change pas la cle de l\'arbre, changer la situation la change', () => {
    const base = ctSituationKey()
    const veBase = veSituationKey()
    setOrderMode('inverse')
    expect(ctSituationKey()).toBe(base)
    expect(veSituationKey()).not.toBe(veBase)
    ctPlayer.syncSituation(ctSituationKey())
    ctPlayer.goto(3)
    expect(ctPlayer.syncSituation(ctSituationKey())).toBe(false)
    expect(ctPlayer.step).toBe(3)
    scenario.c2 = 'R'
    expect(ctSituationKey()).not.toBe(base)
    scenario.c2 = 'D'
    scenario.display = 'decimal'
    setLocale('en')
    expect(ctSituationKey()).toBe(base)
  })

  it('changer la situation remet l\'arbre a l\'etape 0, en pause, et annonce ctl.reset.auto', () => {
    ctPlayer.syncSituation(ctSituationKey())
    ctPlayer.play()
    ctPlayer.goto(3)
    scenario.a1 = 'check'
    expect(ctPlayer.syncSituation(ctSituationKey())).toBe(true)
    expect(ctPlayer.step).toBe(0)
    expect(ctPlayer.playing).toBe(false)
    expect(tagOf(html(), 'ct-controls')).toContain('data-step="0"')
    expect(html()).toContain(fr['ctl.reset.auto'])
  })

  it('observation impossible : la derniere etape est « Normalisation refusee », sans posterior ni NaN', () => {
    setCursor('bet', 'V', 0)
    setCursor('bet', 'D', 0)
    scenario.c2 = 'R'
    scenario.a1 = 'mise'
    const trace = ctTrace()
    expect(trace.posterior).toBeNull()
    ctPlayer.goto(trace.steps.length - 1)
    const out = html()
    expect(tagOf(out, 'ct-caption')).toContain('data-kind="impossible"')
    const section = sectionOf(out)
    expect(section).toContain(fr['ve.s.impossible.t'])
    expect(section).toContain(fr['ct.s.impossible.c'])
    expect(section).not.toContain('NaN')
    expect(section).not.toContain(fr['ct.s.normalise.t'])
    expect(section).not.toContain(fr['ct.s.normalise.c'])
  })

  it('la bulle d\'un message est une table brute avec sa masse totale, sans version normalisee ni mot de loi', () => {
    ctPlayer.goto(absorbIntoFirst())
    ctBubble.open = 'mu_2_1'
    const out = html()
    const bubble = /<[^>]*data-testid="ct-bubble"[^>]*>[\s\S]*?data-testid="ct-bubble-total"[\s\S]*?<\/tr>/.exec(out)?.[0] ?? ''
    expect(bubble).toContain('data-factor="mu_2_1"')
    expect(bubble).toContain('data-kind="raw"')
    expect(bubble).toContain(fr['fac.kind.raw'])
    expect(bubble).toContain(fr['fac.kind.raw.note'])
    expect(bubble).not.toContain(fr['fac.kind.dist'])
    expect(bubble).not.toContain(fr['fac.kind.dist.note'])
    const message = ctTrace().factors['mu_2_1']!
    expect(message.cells.every((x) => x.eq(Rational.ONE))).toBe(true)
    expect(bubble).toContain(`data-value="${message.total.toString()}"`)
    expect(message.total.eq(Rational.of(message.size))).toBe(true)
    // L'etagere n'a aucune loi de probabilite a cette etape : seul le posterior en serait une.
    expect(tagOf(out, 'ct-chip-mu_2_1')).toContain('data-kind="raw"')
    expect(out).not.toContain('data-testid="ct-chip-post"')
  })

  it('une bulle ouverte sur un facteur qui n\'est plus vivant n\'est pas rendue (jamais la table d\'un facteur absent)', () => {
    ctBubble.open = 'mu_1_2'
    ctPlayer.goto(2)
    expect(html()).toContain('data-testid="ct-bubble"')
    ctPlayer.goto(ctTrace().steps.findIndex((s) => s.kind === 'read'))
    expect(html()).not.toContain('data-testid="ct-bubble"')
    ctPlayer.goto(0)
    expect(html()).not.toContain('data-testid="ct-bubble"')
  })

  it('la zone d\'annonce de la bulle des cliques est distincte de celle de l\'elimination', () => {
    const out = html()
    expect(tagOf(out, 'ct-bubble-status')).toContain('role="status"')
    expect(tagOf(out, 've-bubble-status')).toContain('role="status"')
    expect(tagOf(out, 'ct-status')).toContain('role="status"')
  })

  it('pose data-motion sur la sous-section, suit la langue et n\'ecrit pas le scenario', () => {
    const before = JSON.stringify(scenario)
    const out = html()
    expect(/<section[^>]*id="inf-cliques"[^>]*>/.exec(out)?.[0]).toContain('data-motion="full"')
    ctPlayer.goto(1)
    setLocale('en')
    const english = html()
    expect(english).toContain(fill(en['ct.s.send.t'], { from: '1', to: '2' }))
    expect(english).not.toContain(fill(fr['ct.s.send.t'], { from: '1', to: '2' }))
    expect(tagOf(english, 'ct-controls')).toContain('data-step="1"')
    expect(JSON.stringify(scenario)).toBe(before)
  })
})

// ---- Concordance (INF-07) ------------------------------------------------------------------------------------

describe('section #inference, sous-section #inf-concord (INF-07)', () => {
  it('rend la sous-section apres les cliques, avec son lien de navigation, son titre et la table', () => {
    const out = html()
    expect(out).toContain('id="inf-concord"')
    expect(out.indexOf('id="inf-cliques"')).toBeLessThan(out.indexOf('id="inf-concord"'))
    expect(new RegExp(`<a href="#inf-concord"[^>]*>${fr['inf.nav.concord']}</a>`).test(out)).toBe(true)
    expect(out).toContain(fr['cc.title'])
    expect(out).toContain('data-testid="concord"')
    expect(tagOf(out, 'concord-equal-z')).toContain('data-equal="true"')
    expect(out).toContain(fr['cc.verdict.yes'])
    expect(out).not.toContain('data-equal="false"')
    expect(out).not.toContain('role="alert"')
  })

  it('la situation par defaut (Dame, mise) donne les lignes Z, V, R', () => {
    const out = html()
    for (const key of ['z', 'V', 'R']) expect(out).toContain(`data-testid="concord-row-${key}"`)
    expect(out).not.toContain('data-testid="concord-row-D"')
  })

  it('une observation impossible rend le bloc de concordance, sans ligne de carte ni NaN', () => {
    setCursor('bet', 'V', 0)
    setCursor('bet', 'D', 0)
    scenario.c2 = 'R'
    scenario.a1 = 'mise'
    const out = html()
    expect(out).toContain('data-testid="concord-impossible"')
    expect(out).not.toMatch(/data-testid="concord-row-[VDR]"/)
    expect(out).not.toContain('NaN')
    expect(out).toContain(fr['cc.impossible.body'])
  })

  it('suit la langue et l\'ordre d\'elimination, sans ecrire le scenario', () => {
    const before = JSON.stringify(scenario)
    setOrderMode('inverse')
    setLocale('en')
    const out = html()
    expect(out).toContain(en['cc.title'])
    expect(out).toContain(en['cc.verdict.yes'])
    expect(JSON.stringify(scenario)).toBe(before)
  })
})
