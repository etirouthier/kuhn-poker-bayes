---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
plan: 07
subsystem: posterior-engine
tags: [typescript, vitest, bayesian, monte-carlo, calibration, action-value]

requires:
  - phase: 04-module-3-posterior-en-ligne-et-partie-humaine
    provides: "buildExact(...).sample, gibbsPosterior(..., { lane0, iters, burn }).draws, posteriorAt, drawJ1, stageOneScripts, observe, sufficientStats, posterior.json action_values (plans 04-01 to 04-06)"
provides:
  - "valueOf (closed form of D-18), isConstantAction, constantValue, entriesFromDraws, actionValuesAt in web/src/core/posterior/actionValue.ts"
  - "statistical golden test of action values against the Python records"
  - "measured coverage of the 95 % intervals on J1 drawn from the generation law (D-22), cited by 04-13 and 04-15"
affects: [04-11, 04-12, 04-13, 04-15]

actuals:
  tokens: 8200
  tasks: 3
  commits: 3
plan_head_before: a4d230c4dd967b1c3f7ea9615eaab7468e0c09e2
plan_head_after: add567dfa1d093a1bc38cf2e115efe42e2d36f54

tech-stack:
  added: []
  patterns:
    - "Entries follow legalA2 order, never sorted; constants are Rational integers with no interval and no method"
    - "Both actions of a decision read the same EV_DRAWS draws (lane 8 exact, lanes 4-7 Gibbs): deterministic, no flicker"
    - "Calibration test with fixed bands and seeds, measurement emitted by one console.info line"

key-files:
  created:
    - web/src/core/posterior/actionValue.ts
    - web/tests/posterior-action.test.ts
    - web/tests/golden.actionvalue.test.ts
    - web/tests/posterior-calibration.test.ts
  modified: []

key-decisions:
  - "entriesFromDraws is exported next to actionValuesAt so tests can force the Gibbs branch and recompute on the same draws without a second code path"
  - "Quantiles use linear interpolation at rank q (n - 1) on the ascending sorted values (numeric comparator, never a default sort)"
  - "Constant couples return their exact integer from valueOf as well, so valueOf never divides by a weight sum for them"

patterns-established:
  - "No draw for a decision whose actions are both constants: the counts are not even read"
  - "Calibration bands are never widened and seeds never changed to make a test pass (D-22)"

requirements-completed: [LIVE-06, LIVE-02]

coverage:
  - id: D1
    description: "Closed-form action value valueOf equals the module-1 calculator at 1e-12 (40 CPD x 6 situations x 2 actions) and the posterior.json fractions at 1e-14"
    requirement: LIVE-06
    verification:
      - kind: unit
        ref: "web/tests/posterior-action.test.ts#valueOf : forme close contre le calculateur du module 1"
        status: pass
      - kind: unit
        ref: "web/tests/golden.actionvalue.test.ts#valueOf egale chaque fraction de la fixture a 1e-14"
        status: pass
    human_judgment: false
  - id: D2
    description: "The 7 constant action values are exact Rational integers with no draw, no interval and no method"
    requirement: LIVE-06
    verification:
      - kind: unit
        ref: "web/tests/posterior-action.test.ts#rend les 7 constantes de Pitfall 3 pour toute CPD, en entiers exacts"
        status: pass
      - kind: unit
        ref: "web/tests/posterior-action.test.ts#(V, mise) : deux constantes, aucun tirage"
        status: pass
    human_judgment: false
  - id: D3
    description: "Non-constant values carry mean and equal-tail 95 % interval from the same draws, method sampled below the budget and gibbs beyond it, deterministic for (seed, counts, prior, situation)"
    requirement: LIVE-06
    verification:
      - kind: unit
        ref: "web/tests/posterior-action.test.ts#actionValuesAt : constantes exactes et tirages sous le posterior"
        status: pass
      - kind: unit
        ref: "web/tests/posterior-action.test.ts#actionValuesAt : methode"
        status: pass
    human_judgment: false
  - id: D4
    description: "Entries follow legalA2 order, never sorted by value; equal values stay distinct entries with no mark"
    requirement: LIVE-06
    verification:
      - kind: unit
        ref: "web/tests/posterior-action.test.ts#suit l ordre de legalA2 dans les six situations, sans tri par valeur"
        status: pass
    human_judgment: false
  - id: D5
    description: "Statistical concordance with the Python Monte-Carlo records (mean within 4 standard errors, empirical CDF at the Python quantiles within 4 proportion errors)"
    requirement: LIVE-06
    verification:
      - kind: unit
        ref: "web/tests/golden.actionvalue.test.ts#moyenne a 4 erreurs types et CDF empirique aux quantiles Python"
        status: pass
    human_judgment: false
  - id: D6
    description: "Coverage of the 95 % intervals measured on J1 drawn from the generation law: exact, forced Gibbs, over-confident prior and edge case, within the fixed bands"
    requirement: LIVE-02
    verification:
      - kind: unit
        ref: "web/tests/posterior-calibration.test.ts#couverture des intervalles a 95 % sur des J1 tires de la loi de generation"
        status: pass
    human_judgment: false

