---
phase: 02-module-1-inf-rence-visualis-e
plan: 09
subsystem: inference-outside-view
tags: [outside-view, p-win, p2-cursors, golden-tests, fixtures, exact-rationals, python, typescript, tdd]
status: complete

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: "02-07: export_fixtures pattern with generic invariants, CALCULATOR_PROFILES, UNIFORM_P2; engine presets (Cursors, assertGridValue, CURSOR_DEN)"
provides:
  - "kuhn_bayes/outside.py: OutsideRow, OutsideView, outside_view"
  - "web/tests/fixtures/outside.json: 11 profiles x 6 paths x 3 J2 strategies = 198 cases (rows, win_mass, z, p_win) and prior_nash = 55/108"
  - "web/src/core/kuhn/outside.ts: OutsideRow, OutsideView, outsideView(net, a1, a2, a3)"
  - "web/src/core/kuhn/presets.ts: NASH_P2_CURSORS, toP2Cpd, isNashP2"
  - "golden.outside.test.ts: pWin, z, winning mass and every row compared to the Python reference on 198 cases"
affects: [02-17]

requirements-completed: [INF-03]

actuals:
  tokens: 7000  # chars/4 over the hand-written diff (about 28k chars); the generated outside.json fixture (12.4k lines) is excluded
  tasks: 2
  commits: 4

plan_head_before: 3e725e77ce3efe2ac1b420df267f305b19c75097
plan_head_after: 2f09d9e259a9c86cb34a444c65fa0119ac35688d

tech-stack:
  added: []
  patterns:
    - "P(J2 wins | actions) = winning mass / Z, summed over every pair of different cards; J2's own card is not an input"
    - "p_win is None / null exactly when Z = 0 (D-15), checked before the fixture is written"
    - "A3 None on check-mise means not played yet: both branches are summed; the engine returns two sub-rows per pair"

key-files:
  created:
    - kuhn_bayes/outside.py
    - tests/test_outside.py
    - web/src/core/kuhn/outside.ts
    - web/tests/golden.outside.test.ts
    - web/tests/fixtures/outside.json
  modified:
    - scripts/export_fixtures.py
    - tests/test_fixtures.py
    - web/tests/fixtures.schema.test.ts
    - web/src/core/kuhn/presets.ts
    - web/tests/presets.test.ts

key-decisions:
  - "The \"toujours suit\" J2 of the fixture calls every bet (call = 1 on all cards) and bets one time in two after a check (bet = 1/2); the name only constrains the calls, and mise-couche is the Z = 0 path"
  - "outsideView takes a2 as a string and validates it at run time (RangeError) rather than narrowing the type, so the golden test can feed fixture strings and an illegal path is a tested error, not a compile-time only guarantee"
  - "isNashP2 compares the integer numerators against NASH_P2_CURSORS: both sides sit on the same 1/12 grid, so integer equality is exact rational equality"
  - "A zero-mass row is kept in rows (not filtered), so the learner can see which card pairs the observation rules out"

patterns-established:
  - "Exporter invariants stop the write with SystemExit naming profile / J2 / path: row masses sum to Z, p_win None iff Z = 0, the five complete paths sum to Z = 1, check-mise = sum of its two branches, prior 55/108"

coverage:
  - id: D1
    description: "P(J2 wins | observed actions) in the Python reference for every path, profile and J2 strategy; Nash values 4/7, 0, 5/14, 6/7, 3/5, 1; Z = 0 gives None; illegal paths raise ValueError"
    requirement: INF-03
    verification:
      - kind: unit
        ref: "tests/test_outside.py"
        status: pass
      - kind: unit
        ref: "tests/test_fixtures.py#test_outside_shape_and_impossible_cases"
        status: pass
    human_judgment: false
  - id: D2
    description: "Engine outsideView equals the reference, as exact reduced rationals, on the 198 cases of outside.json (pWin, z, winning mass, every row mass and winner); null pWin on Z = 0; RangeError on illegal paths"
    requirement: INF-03
    verification:
      - kind: unit
        ref: "web/tests/golden.outside.test.ts#a compare les 198 cas"
        status: pass
      - kind: unit
        ref: "web/tests/golden.outside.test.ts#outsideView : structure des lignes et cas limites"
        status: pass
    human_judgment: false
  - id: D3
    description: "J2 cursors on the 1/12 grid: NASH_P2_CURSORS gives exactly NASH_P2; toP2Cpd refuses values off the grid; isNashP2 detects a one-step change"
    requirement: INF-03
    verification:
      - kind: unit
        ref: "web/tests/presets.test.ts#curseurs de J2 au douzieme (INF-03)"
        status: pass
    human_judgment: false

duration: 14min
completed: 2026-12-08
---

# Phase 02 Plan 09: Outside point of view Summary

**P(J2 wins | observed actions) computed in exact fractions by the Python reference and the TS engine, equal on 198 cases (11 profiles x 6 paths x 3 J2 strategies), with a null probability when the path has no mass and Nash presets for J2's six cursors.**

## Performance

- **Duration:** 14 min
- **Started:** 2026-12-08T22:08:00Z
- **Completed:** 2026-12-08T22:22:39Z
- **Tasks:** 2 (each a RED then GREEN cycle)
- **Files modified:** 10 (5 created, 5 modified)

## Accomplishments

