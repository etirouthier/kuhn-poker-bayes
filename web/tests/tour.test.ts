import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { render } from 'svelte/server'
import { bayesTable } from '../src/core/kuhn/calculator'
import { kuhnNetwork, NASH_P2 } from '../src/core/kuhn/network'
import { nashCursors, toP1Cpd, type Cursors } from '../src/core/kuhn/presets'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { CREDIBLE_LEVEL } from '../src/core/posterior/constants'
import { PARAM_IDS } from '../src/core/posterior/priors'
import { answerM1, answerM2, answerM3 } from '../src/core/tour/answers'
import { TOUR_M3_HANDS, TOUR_MODULES, TOUR_OPTIONS, TOUR_STEPS, tourStorageKey } from '../src/core/tour/steps'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import {
  est,
  estView,
  estimation,
  filteredHands,
  hiddenHands,
  histPage,
  resetEstimation,
  selectHand,
  selectedHand,
  setEstJ1Cursor,
  setEstP2Cursor,
  setEstSeed,
  setHistFilter,
  setHistPage,
  setReveal,
} from '../src/state/estimation.svelte'
import {
  countsAt,
  live,
  livePlayer,
  posteriorAtPosition,
  requestPosition,
  resetLive,
  revealLive,
  setLivePrior,
} from '../src/state/live.svelte'
import { decide, gainSeries, nextHand, play, resetLivePlay } from '../src/state/liveplay.svelte'
import { setLocale } from '../src/state/locale.svelte'
import { DEFAULT_ALPHA_K, scenario, selectProfile, setA1, setAlpha, setCursor } from '../src/state/scenario.svelte'
import {
  answerFor,
  answerReady,
  checkGuess,
  chooseOption,
  closeTour,
  dropStaleGuess,
  enterStep,
  finishTour,
  guessStale,
  guessVerdict,
  hasSavedSetting,
  markSeen,
  nextStep,
  prepareChanges,
  prepareTour,
  prevStep,
  readSeen,
  restoreTour,
  retryGuess,
  toggleTour,
  tourLocked,
  tourStatus,
  tourView,
} from '../src/state/tour.svelte'
import App from '../src/App.svelte'
import Calculator from '../src/ui/Calculator.svelte'
import GuidedTour from '../src/ui/GuidedTour.svelte'
import { formatCount, formatFloat, formatLevel } from '../src/ui/format'

// Espions sur les fonctions qui jouent, revelent ou changent la graine et le prior : la visite du module 3 ne doit jamais les
// appeler (T-05-19). Chacun appelle l'original, pour que le test puisse jouer une vraie partie par ailleurs.
const gameSpies = vi.hoisted(() => ({
  revealLive: vi.fn(),
  setLiveSeed: vi.fn(),
  setLivePrior: vi.fn(),
  decide: vi.fn(),
  nextHand: vi.fn(),
  restartGame: vi.fn(),
}))
vi.mock('../src/state/live.svelte', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/state/live.svelte')>()
  gameSpies.revealLive.mockImplementation(real.revealLive)
  gameSpies.setLiveSeed.mockImplementation(real.setLiveSeed)
  gameSpies.setLivePrior.mockImplementation(real.setLivePrior)
  return { ...real, revealLive: gameSpies.revealLive, setLiveSeed: gameSpies.setLiveSeed, setLivePrior: gameSpies.setLivePrior }
})
vi.mock('../src/state/liveplay.svelte', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/state/liveplay.svelte')>()
  gameSpies.decide.mockImplementation(real.decide)
  gameSpies.nextHand.mockImplementation(real.nextHand)
  gameSpies.restartGame.mockImplementation(real.restartGame)
  return { ...real, decide: gameSpies.decide, nextHand: gameSpies.nextHand, restartGame: gameSpies.restartGame }
})

// Trace EM truquee, pour verifier la reponse du module 2 sur une trace qui baisserait (T-05-15) : le reste du store est l'original.
const doctored = vi.hoisted(() => ({ trace: null as { k: number; loglik: number }[] | null }))
vi.mock('../src/state/estimation.svelte', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/state/estimation.svelte')>()
  return {
    ...real,
    estimation: () => {
      const result = real.estimation()
      if (doctored.trace === null) return result
      return { ...result, em: { ...result.em, trace: doctored.trace.map((s) => ({ ...result.em.trace[0]!, ...s })) } }
    },
  }
})

// Visites guidees (WEB-09) : memoire « vue » gardee (D-17, T-05-08), navigation, annonce, encart du module 1.
// Le stockage du navigateur est simule : l'environnement de test est node, sans `window` ni `localStorage`.

const KEY = tourStorageKey('m1')

type FakeStorage = {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

/** Un stockage en memoire, avec les cles ecrites. */
function memoryStorage(initial: Record<string, string> = {}): FakeStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  }
}

/** Installe un navigateur factice : `window` et le stockage donne. */
function stubBrowser(storage: FakeStorage): void {
  vi.stubGlobal('window', {})
  vi.stubGlobal('localStorage', storage)
}

/** Un stockage qui leve a chaque acces (navigation privee, cookies bloques). */
const throwingStorage: FakeStorage = {
  getItem: () => {
    throw new DOMException('denied', 'SecurityError')
  },
  setItem: () => {
    throw new DOMException('denied', 'SecurityError')
  },
}

function resetTours() {
  for (const m of TOUR_MODULES) {
    tourView[m].open = true
    tourView[m].step = 0
    tourView[m].choice = null
    tourView[m].checked = false
    tourView[m].answer = null
    tourView[m].saved = null
    tourView[m].prepared = null
    tourView[m].savedM2 = null
    tourView[m].preparedM2 = null
    tourView[m].savedPos = null
    tourView[m].preparedPos = null
    tourView[m].prepDone = false
    tourStatus[m] = ''
  }
  doctored.trace = null
  resetLive()
  resetLivePlay()
  for (const spy of Object.values(gameSpies)) spy.mockClear()
  resetEstimation()
  scenario.alphaK = 2
  scenario.display = 'fraction'
  scenario.c2 = 'D'
  scenario.a1 = 'mise'
  scenario.profile = 'nash'
  scenario.cursors = nashCursors(2)
  setLocale('fr')
}

beforeEach(resetTours)
afterEach(() => {
  vi.unstubAllGlobals()
  resetTours()
})

describe('memoire « vue » : stockage garde (D-17, T-05-08)', () => {
  it('sans navigateur (rendu serveur) : non vue, aucune exception', () => {
    expect(readSeen('m1')).toBe(false)
    expect(() => markSeen('m1')).not.toThrow()
  })

  it('un stockage qui leve : non vue a la lecture, aucune exception a l\'ecriture, rien d\'affiche', () => {
    stubBrowser(throwingStorage)
    expect(readSeen('m1')).toBe(false)
    expect(() => markSeen('m1')).not.toThrow()
    expect(() => toggleTour('m1')).not.toThrow()
    expect(readSeen('m1')).toBe(false)
  })

  it('seule la chaine "1" vaut « vue » : "true", "0", "" et une autre casse valent « non vue »', () => {
    for (const value of ['true', '0', '', 'yes', '1 ', '01']) {
      stubBrowser(memoryStorage({ [KEY]: value }))
      expect(readSeen('m1'), `valeur ${JSON.stringify(value)}`).toBe(false)
    }
    stubBrowser(memoryStorage({ [KEY]: '1' }))
    expect(readSeen('m1')).toBe(true)
  })

  it('la premiere ouverture ecrit "1" sous la cle du module et rien d\'autre', () => {
    const storage = memoryStorage()
    stubBrowser(storage)
    expect(readSeen('m1')).toBe(false)
    markSeen('m1')
    expect([...storage.data.entries()]).toEqual([['kuhn.tour.m1.v1', '1']])
    expect(readSeen('m1')).toBe(true)
    // Les deux autres modules ne sont pas touches.
    expect(readSeen('m2')).toBe(false)
    expect(readSeen('m3')).toBe(false)
  })

  it('rouvrir la visite replie puis note la visite comme vue ; la replier n\'ecrit rien de plus', () => {
    const storage = memoryStorage()
    stubBrowser(storage)
    tourView.m1.open = false
    toggleTour('m1')
    expect(tourView.m1.open).toBe(true)
    expect(storage.data.get(KEY)).toBe('1')
    toggleTour('m1')
    expect(tourView.m1.open).toBe(false)
    expect(storage.data.size).toBe(1)
  })

  it('la cle porte le suffixe de version, une par module', () => {
    expect(TOUR_MODULES.map((m) => tourStorageKey(m))).toEqual(['kuhn.tour.m1.v1', 'kuhn.tour.m2.v1', 'kuhn.tour.m3.v1'])
  })
})