duration: 15min
completed: 2026-12-16
status: complete
---

# Phase 4 Plan 07: Action values and interval calibration Summary

**Closed-form action values for J2 under the online posterior (7 exact integer constants, 5 sampled means with 95 % intervals), validated against the module-1 calculator and the Python Monte-Carlo records, plus a measured 95 % coverage of the posterior intervals on J1 drawn from the generation law.**

## Performance

- **Duration:** about 15 min
- **Completed:** 2026-12-16T08:54:37Z
- **Tasks:** 3
- **Files modified:** 4 (all new)

## Accomplishments

- `actionValue.ts`: `valueOf` (closed form of 04-RESEARCH Q7), `isConstantAction` / `constantValue` (the 7 constants as `Rational` integers), `entriesFromDraws` and `actionValuesAt` (order of `legalA2`, no draw when both actions are constant, `EV_DRAWS` = 20 000 i.i.d. exact draws on lane 8 or Gibbs 4 x 5 500 on lanes 4-7, the same draws for both actions).
- Concordance: `valueOf` equals `actionValues` of the calculator within 1e-12 on 40 random CPD x 6 situations x 2 actions, and every fraction of `posterior.json` `action_values.fixed` within 1e-14; both Monte-Carlo records of `action_values.posterior` agree statistically (mean within 4 standard errors, empirical CDF at the Python quantiles within 4 proportion errors).
- Calibration (D-22): the coverage of the 95 % equal-tail intervals is measured on J1 drawn from the generation law, in the fixed bands, ready for the reveal sentence (04-13) and the README (04-15).

## Measured coverage (cited by 04-13 and 04-15)

Line printed by `web/tests/posterior-calibration.test.ts` (copied verbatim):

```
[04-07] couverture (a) exact n=30 0.949 en tout, par parametre theta_V 0.942 theta_D 0.945 theta_R 0.956 phi_V 0.955 phi_D 0.943 phi_R 0.952 ; (b) exact n=100 0.947 ; (c) gibbs n=100 0.948 ; (d) wrong n=30 0.363 ; (e) phi_R > 0,98 manque 0.433
```

| Case | Setup | Measured | Band |
|---|---|---|---|
| (a) | prior spec, exact, 30 hands, 1 000 J1, 6 000 intervals | 0.949 overall; per parameter 0.942 to 0.956 | [0.935 ; 0.965]; each in [0.92 ; 0.98] |
| (b) | prior spec, exact, 100 hands, 400 J1, 2 400 intervals | 0.947 | [0.93 ; 0.97] |
| (c) | prior spec, forced Gibbs, 100 hands, 300 J1, 1 800 intervals | 0.948 | [0.925 ; 0.975] |
| (d) | prior wrong (over-confident), 30 hands, 300 J1, 1 800 intervals | 0.363 | at most 0.80 |
| (e) | prior spec, phi_R drawn above 0.98, 30 hands, 300 sets | missed 43.3 % of the time | at least 25 % |

