/**
 * Guided tours of the three modules (WEB-09, D-15 to D-18): the fixed order of the steps, the element each one
 * highlights, the options of each question and the browser key of each tour. Pure module: no browser API (the
 * storage is read and written by `state/tour.svelte.ts` only), no clock, no random, no import of state or ui.
 */

/** The three modules that carry a tour, in page order. */
export const TOUR_MODULES = ['m1', 'm2', 'm3'] as const

/** One module with a tour. */
export type TourModule = (typeof TOUR_MODULES)[number]

/**
 * What a step highlights: `tour` is the element that carries `data-tour="{value}"` and `id="tour-target-{value}"`,
 * `anchor` is an element whose public `id` already exists on the page (never an element inserted for the tour).
 */
export type TourTarget = { kind: 'tour'; value: string } | { kind: 'anchor'; id: string }

/** One step: `question` shows the guess before the calculation, `prepares` sets the page up when the step is reached (D-18). */
export type TourStep = { id: 's1' | 's2' | 's3' | 's4' | 's5'; target: TourTarget; question: boolean; prepares: boolean }

const tour = (value: string): TourTarget => ({ kind: 'tour', value })
const anchor = (id: string): TourTarget => ({ kind: 'anchor', id })

/** The steps of each module, in their fixed order (WEB-09 ordering): four, four and five. */
export const TOUR_STEPS: Readonly<Record<TourModule, readonly TourStep[]>> = {
  m1: [
    { id: 's1', target: tour('calculator'), question: false, prepares: true },
    { id: 's2', target: tour('bayes'), question: true, prepares: false },
    { id: 's3', target: tour('ev'), question: false, prepares: false },
    { id: 's4', target: anchor('inference'), question: false, prepares: false },
  ],
  m2: [
    // The sub-sections of module 2 already carry a public id (the in-page navigation uses it): the steps point at those ids, and
    // `data-tour` only marks the root for the scroll margin under the sticky banner (an element cannot have two ids).
    { id: 's1', target: anchor('est-historique'), question: false, prepares: true },
    { id: 's2', target: anchor('est-etape-e'), question: false, prepares: false },
    { id: 's3', target: anchor('est-em'), question: true, prepares: false },
    { id: 's4', target: anchor('est-comparaison'), question: false, prepares: false },
  ],
  m3: [
    { id: 's1', target: tour('prior'), question: false, prepares: false },
    { id: 's2', target: tour('posterior'), question: true, prepares: true },
    { id: 's3', target: tour('method'), question: false, prepares: false },
    { id: 's4', target: anchor('live-main'), question: false, prepares: false },
    { id: 's5', target: anchor('agents'), question: false, prepares: false },
  ],
}

/** The options of each question, in their fixed order (D-16): the same order on every visit, never shuffled. */
export const TOUR_OPTIONS: Readonly<Record<TourModule, readonly string[]>> = {
  m1: ['same', 'up', 'down', 'sure'],
  m2: ['up', 'down', 'zigzag', 'seed'],
  m3: ['all', 'some', 'none'],
}

/**
 * Browser key of a tour (D-17). The `v1` suffix is the version of the tour: bumping it reopens the tour for every
 * learner, so it is changed only when a tour is rewritten on purpose.
 */
export function tourStorageKey(m: TourModule): string {
  return 'kuhn.tour.' + m + '.v1'
}

/** Page setting the module-1 tour prepares (D-18): J2 holds the Dame, J1 bet and the two other cards are the Valet and the Roi. */
export const TOUR_M1_CONTEXT = { c2: 'D', a1: 'mise', c1a: 'V', c1b: 'R' } as const

/** Number of hands the module-3 question reads (module 3, plan 05-08). */
export const TOUR_M3_HANDS = 30

/** Id of the element a step highlights: `tour-target-{value}` for a `tour` target, the public id for an `anchor`. */
export function targetId(target: TourTarget): string {
  return target.kind === 'tour' ? 'tour-target-' + target.value : target.id
}