describe('etapes : ordre fixe et navigation', () => {
  it('quatre etapes pour le module 1, dans l\'ordre du plan, la question a l\'etape 2 et la preparation a l\'etape 1', () => {
    const steps = TOUR_STEPS.m1
    expect(steps.map((s) => s.id)).toEqual(['s1', 's2', 's3', 's4'])
    expect(steps.map((s) => s.target)).toEqual([
      { kind: 'tour', value: 'calculator' },
      { kind: 'tour', value: 'bayes' },
      { kind: 'tour', value: 'ev' },
      { kind: 'anchor', id: 'inference' },
    ])
    expect(steps.map((s) => s.question)).toEqual([false, true, false, false])
    expect(steps.map((s) => s.prepares)).toEqual([true, false, false, false])
    expect(TOUR_STEPS.m2).toHaveLength(4)
    expect(TOUR_STEPS.m3).toHaveLength(5)
    expect(TOUR_OPTIONS.m1).toEqual(['same', 'up', 'down', 'sure'])
  })

  it('suivant avance d\'une etape, une seule annonce « Etape k sur n : titre »', () => {
    expect(nextStep('m1')).toBe(true)
    expect(tourView.m1.step).toBe(1)
    expect(tourStatus.m1).toBe(`Étape 2 sur 4 : ${fr['tour.m1.s2.title']}`)
    expect(nextStep('m1')).toBe(true)
    expect(tourStatus.m1).toBe(`Étape 3 sur 4 : ${fr['tour.m1.s3.title']}`)
  })

  it('precedent a l\'etape 1 est sans effet : ni changement d\'etape, ni annonce', () => {
    expect(prevStep('m1')).toBe(false)
    expect(tourView.m1.step).toBe(0)
    expect(tourStatus.m1).toBe('')
  })

  it('precedent revient d\'une etape et l\'annonce', () => {
    nextStep('m1')
    nextStep('m1')
    expect(prevStep('m1')).toBe(true)
    expect(tourView.m1.step).toBe(1)
    expect(tourStatus.m1).toContain(fr['tour.m1.s2.title'])
  })

  it('suivant a la derniere etape est sans effet ; terminer replie, annonce tour.done et revient a l\'etape 1', () => {
    for (let i = 0; i < TOUR_STEPS.m1.length - 1; i += 1) nextStep('m1')
    expect(tourView.m1.step).toBe(3)
    expect(nextStep('m1')).toBe(false)
    expect(tourView.m1.step).toBe(3)
    finishTour('m1')
    expect(tourView.m1.open).toBe(false)
    expect(tourView.m1.step).toBe(0)
    expect(tourStatus.m1).toBe(fr['tour.done'])
  })

  it('replier (Echap) garde l\'etape et n\'annonce rien', () => {
    nextStep('m1')
    const said = tourStatus.m1
    closeTour('m1')
    expect(tourView.m1.open).toBe(false)
    expect(tourView.m1.step).toBe(1)
    expect(tourStatus.m1).toBe(said)
  })

  it('l\'annonce suit la langue au moment du changement d\'etape', () => {
    setLocale('en')
    nextStep('m1')
    expect(tourStatus.m1.startsWith('Step 2 of 4: ')).toBe(true)
  })
})

describe('encart de visite du module 1 (rendu serveur)', () => {
  const html = (): string => render(GuidedTour, { props: { module: 'm1' } }).body

  it('ouvert : titre, etape, bascule repliable, lien vers la cible, Precedent aria-disabled, Suivant primaire', () => {
    const out = html()
    expect(out).toContain('data-testid="tour-m1"')
    expect(out).toContain('data-open="true"')
    expect(out).toMatch(/<button[^>]*data-testid="tour-toggle-m1"[^>]*aria-expanded="true"/)
    expect(out).toContain('aria-controls="tour-body-m1"')
    expect(out).toContain(fr['tour.toggle.hide'])
    expect(out).toMatch(/<button[^>]*data-testid="tour-prev-m1"[^>]*aria-disabled="true"/)
    expect(out).toMatch(/<button[^>]*data-testid="tour-next-m1"/)
    expect(out).toContain(fr['tour.next'])
    expect(out).toMatch(/<a[^>]*href="#tour-target-calculator"[^>]*data-testid="tour-goto-m1"/)
    expect(out).toContain(fr['tour.privacy'])
    expect(out).toContain(fr['tour.m1.s1.text'])
  })

  it('replie : seuls l\'en-tete et la bascule restent visibles, le corps est cache', () => {
    tourView.m1.open = false
    const out = html()
    expect(out).toContain('data-open="false"')
    expect(out).toMatch(/<button[^>]*data-testid="tour-toggle-m1"[^>]*aria-expanded="false"/)
    expect(out).toContain(fr['tour.toggle.show'])
    expect(out).toMatch(/<div[^>]*id="tour-body-m1"[^>]*hidden/)
    expect(out).not.toContain('data-testid="tour-next-m1"')
    expect(out).not.toContain(fr['tour.privacy'])
  })

  it('a la derniere etape, Suivant devient « Terminer la visite » (meme bouton) et la cible est l\'ancre #inference', () => {
    tourView.m1.step = 3
    const out = html()
    expect(out).toMatch(/<button[^>]*data-testid="tour-next-m1"[^>]*>\s*Terminer la visite/)
    expect(out).toMatch(/<button[^>]*data-testid="tour-prev-m1"(?![^>]*aria-disabled)/)
    expect(out).toMatch(/<a[^>]*href="#inference"/)
  })

  it('une seule zone de statut par visite, vide tant que rien n\'est annonce', () => {
    const out = html()
    expect(out.match(/role="status"/g)).toHaveLength(1)
    expect(out).toMatch(/<p[^>]*role="status"[^>]*data-testid="tour-status-m1"[^>]*><\/p>/)
  })

  it('l\'etat survit a la bascule de langue : meme etape, textes de la nouvelle langue', () => {
    nextStep('m1')
    setLocale('en')
    const out = html()
    expect(out).toContain('data-step="s2"')
    expect(out).toContain('Step 2 of 4')
  })
})

describe('page : la visite du module 1 ouvre le calculateur', () => {
  it('tour-m1 est le premier element apres le lead et precede les saisies', () => {
    const out = render(Calculator).body
    const lead = out.indexOf('class="lead')
    const tour = out.indexOf('data-testid="tour-m1"')
    const inputs = out.indexOf('class="calc-inputs')
    expect(lead).toBeGreaterThan(-1)
    expect(tour).toBeGreaterThan(lead)
    expect(inputs).toBeGreaterThan(tour)
    // Premiere cible de la visite : les saisies, sans effet visuel (aucune surbrillance au rendu serveur).
    expect(out).toMatch(/<div[^>]*class="calc-inputs[^"]*"[^>]*data-tour="calculator"[^>]*id="tour-target-calculator"/)
    expect(out).not.toContain('data-tour-target')
    // Ni modale, ni calque : aucun role dialog ni aria-modal.
    expect(out).not.toMatch(/role="(alert)?dialog"|aria-modal/)
    // Pas de second <header> : le bandeau de la page reste le seul (les controles e2e le designent par sa balise).
    expect(out).not.toContain('<header')
  })
})

// ---- Devinette du module 1 (D-16, T-05-10) ----

/** Table de Bayes exacte de la page : J2 tient c2, J1 a mise, J1 suit `cursors`, J2 est Nash (comme Calculator.svelte). */
function pageTable(cursors: Cursors, c2: 'V' | 'D' | 'R' = 'D') {
  const net = kuhnNetwork(RationalField, toP1Cpd(cursors), NASH_P2)
  return bayesTable(net, c2, 'mise')
}

const FLAT: Cursors = { bet: { V: 6, D: 0, R: 6 }, call: { V: 0, D: 6, R: 12 } }
const NEVER_BETS: Cursors = { bet: { V: 0, D: 0, R: 0 }, call: { V: 0, D: 6, R: 12 } }
/** J1 mise avec le Valet deux fois plus souvent qu'avec le Roi : apres une mise, le Roi vaut 1/3 (J2 Dame). */
const GREEDY: Cursors = { bet: { V: 6, D: 0, R: 3 }, call: { V: 0, D: 6, R: 12 } }

describe('answerM1 : la reponse vient de la table de Bayes exacte (T-05-10)', () => {
  it('sous Nash au alpha d\'ouverture (J2 Dame, mise) : « elle augmente », avant 1/2, apres 3/4', () => {
    const a = answerM1(pageTable(nashCursors(2)), 'V', 'R')
    expect(a).not.toBeNull()
    expect(a!.id).toBe('up')
    expect(a!.prior.eq(Rational.of(1, 2))).toBe(true)
    expect(a!.post.eq(Rational.of(3, 4))).toBe(true)
  })

  it('un J1 qui mise aussi souvent avec le Roi qu\'avec le Valet : « elle ne change pas » (egalite exacte)', () => {
    const a = answerM1(pageTable(FLAT), 'V', 'R')
    expect(a!.id).toBe('same')
    expect(a!.post.eq(a!.prior)).toBe(true)
  })

  it('un J1 qui mise moins avec le Roi qu\'avec le Valet : « elle diminue », apres 1/3', () => {
    const a = answerM1(pageTable(GREEDY), 'V', 'R')
    expect(a!.id).toBe('down')
    expect(a!.post.eq(Rational.of(1, 3))).toBe(true)
  })

  it('une observation impossible (J1 ne mise jamais) : null, jamais une reponse de repli', () => {
    expect(answerM1(pageTable(NEVER_BETS), 'V', 'R')).toBeNull()
  })

  it('la reponse suit la carte de J2 : J2 Roi, les cartes sont Valet et Dame', () => {
    const a = answerM1(pageTable(nashCursors(2), 'R'), 'V', 'D')
    // Sous Nash, J1 ne mise jamais avec la Dame : apres une mise, la Dame est exclue.
    expect(a!.id).toBe('down')
    expect(a!.post.eq(Rational.ZERO)).toBe(true)
  })

  it('une carte absente de la table (celle de J2) est une erreur d\'appel, pas une observation impossible', () => {
    expect(() => answerM1(pageTable(nashCursors(2)), 'V', 'D')).toThrow(RangeError)
  })
})

