---
phase: 02-module-1-inf-rence-visualis-e
plan: 03
subsystem: inference-reference
tags: [variable-elimination, mini-factor, golden-tests, fixtures, exact-rationals, python, typescript]

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: "02-01: evidence_masses, eliminationTrace (TraceFactor ids f_X|e, pi_k, tau_k), elimination.json situations"
provides:
  - "kuhn_bayes/model.py: slot_probability, public wrapper of _slot"
  - "kuhn_bayes/inference.py: NO_ACTION, DOMAINS, VARIABLES, SCOPES, MiniFactor, cpd_factors, elimination_tables"
  - "web/tests/fixtures/elimination.json: p2_uniforme and six detailed cases (evidence, products, sums, both orders)"
  - "golden test: 96 tables of the TS trace compared cell by cell, as exact strings, to the independent reference"
affects: [02-05, 02-12]

requirements-completed: [INF-04]

actuals:
  tokens: 11000
  tasks: 2
  commits: 4

plan_head_before: 05ba1cfc89486d91fcd0757d0a2bcd938ec8aed5
plan_head_after: 6a339ffd41c378fc3c69418af0fc1f600c8c4c6f

tech-stack:
  added: []
  patterns:
    - "Independent reference: dictionary mini-factor whose CPDs are read off TREE, never off outcomes() or TS code"
    - "Export cross-checks the reference against the enumeration (masses and Z, both orders) before writing; SystemExit names the case"
    - "Golden test counts the tables it compares and derives the expected total from the fixture"

key-files:
  created: []
  modified:
    - kuhn_bayes/model.py
    - kuhn_bayes/inference.py
    - tests/test_inference.py
    - tests/test_fixtures.py
    - scripts/export_fixtures.py
    - web/tests/fixtures/elimination.json
    - web/tests/golden.elimination.test.ts

key-decisions:
  - "DOMAINS and CPDs are derived from TREE: action domains by depth of the tree, A3 gets NO_ACTION; the only hand-written structure is SCOPES, the network structure shared in spirit with PARENTS on the TS side"
  - "cpd_factors refuses a cell outside [0, 1] as well as a slice that does not sum to 1: with q outside [0, 1], q and 1 - q still sum to 1, so the sum check alone would not catch it"
  - "The evidence tables of a case are exported once (identical for both orders, checked by the export), orders carry steps, z and masses"
  - "JSON keys are sorted by the exporter, so tests compare the set of evidence ids, while cells keep their row-major order inside each table"

patterns-established:
  - "A reference that must not share code with the engine is tested by patching the enumeration to raise (mock.patch on both the importing module and the defining module)"

coverage:
  - id: D1
    description: "Every table opened during elimination (evidence factors, products pi_k, results tau_k) equals the independent reference cell by cell, six cases, both orders"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/golden.elimination.test.ts#a compare toutes les tables attendues"
        status: pass
      - kind: unit
        ref: "tests/test_inference.py#test_order_a2_then_a3"
        status: pass
      - kind: unit
        ref: "tests/test_inference.py#test_order_a3_then_a2"
        status: pass
    human_judgment: false
  - id: D2
    description: "The reference is independent of the engine and of outcomes(), and its masses and Z equal the enumeration"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "tests/test_inference.py#test_the_reference_does_not_enumerate_outcomes"
        status: pass
      - kind: unit
        ref: "tests/test_inference.py#test_masses_and_z_equal_the_enumeration_on_every_situation"
        status: pass
      - kind: unit
        ref: "tests/test_fixtures.py#test_elimination_export_stops_when_the_reference_disagrees_with_the_enumeration"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every CPD slice of the reference sums to 1 (NO_ACTION included) and out-of-range strategies are refused before any export"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "tests/test_inference.py#test_every_cpd_slice_sums_to_one"
        status: pass
      - kind: unit
        ref: "tests/test_inference.py#test_a_strategy_outside_zero_one_is_refused"
        status: pass
    human_judgment: false

duration: 20min
completed: 2026-12-08
status: complete
---

# Phase 2 Plan 03: Independent mini-factor reference and per-table golden test Summary

**Every table the learner can open during variable elimination (factors after evidence, products, sums) is now proved exact against a dictionary mini-factor built from the game tree, for six situations and both orders, 96 tables compared as exact strings.**

## Performance

- **Duration:** about 20 min
- **Tasks:** 2 (both TDD)
- **Files:** 7 modified, none created
- **Commits:** 4 (RED and GREEN for each task)

## Accomplishments

- `slot_probability` in `kuhn_bayes/model.py`: public wrapper of `_slot`, one parameter read by the acting player's card.
- `kuhn_bayes/inference.py`: `MiniFactor` (build, reduce, sum_out, times, total, size, canonical), `DOMAINS` derived from `TREE`, `cpd_factors` (CPDs read off the tree, each slice and cell checked), `elimination_tables` (same steps and ids as the TS trace, both orders).
- `elimination.json` gains `p2_uniforme` and six `cases`: `nash_alpha_1_6` (D, mise) and (R, check), `libre_mise_impossible` (R, mise), `nash_alpha_1_6` with a uniform J2 (D, mise), `collant` (V, check), `bluffeur` (D, mise). The export stops with a `SystemExit` naming the case if masses or Z differ from `evidence_masses`.
- Golden test: 96 tables compared (6 cases x 2 orders x (5 evidence + 3 step tables)); the expected total is computed from the fixture and must be at least 60.

