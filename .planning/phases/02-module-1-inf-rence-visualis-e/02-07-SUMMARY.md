---
phase: 02-module-1-inf-rence-visualis-e
plan: 07
subsystem: inference-joint-and-frequencies
tags: [joint-law, natural-frequencies, half-up-rounding, golden-tests, fixtures, exact-rationals, python, typescript]
status: complete

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: "02-01/02-03: evidence_masses, calculator situations, export_fixtures pattern; 02-05: fixtures.schema EXPECTED_FILES with elimination.json"
provides:
  - "kuhn_bayes/inference.py: JOINT_LEVELS, joint_levels, NATURAL_BASE, natural_frequencies, round_half_up"
  - "web/tests/fixtures/joint.json: 66 situations, three levels of joint law, natural frequencies on 1000 hands"
  - "web/src/core/kuhn/jointTable.ts: JOINT_LEVELS, JointKind, JointLevel, jointLevels"
  - "web/src/core/kuhn/frequencies.ts: NATURAL_BASE, Count, roundCount, naturalFrequencies"
  - "golden.joint.test.ts: cells, kinds, impossible flags, counts, rounding and posterior compared to the Python reference on 66 situations"
affects: [02-16]

requirements-completed: [INF-08, INF-09]

actuals:
  tokens: 11000  # chars/4 over the hand-written diff (44.7k chars); the generated joint.json fixture (10.3k lines) is excluded
  tasks: 2
  commits: 4

plan_head_before: 4dcaba7e0ab555075a06001fa6e1e2ee2bd766cd
plan_head_after: a3d3081c441459cfbbaf7b8487ceeeafc3040b98

tech-stack:
  added: []
  patterns:
    - "Rounding defined once in exact integers: (2*num + den) // (2*den) in Python, toDecimal(0) in TS; round() and floats excluded"
    - "An impossible level carries null cells in the reference and zero masses in the engine; it is flagged, never renormalised"
    - "The display proportion is the exact Bayes posterior; rounded counts are never divided"

key-files:
  created:
    - web/src/core/kuhn/jointTable.ts
    - web/src/core/kuhn/frequencies.ts
    - web/tests/golden.joint.test.ts
    - web/tests/joint.test.ts
    - web/tests/fixtures/joint.json
  modified:
    - kuhn_bayes/inference.py
    - scripts/export_fixtures.py
    - tests/test_inference.py
    - tests/test_fixtures.py
    - web/tests/fixtures.schema.test.ts

key-decisions:
  - "joint_levels and natural_frequencies take an optional p2 (default NASH_P2), so the exporter can prove J2-independence by comparing two J2 strategies, per situation"
  - "In the engine, JointKind keeps three values and an impossible level is read from `impossible`; the reference's 'impossible' kind (off-diagonal cells of an impossible level) maps to engine kind 'out' with all-zero masses, and the golden test asserts that mapping"
  - "natural_frequencies derives the posterior from the row totals of the 'all' level (layering: inference.py does not import decision.py); the exporter cross-checks it against bayes_table on every situation"
  - "round_half_up and roundCount refuse a negative count: Python's floor-based half-up and toDecimal's half-away-from-zero only coincide on counts >= 0"

patterns-established:
  - "Export invariants stop the write with SystemExit naming the situation: levels sum to 1, row totals equal the Bayes posterior, J2-independence, rounded == round_half_up(exact), approx flag"

coverage:
  - id: D1
    description: "Joint law C1 x C2 at three levels (none, J1 action, J1 action and J2 card): cells, kinds and impossible flag equal the Python reference on 66 situations; each possible level sums to 1; last-level row totals are the Bayes posterior"
    requirement: INF-08
    verification:
      - kind: unit
        ref: "web/tests/golden.joint.test.ts#a compare 66 situations"
        status: pass
      - kind: unit
        ref: "tests/test_inference.py#JointLevelsTests"
        status: pass
    human_judgment: false
  - id: D2
    description: "Natural frequencies out of 1000 hands: exact counts, half-up rounding and approx flag identical in Python and TS on 66 situations; posterior transmitted exact (28/111 is not 1/4)"
    requirement: INF-09
    verification:
      - kind: unit
        ref: "web/tests/golden.joint.test.ts#a compare 66 situations"
        status: pass
      - kind: unit
        ref: "tests/test_inference.py#NaturalFrequenciesTests"
        status: pass
      - kind: unit
        ref: "web/tests/joint.test.ts#roundCount"
        status: pass
    human_judgment: false
  - id: D3
    description: "The joint law and the counts do not depend on J2's strategy"
    requirement: INF-08
    verification:
      - kind: unit
        ref: "web/tests/joint.test.ts#ne lit que C1, C2 et A1 : identique avec deux strategies de J2"
        status: pass
      - kind: command
        ref: "python3 -m scripts.export_fixtures (per-situation invariant, j2_independent)"
        status: pass
    human_judgment: false
---

# Phase 02 Plan 07: Joint law and natural frequencies Summary