describe('devinette : ordre des gestes et verrouillage (store)', () => {
  it('avant tout choix, « Voir le calcul » est sans effet : pas de reponse, rien de verrouille, le motif est annonce', () => {
    expect(checkGuess('m1')).toBe(false)
    expect(tourView.m1.checked).toBe(false)
    expect(tourView.m1.answer).toBeNull()
    expect(guessVerdict('m1')).toBeNull()
    expect(tourStatus.m1).toBe(fr['tour.guess.pick'])
  })

  it('choisir une option la coche (une seule) ; une option inconnue est refusee', () => {
    expect(chooseOption('m1', 'up')).toBe(true)
    expect(tourView.m1.choice).toBe('up')
    expect(chooseOption('m1', 'down')).toBe(true)
    expect(tourView.m1.choice).toBe('down')
    expect(chooseOption('m1', 'zigzag')).toBe(false)
    expect(tourView.m1.choice).toBe('down')
  })

  it('apres « Voir le calcul » : reponse calculee, options verrouillees, verdict juste', () => {
    chooseOption('m1', 'up')
    expect(checkGuess('m1')).toBe(true)
    expect(tourView.m1.checked).toBe(true)
    expect(tourView.m1.answer!.correct).toBe('up')
    expect(guessVerdict('m1')).toBe('match')
    // Verrouille : un autre choix est refuse et ne change rien.
    expect(chooseOption('m1', 'same')).toBe(false)
    expect(tourView.m1.choice).toBe('up')
  })

  it('une mauvaise reponse est « ce n\'etait pas celle-la » ; la bonne option reste designee', () => {
    chooseOption('m1', 'same')
    checkGuess('m1')
    expect(guessVerdict('m1')).toBe('miss')
    expect(tourView.m1.answer!.correct).toBe('up')
  })

  it('« Changer de reponse » deverrouille, efface le retour et garde le choix pour le modifier', () => {
    chooseOption('m1', 'same')
    checkGuess('m1')
    retryGuess('m1')
    expect(tourView.m1.checked).toBe(false)
    expect(tourView.m1.answer).toBeNull()
    expect(guessVerdict('m1')).toBeNull()
    expect(chooseOption('m1', 'up')).toBe(true)
  })

  it('un second « Voir le calcul » ne recalcule rien (une seule annonce de verdict)', () => {
    chooseOption('m1', 'up')
    checkGuess('m1')
    const first = tourView.m1.answer
    expect(checkGuess('m1')).toBe(false)
    expect(tourView.m1.answer).toBe(first)
  })

  it('le calcul suit le reglage de la page : un autre profil de J1 change la bonne reponse', () => {
    setCursor('bet', 'V', 6)
    setCursor('bet', 'R', 3)
    chooseOption('m1', 'up')
    checkGuess('m1')
    expect(tourView.m1.answer!.correct).toBe('down')
    expect(guessVerdict('m1')).toBe('miss')
  })

  it('une reponse devenue perimee (la page a change apres le calcul) est detectee puis retiree', () => {
    chooseOption('m1', 'up')
    checkGuess('m1')
    expect(guessStale('m1')).toBe(false)
    scenario.c2 = 'R'
    expect(guessStale('m1')).toBe(true)
    dropStaleGuess('m1')
    expect(tourView.m1.checked).toBe(false)
    expect(tourView.m1.answer).toBeNull()
    expect(tourView.m1.choice).toBe('up')
  })

  it('la visite du module 1 n\'est jamais verrouillee par une partie', () => {
    expect(tourLocked('m1')).toBe(false)
    expect(tourLocked('m2')).toBe(false)
  })
})

describe('devinette : rendu de GuessQuestion dans l\'encart (rendu serveur)', () => {
  const html = (): string => {
    tourView.m1.step = 1
    return render(GuidedTour, { props: { module: 'm1' } }).body
  }

  it('avant tout choix : quatre options dans l\'ordre fixe, aucune cochee, calcul non montre, bouton aria-disabled', () => {
    const out = html()
    expect(out).toMatch(/<fieldset[^>]*data-testid="tour-guess-m1"/)
    const ids = [...out.matchAll(/data-testid="tour-option-m1-(\w+)"/g)].map((m) => m[1])
    expect(ids).toEqual([...TOUR_OPTIONS.m1])
    expect(ids).toEqual(['same', 'up', 'down', 'sure'])
    expect(out).not.toMatch(/<input[^>]*type="radio"[^>]*\schecked/)
    expect(out).toMatch(/<button[^>]*data-testid="tour-check-m1"[^>]*aria-disabled="true"/)
    expect(out).toContain(fr['tour.guess.pick'])
    expect(out).not.toContain('data-testid="tour-guess-answer-m1"')
    expect(out).not.toContain(fr['tour.guess.right'])
    expect(out).not.toContain('data-testid="tour-retry-m1"')
    // Pas de score, de serie ni de classement.
    expect(out).not.toMatch(/score|série|classement|streak/i)
  })

  it('la question nomme les cartes de la page : J2 Dame, Valet et Roi', () => {
    const out = html()
    expect(out).toContain('J2 a la carte Dame')
    expect(out).toContain('Valet ou Roi')
  })

  it('apres le calcul sous Nash : justification avec 1/2 et 3/4 exacts, marques sur les bonnes options, une seule annonce', () => {
    chooseOption('m1', 'same')
    checkGuess('m1')
    const out = html()
    expect(out).toMatch(/<input[^>]*data-testid="tour-option-m1-same"[^>]*aria-disabled="true"/)
    const answer = /data-testid="tour-guess-answer-m1"[\s\S]*?<\/p>/.exec(out)?.[0] ?? ''
    expect(answer).toContain('data-value="1/2"')
    expect(answer).toContain('data-value="3/4"')
    expect(answer).toContain('est un indice en faveur de Roi')
    // Marques en texte et icone, jamais la couleur seule : « Votre reponse » sur « same », « Bonne reponse » sur « up ».
    expect(out).toContain(fr['tour.guess.yours'])
    expect(out).toContain(fr['tour.guess.right'])
    expect(out.split(fr['tour.guess.miss']).length - 1).toBe(1)
    expect(out).not.toContain(fr['tour.guess.match'])
    expect(out).toMatch(/<button[^>]*data-testid="tour-retry-m1"/)
    expect(out).not.toContain('data-testid="tour-check-m1"')
  })

  it('une bonne reponse annonce « devine juste » une seule fois', () => {
    chooseOption('m1', 'up')
    checkGuess('m1')
    const out = html()
    expect(out.split(fr['tour.guess.match']).length - 1).toBe(1)
    expect(out).not.toContain(fr['tour.guess.miss'])
  })

  it('les nombres de la justification ne sont pas ecrits d\'avance : un autre J1 donne 1/2 puis 1/3', () => {
    setCursor('bet', 'V', 6)
    setCursor('bet', 'R', 3)
    chooseOption('m1', 'down')
    checkGuess('m1')
    const out = html()
    const answer = /data-testid="tour-guess-answer-m1"[\s\S]*?<\/p>/.exec(out)?.[0] ?? ''
    expect(answer).toContain('data-value="1/2"')
    expect(answer).toContain('data-value="1/3"')
    expect(answer).not.toContain('data-value="3/4"')
    expect(answer).toContain('est un indice contre Roi')
    expect(out).toContain(fr['tour.guess.match'])
  })

  it('observation impossible : le bloc « impossible » tient lieu de justification, ni verdict ni nombre de repli', () => {
    setCursor('bet', 'V', 0)
    setCursor('bet', 'R', 0)
    chooseOption('m1', 'up')
    checkGuess('m1')
    expect(tourView.m1.answer!.correct).toBeNull()
    const out = html()
    expect(out).not.toContain(fr['tour.guess.match'])
    expect(out).not.toContain(fr['tour.guess.miss'])
    expect(out).not.toMatch(/NaN|Infinity/)
    expect(out).toContain('data-testid="tour-guess-answer-m1"')
    expect(out).toContain(fr['bayes.impossible'].split('{action}')[0]!)
  })

  it('la justification suit la langue sans perdre la reponse', () => {
    chooseOption('m1', 'up')
    checkGuess('m1')
    setLocale('en')
    const out = html()
    const answer = /data-testid="tour-guess-answer-m1"[\s\S]*?<\/p>/.exec(out)?.[0] ?? ''
    expect(answer).toContain('data-value="3/4"')
    expect(answer).toContain(en['tour.m1.a.up'].split('{prior}')[0]!)
  })
})

