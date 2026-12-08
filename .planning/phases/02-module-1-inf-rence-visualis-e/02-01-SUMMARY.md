---
phase: 02-module-1-inf-rence-visualis-e
plan: 01
subsystem: inference-engine
tags: [variable-elimination, bayesian-network, exact-rationals, golden-tests, fixtures, typescript, python]

requires:
  - phase: 01-fondations-calculateur
    provides: "Factor, Rational, kuhnNetwork, bayesTable, bayes_table, export_fixtures, calculator.json"
provides:
  - "kuhn_bayes/inference.py: EvidenceMasses, evidence_masses (masses, Z, posterior or None, by enumeration)"
  - "web/tests/fixtures/elimination.json: 66 situations (masses, z, posterior or null) with profiles and J2 strategy"
  - "web/src/core/bn/trace.ts: FactorKind, TraceFactor, VeStepKind, VeStep, VeTrace, toTraceFactor"
  - "web/src/core/kuhn/elimination.ts: QUERY, VARIABLE_ORDER, eliminableVariables, eliminationTrace"
  - "golden test: 132 traces (66 situations x 2 orders) equal to the Python reference and to the calculator Bayes table"
affects: [02-02, 02-03, 02-11, 02-12, 02-13]

actuals:
  tokens: 12200
  tasks: 2
  commits: 2

plan_head_before: 815060b22298839a7a548a960a243ae1890c5759
plan_head_after: d499bac7a919f36b7de5feca26a65db16160d0f4

tech-stack:
  added: []
  patterns:
    - "Trace contract: each step names involved and created factors with exact tables; the UI reads, never recomputes"
    - "fillIn computed generically against the live factors before the elimination (empty for this query)"
    - "Impossible observation ends on an 'impossible' step, posterior null, no division, no fallback law"

key-files:
  created:
    - kuhn_bayes/inference.py
    - web/src/core/bn/trace.ts
    - web/src/core/kuhn/elimination.ts
    - web/tests/fixtures/elimination.json
    - web/tests/golden.elimination.test.ts
    - web/tests/elimination.test.ts
    - tests/test_inference.py
  modified:
    - scripts/export_fixtures.py
    - tests/test_fixtures.py
    - web/tests/fixtures.schema.test.ts

key-decisions:
  - "evidence_masses takes the masses by plain enumeration of outcomes(), a route independent of the factor algebra, so the golden test compares two computations"
  - "The 'single' flag is set on gather steps only; sum steps carry single=false"
  - "fillIn reference set for both gather and sum steps is the live factors before the elimination of the variable (the product pi_k is excluded, otherwise it would be trivially empty)"

patterns-established:
  - "Golden test counts its comparisons (132) so a truncated fixture or a skipped case fails"
  - "Structural integers (36, 9, 12, 3) live only in tests, never in production code"

requirements-completed: [INF-04]

coverage:
  - id: D1
    description: "Variable elimination of P(C1 | C2, A1) equals the Python reference and the calculator Bayes table on 66 situations and both orders"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/golden.elimination.test.ts#a compare 132 traces"
        status: pass
      - kind: unit
        ref: "tests/test_inference.py#test_posterior_equals_bayes_table_on_the_alpha_grid"
        status: pass
    human_judgment: false
  - id: D2
    description: "An impossible observation ends on an 'impossible' step with no posterior, in the engine and the reference"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/elimination.test.ts#eliminationTrace, observation impossible"
        status: pass
      - kind: unit
        ref: "tests/test_inference.py#test_impossible_observation_has_no_posterior"
        status: pass
    human_judgment: false
  - id: D3
    description: "The trace describes the computation actually performed (factors used and created, exact tables, structure of both orders)"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/elimination.test.ts#eliminationTrace, Nash alpha = 1/6, (D, mise)"
        status: pass
    human_judgment: false

duration: 25min
completed: 2026-12-08
status: complete
---

# Phase 2 Plan 01: Variable elimination trace Summary

**Exact variable-elimination trace for P(C1 | C2, A1), from an enumeration-based Python reference through a frozen fixture to a TypeScript engine whose 132 traces match the reference and the calculator Bayes table.**

## Performance

- **Duration:** about 25 min
- **Tasks:** 2 (1 tracer, 1 TDD-flagged auto)
- **Files:** 7 created, 3 modified
- **Production and test commits:** 2

## Accomplishments

- `evidence_masses` (Python, stdlib) returns the masses P(C1 = c, C2 = c2, A1 = a1), Z and the posterior; `None` when Z = 0.
- `build_elimination` exports 66 situations to `elimination.json`, with invariants raised before any write: 66 situations, mass of J2's card is 0, `None` posterior if and only if `bayes_table` is `None`, equal posteriors, `Z x 3 = total`.
- `eliminationTrace` records start, evidence, gather and sum per eliminated variable, combine, then normalise or impossible. Factors are frozen in canonical variable order by `toTraceFactor`.
- Golden test: 132 comparisons (66 x 2 orders) on masses, Z, posterior, last step kind, and agreement with `bayesTable` (`Z x 3` equals its total).
- Edge-case tests on both sides: Nash numbers, impossible observation, invalid orders (`RangeError`), structure of both orders (36/9/3 and 12/3), `constant` flag, empty `fillIn`, determinism, J2 independence on a {0, 6, 12}/12 grid.

## Task Commits

1. **Task 1 (tracer): reference to engine** - `aa530ac` (feat)
2. **Task 2: edge cases, Python and TS** - `d499bac` (test)

## Tracer gate

Mode `end-of-phase`, automated-only verify: re-ran the tracer verify (`export_fixtures --check`, `tests.test_fixtures`, golden, schema and purity tests, `npm run check`), all green. Log: tracer verified end-to-end, expanding.

## Deviations from Plan

### Auto-fixed Issues

None for production code.

### Process note (TDD)

**Task 2 is flagged `tdd="true"` but its behavior was already delivered by the Task 1 tracer** (the plan states "corrections du moteur seulement si un test révèle un écart"). The new tests therefore passed on their first run: there is no RED phase to demonstrate, and the unexpected-green rule was applied by design, not by mistake. The tests were committed as `test(02-01)` with no GREEN `feat` commit following, because no production change was needed. Flagged here for the TDD review, which is advisory.

**Total deviations:** 0 auto-fixed, 1 process note. **Impact:** none on correctness; every behavior bullet of Task 2 is asserted and passes.

## Verification

- `python3 -m scripts.export_fixtures --check`: fixtures a jour
- `python3 -m unittest`: 80 tests OK
- `node web/scripts/audit-lockfile.mjs`: OK
- `npm --prefix web run check`: 0 errors
- `npm --prefix web test`: 17 files, 455 tests pass (golden.elimination: 134 tests including the 132-trace counter)
- `npm --prefix web run build` and `check:dist`: OK
- Playwright is not run here (Chromium unavailable in the container); this plan adds no e2e spec.

## Known Stubs

None.

## Threat Flags

None. `elimination.json` stays under `web/tests/`; `check-dist` passes. No package added; `npm ci` from the approved lockfile only.

## Issues Encountered

None.

## Next Phase Readiness

Plan 02-02 can read `VeTrace` as is (`frameAt`, store, section `#inference`). The contract exports match the plan interfaces.

## Self-Check: PASSED

- Created files exist: inference.py, trace.ts, elimination.ts, elimination.json, golden.elimination.test.ts, elimination.test.ts, test_inference.py.
- Commits `aa530ac` and `d499bac` are ancestors of HEAD.
- All acceptance criteria of both tasks re-run and pass.
