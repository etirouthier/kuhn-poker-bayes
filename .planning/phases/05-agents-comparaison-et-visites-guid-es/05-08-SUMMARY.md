---
phase: 05-agents-comparaison-et-visites-guid-es
plan: 08
subsystem: ui
tags: [svelte, guided-tour, posterior, bayesian-learning, vitest]

requires:
  - phase: 05-agents-comparaison-et-visites-guid-es
    provides: "05-04 tour foundation (GuidedTour, GuessQuestion, tour store hooks), 05-06 m2 extension, 05-07 agents store (reads countsAt(live.position) at the first stage-2 hand)"
provides:
  - "answerM3: pure verdict (all / some / none) counting the parameters whose credible interval strictly narrows between hand 0 and hand 30"
  - "Module-3 tour: tourLocked('m3') = live.locked, prepareTour/restoreTour('m3') limited to the step-1 reader position, answerFor('m3') on the page's posteriors"
  - "answerReady(m) and questionNumbers(m) exports: aria-disabled calculation button until both posteriors are computed; {n} and {level} of the m3 question"
  - "GuidedTour m3 mounted first in #apprentissage; data-tour targets prior, posterior, method on the step-1 instances only"
affects: [05-14 agents visible state, 05-09 e2e of the tours, README tours section]

tech-stack:
  added: []
  patterns:
    - "Tour store imports from the module-3 store only the lock flag, the step-1 player, requestPosition and posterior readers; a static test lists the import specifiers"
    - "Test-time spies via vi.mock wrappers that call through (revealLive, setLiveSeed, setLivePrior, decide, nextHand, restartGame)"
    - "Shared components carry a tour target only on the step-1 instance (testidPrefix === 'lv'), the compact lv-s2 instance has none"

key-files:
  created: []
  modified:
    - web/src/core/tour/answers.ts
    - web/src/state/tour.svelte.ts
    - web/src/ui/Live.svelte
    - web/src/ui/GuessQuestion.svelte
    - web/src/ui/GuidedTour.svelte
    - web/src/ui/PriorPicker.svelte
    - web/src/ui/PosteriorTable.svelte
    - web/src/ui/MethodPanel.svelte
    - web/tests/tour.test.ts
    - web/tests/tour-section.test.ts

key-decisions:
  - "prepareTour('m3') calls requestPosition(30) then livePlayer.goto(30): requestPosition alone computes the posterior but never moves the reader (the player only settles toward a target set by goto)"
  - "restoreTour('m3') also covers a reader still heading to hand 30 (live.target === 30 while waiting): it goes back instead of letting the pending target move the reader later"
  - "The guess is marked stale when seed or prior change (situation key seed|prior), like the m1 and m2 guesses"
  - "Two components outside files_modified (GuessQuestion, GuidedTour) were touched: the aria-disabled-until-computed rule and the {n}/{level} params of the m3 question need them"

patterns-established:
  - "answerReady(m): a guess can be unavailable for lack of computed data without being a locked game"

requirements-completed: [WEB-09]

actuals:
  tokens: 31000
  tasks: 2
  commits: 3
plan_head_before: 35b419b89cada540032d64730f16b45522a6ac84
plan_head_after: ff6dfb0

coverage:
  - id: D1
    description: "answerM3 returns all / some / none from strict width decreases, equality not counted"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/tour.test.ts#answerM3 : la reponse compte les intervalles qui retrecissent"
        status: pass
    human_judgment: false
  - id: D2
    description: "Module-3 preparation moves only the step-1 reader to hand 30; seed, prior, reveal and a played game are untouched; Restore gives back the earlier position unless the learner moved it"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/tour.test.ts#preparation du module 3 : seulement la position du lecteur de l'etape 1"
        status: pass
    human_judgment: false
  - id: D3
    description: "A played game locks the tour: nothing is set, tour.locked and tour.guess.locked are shown, played hands, position, agents' start counts and gains are identical after the five steps, and no play/reveal/seed/prior function is called"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/tour.test.ts#module 3 : une partie jouee verrouille la visite, rien n'est efface"
        status: pass
    human_judgment: false
  - id: D4
    description: "The guess is computed on the page's posteriors (seed 2026, prior spec matches a direct count) and Voir le calcul stays aria-disabled until both are computed"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/tour.test.ts#devinette du module 3 : calculee sur les posteriors de la page"
        status: pass
      - kind: unit
        ref: "web/tests/tour.test.ts#encart du module 3 (rendu serveur)"
        status: pass
    human_judgment: false
  - id: D5
    description: "tour-m3 is the first element of #apprentissage under the lead; prior, posterior and method targets exist once each, no duplicate id in the page, live-main and agents anchors present"
    requirement: WEB-09
    verification:
      - kind: unit
        ref: "web/tests/tour-section.test.ts#module 3 : cibles de la visite dans la page"
        status: pass
    human_judgment: false
  - id: D6
    description: "Readability and pacing of the m3 tour copy in a real browser (highlight placement under the sticky banner, reader motion to hand 30)"
    verification: []
    human_judgment: true
    rationale: "Visual placement and motion of the real reader are judged by eye; the e2e of the tours belongs to a later plan"