**Exact joint law of (C1, C2) at three levels of evidence and natural frequencies on 1000 hands, computed by the Python reference (half-up rounding in exact integers), frozen in `joint.json` and reproduced cell by cell by the TS engine on 66 situations.**

## Performance

- Tasks: 2 (both TDD), 4 commits (2 RED, 2 GREEN), 10 files (5 created, 5 modified)
- Interface untouched: the display sub-sections `#inf-joint` and `#inf-freq` are plan 02-16.

## Accomplishments

- `joint_levels(p1, c2, a1, p2)` returns the levels none, a1, all. Nash alpha = 1/6, (D, mise): level a1 is V 0/1/8/1/8, D all 0, R 3/8/3/8/0 (P(mise) = 2/9); level all keeps column D, V 1/4 and R 3/4.
- Cells carry a kind: same (diagonal), out (discarded by the evidence), live. An impossible level has null cells in Python and zero masses flagged `impossible` in TS, never renormalised.
- `natural_frequencies` gives exact counts on `NATURAL_BASE = 1000` (1000/3, 500/3, 250/9, 250/3 for (D, mise)), the half-up rounding and `approx` (true iff not an integer). The exact posterior is passed alongside; 28/(28+83) = 28/111 is asserted different from 1/4.
- `joint.json` is generated for the 11 profiles x 3 cards x 2 actions in calculator order; export stops with `SystemExit` naming the situation on any broken invariant (sum to 1, Bayes posterior match, J2-independence, rounding, approx flag).
- TS `jointLevels` (Factor product, reduce, normalize) and `naturalFrequencies` / `roundCount` (`toDecimal(0)`) match the fixture on all 66 situations.

## TDD record

- RED 1 (`7465be7`): 23 errors and 1 failure on the target tests (`AttributeError` on `inference.joint_levels`, `round_half_up`, `natural_frequencies`; `joint.json` missing from `BUILDERS`). The tests reach the module through `inference.<name>` so the failure is per test, not a load failure. Semantic assessment: each target test failed because the planned symbol did not exist yet, which is the intended reason.
- GREEN 1 (`638e287`): 76 Python tests in `test_inference` and `test_fixtures` pass; `export_fixtures --check` clean; `fixtures.schema` 25 tests pass.
- RED 2 (`af854da`): both TS test files fail to resolve `jointTable` / `frequencies` (modules absent). Unavoidable for a new module without a stub; semantic assessment: the failure is the missing module the plan creates, no unrelated cause.
- GREEN 2 (`a3d3081`): golden.joint, joint, purity (90 tests) pass; full suite 718 tests pass.
- REFACTOR: none needed (the shared `_likelihood` helper was factored out before the GREEN commit).
- The strict `gsd_run check tdd-red-evidence` classifier was not run: the plan is `type: execute` with `tdd="true"` tasks, not a plan-level `type: tdd`.

## Task Commits

1. Task 1 RED: `7465be7` test(02-07): failing tests for joint levels and natural frequencies
2. Task 1 GREEN: `638e287` feat(02-07): joint law and natural frequencies in the Python reference
3. Task 2 RED: `af854da` test(02-07): failing golden and unit tests for the TS joint law and frequencies
4. Task 2 GREEN: `a3d3081` feat(02-07): joint law and natural frequencies in the TS engine

## Deviations from Plan

None - plan executed as written. Two contract details were settled within the plan's intent, not deviations of behavior:

- `joint_levels` / `natural_frequencies` gained an optional `p2` parameter (default `NASH_P2`) before `n`; it is what lets the exporter verify J2-independence, which the plan requires ("verifie a l'export").
- The reference kind `impossible` and the engine's three-valued `JointKind` are bridged as described in key-decisions; plan 02-16 should read `JointLevel.impossible` for that state.

## Authentication Gates

None.

## Verification

- `python3 -m unittest`: 131 tests OK.
- `python3 -m scripts.export_fixtures --check`: fixtures a jour.
- `node web/scripts/audit-lockfile.mjs`: OK. No package added.
- `npm --prefix web run check`: 0 errors, 0 warnings. `npm --prefix web test`: 24 files, 718 tests pass.
- `npm --prefix web run build` and `npm --prefix web run check:dist`: OK.
- Acceptance greps of both tasks all >= 1. Playwright not involved (no UI).

## Known Stubs

None.

## Threat Flags

None. `joint.json` stays under `web/tests/`, outside the served `dist` (T-02-22, `check:dist` OK); no package added (T-02-SC); rounding checked across languages on 66 situations plus half-value unit tests (T-02-20).

## Next Phase Readiness

Plan 02-16 can display `jointLevels(net, c2, a1)` and `naturalFrequencies(net, c2, a1)` directly: show `approx` as the approximate sign, show `posterior` (not counts) as the proportion, and read `impossible` for the empty-level message.

## Self-Check: PASSED

- Created files exist: jointTable.ts, frequencies.ts, golden.joint.test.ts, joint.test.ts, joint.json (all FOUND).
- Commits 7465be7, 638e287, af854da, a3d3081 are ancestors of HEAD.
