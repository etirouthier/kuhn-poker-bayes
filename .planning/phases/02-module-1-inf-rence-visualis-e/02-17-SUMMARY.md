---
phase: 02-module-1-inf-rence-visualis-e
plan: 17
subsystem: ui
tags: [svelte, typescript, inference, outside-view, store, i18n, ssr-tests]

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: "02-09 outsideView engine, NASH_P2_CURSORS, toP2Cpd, isNashP2; 02-15 ImpossibleBlock; 02-16 #inf-freq subsection"
provides:
  - "Store: scenario.p2 / a2 / a3, setA1, setA2, setA3, setP2Cursor, resetP2Nash, currentP2"
  - "inferenceNetwork() on currentP2; veSituationKey / ctSituationKey include scenario.p2; outside() and observedMoves()"
  - "OutsideView.svelte and the #inf-exterieur subsection with the inf.nav.outside link"
  - "i18n keys inf.nav.outside, out.* and out.reason.fold.j2 (fr and en)"
affects: [02-18 e2e and real-page closing, WEB-06 reset ordering e2e]

actuals:
  tokens: 21000
  tasks: 2
  commits: 5
plan_head_before: 6fc62bd8c869264894e726f251911bbefb944acd
plan_head_after: 62049a917349dec20643f733de15df61302939a1

tech-stack:
  added: []
  patterns:
    - "Observed-moves setters reset dependants (setA1 -> a2 first legal move, a3 null); no-op when a1 is unchanged"
    - "observedMoves() reconciles a direct write of scenario.a1 to a legal state before the engine is called"
    - "Grid cursors for J2 mirror J1: assertGridValue before any write, copy of the reference constant on reset"

key-files:
  created:
    - web/src/ui/OutsideView.svelte
    - web/tests/outside-view.test.ts
  modified:
    - web/src/state/scenario.svelte.ts
    - web/src/state/inference.svelte.ts
    - web/src/ui/PokerTable.svelte
    - web/src/ui/PlayableHand.svelte
    - web/src/ui/Inference.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/tests/store.test.ts

key-decisions:
  - "setA1 is a no-op when the action does not change, so re-clicking the selected action keeps the observed A2 and A3"
  - "setA2 and setA3 refuse an illegal move with RangeError (same contract as outsideView), before any write"
  - "observedMoves() reconciles an inconsistent (a1, a2, a3) to defaults inside outside() instead of throwing; only a direct write to scenario.a1 can produce it"
  - "The phase 1 calculator, ProfilePicker and PlayableHand keep NASH_P2: only inferenceNetwork() reads currentP2 (T-02-36)"
  - "out.reason.fold.j2 added as the plan asks, although tree.fold.j2 carries the same text (kept for the plan contract; can be merged later)"

patterns-established:
  - "Page-level SSR test of one subsection renders the component alone, plus one render of Inference for the section id and nav link"
  - "A wrapper element carries data-testid and data-value around Frac (Frac takes no testid)"

requirements-completed: [INF-03, WEB-06]

coverage:
  - id: D1
    description: "Outside view shows P(P2 wins | observed moves) from the engine with the P2 CPD set by six twelfth-grid sliders (Nash default); the P(A2 | C2, A1) column shows P2's CPD entering the calculation"
    requirement: INF-03
    verification:
      - kind: unit
        ref: "web/tests/outside-view.test.ts#affiche la probabilite que J2 gagne du moteur (outside.json)"
        status: pass
      - kind: unit
        ref: "web/tests/outside-view.test.ts#rend une ligne par couple de cartes differentes, avec la CPD de J2 et la masse brute"
        status: pass
    human_judgment: false
  - id: D2
    description: "Result is independent of the calculator's P2 card (identical render for V, D, R) and out.note.c2 says so"
    requirement: INF-03
    verification:
      - kind: unit
        ref: "web/tests/outside-view.test.ts#le rendu est identique pour les trois cartes de J2 du calculateur, et out.note.c2 est present"
        status: pass
      - kind: unit
        ref: "web/tests/store.test.ts#outside() est identique pour les trois cartes de J2 du calculateur"
        status: pass
    human_judgment: false
  - id: D3
    description: "Impossible observed path (Z = 0) shows ImpossibleBlock, never NaN or a substituted value, with sliders and tokens still enabled"
    requirement: INF-03
    verification:
      - kind: unit
        ref: "web/tests/outside-view.test.ts#remplace le resultat et le detail par ImpossibleBlock, sans NaN, curseurs et jetons actifs"
        status: pass
    human_judgment: false
  - id: D4
    description: "Raw masses carry the non-normalised badge, and the displayed quotient (winning mass / Z) equals out-win exactly"
    requirement: INF-03
    verification:
      - kind: unit
        ref: "web/tests/outside-view.test.ts#le pied donne masses brutes et quotient egal a out-win"
        status: pass
    human_judgment: false
  - id: D5
    description: "Changing J1's action resets A2 to the first legal move and A3 to not-yet-played; setP2Cursor refuses off-grid values before writing; resetP2Nash restores Nash without touching the reference constant"
    requirement: INF-03
    verification:
      - kind: unit
        ref: "web/tests/store.test.ts#strategie de J2 et coups observes (INF-03)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Changing P2's strategy resets both animations (situation keys include scenario.p2); the whole inference chain derives from currentP2; the phase 1 calculator keeps NASH_P2"
    requirement: WEB-06
    verification:
      - kind: unit
        ref: "web/tests/store.test.ts#tout le module suit la CPD de J2 choisie (INF-03, WEB-06)"
        status: pass
    human_judgment: false
  - id: D7
    description: "Visual layout of the subsection (token and slider grid, 44 px targets, result block, scrolling table at 390 px) and the live reset of the animations on a P2 change"
    requirement: WEB-06
    verification: []
    human_judgment: true
    rationale: "Playwright cannot run in this container (libnspr4 missing) and the e2e for #inf-exterieur belong to plan 02-18; layout and the live animation reset are only checked in CI or by eye"

