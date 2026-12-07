---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 16
subsystem: fixtures-and-calculator-engine
tags: [fixtures, python-reference, typescript, bayes-table, factors, golden-tests]
requires:
  - phase: 01-04
    provides: "decision.py (bayes_table, action_values, best_response, game_value, exploitation), TREE, payoff, PROFILES"
  - phase: 01-02
    provides: "export_fixtures.py skeleton, Factor, kuhnNetwork"
provides:
  - "payoffs.json, outcomes.json (10 cases), calculator.json (11 profiles x 6 situations)"
  - "bayesTable(net, c2, a1) derived from the network factors, equal to calculator.json on 66 situations"
affects: [01-06, 01-07, 01-08, 01-11, 01-18]
tech-stack:
  added: []
  patterns:
    - "invariants checked in the builders before any write (SystemExit)"
    - "explicit impossible result, never a fallback law"
key-files:
  created:
    - tests/test_fixtures.py
    - web/tests/fixtures/payoffs.json
    - web/tests/fixtures/calculator.json
    - web/src/core/kuhn/calculator.ts
    - web/tests/golden.calculator.test.ts
    - web/tests/network.test.ts
  modified:
    - scripts/export_fixtures.py
    - web/tests/fixtures/outcomes.json
    - web/tests/golden.outcomes.test.ts
key-decisions:
  - "Non-Nash outcome cases carry alpha = null (shape otherwise unchanged)"
  - "Impossible rows keep their zero products and carry no posterior key"
requirements-completed: [REF-05, WEB-03, WEB-04]
status: complete
duration: 25min
completed: 2026-12-07
plan_head_before: fa2ac2a8cc0dc2e85b0448ed0e02dc5d11cc5da5
plan_head_after: 6cc5acecade96455e5c9da3c339f5ecf0885266c
actuals:
  tokens: 30000
  tasks: 2
  commits: 3
---

# Phase 01 Plan 16: Calculator fixtures and Bayes table Summary

**Python reference exports payoffs, 10 outcome cases and 66 calculator situations with invariants checked before writing; the TS `bayesTable`, derived from the network factors, equals them string for string and ignores J2's CPD.**

## Accomplishments
- `scripts/export_fixtures.py`: builders `payoffs.json` (30 leaves, game value 1/18 on the alpha grid), `outcomes.json` (5 Nash, 4 profiles, 1 non-Nash J2) and `calculator.json` (11 profiles, 66 cases, 5 impossible ones: Nash alpha 0 with "mise" x3, `libre_mise_impossible`, `libre_check_impossible`; 15 exact ties). Invariants (zero sum, 1/18, exploitation 0 for Nash and > 0 for the four profiles, totals 1, posteriors sum to 1, impossible iff no table) raise `SystemExit` before any file is written.
- `tests/test_fixtures.py` (12 tests): determinism, stale/missing/extra detection, no meta keys, nothing written when an invariant fails, calculator shape.
- `web/src/core/kuhn/calculator.ts`: `bayesTable` (prior = C1 x C2 reduced on C2, likelihood = A1 reduced, posterior = normalized product); impossible result is explicit with zero total and no posterior.
- `golden.calculator.test.ts` (66 cases compared, count asserted) and `network.test.ts` (second route through `sumOut`, PARENTS/CPD consistency, independence from J2 on 66 situations).

## Task Commits
1. Task 1, fixtures and exporter: `581f28e`
2. Task 2 RED, failing tests: `9ed14c4`
3. Task 2 GREEN, `bayesTable`: `6cc5ace`

## Deviations from Plan

**1. [Rule 3 - Blocking] Adapted `web/tests/golden.outcomes.test.ts` to the 10 cases**
- **Found during:** Task 1. The test asserted exactly the 5 Nash names and fed every case's `alpha` to `nashP1`.
- **Fix:** expects the 10 names; the "page path" test is skipped for cases outside the Nash family (`alpha: null`) and for the non-Nash J2 case. All other per-case checks run on all 10 cases.
- **Files modified:** `web/tests/golden.outcomes.test.ts`
- **Commit:** `581f28e`

**2. [Note] Commit ledger not persisted**: writes under the shared `.git/worktrees` dir are refused in this sandbox, so `commits: 3` was measured against the base SHA `fa2ac2a` given in the prompt (`git rev-list --count`).

## Issues Encountered
None. `python3 -m unittest` (61 tests), `export_fixtures --check`, `npm --prefix web test -- golden.calculator network purity golden.outcomes` (137 tests) and `npm --prefix web run check` all pass.

## Known Stubs
None.

## Threat Flags
None.

## Self-Check: PASSED
Files and commits `581f28e`, `9ed14c4`, `6cc5ace` verified present on the branch.