// ---- Cibles du module 1, preparation de la page et retablissement (D-18) ----

/** Le reglage de l'apprenant avant la visite : J2 Roi, J1 a checke, J1 bluffeur. */
function learnerSetting(): void {
  scenario.c2 = 'R'
  setA1('check')
  selectProfile('bluffeur')
}

describe('preparation de la page (D-18)', () => {
  it('prepareTour regle J2 Dame, J1 mise, J1 Nash au alpha d\'ouverture, et memorise le reglage anterieur', () => {
    learnerSetting()
    expect(prepareTour('m1')).toBe(true)
    expect(scenario.c2).toBe('D')
    expect(scenario.a1).toBe('mise')
    expect(scenario.profile).toBe('nash')
    expect(scenario.alphaK).toBe(DEFAULT_ALPHA_K)
    expect(scenario.cursors).toEqual(nashCursors(DEFAULT_ALPHA_K))
    expect(tourView.m1.saved).toEqual({
      c2: 'R',
      a1: 'check',
      profile: 'bluffeur',
      alphaK: DEFAULT_ALPHA_K,
      cursors: { bet: { V: 6, D: 0, R: 6 }, call: { V: 0, D: 6, R: 12 } },
    })
  })

  it('le reglage memorise est une copie : modifier les curseurs ensuite ne le change pas', () => {
    learnerSetting()
    prepareTour('m1')
    setCursor('bet', 'V', 1)
    expect(tourView.m1.saved!.cursors.bet.V).toBe(6)
    expect(tourView.m1.prepared!.cursors.bet.V).toBe(DEFAULT_ALPHA_K)
  })

  it('un alpha different de l\'ouverture est ramene a la valeur d\'ouverture, puis retabli', () => {
    setAlpha(4)
    prepareTour('m1')
    expect(scenario.alphaK).toBe(DEFAULT_ALPHA_K)
    restoreTour('m1')
    expect(scenario.alphaK).toBe(4)
    expect(scenario.cursors).toEqual(nashCursors(4))
  })

  it('restoreTour rend la carte, le coup et le profil de l\'apprenant et annonce le retablissement', () => {
    learnerSetting()
    prepareTour('m1')
    restoreTour('m1')
    expect(scenario.c2).toBe('R')
    expect(scenario.a1).toBe('check')
    expect(scenario.profile).toBe('bluffeur')
    expect(scenario.cursors).toEqual({ bet: { V: 6, D: 0, R: 6 }, call: { V: 0, D: 6, R: 12 } })
    expect(tourStatus.m1).toBe(fr['tour.prep.restored'])
    expect(tourView.m1.saved).toBeNull()
    expect(tourView.m1.prepared).toBeNull()
  })

  it('un profil libre (curseurs a la main) est retabli tel quel, curseur par curseur', () => {
    setCursor('bet', 'V', 5)
    setCursor('bet', 'R', 7)
    setCursor('call', 'D', 3)
    const before = JSON.parse(JSON.stringify(scenario.cursors)) as typeof scenario.cursors
    prepareTour('m1')
    expect(scenario.profile).toBe('nash')
    restoreTour('m1')
    expect(scenario.profile).toBe('libre')
    expect(scenario.cursors).toEqual(before)
  })

  it('si l\'apprenant change la carte de J2 apres la preparation, restoreTour garde sa carte et retablit le reste', () => {
    learnerSetting()
    prepareTour('m1')
    scenario.c2 = 'V'
    restoreTour('m1')
    expect(scenario.c2).toBe('V')
    expect(scenario.a1).toBe('check')
    expect(scenario.profile).toBe('bluffeur')
  })

  it('si l\'apprenant change le profil apres la preparation, restoreTour garde son profil et retablit le reste', () => {
    learnerSetting()
    prepareTour('m1')
    selectProfile('collant')
    restoreTour('m1')
    expect(scenario.profile).toBe('collant')
    expect(scenario.c2).toBe('R')
    expect(scenario.a1).toBe('check')
  })

  it('si l\'apprenant change le coup de J1 apres la preparation, restoreTour garde ce coup', () => {
    learnerSetting()
    prepareTour('m1')
    setA1('check')
    restoreTour('m1')
    expect(scenario.a1).toBe('check')
    expect(scenario.c2).toBe('R')
  })

  it('sans reglage memorise, restoreTour ne change rien et n\'annonce rien', () => {
    scenario.c2 = 'V'
    restoreTour('m1')
    expect(scenario.c2).toBe('V')
    expect(tourStatus.m1).toBe('')
  })

  it('la visite n\'ecrit le scenario que par ses fonctions : le point de vue exterieur n\'est pas touche', () => {
    const p2 = JSON.stringify(scenario.p2)
    learnerSetting()
    prepareTour('m1')
    restoreTour('m1')
    expect(JSON.stringify(scenario.p2)).toBe(p2)
  })
})

describe('entree sur une etape : la preparation a lieu au passage sur l\'etape qui prepare, une seule fois', () => {
  it('ouverte a l\'etape 1 : enterStep prepare la page', () => {
    learnerSetting()
    expect(enterStep('m1')).toBe(true)
    expect(scenario.c2).toBe('D')
    expect(tourView.m1.saved).not.toBeNull()
  })

  it('jamais avant : sur une etape qui ne prepare pas, ou visite repliee, rien n\'est regle', () => {
    learnerSetting()
    tourView.m1.step = 1
    expect(enterStep('m1')).toBe(false)
    tourView.m1.step = 0
    tourView.m1.open = false
    expect(enterStep('m1')).toBe(false)
    expect(scenario.c2).toBe('R')
    expect(tourView.m1.saved).toBeNull()
  })

  it('revenir a l\'etape 1 pendant la meme ouverture ne regle pas la page une seconde fois', () => {
    learnerSetting()
    enterStep('m1')
    nextStep('m1')
    scenario.c2 = 'V'
    prevStep('m1')
    expect(scenario.c2).toBe('V')
    expect(tourView.m1.saved!.c2).toBe('R')
  })

  it('apres « Retablir », rester sur l\'etape ne re-regle pas la page', () => {
    learnerSetting()
    enterStep('m1')
    restoreTour('m1')
    expect(enterStep('m1')).toBe(false)
    expect(scenario.c2).toBe('R')
  })

  it('replier ou terminer la visite oublie le reglage memorise : la page reste telle quelle', () => {
    learnerSetting()
    enterStep('m1')
    finishTour('m1')
    expect(scenario.c2).toBe('D')
    expect(tourView.m1.saved).toBeNull()
    expect(tourView.m1.prepDone).toBe(false)
  })

  it('une nouvelle ouverture prepare de nouveau, avec le reglage du moment', () => {
    learnerSetting()
    enterStep('m1')
    closeTour('m1')
    scenario.c2 = 'V'
    toggleTour('m1')
    expect(tourView.m1.saved!.c2).toBe('V')
    expect(scenario.c2).toBe('D')
  })

  it('suivant puis precedent jusqu\'a l\'etape 1 prepare la page quand elle ne l\'etait pas', () => {
    tourView.m1.step = 1
    learnerSetting()
    prevStep('m1')
    expect(tourView.m1.step).toBe(0)
    expect(scenario.c2).toBe('D')
  })
})

describe('cibles du module 1 dans la page (rendu serveur)', () => {
  const page = (): string => render(App).body
  const count = (out: string, needle: string): number => out.split(needle).length - 1

  it('chaque cible tour:* existe une fois, avec data-tour et id tour-target-*', () => {
    const out = page()
    for (const value of ['calculator', 'bayes', 'ev']) {
      expect(count(out, `data-tour="${value}"`), `data-tour ${value}`).toBe(1)
      expect(count(out, `id="tour-target-${value}"`), `id ${value}`).toBe(1)
    }
  })

  it('la cible ancre #inference existe une fois', () => {
    expect(count(page(), 'id="inference"')).toBe(1)
  })

  it('les cibles sont l\'element racine de la table de Bayes et du bloc des esperances, sans autre changement', () => {
    const out = page()
    expect(out).toMatch(/<div[^>]*class="bayes[^"]*"[^>]*data-tour="bayes"[^>]*id="tour-target-bayes"/)
    expect(out).toMatch(/<div[^>]*class="ev[^"]*"[^>]*data-tour="ev"[^>]*id="tour-target-ev"/)
  })

  it('aucune surbrillance au rendu serveur, et tous les lien « Aller a » du module pointent une cible existante', () => {
    const out = page()
    expect(out).not.toContain('data-tour-target')
    for (const step of TOUR_STEPS.m1) {
      const id = step.target.kind === 'tour' ? `tour-target-${step.target.value}` : step.target.id
      expect(count(out, `id="${id}"`), `cible ${id}`).toBe(1)
    }
  })
})

