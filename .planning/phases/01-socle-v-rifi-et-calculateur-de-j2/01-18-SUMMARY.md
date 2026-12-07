---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 18
subsystem: web-core-state
tags: [typescript, svelte5-runes, vitest, rational, j1-profiles]

requires:
  - phase: 01-socle-v-rifi-et-calculateur-de-j2
    provides: "nashP1, P1Cpd, Rational (01-02); scenario store (01-05); calculator.json fixture (01-16)"
provides:
  - "presets.ts: ProfileName, Cursors, CURSOR_DEN, ALPHA_MAX_K, PRESETS, nashCursors, toP1Cpd (plus assertGridValue)"
  - "scenario store: profile, cursors, selectProfile, setAlpha, setCursor, currentP1"
affects: [01-08, 01-10, 01-11]

actuals:
  tokens: 6000
  tasks: 2
  commits: 4
plan_head_before: 9bf94444da36424f6ef6c301f0ee028ee48b414f
plan_head_after: 04f83f7597abfec517b0905adc19bac86d8ac161

tech-stack:
  added: []
  patterns:
    - "Integer cursors over 12, CPD built by Rational.of(k, 12), never a float"
    - "Off-grid value throws RangeError before any write (validate then mutate)"
    - "PRESETS copied on selection so a $state proxy never writes through to the reference table"

key-files:
  created:
    - web/src/core/kuhn/presets.ts
    - web/tests/presets.test.ts
  modified:
    - web/src/state/scenario.svelte.ts
    - web/tests/store.test.ts

key-decisions:
  - "assertGridValue is exported from presets.ts so the store and the core share one validator (extra export beyond the plan's contract list)"
  - "selectProfile copies PRESETS[name] (copyCursors) instead of assigning it, because assigning to $state wraps the object in a proxy that would mutate PRESETS on setCursor"
  - "toP1Cpd also validates its input, so a Cursors object built outside the store cannot yield a CPD off the grid"

patterns-established:
  - "D-09 in the store: Nash tracks alphaK, caricature profiles copy PRESETS, Libre freezes the cursors"

requirements-completed: [INF-01, WEB-02]

coverage:
  - id: D1
    description: "The four caricature profiles equal PROFILES of the Python reference (calculator.json) in exact fractions, and Nash on the alpha grid equals nashP1"
    requirement: INF-01
    verification:
      - kind: unit
        ref: "web/tests/presets.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Six integer cursors 0..12, profile selection positions them, touching one switches to Libre, Nash to Libre moves nothing"
    requirement: INF-01
    verification:
      - kind: unit
        ref: "web/tests/store.test.ts#profil et curseurs (D-09)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Off-grid cursor or alpha raises RangeError and modifies nothing"
    requirement: INF-01
    verification:
      - kind: unit
        ref: "web/tests/store.test.ts#setAlpha refuse / setCursor refuse; web/tests/presets.test.ts#nashCursors refuse"
        status: pass
    human_judgment: false
  - id: D4
    description: "Switching the language modifies no field of the extended scenario"
    requirement: WEB-02
    verification:
      - kind: unit
        ref: "web/tests/store.test.ts#le scenario etendu resiste a la bascule de langue"
        status: pass
    human_judgment: false

duration: 6min
completed: 2026-12-07
status: complete
---

# Phase 1 Plan 18: Profils exacts de J1 et curseurs du store Summary

**J1 profiles as integer cursors over 12 (four caricatures equal to the Python PROFILES, Nash family by alpha = k/12) with the D-09 cursor rules in the scenario store, all CPD values built by Rational.of(k, 12) and off-grid input rejected with RangeError.**

## Performance

- **Duration:** about 6 min
- **Tasks:** 2 (both TDD)
- **Files modified:** 4 (2 created, 2 modified)

## Accomplishments
- `presets.ts`: `PRESETS` (bluffeur, passif, trop_prudent, collant) = Python PROFILES times 12, `nashCursors(k)`, `toP1Cpd`; compared in strings with `calculator.json` (no profile value copied into the test).
- Scenario store extended with `profile` (default `nash`) and `cursors` (default `nashCursors(2)`), plus `selectProfile`, `setAlpha`, `setCursor`, `currentP1`, following D-09; `alphaK`, `display`, `c2`, `a1` untouched; no import of the locale store.
- Tests: 17 for presets and purity, store.test.ts extended to 13 cases; full suite 197 passed; `npm --prefix web run check` 0 errors.

## Task Commits

1. **Task 1: exact profiles on the 1/12 grid** - `0011f6e` (test, RED), `a3fc591` (feat, GREEN)
2. **Task 2: profile and cursors in the scenario store** - `1fe9a37` (test, RED), `04f83f7` (feat, GREEN)

**Plan metadata:** committed with this SUMMARY (docs: complete plan).

## TDD Gate Compliance

- Task 1 RED (`0011f6e`): 9 of 9 tests executed and failed on their assertions (values -1, "non implemente", missing RangeError) against a signature-only skeleton of `presets.ts` committed with the tests, so the failure is not an import error. Semantic assessment: the failures are the planned ones (wrong profile values, no validation). The `gsd_run check tdd-red-evidence` classifier was not run (no evidence record produced).
- Task 2 RED (`1fe9a37`): 12 of 13 tests failed. The new store functions did not exist, so most failures are `TypeError: ... is not a function` rather than value assertions; the defaults test fails on the missing `profile`/`cursors` fields. The one passing test is the pre-existing language-independence case. Semantic assessment: failures are caused by the missing behaviour, which is the intent; they are not fixture or syntax faults.
- GREEN commits follow each RED. No REFACTOR commit.

## Files Created/Modified
- `web/src/core/kuhn/presets.ts` - pure core: types, grid constants, PRESETS, nashCursors, toP1Cpd, assertGridValue
- `web/tests/presets.test.ts` - equality of TS profiles with calculator.json and with nashP1
- `web/src/state/scenario.svelte.ts` - profile, cursors, selectProfile, setAlpha, setCursor, currentP1
- `web/tests/store.test.ts` - defaults, D-09 rules, RangeError, locale independence of the extended scenario

## Decisions Made
See key-decisions in the frontmatter. No change to the contracts consumed by 01-08, 01-10, 01-11; one additive export (`assertGridValue`).

## Deviations from Plan

None - plan executed exactly as written (the `assertGridValue` export and the PRESETS copy are implementation details within the planned behaviour, noted under decisions).

## Issues Encountered
- The shared `.git/worktrees` ledger for plan commit counts could not be written in the sandbox; the commit count was measured against the base SHA instead (4 production commits, `git rev-list --count 9bf9444..04f83f7`).

## Known Stubs

None.

## Threat Flags

None. T-01-20 and T-01-21 are mitigated (bounded integers validated, exact Rational, profiles compared to the Python-derived fixture); no package was installed beyond `npm --prefix web ci`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness
Plan 01-08 can wire the profile selector and cursors on `selectProfile`, `setAlpha`, `setCursor` and `currentP1` without further store changes.

## Self-Check: PASSED

- Files exist: `web/src/core/kuhn/presets.ts`, `web/tests/presets.test.ts`, `web/src/state/scenario.svelte.ts`, `web/tests/store.test.ts`.
- Commits `0011f6e`, `a3fc591`, `1fe9a37`, `04f83f7` are ancestors of HEAD.
- Acceptance criteria and `<verification>` (`npm --prefix web test -- presets store purity`, `npm --prefix web run check`) pass; full suite 197 passed.

---
*Phase: 01-socle-v-rifi-et-calculateur-de-j2*
*Completed: 2026-12-07*