- `outside_view` / `outsideView` weight every pair of different cards by the four CPD factors read from J1 and J2, then divide the winning mass by Z. At Nash (alpha = 1/6) the six paths give 4/7, 0, 5/14, 6/7, 3/5 and 1; the winning masses of the five complete paths sum to 55/108.
- Z = 0 gives `None` / `null`, never 0, 1/2 or NaN. With a J2 that always calls, mise-couche is the impossible path; the exporter refuses to write a fixture where `p_win` is null and Z is not zero, or the reverse.
- The CPD of J2 enters the result (a uniform J2 changes p_win on several paths), and the function never receives J2's card.
- `outside.json` is a new byte-checked fixture; the engine matches it as exact strings on all 198 cases, including row masses and winners.
- `NASH_P2_CURSORS`, `toP2Cpd` and `isNashP2` give J2's six sliders their Nash preset on the 1/12 grid, validated by `assertGridValue`.

## Task Commits

1. **Task 1: Python reference and outside.json** - `11ec77b` (test, RED), `6a11a23` (feat, GREEN)
2. **Task 2: engine outsideView and J2 presets** - `489da0c` (test, RED), `2f09d9e` (feat, GREEN)

**Plan metadata:** committed with this SUMMARY (docs).

## Files Created/Modified

- `kuhn_bayes/outside.py` - `OutsideRow`, `OutsideView`, `outside_view`; path checked against `TREE`
- `tests/test_outside.py` - 14 unit tests (Nash values, sums, 55/108, Z = 0, J2 enters, signature, illegal paths)
- `scripts/export_fixtures.py` - `build_outside` with invariants, `ALWAYS_CALLS_P2`, `OUTSIDE_P2`, registered in `BUILDERS`
- `web/tests/fixtures/outside.json` - generated fixture, 198 cases
- `tests/test_fixtures.py`, `web/tests/fixtures.schema.test.ts` - `outside.json` registered, shape test added
- `web/src/core/kuhn/outside.ts` - `outsideView`, `OutsideRow`, `OutsideView`
- `web/src/core/kuhn/presets.ts` - `NASH_P2_CURSORS`, `toP2Cpd`, `isNashP2`
- `web/tests/golden.outside.test.ts`, `web/tests/presets.test.ts` - golden comparison and preset tests

## TDD Gate Compliance

Two cycles, RED then GREEN, no REFACTOR commit (nothing to clean up).

- **RED 1 (`11ec77b`):** `tests/test_outside.py` against a stub `outside_view` returning an empty view. Classifier verdict `RED_EVIDENCE_OK` (unittest format): target `test_probability_of_winning_at_nash` failed on its assertion (`p_win` None instead of 4/7); 10 of 14 tests failed on assertions, none on load or import. Semantic assessment: the target ran and failed for the intended reason.
- **GREEN 1 (`6a11a23`):** `outside_view` implemented, 14 of 14 pass, fixture exported, full Python suite (146 tests) green.
- **RED 2 (`489da0c`):** golden and preset tests against stubs. Classifier verdict `RED_EVIDENCE_OK` (TAP format, run restricted with `-t "valeurs a Nash"`): target failed on its assertion (`pWin` undefined instead of '4/7'). The unrestricted run (211 failures) was refused as `invalid_record` because Vitest's TAP reporter writes multi-line `toEqual` diffs inside the YAML message, which the parser reads as non-TAP data; the restricted run has only single-line messages. Semantic assessment: the target ran and failed on the planned assertion, not on a load or import fault.
- **GREEN 2 (`2f09d9e`):** `outsideView` and the J2 presets implemented, 233 of 233 pass on the three target files.

## Decisions Made

See `key-decisions` above. None changes the plan's contracts.

## Deviations from Plan

None - plan executed exactly as written.

The "toujours suit" strategy was underspecified for the bet CPD (the plan fixes only `call = 1 partout`); `bet = 1/2` was chosen and recorded as a decision, not a deviation, because the plan's behavior bullets only constrain the calls.

**Total deviations:** 0
**Impact on plan:** none.

## Issues Encountered

- The first RED run of Task 2 was rejected by the RED-evidence classifier (see TDD Gate Compliance). Resolved by running the named target alone; no code change.
- A shell command mixing `git` and a `sed -i` was refused by the worktree guard as too complex; it was split into separate calls and edits made with the Edit tool. No effect on the result.

## User Setup Required

None - no external service configuration required.

## Verification

- `node web/scripts/audit-lockfile.mjs`: OK
- `python3 -m unittest`: 146 tests OK
- `python3 -m scripts.export_fixtures --check`: fixtures a jour
- `npm --prefix web run check`: 0 errors, 0 warnings
- `npm --prefix web test`: 28 files, 966 tests passed (includes `purity.test.ts` on `outside.ts`)
- `npm --prefix web run build` and `check:dist`: OK

## Known Stubs

None. The RED-phase stubs of `outside_view`, `outsideView` and the J2 presets were replaced in the GREEN commits.

## Threat Flags

None. No new network endpoint, auth path or file access; `outside.json` stays under `web/tests/` and is not copied to `dist` (`check:dist` passes). No package added.

## Next Phase Readiness

Plan 02-17 can wire `outsideView` and the J2 cursors (`NASH_P2_CURSORS`, `toP2Cpd`, `isNashP2`) to the store and render the `#inf-exterieur` sub-section. The display of the impossible case (`pWin` null) is that plan's responsibility.

## Self-Check: PASSED

- Files exist: `kuhn_bayes/outside.py`, `tests/test_outside.py`, `web/src/core/kuhn/outside.ts`, `web/tests/golden.outside.test.ts`, `web/tests/fixtures/outside.json`.
- Commits `11ec77b`, `6a11a23`, `489da0c`, `2f09d9e` are ancestors of HEAD (`git rev-list --count` from the plan base = 4).
- All `<acceptance_criteria>` greps of both tasks return at least 1; the full Python suite exits 0.

---
*Phase: 02-module-1-inf-rence-visualis-e*
*Completed: 2026-12-08*