describe('encart : annonce de la preparation et bouton de retablissement (rendu serveur)', () => {
  const html = (): string => render(GuidedTour, { props: { module: 'm1' } }).body

  it('a l\'etape qui prepare : la liste des changements est annoncee avant, construite par le code', () => {
    const out = html()
    expect(out).toContain('data-testid="tour-prep-notice-m1"')
    expect(out).toContain(fr['tour.prep.m1'].replace('{c2}', 'Dame').replace('{a1}', 'mise'))
    expect(out).toContain(fr['tour.prep.notice'].split('{changes}')[1]!.trim())
  })

  it('la liste suit la langue', () => {
    setLocale('en')
    const out = html()
    expect(out).toContain(en['tour.prep.notice'].split('{changes}')[0]!)
    expect(out).toContain('P2 holds the Queen')
  })

  it('pas d\'annonce de preparation sur une etape qui ne regle rien', () => {
    tourView.m1.step = 2
    expect(html()).not.toContain('data-testid="tour-prep-notice-m1"')
  })

  it('« Retablir mon reglage » : absent tant que rien n\'est memorise, present ensuite, absent a l\'etape suivante repliee', () => {
    expect(html()).not.toContain('data-testid="tour-restore-m1"')
    learnerSetting()
    prepareTour('m1')
    const out = html()
    expect(out).toMatch(/<button[^>]*data-testid="tour-restore-m1"/)
    expect(out).toContain(fr['tour.prep.restore'])
    tourView.m1.open = false
    expect(html()).not.toContain('data-testid="tour-restore-m1"')
  })

  it('le bouton reste visible aux etapes suivantes tant que la visite est ouverte (D-18)', () => {
    learnerSetting()
    prepareTour('m1')
    tourView.m1.step = 2
    expect(html()).toMatch(/<button[^>]*data-testid="tour-restore-m1"/)
  })
})

// ---- Module 2 : visite de l'estimation et de l'EM (05-06, D-15 a D-18) ----

/** Reglage de l'apprenant avant la visite du module 2 : filtre « montrees », page 2, interrupteur « vraie carte » actif. */
function learnerSettingM2(): void {
  setReveal(true)
  setHistFilter('shown')
  setHistPage(2)
}

/** Un historique ou J2 suit toujours et J1 suit toujours : tout va a l'abattage, aucune carte cachee. */
function noHiddenHands(): void {
  for (const card of ['V', 'D', 'R'] as const) {
    setEstP2Cursor('call', card, 12)
    setEstJ1Cursor('call', card, 12)
  }
}

describe('answerM2 : la reponse vient de la trace de log-vraisemblance (T-05-15)', () => {
  it('sur la trace EM de l\'historique par defaut : « elle ne baisse jamais », premiere et derniere valeur, nombre d\'iterations', () => {
    const trace = estimation().em.trace
    const a = answerM2(trace)
    expect(a.id).toBe('up')
    expect(a.first).toBe(trace[0]!.loglik)
    expect(a.last).toBe(trace[trace.length - 1]!.loglik)
    expect(a.it).toBe(trace.length - 1)
    expect(a.it).toBeGreaterThan(0)
  })

  it('une trace qui baisse : « autre », aucune option ne sera donnee pour juste', () => {
    expect(answerM2([{ loglik: -10 }, { loglik: -9 }, { loglik: -9.5 }]).id).toBe('other')
  })

  it('une baisse sous la tolerance relative (bruit flottant) n\'est pas une baisse ; nettement au-dessus, si', () => {
    expect(answerM2([{ loglik: -500 }, { loglik: -500 - 1e-12 }]).id).toBe('flat')
    expect(answerM2([{ loglik: -500 }, { loglik: -400 }, { loglik: -400 - 1e-12 }]).id).toBe('up')
    expect(answerM2([{ loglik: -500 }, { loglik: -500 - 1e-3 }]).id).toBe('other')
  })

  it('une trace plate ou d\'un seul point : neutre (« flat »), jamais « elle monte », zero iteration', () => {
    expect(answerM2([{ loglik: -3 }, { loglik: -3 }]).id).toBe('flat')
    expect(answerM2([{ loglik: -3 }])).toEqual({ id: 'flat', first: -3, last: -3, it: 0 })
  })

  it('une valeur non finie n\'est jamais une bonne reponse ; une trace vide est une erreur d\'appel', () => {
    expect(answerM2([{ loglik: -3 }, { loglik: Number.NaN }]).id).toBe('other')
    expect(() => answerM2([])).toThrow(RangeError)
  })

  it('les distracteurs sont faux sur l\'etat prepare et sur d\'autres graines : ni « baisse », ni « zigzag », ni « depend de la graine »', () => {
    for (const seed of [est.seed, 1, 7]) {
      setEstSeed(seed)
      const trace = estimation().em.trace
      for (let k = 0; k + 1 < trace.length; k++) {
        expect(trace[k + 1]!.loglik, `graine ${seed}, iteration ${k + 1}`).toBeGreaterThanOrEqual(trace[k]!.loglik - 1e-9)
      }
      expect(answerM2(trace).id, `graine ${seed}`).toBe('up')
    }
  })
})

describe('devinette du module 2 : le store la calcule sur la trace EM de la page', () => {
  it('trace monotone : « up » est juste, justification avec premiere et derniere valeur et iterations', () => {
    const trace = estimation().em.trace
    chooseOption('m2', 'up')
    expect(checkGuess('m2')).toBe(true)
    const answer = tourView.m2.answer!
    expect(answer.correct).toBe('up')
    expect(answer.key).toBe('tour.m2.a.up')
    expect(answer.floats).toEqual({ first: trace[0]!.loglik, last: trace[trace.length - 1]!.loglik })
    expect(answer.params.it).toBe(formatCount(trace.length - 1, 'fr'))
    expect(guessVerdict('m2')).toBe('match')
  })

  it('une mauvaise option : « pas celle-la », la bonne reste « up »', () => {
    chooseOption('m2', 'zigzag')
    checkGuess('m2')
    expect(guessVerdict('m2')).toBe('miss')
    expect(tourView.m2.answer!.correct).toBe('up')
  })

  it('les nombres suivent la langue sans perdre la reponse (separateur decimal) et portent leur « ≈ » (WR-B05)', () => {
    const trace = estimation().em.trace
    tourView.m2.step = 2
    chooseOption('m2', 'up')
    checkGuess('m2')
    const html = (): string => render(GuidedTour, { props: { module: 'm2' } }).body
    const fr = html()
    const frAnswer = /data-testid="tour-guess-answer-m2"[\s\S]*?<\/p>/.exec(fr)?.[0] ?? ''
    expect(frAnswer).toContain(formatFloat(trace[0]!.loglik, 2, 'fr'))
    setLocale('en')
    expect(tourView.m2.answer!.floats!.first).toBe(trace[0]!.loglik)
    const en = html()
    const enAnswer = /data-testid="tour-guess-answer-m2"[\s\S]*?<\/p>/.exec(en)?.[0] ?? ''
    expect(enAnswer).toContain(formatFloat(trace[0]!.loglik, 2, 'en'))
    // Chaque log-vraisemblance est un flottant calcule : « ≈ » et data-kind="float", jamais un texte nu.
    expect((enAnswer.match(/data-kind="float"/g) ?? []).length).toBe(2)
    expect((enAnswer.match(/≈/g) ?? []).length).toBeGreaterThanOrEqual(2)
  })

  it('trace qui baisserait (trace truquee) : aucune option n\'est juste, « autre » est affichee, jamais un verdict', () => {
    doctored.trace = [
      { k: 0, loglik: -10 },
      { k: 1, loglik: -9 },
      { k: 2, loglik: -9.5 },
    ]
    chooseOption('m2', 'up')
    expect(checkGuess('m2')).toBe(true)
    const answer = tourView.m2.answer!
    expect(answer.correct).toBeNull()
    expect(answer.key).toBe('tour.m2.a.other')
    expect(guessVerdict('m2')).toBeNull()
    expect(answer.floats).toEqual({ first: -10, last: -9.5 })
    expect(answer.params.it).toBe('2')
  })

  it('IN-A03 : une trace plate (un point) ne dit pas « elle monte » : aucune option juste, texte neutre', () => {
    doctored.trace = [{ k: 0, loglik: -10 }]
    chooseOption('m2', 'up')
    expect(checkGuess('m2')).toBe(true)
    const answer = tourView.m2.answer!
    expect(answer.correct).toBeNull()
    expect(answer.key).toBe('tour.m2.a.other')
    expect(guessVerdict('m2')).toBeNull()
    expect(answer.floats).toEqual({ first: -10, last: -10 })
    expect(answer.params.it).toBe('0')
  })

  it('la reponse devient perimee quand l\'historique change (autre graine) : retiree, le choix est garde', () => {
    chooseOption('m2', 'up')
    checkGuess('m2')
    expect(guessStale('m2')).toBe(false)
    setEstSeed(est.seed + 1)
    expect(guessStale('m2')).toBe(true)
    dropStaleGuess('m2')
    expect(tourView.m2.checked).toBe(false)
    expect(tourView.m2.choice).toBe('up')
  })

  it('un changement de filtre ou de revelation ne perime pas la reponse', () => {
    chooseOption('m2', 'up')
    checkGuess('m2')
    setReveal(true)
    setHistFilter('hidden')
    expect(guessStale('m2')).toBe(false)
  })

  it('la visite du module 2 n\'est jamais verrouillee par une partie', () => {
    expect(tourLocked('m2')).toBe(false)
  })

  it('la reponse ne contient que des nombres de la trace : aucune carte, aucun exact', () => {
    chooseOption('m2', 'up')
    checkGuess('m2')
    const answer = tourView.m2.answer!
    expect(answer.rationals).toEqual({})
    expect(answer.refs).toEqual({})
    expect(Object.keys(answer.params)).toEqual(['it'])
    expect(Object.keys(answer.floats!).sort()).toEqual(['first', 'last'])
  })
})