duration: 24min
completed: 2026-12-09
status: complete
---

# Phase 2 Plan 17: Outside view and P2 strategy Summary

**Outside view subsection: P(P2 wins | observed moves) from the exact engine, with P2's CPD set by six twelfth-grid sliders and the whole inference chain moved onto `currentP2()`**

## Performance

- **Duration:** 24 min
- **Started:** 2026-12-09T13:20:00Z
- **Completed:** 2026-12-09T13:44:00Z
- **Tasks:** 2
- **Files modified:** 10 (2 created, 8 modified)

## Accomplishments

- The store now holds P2's strategy (`scenario.p2`, six cursors on the 1/12 grid, Nash by default) and the observed moves (`a2`, `a3`), with `setA1/2/3`, `setP2Cursor` (grid-checked before writing), `resetP2Nash` and `currentP2`.
- `inferenceNetwork()` is `kuhnNetwork(RationalField, currentP1(), currentP2())`; both situation keys include `scenario.p2`, so changing P2's strategy resets the elimination and clique animations. The phase 1 calculator, `ProfilePicker` and `PlayableHand` still use `NASH_P2`, and a store test proves the calculator's rendered Bayes table does not move when a P2 slider moves.
- `OutsideView.svelte` shows the observed-move tokens, the six P2 sliders with Nash reset, the result in display size, and the detail table (P(C1, C2), P(A1 | C1), P(A2 | C2, A1) with its "P2's CPD" sub-line, P(A3 | ...) when legal, raw mass with the non-normalised badge, winner with reason). A3 unobserved expands to two branches. The footer shows the raw sums and the quotient, identical to `out-win`.
- Z = 0 renders the shared `ImpossibleBlock` in place of result and detail; sliders and tokens stay enabled; no NaN.
- `#inf-exterieur` is added after `#inf-freq` with its nav link; 27 i18n keys (fr and en) added.

## Task Commits

1. **Task 1: P2 strategy and observed moves in the store, module on currentP2**
   - RED `c47080c` (test), GREEN `08636a6` (feat)