duration: 14min
completed: 2026-12-28
status: complete
---

# Phase 5 Plan 08: Module-3 guided tour Summary

**Module-3 tour (prior, posterior guess, method, current hand, Agents) that only ever moves the step-1 reader, locks itself on a played game, and answers its "do the intervals shrink?" question from the page's own posteriors at hand 0 and hand 30.**

## Performance

- **Duration:** about 14 min of work (the wall clock includes a long wait on `npm ci`)
- **Started:** 2026-12-28T12:41Z (base commit)
- **Completed:** 2026-12-28T14:50Z
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files modified:** 10

## Accomplishments

- `answerM3(w0, wn)` is a pure function over six interval widths: strictly narrower counts, equality does not, a non-finite width throws.
- The tour store gained the module-3 branch: `tourLocked('m3') = live.locked`, a preparation that only pauses the reader and sends it to hand 30 (`requestPosition` then `goto`), a restore that gives back the earlier position unless the learner moved it, and `answerFor('m3')` reading `posteriorAtPosition(0)` and `(30)` widths. It imports no function that plays, reveals or changes seed or prior (a test reads the import specifiers).
- A played game freezes the whole thing: the test plays three real hands, walks the five steps with a guess and a restore, and finds the position, the counts the agents will copy, the gains, the seed, the prior and the reveal flag identical, with spies on `revealLive`, `decide`, `nextHand`, `restartGame`, `setLiveSeed`, `setLivePrior` never called.
- `<GuidedTour module="m3" />` sits right under the lead of `#apprentissage`; `data-tour` / `tour-target-*` on the prior picker, the posterior table and the method panel of step 1 only.

## Task Commits

1. **Task 1 (tracer): tour m3, preparation, locked game, guess on real posteriors** - `5c948a8` (feat)
2. **Task 2 (TDD): real targets**
   - RED - `6761d1b` (test): 3 target tests fail on the missing `data-tour` / `tour-target-*` (the tour-first and no-duplicate-id tests already held)
   - GREEN - `ff6dfb0` (feat)

**Plan metadata:** the docs commit that follows this file.

Tracer gate: end-of-phase mode with an automated-only `<verify>`, so the verify was re-run (`tour live-store live-section liveplay-store purity` and `npm --prefix web run check`): green, expansion continued.

## TDD Gate Compliance

Task 2 (`tdd="true"`): RED `6761d1b` then GREEN `ff6dfb0`. RED semantic assessment: the target tests ("data-tour prior/posterior/method exist once", "each step points to an element that exists once", "targets carry data-tour and id") executed and failed on `expected +0 to be 1` and on the missing-pattern match, which is the planned assertion (targets absent); no syntax, import or fixture fault. The other two new tests (no duplicate id, tour-m3 first) passed at RED because task 1 had already mounted the tour. No REFACTOR commit. Task 1 is a `tracer`, not `tdd`: its tests were written with the code and committed together.

## Files Created/Modified

- `web/src/core/tour/answers.ts` - `answerM3` and `AnswerM3`
- `web/src/state/tour.svelte.ts` - m3 lock, preparation, restore, answer, `answerReady`, `questionNumbers`, exported `answerFor`
- `web/src/ui/Live.svelte` - tour mounted under the lead
- `web/src/ui/GuessQuestion.svelte` - button stays `aria-disabled` and the hint reads `live.busy` until both posteriors exist
- `web/src/ui/GuidedTour.svelte` - merges `questionNumbers(module)` into the question params
- `web/src/ui/PriorPicker.svelte`, `PosteriorTable.svelte`, `MethodPanel.svelte` - tour targets (step-1 instance only)
- `web/tests/tour.test.ts`, `web/tests/tour-section.test.ts` - module-3 tests

