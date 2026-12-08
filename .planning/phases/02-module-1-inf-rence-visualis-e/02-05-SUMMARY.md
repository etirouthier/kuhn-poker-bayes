---
phase: 02-module-1-inf-rence-visualis-e
plan: 05
subsystem: inference-clique-tree
tags: [clique-tree, shafer-shenoy, message-passing, mini-factor, golden-tests, fixtures, exact-rationals, python, typescript]

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: "02-03: MiniFactor, cpd_factors, elimination_tables, elimination.json cases; 02-01: eliminationTrace, TraceFactor"
provides:
  - "kuhn_bayes/inference.py: clique_tables (Psi, mu, beta, separator marginals, masses, z by mini-factor)"
  - "web/tests/fixtures/elimination.json: cases[].cliques (psi_1, psi_2, mu_1_2, mu_2_1, beta_1, beta_2)"
  - "web/src/core/bn/trace.ts: ShelfTrace, CtStepKind, CtStep, CtTrace"
  - "web/src/core/kuhn/cliques.ts: CLIQUES, CliqueTree, assertJunctionTree, cliqueTrace"
  - "golden test: 36 clique tables compared as exact strings to the Python reference; 66 situations match the elimination"
affects: [02-11, 02-12, 02-14, 02-15]

requirements-completed: [INF-06]

actuals:
  tokens: 21000
  tasks: 2
  commits: 4

plan_head_before: b37eb9f43a26e459892392ee6ba5e36b028a9de9
plan_head_after: 5a8ece0914a156415e49c8fb1100caa9c1b321df

tech-stack:
  added: []
  patterns:
    - "Shafer-Shenoy passing: a message comes from its sender's potential alone, a belief is potential times incoming message, no division outside normalize()"
    - "Evidence as an indicator factor multiplied into the first clique holding the variable: clique sizes do not shrink"
    - "Calibration is a computed flag (exact cell-by-cell equality of the two separator marginals), set at the absorption that reaches it"
    - "A wrong junction tree raises with the faulty family named, instead of producing wrong tables in silence"

key-files:
  created:
    - web/src/core/kuhn/cliques.ts
    - web/tests/cliques.test.ts
    - web/tests/golden.cliques.test.ts
  modified:
    - kuhn_bayes/inference.py
    - scripts/export_fixtures.py
    - web/tests/fixtures/elimination.json
    - tests/test_inference.py
    - tests/test_fixtures.py
    - web/src/core/bn/trace.ts

key-decisions:
  - "CLIQUES is a CliqueTree object (cliques plus separator), so assertJunctionTree can check the separator against the intersection of the cliques"
  - "clique_tables returns {tables (six), sep_1, sep_2, z, masses}; the fixture exports only the six tables, the separator marginals are an export invariant"
  - "A step's alive list accumulates through the passing (a message sent does not consume its source), then the read step shows only beta_1 and the masses"
  - "Read step carries drop = the variables of clique 1 summed to reach C1, so the later animation can name them from the trace"

patterns-established:
  - "Export cross-checks the clique tree against the enumeration (masses, Z), the separator marginals and the mass of mu_{1->2} before writing; SystemExit names the case"
  - "Source-level guard test: cliques.ts contains no division operator or .div call, and exactly one normalize() call"

coverage:
  - id: D1
    description: "Every table of the clique tree (Psi_1, Psi_2, mu_{1->2}, mu_{2->1}, beta_1, beta_2) equals the independent Python mini-factor cell by cell, six cases"
    requirement: INF-06
    verification:
      - kind: unit
        ref: "web/tests/golden.cliques.test.ts#a compare 36 tables (6 cas x 6)"
        status: pass
      - kind: unit
        ref: "tests/test_inference.py#test_sizes_and_messages_of_a_queen_facing_a_bet"
        status: pass
    human_judgment: false
  - id: D2
    description: "Masses, Z and posterior of the clique tree equal those of the elimination for the 66 situations; the mass of mu_{1->2} is Z"
    requirement: INF-06
    verification:
      - kind: unit
        ref: "web/tests/cliques.test.ts#cliqueTrace contre l elimination, 66 situations"
        status: pass
      - kind: unit
        ref: "tests/test_inference.py#test_masses_and_z_equal_the_enumeration_and_the_elimination_on_every_situation"
        status: pass
    human_judgment: false
  - id: D3
    description: "Calibration is a computed flag; an impossible observation ends the trace on the impossible step with no posterior and no division"
    requirement: INF-06
    verification:
      - kind: unit
        ref: "web/tests/cliques.test.ts#les croyances s accordent sur le separateur : le drapeau est calcule"
        status: pass
      - kind: unit
        ref: "web/tests/cliques.test.ts#cliqueTrace, observation impossible (R, mise)"
        status: pass
      - kind: unit
        ref: "web/tests/cliques.test.ts#cliques.ts ne divise jamais : la seule division est celle de normalize() (T-02-14)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A wrong junction tree raises an error naming the faulty family, variable or separator"
    requirement: INF-06
    verification:
      - kind: unit
        ref: "web/tests/cliques.test.ts#assertJunctionTree"
        status: pass
    human_judgment: false

duration: 25min
completed: 2026-12-08
status: complete
---

# Phase 2 Plan 05: Clique-tree trace and Python reference Summary

**The engine now computes the Shafer-Shenoy trace of the clique tree {C1,C2,A1,A2} - {C1,A1,A2} - {C1,A1,A2,A3}, with no division and a calibration flag computed from exact equality, and every table of it matches an independent Python mini-factor (36 tables) while the 66 situations recover the elimination's masses and Z.**

## Performance

- **Duration:** about 25 min
- **Tasks:** 2 (both TDD)
- **Files:** 3 created, 6 modified
- **Commits:** 4 (RED and GREEN for each task)

