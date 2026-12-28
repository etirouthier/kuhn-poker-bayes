import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'svelte/server'
import { TOUR_MODULES, TOUR_OPTIONS, TOUR_STEPS, tourStorageKey } from '../src/core/tour/steps'
import { fr } from '../src/i18n/fr'
import { setLocale } from '../src/state/locale.svelte'
import {
  closeTour,
  finishTour,
  markSeen,
  nextStep,
  prevStep,
  readSeen,
  toggleTour,
  tourStatus,
  tourView,
} from '../src/state/tour.svelte'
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
    tourStatus[m] = ''
  }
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
  })
})