File duration under Vitest: about 13 s for `posterior-calibration.test.ts` alone (5 tests, 2.0 s + 4.6 s + 5.0 s + 0.4 s + 0.6 s), 13 s for the four plan test files together; each `it` carries `{ timeout: 120_000 }`. The measures match the spike values of 04-RESEARCH Q6 (0.949 to 0.954 at 30 hands) and the revision measures recorded in the test header.

## Task Commits

1. **Task 1 (tracer): from the counts of the current hand to the values of both actions** - `d7eeeda` (feat)
2. **Task 2: statistical concordance with the Python records** - `48d7ace` (test)
3. **Task 3: coverage of the 95 % intervals measured by simulation** - `add567d` (test)

**Plan metadata:** committed with this SUMMARY (docs).

## Files Created/Modified

- `web/src/core/posterior/actionValue.ts` - closed form, constants, draws to entries, `actionValuesAt`
- `web/tests/posterior-action.test.ts` - calculator concordance, constants, order, determinism, same draws, method (15 tests with purity)
- `web/tests/golden.actionvalue.test.ts` - fixed CPD at 1e-14, Monte-Carlo records at 4 standard errors
- `web/tests/posterior-calibration.test.ts` - coverage (a) to (e) and the `[04-07] couverture` line

## Decisions Made

- `entriesFromDraws` is exported next to `actionValuesAt`, so the Gibbs branch can be forced in tests and the same draws recomputed without a second implementation.
- Quantiles use linear interpolation at rank q (n - 1) on the numerically sorted values; with 20 000 draws the choice of rule is below the Monte-Carlo error.
- Constant couples return their exact integer from `valueOf` too (no weight-sum division for them).

## TDD Gate Compliance

Task 1 is a tracer (`type="tracer"`, not `tdd="true"`): the test file and the implementation were written together and committed as one `feat` commit; the tracer was verified end-to-end (`posterior-action purity` and `npm run check` green) before the expansion tasks, as the end-of-phase mode requires for an automated-only verify.

Tasks 2 and 3 are `tdd="true"` but test-only: they touch only test files and verify behavior that task 1 (and plans 04-04 to 04-06) already implements, so no RED phase can exist (the targets pass on first run, "unexpected green" is the expected state for a characterisation test). They are committed as `test(04-07)` commits without a following `feat`. The bands of task 3 were set by the plan and never adjusted; the first run was inside every band.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- `web/node_modules` was absent in the fresh worktree; installed from the approved lockfile with `npm --prefix web ci` (no package added, upgraded or removed).
- The default Vitest run hides `console.info` output; the `[04-07] couverture` line was read with `--reporter=verbose --silent=false`.

## Known Stubs

None.

## Threat Flags

None. `actionValuesAt` takes the counts, a prior, a seed and the situation only (T-04-14); no draw when both actions are constant and 20 000 draws take tens of milliseconds (T-04-15); the coverage claim of D-22 is now backed by a fixed-band test (T-04-34); no package was added (T-04-SC).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 04-11 and 04-12 can read `actionValuesAt(counts, prior, seed, c2, a1)` and `ActionValueEntry` as specified in the plan interface.
- 04-13 (reveal sentence) and 04-15 (README) can cite the coverage line above and rerun `posterior-calibration.test.ts`.

## Self-Check: PASSED

- `web/src/core/posterior/actionValue.ts`, `web/tests/posterior-action.test.ts`, `web/tests/golden.actionvalue.test.ts`, `web/tests/posterior-calibration.test.ts`: present.
- Commits `d7eeeda`, `48d7ace`, `add567d`: ancestors of HEAD.
- `npm --prefix web test -- golden.actionvalue posterior-action posterior-calibration purity` : 4 files, 24 tests passed; `npm --prefix web run check`: 0 errors, 0 warnings.
- Acceptance greps: `export function actionValuesAt` 1, `legalA2` 5, `.sort()` 0, `action_values` 9, `stderr` 2, `drawJ1` 2, `gibbsPosterior` 2, `'wrong'` 1, `[04-07] couverture` 2 in the test and 1 in this SUMMARY.

---
*Phase: 04-module-3-posterior-en-ligne-et-partie-humaine*
*Completed: 2026-12-16*