## Accomplishments

- `kuhn_bayes/inference.py` `clique_tables`: Psi_1 is the product of the four CPDs and two indicator factors (evidence multiplies, never reduces), Psi_2 is f_A3, messages are sums of a potential over the variables outside the separator, beliefs are potential times incoming message. Tables are 72, 72, 24, 24, 72, 72 cells; mu_{2->1} is 24 ones; the total of mu_{1->2} is 1/9 for (D, mise) with Nash alpha = 1/6.
- `scripts/export_fixtures.py`: each detailed case gains `cliques`. Before writing, the export checks masses and Z against the enumeration, the two separator marginals against each other, and the mass of mu_{1->2} against Z (`SystemExit` names the case).
- `web/src/core/bn/trace.ts`: `ShelfTrace` (satisfied by both `VeTrace` and `CtTrace`, checked by typing in a test), `CtStepKind`, `CtStep`, `CtTrace`.
- `web/src/core/kuhn/cliques.ts`: `CLIQUES`, `assertJunctionTree`, `cliqueTrace` with seven steps (start, send 1 to 2 dropping C2, absorb into 2, send 2 to 1 dropping A3, absorb into 1, read, normalise or impossible), the shelf of live factors at each step, and `calibrated` set at the absorption that reaches it.
- Golden test: 36 tables compared as exact strings (6 cases x 6), count derived from the fixture and asserted equal to 36.

## Task Commits

1. **Task 1 RED:** `715157d` (test) - failing tests for `clique_tables` and the fixture cliques
2. **Task 1 GREEN:** `52ffeda` (feat) - `clique_tables`, export invariants, regenerated `elimination.json`
3. **Task 2 RED:** `2b552fa` (test) - trace types, throwing skeleton of `cliques.ts`, failing engine and golden tests
4. **Task 2 GREEN:** `5a8ece0` (feat) - `assertJunctionTree`, `cliqueTrace`

## TDD Gate Compliance

- **RED (task 1):** 7 new tests of `tests/test_inference.py` ran and errored inside their bodies with `AttributeError: module 'kuhn_bayes.inference' has no attribute 'clique_tables'`; the 3 new fixture tests errored on `KeyError: 'cliques'` and the missing `clique_tables` in the exporter. The target tests executed and failed because the feature did not exist (no load failure). Semantic assessment: valid RED. The `gsd_run check tdd-red-evidence` classifier was not run (`workflow.tdd_mode` is not enabled).
- **RED (task 2):** a throwing skeleton of `cliques.ts` was committed with the tests so that the tests load. 80 tests failed: `cliqueTrace: not implemented`, `assertJunctionTree: not implemented` and the two counting assertions (`expected +0 to be 36`, `expected +0 to be 66`). A first draft computed the trace at describe time, which made `cliques.test.ts` fail at collection with 0 tests; it was moved into `beforeAll` before the RED commit so the failures are per test. Valid RED.
- **GREEN:** both tasks passed on the first implementation run. REFACTOR: none needed.

## Deviations from Plan

None - plan executed exactly as written.

Two choices inside the plan's freedom, recorded for the next plans: `CLIQUES` carries the separator next to the cliques (the plan's `assertJunctionTree(cliques, parents)` has to test the separator against the intersection, so it needs it), and the read step's `drop` lists the variables of clique 1 summed to reach C1 (the plan left it unspecified).

## Verification

- `node web/scripts/audit-lockfile.mjs`: OK
- `python3 -m unittest`: 108 tests OK
- `python3 -m scripts.export_fixtures --check`: fixtures a jour
- `npm --prefix web run check`: 0 errors, 0 warnings
- `npm --prefix web test`: 21 files, 592 tests pass (includes `cliques`, `golden.cliques`, `golden.elimination`, `purity`)
- `npm --prefix web run build` and `check:dist`: OK
- `npm --prefix web run e2e:list`: 128 tests in 8 files listed. Playwright not run (Chromium unavailable in the container; no e2e spec added).

Acceptance criteria: `def clique_tables` 1, `"cliques"` in elimination.json 6, `clique_tables` in export_fixtures.py 2, `export function cliqueTrace` 1, `export function assertJunctionTree` 1, `ShelfTrace` in trace.ts 1, `calibrated` in cliques.test.ts 5, `golden.cliques` passes with 36 tables compared, full `python3 -m unittest` exits 0.

## Known Stubs

None.

## Threat Flags

None. T-02-14 mitigated (no division outside `normalize()`, source-level test; 36 tables compared to `clique_tables`; mass of mu_{1->2} equals Z on 66 situations). T-02-16 mitigated (`assertJunctionTree` raises naming the family, variable or separator; tested on three wrong trees). T-02-SC: no package added (`npm ci` from the approved lockfile, Python stdlib only, `audit-lockfile.mjs` OK).

## Issues Encountered

None.

## Next Phase Readiness

Plan 02-14 can read `CtTrace` as it is: step kinds, `from`/`to`/`drop`, the shelf (`alive`), exact tables and the computed `calibrated` flag. Plan 02-11 (shelf) and 02-12 (bubble) can type on `ShelfTrace`. Plan 02-15 can check the concordance of the two methods on the same 66 situations.

## Self-Check: PASSED

- Created files exist: web/src/core/kuhn/cliques.ts, web/tests/cliques.test.ts, web/tests/golden.cliques.test.ts.
- Modified files exist: kuhn_bayes/inference.py, scripts/export_fixtures.py, web/tests/fixtures/elimination.json, tests/test_inference.py, tests/test_fixtures.py, web/src/core/bn/trace.ts.
- Commits 715157d, 52ffeda, 2b552fa, 5a8ece0 are ancestors of HEAD.
- All acceptance criteria of both tasks re-run and pass.