2. **Task 2: OutsideView in `#inf-exterieur`, tested in SSR**
   - RED `43ecaff` (test; includes the i18n catalogue and an empty component stub so the tests fail on their assertions), GREEN `ca12b6d` (feat)
   - REFACTOR `62049a9` (test ids spelled literally so the plan's `p2-call-` acceptance grep matches; no behaviour change)

**Plan metadata:** the SUMMARY commit that follows this file (`docs(02-17)`).

## TDD Gate Compliance

- RED 1: `web/tests/store.test.ts` (13 new or extended tests). Target `strategie de J2 et coups observes (INF-03) > setA1 remet a2 au premier coup legal et a3 a null` failed with `TypeError: setA1 is not a function`. The classifier returned `RED_EVIDENCE_OK` (tap-flat, run filtered with `-t "strategie de J2"` because an unfiltered report is rejected as malformed TAP when a multi-line diff message is present). Semantic assessment: the target ran and failed because the planned exports did not exist yet, not because of a syntax, load or fixture fault.
- RED 2: `web/tests/outside-view.test.ts` (11 tests) against an empty component stub. Target `affiche la probabilite que J2 gagne du moteur (outside.json)` failed on the missing `out-win` markup. Classifier: `RED_EVIDENCE_OK`. Semantic assessment: the target executed and failed for the intended reason (planned markup absent).
- GREEN commits follow each RED commit. One REFACTOR commit. Evidence records live in the ignored `.gsd/tdd-evidence/02-17/`.

## Files Created/Modified

- `web/src/state/scenario.svelte.ts` - `p2`, `a2`, `a3`, `setA1`, `setA2`, `setA3`, `setP2Cursor`, `resetP2Nash`, `currentP2`
- `web/src/state/inference.svelte.ts` - `inferenceNetwork` on `currentP2`, `p2` in the situation key, `observedMoves()`, `outside()`
- `web/src/ui/OutsideView.svelte` - the subsection component
- `web/src/ui/Inference.svelte` - `#inf-exterieur` section and nav link
- `web/src/ui/PokerTable.svelte`, `web/src/ui/PlayableHand.svelte` - `setA1` instead of a direct assignment
- `web/src/i18n/fr.ts`, `web/src/i18n/en.ts` - `inf.nav.outside`, `out.*`, `out.reason.fold.j2`
- `web/tests/store.test.ts` - extended defaults, P2 and moves tests, key-change and calculator-unchanged tests
- `web/tests/outside-view.test.ts` - SSR tests

## Decisions Made

See `key-decisions`. In short: `setA1` is idempotent, `setA2`/`setA3` validate legality, `outside()` reconciles inconsistent moves, and only `inferenceNetwork()` reads `currentP2` so the phase 1 calculator is unchanged (T-02-36).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Reconcile observed moves before calling the engine**
- **Found during:** Task 2 (adding `OutsideView` to `Inference`)
- **Issue:** Several existing tests (`inference-section`, `freq`, `order`) write `scenario.a1 = 'check'` directly, leaving `a2 = 'suit'`, which is illegal after check. `outsideView` throws `RangeError` on that, so every SSR render of `Inference` would have failed once the section existed.
- **Fix:** `observedMoves()` in `inference.svelte.ts` maps an illegal `(a1, a2, a3)` to the first legal move and A3 null; `outside()` and the component use it. `setA1/2/3` can never produce the inconsistent state, so the normal path is unchanged.
- **Files modified:** `web/src/state/inference.svelte.ts`, `web/src/ui/OutsideView.svelte`
- **Verification:** full suite (39 files, 1309 tests) passes without editing those tests; a dedicated test covers the direct-write case.
- **Committed in:** `ca12b6d`

**2. [Rule 2 - Missing critical] Legality checks in `setA2` and `setA3`**
- **Found during:** Task 1
- **Issue:** the plan's contract did not say what happens on an illegal move; accepting it would put the store in a state the engine rejects.
- **Fix:** both throw `RangeError` before writing, as `outsideView` does.
- **Files modified:** `web/src/state/scenario.svelte.ts`
- **Committed in:** `08636a6`

**3. [Rule 1 - Bug] `setA1` idempotent**
- **Found during:** Task 1
- **Issue:** a literal "always reset" would drop the learner's chosen A2 and A3 when they click the already-selected J1 action (or when `PlayableHand.analyse` re-applies the same action).
- **Fix:** `setA1` returns early when the action does not change.
- **Committed in:** `08636a6`

**Other notes**
- `out.reason.fold.j2` was added as the plan requires, but `tree.fold.j2` already exists with the same text in both languages. The duplicate is harmless and can be merged later.
- The new test ids are spelled `p2-call-${card}` / `p2-bet-${card}` literally (refactor commit) so the plan's acceptance grep matches.

---

**Total deviations:** 3 auto-fixed (1 blocking, 1 missing critical, 1 bug)
**Impact on plan:** all within the plan's files; no scope creep.

## Issues Encountered

- The TDD RED classifier rejects an unfiltered vitest TAP report when an assertion diff spans several lines; the RED evidence was recorded on a `-t`-filtered run instead.
- `npm --prefix web ci` was needed first (no `node_modules` in the worktree).

## Verification Run

- `node web/scripts/audit-lockfile.mjs`: OK
- `python3 -m unittest`: 146 tests OK
- `python3 -m scripts.export_fixtures --check`: fixtures up to date
- `npm --prefix web run check`: 0 errors, 0 warnings
- `npm --prefix web test`: 39 files, 1309 tests passed
- `npm --prefix web run build` and `check:dist`: OK
- `npm --prefix web run e2e:list`: 236 tests listed (Playwright cannot run here; e2e for `#inf-exterieur` come with 02-18)
- All task acceptance greps pass (`currentP2`, `setP2Cursor`, `setA1` in both phase 1 components, `NASH_P2_CURSORS` in the store test, `out-win`, `p2-call-`, `id="inf-exterieur"`, `'out.impossible'`, `out-impossible`).

## Known Stubs

None.

## Threat Flags

None. No new network, auth or file surface; the threat register items T-02-23, T-02-25, T-02-36 and T-02-SC are mitigated as planned (grid check before write, `setA1`-only change to phase 1 components with unchanged calculator output, only `inferenceNetwork()` on `currentP2`, no package added).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Ready for 02-18: the e2e for `#inf-exterieur` (test ids `out-a2-*`, `out-a3-*`, `p2-call-*`, `p2-bet-*`, `out-p2-nash`, `out-win`, `out-table`, `out-row-*`, `out-sum-*`, `out-impossible`) and the real-page closing. The WEB-06 reset ordering for a P2 change is covered by the situation-key unit test; the live reset on the page is for the 02-18 e2e.

## Self-Check: PASSED

- Created files exist: `web/src/ui/OutsideView.svelte`, `web/tests/outside-view.test.ts` (checked on disk).
- Commits exist on this branch: `c47080c`, `08636a6`, `43ecaff`, `ca12b6d`, `62049a9`.

---
*Phase: 02-module-1-inf-rence-visualis-e*
*Completed: 2026-12-09*