describe('preparation du module 2 : une donne a carte cachee, revelation desactivee (D-18, T-05-14)', () => {
  it('prepareTour(m2) affiche la premiere donne cachee et desactive « vraie carte »', () => {
    setReveal(true)
    expect(prepareTour('m2')).toBe(true)
    const first = hiddenHands()[0]!
    expect(selectedHand()!.n).toBe(first.n)
    expect(selectedHand()!.revealed).toBe(false)
    expect(estView.reveal).toBe(false)
  })

  it('le reglage anterieur est memorise : donne, filtre, page, revelation', () => {
    selectHand(5)
    learnerSettingM2()
    prepareTour('m2')
    expect(tourView.m2.savedM2).toEqual({ selected: 5, filter: 'shown', page: 2, reveal: true })
    expect(tourView.m2.preparedM2!.reveal).toBe(false)
    expect(tourView.m2.preparedM2!.selected).toBe(hiddenHands()[0]!.n)
  })

  it('la donne cachee figure dans la liste affichee : le filtre « montrees » est leve, la page est celle de la donne', () => {
    learnerSettingM2()
    prepareTour('m2')
    const first = hiddenHands()[0]!
    expect(estView.filter).toBe('all')
    const rows = filteredHands().slice((histPage() - 1) * 25, histPage() * 25)
    expect(rows.some((h) => h.n === first.n)).toBe(true)
  })

  it('le filtre « cachees » est garde : la donne y figure deja', () => {
    setHistFilter('hidden')
    prepareTour('m2')
    expect(estView.filter).toBe('hidden')
    expect(histPage()).toBe(1)
  })

  it('restoreTour(m2) rend la donne, le filtre, la page et la revelation d\'avant, et l\'annonce', () => {
    selectHand(5)
    learnerSettingM2()
    prepareTour('m2')
    restoreTour('m2')
    expect(selectedHand()!.n).toBe(5)
    expect(estView.filter).toBe('shown')
    expect(histPage()).toBe(2)
    expect(estView.reveal).toBe(true)
    expect(tourStatus.m2).toBe(fr['tour.prep.restored'])
    expect(tourView.m2.savedM2).toBeNull()
    expect(tourView.m2.preparedM2).toBeNull()
  })

  it('sans donne choisie avant la visite, la donne par defaut est la meme premiere donne cachee : rien de casse', () => {
    const before = selectedHand()!.n
    prepareTour('m2')
    restoreTour('m2')
    expect(selectedHand()!.n).toBe(before)
    expect(estView.reveal).toBe(false)
  })

  it('un champ que l\'apprenant a change depuis la preparation reste a lui', () => {
    selectHand(5)
    learnerSettingM2()
    prepareTour('m2')
    setReveal(true)
    selectHand(9)
    restoreTour('m2')
    expect(estView.reveal).toBe(true)
    expect(selectedHand()!.n).toBe(9)
    expect(estView.filter).toBe('shown')
    expect(histPage()).toBe(2)
  })

  it('si l\'apprenant change le filtre depuis la preparation, ni le filtre ni la page ne sont ecrases', () => {
    learnerSettingM2()
    prepareTour('m2')
    setHistFilter('hidden')
    restoreTour('m2')
    expect(estView.filter).toBe('hidden')
    expect(estView.reveal).toBe(true)
  })

  it('si l\'historique change (autre graine), la donne de l\'ancienne situation n\'est pas reecrite', () => {
    selectHand(5)
    learnerSettingM2()
    prepareTour('m2')
    setEstSeed(est.seed + 1)
    restoreTour('m2')
    expect(selectedHand()!.n).toBe(hiddenHands()[0]!.n)
    expect(estView.reveal).toBe(true)
  })

  it('sans reglage memorise, restoreTour(m2) ne change rien et n\'annonce rien', () => {
    setReveal(true)
    restoreTour('m2')
    expect(estView.reveal).toBe(true)
    expect(tourStatus.m2).toBe('')
  })

  it('un historique sans aucune main cachee : rien n\'est regle, rien n\'est memorise', () => {
    noHiddenHands()
    expect(hiddenHands()).toHaveLength(0)
    setReveal(true)
    expect(prepareTour('m2')).toBe(false)
    expect(tourView.m2.savedM2).toBeNull()
    expect(estView.reveal).toBe(true)
    expect(enterStep('m2')).toBe(false)
  })

  it('enterStep(m2) prepare une seule fois par ouverture, a l\'etape 1 seulement', () => {
    setReveal(true)
    tourView.m2.step = 1
    expect(enterStep('m2')).toBe(false)
    tourView.m2.step = 0
    expect(enterStep('m2')).toBe(true)
    expect(estView.reveal).toBe(false)
    setReveal(true)
    expect(enterStep('m2')).toBe(false)
    expect(estView.reveal).toBe(true)
  })

  it('replier la visite oublie le reglage memorise : la page reste telle quelle', () => {
    learnerSettingM2()
    enterStep('m2')
    closeTour('m2')
    expect(tourView.m2.savedM2).toBeNull()
    expect(tourView.m2.preparedM2).toBeNull()
    expect(estView.reveal).toBe(false)
  })

  it('les modules 1 et 2 ne se melangent pas : preparer l\'un ne touche pas le reglage de l\'autre', () => {
    scenario.c2 = 'V'
    prepareTour('m2')
    expect(scenario.c2).toBe('V')
    expect(tourView.m1.saved).toBeNull()
    prepareTour('m1')
    expect(tourView.m2.savedM2).not.toBeNull()
  })
})

describe('encart du module 2 (rendu serveur)', () => {
  const html = (): string => render(GuidedTour, { props: { module: 'm2' } }).body

  it('quatre etapes dans l\'ordre fixe : historique, panneau de l\'etape E, courbe (question), table de comparaison', () => {
    expect(TOUR_STEPS.m2.map((s) => (s.target.kind === 'tour' ? s.target.value : s.target.id))).toEqual([
      'est-historique',
      'est-etape-e',
      'est-em',
      'est-comparaison',
    ])
    expect(TOUR_STEPS.m2.map((s) => s.question)).toEqual([false, false, true, false])
    expect(TOUR_STEPS.m2.map((s) => s.prepares)).toEqual([true, false, false, false])
  })

  it('l\'etape 1 annonce la preparation avec le numero de la donne', () => {
    const out = html()
    const deal = formatCount(hiddenHands()[0]!.n, 'fr')
    expect(out).toContain('data-testid="tour-prep-notice-m2"')
    expect(out).toContain(fr['tour.prep.m2'].replace('{deal}', deal))
  })

  it('l\'annonce suit la langue', () => {
    setLocale('en')
    expect(html()).toContain(en['tour.prep.m2'].replace('{deal}', formatCount(hiddenHands()[0]!.n, 'en')))
  })

  it('sans donne cachee dans l\'historique : aucune annonce de preparation', () => {
    noHiddenHands()
    expect(html()).not.toContain('data-testid="tour-prep-notice-m2"')
  })

  it('« Retablir mon reglage » : absent tant que rien n\'est memorise, present ensuite', () => {
    expect(html()).not.toContain('data-testid="tour-restore-m2"')
    learnerSettingM2()
    prepareTour('m2')
    expect(html()).toMatch(/<button[^>]*data-testid="tour-restore-m2"/)
  })

  it('l\'etape 3 est la devinette : quatre options dans l\'ordre fixe, aucune cochee, calcul non montre', () => {
    tourView.m2.step = 2
    const out = html()
    let from = -1
    for (const id of TOUR_OPTIONS.m2) {
      const at = out.indexOf(`data-testid="tour-option-m2-${id}"`)
      expect(at, `option ${id}`).toBeGreaterThan(from)
      from = at
    }
    expect(out).not.toMatch(/<input[^>]*checked/)
    expect(out).not.toContain('data-testid="tour-guess-answer-m2"')
  })

  it('apres le calcul : la justification cite la premiere et la derniere valeur et le nombre d\'iterations de la trace', () => {
    const trace = estimation().em.trace
    tourView.m2.step = 2
    chooseOption('m2', 'up')
    checkGuess('m2')
    const out = html()
    expect(out).toContain('data-testid="tour-guess-answer-m2"')
    expect(out).toContain(formatFloat(trace[0]!.loglik, 2, 'fr'))
    expect(out).toContain(formatFloat(trace[trace.length - 1]!.loglik, 2, 'fr'))
    expect(out).toContain('data-testid="tour-right-m2-up"')
  })
})

// ---- Module 3 (plan 05-08) : verrou, preparation de la position, devinette sur les posteriors de la page ----

const widthsOf = (r: ReturnType<typeof posteriorAtPosition>) =>
  Object.fromEntries(PARAM_IDS.map((p) => [p, r!.params[p].width])) as Record<(typeof PARAM_IDS)[number], number>