## Decisions Made

- `requestPosition(30)` alone computes the posterior but the reader only moves toward a target set by `goto`, so the preparation calls both (the plan's text names only `requestPosition`; the acceptance grep and the behaviour hold).
- Restore also handles a reader still travelling to hand 30 (`livePlayer.waiting && live.busy && live.target === 30`), so the pending target cannot move it after the learner asked to restore.
- Guess staleness for m3 keys on `seed|prior`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] "Voir le calcul" must stay aria-disabled until both posteriors are computed**
- **Found during:** Task 1
- **Issue:** the plan truth requires it, but `GuessQuestion` only looked at the chosen option, and the m3 question needs `{n}` and `{level}` that `GuidedTour` did not pass.
- **Fix:** `answerReady(m)` and `questionNumbers(m)` in the store; `GuessQuestion` disables the button and shows the existing `live.busy` text while waiting; `GuidedTour` merges the numbers into the question params. Both components are outside `files_modified`.
- **Files modified:** `web/src/ui/GuessQuestion.svelte`, `web/src/ui/GuidedTour.svelte`, `web/src/state/tour.svelte.ts`
- **Verification:** `tour.test.ts` SSR tests (button `aria-disabled` before, active after, question text with 30 and 95 %)
- **Committed in:** `5c948a8`

**2. [Rule 3 - Blocking] `prepareTour` is synchronous**
- **Found during:** Task 1
- **Issue:** the plan writes `await requestPosition(...)`, but `prepareTour` / `enterStep` return a boolean synchronously and the player needs a `goto` target to move.
- **Fix:** fire `requestPosition` (not awaited) then `goto`; the reader settles when the calculation ends.
- **Committed in:** `5c948a8`

---

**Total deviations:** 2 auto-fixed (1 missing critical, 1 blocking)
**Impact on plan:** both needed for the stated truths; no scope creep.

## Issues Encountered

- `web/node_modules` was absent in the worktree; `npm --prefix web ci` (approved lockfile) fixed it. `npx vitest` before that tried to resolve vitest from the registry cache; nothing was added to the project.
- Content note for the owner (not changed here, copy is fixed by UI-SPEC): with seed 2026 and the "wrong" prior (decale) all six intervals get wider at hand 30, so the answer is `none` and the text `tour.m3.a.none` says "le posterior n'a pas encore eu d'occasion d'apprendre", which is not quite what happens (the prior is contradicted by the data). With the default prior the answer is `some` (5 of 6; phi_R widens). All positions up to 30 are exact for the three priors, so no Gibbs noise enters the comparison at hand 30.

## Known Stubs

None.

## Threat Flags

None. T-05-19 and T-05-20 are mitigated and tested (lock, spies, import list); no new endpoint, storage or file access.

## User Setup Required

None.

## Next Phase Readiness

- The three tours exist. Plan 05-14 mounts the agents store; the coupling holds: on a locked game the tour leaves `live.position` and `countsAt(live.position)` unchanged, so a visit cannot change the agents' start.
- Not run here: e2e of the tours (the e2e plan comes later); only a sanity run of the existing live e2e specs, see below.

## Self-Check: PASSED

- Files listed above exist; commits `5c948a8`, `6761d1b`, `ff6dfb0` are on the branch (3 commits measured from `plan_head_before`).
- Acceptance greps: `export function answerM3` 1, `GuidedTour module="m3"` 1, `requestPosition(` in `tour.svelte.ts` 1, `data-tour="prior"` 1, `data-tour` in PosteriorTable 1 and MethodPanel 1.
- Plan verification: `npm --prefix web test -- tour live-store live-section liveplay-store liveplay-board live-static purity` and `npm --prefix web run check` green; full suite 97 files, 2615 tests green; `npm --prefix web run build` green.

---
*Phase: 05-agents-comparaison-et-visites-guid-es*
*Completed: 2026-12-28*