## Task Commits

1. **Task 1 RED:** `dfb6ece` (test) - failing tests for the mini-factor reference
2. **Task 1 GREEN:** `a2a54ec` (feat) - `slot_probability`, `MiniFactor`, `cpd_factors`, `elimination_tables`
3. **Task 2 RED:** `dc8c377` (test) - failing golden comparison of every table (no `cases` in the fixture)
4. **Task 2 GREEN:** `6a339ff` (feat) - detailed cases in the fixture, export invariants, fixture tests

## TDD Gate Compliance

- **RED (task 1):** the 16 new tests of `tests/test_inference.py` ran and errored inside their own bodies with `AttributeError: module 'kuhn_bayes.inference' has no attribute 'cpd_factors'` (or `MiniFactor`): the target tests executed and failed because the feature did not exist (modules import cleanly, no load failure). Semantic assessment: valid RED. The `gsd_run check tdd-red-evidence` classifier was not run (`workflow.tdd_mode` is not enabled in `.planning/config.json`).
- **RED (task 2):** `golden.elimination.test.ts` ran, 134 pre-existing tests passed and the 2 new aggregate tests failed on `expect(cases).toHaveLength(6)` and `expected 0 to be greater than or equal to 60` (fixture without `cases`). Valid RED.
- **GREEN:** both tasks, after the fixes listed below. REFACTOR: none needed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Zero-mass test asserted the wrong table**
- **Found during:** Task 1 GREEN
- **Issue:** the RED test expected the last `tau` of an impossible observation to be zeros. The zero comes from the evidence table `f_A1|e` (J1 never bets V or D), while every `tau` still sums its CPD to 1.
- **Fix:** the test now asserts z = 0, zero masses, `f_A1|e` = [0, 0, 1/4] and the last `tau` = [1, 1, 1].
- **Files modified:** tests/test_inference.py
- **Commit:** a2a54ec

**2. [Rule 1 - Bug] Golden test assumed JSON key order and the wrong table total**
- **Found during:** Task 2 GREEN
- **Issue:** the exporter sorts JSON keys, so `Object.keys(evidence)` is not in the engine's order; and the expected total counted the evidence tables once per case while the test compares them once per order (66 expected, 96 compared).
- **Fix:** compare the sorted set of evidence ids (cells keep their order); count the evidence tables per order, 96 in total, still derived from the fixture.
- **Files modified:** web/tests/golden.elimination.test.ts, tests/test_fixtures.py
- **Commit:** 6a339ff

**3. [Rule 2 - Missing critical] Out-of-range check on CPD cells**
- **Found during:** Task 1 design
- **Issue:** the plan asks `cpd_factors` to refuse "a strategy outside [0, 1]" through the slice-sum check, but q and 1 - q always sum to 1, so a sum check alone accepts q = 3/2.
- **Fix:** `_check_cpd` also refuses any cell outside [0, 1], with a `ValueError` naming the CPD and the cell.
- **Files modified:** kuhn_bayes/inference.py
- **Commit:** a2a54ec

**Total deviations:** 3 auto-fixed (2 bugs in my own tests, 1 missing validation). **Impact:** none on the plan's contract; the behaviors of the `<behavior>` blocks all hold.

### Process note

Two extra Python tests of `tests/test_fixtures.py` (shape of the cases, export stops before writing when the reference disagrees) were written together with the GREEN code of task 2, not before it: they test the export function that the golden RED did not exercise.

## Verification

- `node web/scripts/audit-lockfile.mjs`: OK
- `python3 -m unittest`: 98 tests OK
- `python3 -m scripts.export_fixtures --check`: fixtures a jour
- `npm --prefix web run check`: 0 errors, 0 warnings
- `npm --prefix web test`: 17 files, 475 tests pass
- `npm --prefix web run build` and `check:dist`: OK
- Playwright not run (no e2e spec added; Chromium unavailable in the container).

Acceptance criteria: `def slot_probability` 1, `def elimination_tables` 1, `class MiniFactor` 1, `mock.patch` 1 in tests/test_inference.py, `"cases"` in elimination.json 1, `elimination_tables` in export_fixtures.py 2, `p2_uniforme` in the golden test 2, and the independence test shows as passed.

## Known Stubs

None.

## Threat Flags

None. `elimination.json` stays under `web/tests/`, `check-dist` passes, no package was added (`npm ci` from the approved lockfile only, Python stdlib only). T-02-09 mitigated: mini-factor from `TREE`, no `outcomes()` (mock test), cross-check against `evidence_masses` before any write, CPD slices checked.

## Issues Encountered

None.

## Next Phase Readiness

Plan 02-05 can add `cases[].cliques` to the same cases; plan 02-12 can read tables whose cell order (canonical variables, row-major, last variable fastest) is proved identical on both sides.

## Self-Check: PASSED

- Modified files exist: kuhn_bayes/model.py, kuhn_bayes/inference.py, tests/test_inference.py, tests/test_fixtures.py, scripts/export_fixtures.py, web/tests/fixtures/elimination.json, web/tests/golden.elimination.test.ts.
- Commits dfb6ece, a2a54ec, dc8c377, 6a339ff are ancestors of HEAD.
- All acceptance criteria of both tasks re-run and pass.