/** Nombre de paramètres dont l'intervalle est strictement plus étroit à la main 30 qu'à la main 0, compté sans `answerM3`. */
function directShrunk(): number {
  const w0 = widthsOf(posteriorAtPosition(0))
  const wn = widthsOf(posteriorAtPosition(TOUR_M3_HANDS))
  return PARAM_IDS.filter((p) => wn[p] < w0[p]).length
}

/** Nombre de paramètres dont l'intervalle est strictement plus large à la main 30 qu'à la main 0, compté sans `answerM3`. */
function directGrew(): number {
  const w0 = widthsOf(posteriorAtPosition(0))
  const wn = widthsOf(posteriorAtPosition(TOUR_M3_HANDS))
  return PARAM_IDS.filter((p) => wn[p] > w0[p]).length
}

/** Joue de vraies mains (premiere action legale) : la partie commence et le verrou est pose. Les espions repartent de zero. */
function startGame(hands = 1): void {
  for (let i = 0; i < hands; i++) {
    decide(play.current!.legal[0]!)
    nextHand()
  }
  for (const spy of Object.values(gameSpies)) spy.mockClear()
}

describe('answerM3 : la reponse compte les intervalles qui retrecissent (D-16, T-05-20)', () => {
  const six = (v: number[]) => Object.fromEntries(PARAM_IDS.map((p, i) => [p, v[i]!])) as Record<(typeof PARAM_IDS)[number], number>

  it('six largeurs plus petites : « all », k = 6', () => {
    expect(answerM3(six([1, 1, 1, 1, 1, 1]), six([0.5, 0.5, 0.5, 0.5, 0.5, 0.5]))).toEqual({ id: 'all', k: 6, total: 6, grew: 0, same: 0 })
  })

  it('trois plus petites, trois egales : « some », k = 3 (l\'egalite ne compte pas comme un retrecissement)', () => {
    expect(answerM3(six([1, 1, 1, 1, 1, 1]), six([0.5, 0.5, 0.5, 1, 1, 1]))).toEqual({ id: 'some', k: 3, total: 6, grew: 0, same: 3 })
  })

  it('aucune plus petite : « none », k = 0 ; une largeur plus grande n\'est pas un retrecissement mais est comptee a part', () => {
    expect(answerM3(six([1, 1, 1, 1, 1, 1]), six([1, 1, 1, 1, 1, 1]))).toEqual({ id: 'none', k: 0, total: 6, grew: 0, same: 6 })
    // Prior decale : les donnees contredisent le prior, les six intervalles s'elargissent (CR-B01 de la revue de la phase 5).
    expect(answerM3(six([1, 1, 1, 1, 1, 1]), six([2, 2, 2, 2, 2, 2]))).toEqual({ id: 'none', k: 0, total: 6, grew: 6, same: 0 })
  })

  it('un melange rétréci / élargi / égal : « some », les trois comptes somment a 6', () => {
    const a = answerM3(six([1, 1, 1, 1, 1, 1]), six([0.5, 0.5, 2, 2, 1, 1]))
    expect(a).toEqual({ id: 'some', k: 2, total: 6, grew: 2, same: 2 })
    expect(a.k + a.grew + a.same).toBe(a.total)
  })

  it('une largeur non finie est une erreur d\'appel, jamais un verdict', () => {
    expect(() => answerM3(six([1, 1, 1, 1, 1, Number.NaN]), six([1, 1, 1, 1, 1, 1]))).toThrow(RangeError)
  })
})

describe('preparation du module 3 : seulement la position du lecteur de l\'etape 1 (D-18, T-05-19)', () => {
  it('partie non verrouillee : la visite n\'est pas verrouillee et la preparation met le lecteur a la main 30', async () => {
    expect(tourLocked('m3')).toBe(false)
    expect(prepareTour('m3')).toBe(true)
    await requestPosition(TOUR_M3_HANDS)
    expect(live.position).toBe(TOUR_M3_HANDS)
  })

  it('la graine, le prior, la revelation et la partie restent inchanges ; aucune fonction de jeu n\'est appelee', async () => {
    const state = () => ({ seed: live.seed, prior: live.prior, revealed: live.revealed, locked: live.locked, started: play.started, hand: play.hand })
    const before = state()
    prepareTour('m3')
    await requestPosition(TOUR_M3_HANDS)
    expect(state()).toEqual(before)
    for (const [name, spy] of Object.entries(gameSpies)) expect(spy, name).not.toHaveBeenCalled()
  })

  it('une lecture en cours est mise en pause avant de deplacer le lecteur', async () => {
    livePlayer.play()
    expect(livePlayer.playing).toBe(true)
    prepareTour('m3')
    expect(livePlayer.playing).toBe(false)
    await requestPosition(TOUR_M3_HANDS)
  })

  it('la liste des changements annoncee nomme la main visee ; elle suit la langue', () => {
    expect(prepareChanges('m3')).toBe(fr['tour.prep.m3'].replace('{n}', formatCount(TOUR_M3_HANDS, 'fr')))
    setLocale('en')
    expect(prepareChanges('m3')).toBe(en['tour.prep.m3'].replace('{n}', formatCount(TOUR_M3_HANDS, 'en')))
  })

  it('« Retablir mon reglage » remet la position d\'avant si l\'apprenant ne l\'a pas changee', async () => {
    await requestPosition(12)
    livePlayer.goto(12)
    expect(hasSavedSetting('m3')).toBe(false)
    prepareTour('m3')
    expect(hasSavedSetting('m3')).toBe(true)
    await requestPosition(TOUR_M3_HANDS)
    expect(live.position).toBe(TOUR_M3_HANDS)
    restoreTour('m3')
    expect(live.position).toBe(12)
    expect(hasSavedSetting('m3')).toBe(false)
    expect(tourStatus.m3).toBe(fr['tour.prep.restored'])
  })

  it('une position que l\'apprenant a deplacee depuis la preparation reste a lui', async () => {
    await requestPosition(12)
    livePlayer.goto(12)
    prepareTour('m3')
    await requestPosition(TOUR_M3_HANDS)
    livePlayer.goto(20)
    restoreTour('m3')
    expect(live.position).toBe(20)
  })

  it('« Retablir » avant la fin du calcul : le lecteur ne court plus vers la main 30', async () => {
    // Calcul force a rendre la main apres chaque main : sinon le premier lot (25 ms) atteint parfois la main 30 a lui seul et
    // le lecteur y est deja quand on retablit (test instable). L'horloge avance d'une seconde a chaque lecture.
    let clock = 0
    resetLive({
      io: (isCancelled, onProgress) => ({
        now: () => (clock += 1000),
        yieldToUi: () => new Promise<void>((resolve) => setTimeout(resolve, 0)),
        isCancelled,
        onProgress,
      }),
    })
    prepareTour('m3')
    expect(live.position).toBe(0)
    restoreTour('m3')
    await requestPosition(TOUR_M3_HANDS)
    expect(live.position).toBe(0)
  })

  it('enterStep(m3) ne prepare que l\'etape 2 (la devinette) et une seule fois par ouverture', async () => {
    expect(enterStep('m3')).toBe(false)
    expect(live.position).toBe(0)
    tourView.m3.step = 1
    expect(enterStep('m3')).toBe(true)
    expect(enterStep('m3')).toBe(false)
    await requestPosition(TOUR_M3_HANDS)
    expect(live.position).toBe(TOUR_M3_HANDS)
  })

  it('replier la visite oublie le reglage memorise ; les modules 1 et 2 ne sont pas touches', () => {
    prepareTour('m3')
    closeTour('m3')
    expect(hasSavedSetting('m3')).toBe(false)
    expect(hasSavedSetting('m1')).toBe(false)
    expect(hasSavedSetting('m2')).toBe(false)
  })
})

describe('module 3 : une partie jouee verrouille la visite, rien n\'est efface (D-18, T-05-19)', () => {
  it('apres une decision jouee : tourLocked(m3) est vrai ; modules 1 et 2 jamais verrouilles', () => {
    startGame()
    expect(live.locked).toBe(true)
    expect(tourLocked('m3')).toBe(true)
    expect(tourLocked('m1')).toBe(false)
    expect(tourLocked('m2')).toBe(false)
  })

  it('prepareTour(m3) et enterStep ne changent rien sur une partie verrouillee ; rien n\'est memorise ni annonce', () => {
    startGame()
    tourView.m3.step = 1
    expect(prepareTour('m3')).toBe(false)
    expect(enterStep('m3')).toBe(false)
    expect(hasSavedSetting('m3')).toBe(false)
    expect(prepareChanges('m3')).toBe('')
  })

  it('les mains jouees, la position, les comptes de depart des agents et les gains sont identiques apres les cinq etapes', async () => {
    await requestPosition(15)
    livePlayer.goto(15)
    startGame(3)
    const snapshot = () => ({
      position: live.position,
      counts: [...countsAt(live.position)],
      hand: play.hand,
      phase: play.phase,
      gains: JSON.stringify(gainSeries()),
      seed: live.seed,
      prior: live.prior,
      revealed: live.revealed,
    })
    const before = snapshot()
    tourView.m3.open = true
    for (let i = 0; i < TOUR_STEPS.m3.length; i++) {
      tourView.m3.step = i
      enterStep('m3')
      chooseOption('m3', 'all')
      checkGuess('m3')
      if (i < TOUR_STEPS.m3.length - 1) nextStep('m3')
    }
    restoreTour('m3')
    finishTour('m3')
    await requestPosition(TOUR_M3_HANDS)
    expect(snapshot()).toEqual(before)
    for (const [name, spy] of Object.entries(gameSpies)) expect(spy, name).not.toHaveBeenCalled()
  })

  it('aucune devinette ne se calcule sur une partie verrouillee : « Voir le calcul » ne fait rien', async () => {
    await requestPosition(TOUR_M3_HANDS)
    startGame()
    chooseOption('m3', 'all')
    expect(checkGuess('m3')).toBe(false)
    expect(tourView.m3.checked).toBe(false)
  })
})

