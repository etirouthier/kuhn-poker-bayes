import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'svelte/server'
import { bayesTable } from '../src/core/kuhn/calculator'
import { kuhnNetwork, NASH_P2 } from '../src/core/kuhn/network'
import { nashCursors, toP1Cpd, type Cursors } from '../src/core/kuhn/presets'
import { RationalField } from '../src/core/num/field'
import { Rational } from '../src/core/num/rational'
import { answerM1 } from '../src/core/tour/answers'
import { TOUR_MODULES, TOUR_OPTIONS, TOUR_STEPS, tourStorageKey } from '../src/core/tour/steps'
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
import { setLocale } from '../src/state/locale.svelte'
import { DEFAULT_ALPHA_K, scenario, selectProfile, setA1, setAlpha, setCursor } from '../src/state/scenario.svelte'
import {
  checkGuess,
  chooseOption,
  closeTour,
  dropStaleGuess,
  enterStep,
  finishTour,
  guessStale,
  guessVerdict,
  markSeen,
  nextStep,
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
    tourView[m].prepDone = false
    tourStatus[m] = ''
  }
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
