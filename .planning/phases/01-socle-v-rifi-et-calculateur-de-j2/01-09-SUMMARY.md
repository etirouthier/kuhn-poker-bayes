---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 09
subsystem: testing
tags: [fixtures, em, e-step, bayesian-network, golden-tests, readme]
requires:
  - phase: 01-03
    provides: posterior_c1, naive, em with EMResult trace
  - phase: 01-04
    provides: PROFILES, simulate
  - phase: 01-16
    provides: export_fixtures BUILDERS, tests/test_fixtures.py, calculator fixtures
provides:
  - estep.json, datasets.json, estimators.json fixtures (REF-05)
  - posteriorC1 float E-step derived from the Kuhn network (WEB-03)
  - common fixture contract test (schema, generator, no variable meta, reduced fractions)
  - README sections for decision layer, errors, fixtures, phi_R interval (D-18)
affects: [phase-3 TS naive and EM ports]
tech-stack:
  added: []
  patterns: [fixtures checked before writing, FloatField reuse of the exact network code]
key-files:
  created:
    - web/src/core/kuhn/estep.ts
    - web/tests/golden.estep.test.ts
    - web/tests/fixtures.schema.test.ts
    - web/tests/fixtures/estep.json
    - web/tests/fixtures/datasets.json
    - web/tests/fixtures/estimators.json
  modified:
    - scripts/export_fixtures.py
    - tests/test_fixtures.py
    - README.md
key-decisions:
  - "posteriorC1 takes an optional third argument p2 (default UNIFORM_P2) so the test can prove J2 independence without changing the (p1, hand) contract"
  - "Candidate cards in posteriorC1 are derived from the reduced C1 x C2 prior, like bayesTable, not hard-coded as 'all but C2'"
  - "Non-finite loglik or log_posterior aborts the export (json.dumps would write Infinity, which is not JSON)"
requirements-completed: [REF-03, REF-05, WEB-03]
duration: 20min
completed: 2026-12-07
status: complete
actuals:
  tokens: 48000
  tasks: 3
  commits: 4
plan_head_before: 9bf94444da36424f6ef6c301f0ee028ee48b414f
plan_head_after: 6f6be8477a9eba4c8e99b3be2f4601f320422e3d
---

# Phase 01 Plan 09: Estimation fixtures, float E-step and README Summary

**Python-to-web contract completed for estimation: E-step, dataset and EM/naive fixtures with traces verified before writing, a float `posteriorC1` built from the same network code matching Python to 1e-12, a common fixture contract test, and the D-18 README.**

## Accomplishments

- `scripts/export_fixtures.py` now writes `estep.json` (4 parameter sets x 6 hidden-card hands, `null` for the impossible `bord` / R / mise hand), `datasets.json` (3 seeded histories) and `estimators.json` (naive with `null` for no data, EM ML and MAP, 51-step traces with `tol=0`).
- Invariants abort before any write: posteriors sum to 1 to 1e-12, finite values, 51-step traces, `log_posterior` never drops by more than 1e-9, and at least one impossible hand remains in `estep.json`. Existing outcomes, payoffs and calculator fixtures are byte-identical (`--check` clean, git shows them unmodified).
- `web/src/core/kuhn/estep.ts`: `UNIFORM_P2`, `ObservedHand`, `posteriorC1` using `kuhnNetwork(FloatField, ...)`, `joint`, `reduce`, `normalize`. 24 hands compared at 1e-12, J2 independence checked at 1e-15 against a different J2.
- `web/tests/fixtures.schema.test.ts`: exact file list, `schema === 1`, `generator`, no `timestamp`/`date`/`commit`/`python` key at any depth, every fraction-like string reduced.
- README: pseudo-count prior and EM trace, decision-layer section, errors and no-data section, fixtures section with `--check`, refreshed reference output (`pas de donnee`), explanation of why the phi_R 95 % interval excludes 1.

## Task Commits

1. Task 1: fixtures builders and Python tests - `20546f2`
2. Task 2 RED: golden E-step and schema tests - `c0647bc`
3. Task 2 GREEN: `estep.ts` - `7c9e113`
4. Task 3: README - `6f6be84`

## Verification

- `python3 -m unittest` (67 tests) OK, `python3 -m scripts.export_fixtures --check` prints "fixtures a jour".
- `npm --prefix web test` 11 files, 243 tests OK; `npm --prefix web run check` 0 errors, 0 warnings.
- README grep checks of Task 3 pass; `phi: V=nan` no longer appears.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] Finite-value guard in the exporter**
- **Found during:** Task 1
- **Issue:** `json.dumps` writes `Infinity`/`NaN` for non-finite floats, which is invalid JSON and would freeze a broken trace silently.
- **Fix:** `_check_finite` aborts with `SystemExit` before writing.
- **Files modified:** scripts/export_fixtures.py
- **Commit:** 20546f2

**2. [Interface extension] Optional `p2` parameter on `posteriorC1`**
- The plan's `<behavior>` requires changing J2 to prove independence, while the contract fixes `posteriorC1(p1, hand)`. An optional third parameter defaulting to `UNIFORM_P2` satisfies both.

No dataset seed had to be changed: `em` raised no `ValueError` on any of the three datasets.

**Environment notes:** `web/node_modules` was absent in the fresh worktree; installed with `npm --prefix web ci` only. The plan commit ledger under the shared `.git/worktrees` directory is not writable in this sandbox, so `commits:` was measured against the base SHA `9bf9444` (4 commits before the SUMMARY commit).

## Known Stubs

None.

## Threat Flags

None. No new network endpoint, auth path or trust-boundary schema; T-01-22 and T-01-23 mitigated (Python 3.11 float fixtures checked byte for byte, monotonicity checked before writing and retested).

## Self-Check: PASSED

- Files found: estep.ts, golden.estep.test.ts, fixtures.schema.test.ts, estep.json, datasets.json, estimators.json, export_fixtures.py, test_fixtures.py, README.md.
- Commits found: 20546f2, c0647bc, 7c9e113, 6f6be84.