describe('devinette du module 3 : calculee sur les posteriors de la page (D-16)', () => {
  it('« Voir le calcul » reste inactif tant que les deux posteriors ne sont pas calcules', async () => {
    expect(answerReady('m3')).toBe(false)
    expect(answerFor('m3')).toBeNull()
    chooseOption('m3', 'all')
    expect(checkGuess('m3')).toBe(false)
    expect(tourView.m3.checked).toBe(false)
    await requestPosition(TOUR_M3_HANDS)
    expect(answerReady('m3')).toBe(true)
  })

  it('graine 2026, prior « spec » : la reponse est le decompte direct des largeurs aux mains 0 et 30', async () => {
    expect(live.seed).toBe(2026)
    expect(live.prior).toBe('spec')
    await requestPosition(TOUR_M3_HANDS)
    const shrunk = directShrunk()
    const id = shrunk === 6 ? 'all' : shrunk === 0 ? 'none' : 'some'
    chooseOption('m3', id)
    expect(checkGuess('m3')).toBe(true)
    expect(tourView.m3.answer?.correct).toBe(id)
    expect(tourView.m3.answer?.key).toBe(id !== 'all' && directGrew() > 0 ? `tour.m3.a.${id}.grew` : `tour.m3.a.${id}`)
    expect(guessVerdict('m3')).toBe('match')
    expect(tourView.m3.answer?.params.k).toBe(formatCount(shrunk, 'fr'))
    expect(tourView.m3.answer?.params.total).toBe('6')
    expect(tourView.m3.answer?.params.n).toBe(formatCount(TOUR_M3_HANDS, 'fr'))
  })

  it('prior decale : si des intervalles s\'elargissent, la justification le dit et ne pretend jamais qu\'ils ne bougent pas', async () => {
    for (const prior of ['wrong', 'flat', 'spec'] as const) {
      setLivePrior(prior)
      await requestPosition(TOUR_M3_HANDS)
      const shrunk = directShrunk()
      const grew = directGrew()
      const id = shrunk === 6 ? 'all' : shrunk === 0 ? 'none' : 'some'
      const answer = tourView.m3.answer ?? answerFor('m3')!
      expect(answer.correct, prior).toBe(id)
      expect(answer.params.grew, prior).toBe(formatCount(grew, 'fr'))
      if (id === 'all') continue
      expect(answer.key, prior).toBe(grew > 0 ? `tour.m3.a.${id}.grew` : `tour.m3.a.${id}`)
      const text = fr[answer.key]
      if (grew > 0) {
        expect(text, prior).toContain('{grew}')
        expect(text, prior).not.toMatch(/ne bouge|pas eu d’occasion d’apprendre/)
      }
    }
  })

  it('une autre option est « pas celle-la » ; la reponse suit la langue sans changer', async () => {
    await requestPosition(TOUR_M3_HANDS)
    const right = answerFor('m3')!.correct!
    const wrong = TOUR_OPTIONS.m3.find((o) => o !== right)!
    chooseOption('m3', wrong)
    checkGuess('m3')
    expect(guessVerdict('m3')).toBe('miss')
    setLocale('en')
    expect(tourView.m3.answer?.correct).toBe(right)
    expect(tourView.m3.answer?.params.n).toBe(formatCount(TOUR_M3_HANDS, 'en'))
  })

  it('la reponse ne depend que des comptes observes : la meme avant et apres la revelation de J1', async () => {
    await requestPosition(TOUR_M3_HANDS)
    const before = answerFor('m3')!.correct
    revealLive()
    expect(answerFor('m3')!.correct).toBe(before)
  })

  it('la reponse devient perimee quand le prior change : retiree, le choix est garde', async () => {
    await requestPosition(TOUR_M3_HANDS)
    chooseOption('m3', 'all')
    checkGuess('m3')
    expect(guessStale('m3')).toBe(false)
    setLivePrior('flat')
    expect(guessStale('m3')).toBe(true)
    dropStaleGuess('m3')
    expect(tourView.m3.checked).toBe(false)
    expect(tourView.m3.choice).toBe('all')
  })

  it('tour.svelte.ts n\'importe du store du module 3 ni fonction de jeu, ni revelation, ni graine, ni prior, ni vraie CPD', () => {
    const src = readFileSync(new URL('../src/state/tour.svelte.ts', import.meta.url), 'utf8')
    const imports = [...src.matchAll(/import\s*\{([^}]*)\}\s*from\s*'\.\/live(?:play)?\.svelte'/g)].flatMap((m) =>
      m[1]!.split(',').map((x) => x.trim()),
    )
    expect(imports.length).toBeGreaterThan(0)
    for (const forbidden of ['revealLive', 'revealedJ1', 'revealedTruth', 'liveTrueJ1', 'decide', 'nextHand', 'restartGame', 'setLiveSeed', 'setLivePrior', 'lockLive', 'unlockLive']) {
      expect(imports, forbidden).not.toContain(forbidden)
    }
  })
})

describe('encart du module 3 (rendu serveur)', () => {
  const html = (): string => render(GuidedTour, { props: { module: 'm3' } }).body

  it('cinq etapes dans l\'ordre fixe : prior, posterior (question), methode, main en cours, agents', () => {
    expect(TOUR_STEPS.m3.map((s) => (s.target.kind === 'tour' ? s.target.value : s.target.id))).toEqual([
      'prior',
      'posterior',
      'method',
      'live-main',
      'agents',
    ])
    expect(TOUR_STEPS.m3.map((s) => s.question)).toEqual([false, true, false, false, false])
    expect(TOUR_STEPS.m3.map((s) => s.prepares)).toEqual([false, true, false, false, false])
  })

  it('l\'etape 2 annonce la preparation, nomme la main et le niveau dans la question, options dans l\'ordre fixe', () => {
    tourView.m3.step = 1
    const out = html()
    expect(out).toContain('data-testid="tour-prep-notice-m3"')
    expect(out).toContain(fr['tour.prep.m3'].replace('{n}', formatCount(TOUR_M3_HANDS, 'fr')))
    expect(out).toContain(fr['tour.m3.q'].replace('{n}', formatCount(TOUR_M3_HANDS, 'fr')).replace('{level}', formatLevel(CREDIBLE_LEVEL, 'fr')))
    expect(out).not.toContain('{n}')
    expect(out).not.toContain('{level}')
    let from = -1
    for (const id of TOUR_OPTIONS.m3) {
      const at = out.indexOf(`data-testid="tour-option-m3-${id}"`)
      expect(at, `option ${id}`).toBeGreaterThan(from)
      from = at
    }
    expect(out).not.toMatch(/<input[^>]*checked/)
    expect(out).not.toContain('data-testid="tour-guess-answer-m3"')
  })

  it('« Voir le calcul » est aria-disabled tant que les posteriors ne sont pas calcules, meme avec une option cochee', () => {
    tourView.m3.step = 1
    tourView.m3.choice = 'all'
    const button = html().match(/<button[^>]*data-testid="tour-check-m3"[^>]*>/)
    expect(button?.[0]).toContain('aria-disabled="true"')
  })

  it('apres le calcul : « Voir le calcul » est actif et la justification cite les nombres de la page', async () => {
    await requestPosition(TOUR_M3_HANDS)
    tourView.m3.step = 1
    tourView.m3.choice = 'all'
    expect(html().match(/<button[^>]*data-testid="tour-check-m3"[^>]*>/)?.[0]).not.toContain('aria-disabled')
    checkGuess('m3')
    const out = html()
    expect(out).toContain('data-testid="tour-guess-answer-m3"')
    expect(out).toContain(formatCount(TOUR_M3_HANDS, 'fr'))
  })

  it('partie verrouillee : tour.locked, la question est remplacee par tour.guess.locked, aucune devinette ni preparation', () => {
    startGame()
    tourView.m3.step = 1
    const out = html()
    expect(out).toContain('data-testid="tour-locked-top-m3"')
    expect(out).toContain('data-testid="tour-locked-m3"')
    expect(out).not.toContain('data-testid="tour-guess-m3"')
    expect(out).not.toContain('data-testid="tour-prep-notice-m3"')
    expect(out).not.toContain('data-testid="tour-restore-m3"')
  })
})
