---
phase: 03-module-2-estimation-et-match
plan: 03
subsystem: engine
tags: [typescript, exact-arithmetic, best-response, dyadic-rational, corner-rule, golden-fixture]

requires:
  - phase: 03-module-2-estimation-et-match
    provides: best_response.json oracle and kuhn_bayes/decision.py prepared_strategy (plan 03-01)
  - phase: 01-socle-verifie-et-calculateur-de-j2
    provides: actionValues, bestResponse (calculator.ts), gameValue (payoff.ts), Rational, RationalField
provides:
  - "floatToRational: exact conversion of a finite double (same value as Python Fraction(x))"
  - "prepared.ts: SITUATIONS, NEAR_MARGIN, START_VALUE, ParamName, EstimateInput, SituationDecision, Prepared, toExactP1, classifyMargin, startParamsOf, preparedStrategy, oracleStrategy, strategyValue"
  - "golden.best_response.test.ts and prepared.test.ts"
affects: [03-08, 03-10, 03-12, module-2-web-engine]

actuals:
  tokens: 7600  # chars/4 over the realized diff (git diff -U0), tests included
  tasks: 2
  commits: 4
plan_head_before: 34fa045c43d611c9c8047cf5b9fe57e568721ce7
plan_head_after: 2e344adbeb5635079f2ba386eeb6c99f724bbd2d

tech-stack:
  added: []
  patterns:
    - "float estimate -> exact dyadic Rational -> same actionValues/bestResponse as the calculator, so module 1 and module 2 decide identically"
    - "corner rule over {0,1}^U for 'does the decision depend on the starting value' (multi-affine argument), mirrored from Python"
    - "tests of a not-yet-written module run against throwing stubs so the RED target fails on behavior, not on load"

key-files:
  created:
    - web/src/core/num/dyadic.ts
    - web/src/core/match/prepared.ts
    - web/tests/golden.best_response.test.ts
    - web/tests/prepared.test.ts
  modified: []

key-decisions:
  - "An out-of-range estimate (below 0 or above 1) throws RangeError like NaN: a probability outside [0, 1] would make 1 - p negative in the network and a decision on it would look exact"
  - "oracleStrategy takes the true CPD as Rational with no conversion; the 'exact: true' cases of best_response.json are parsed with Rational.parse and go through it, never through Rational.of(double)"
  - "startParams is empty when the decision does not depend on the starting value, and otherwise lists every unknown parameter that enters the situation (not only the one that flips the decision)"
  - "classifyMargin is the single place that reads a margin as tie or near; preparedStrategy calls it, so the sweep test checks the two agree"

requirements-completed: [EST-07]

duration: about 11 min
completed: 2026-12-14
status: complete

coverage:
  - id: D1
    description: "floatToRational: exact dyadic conversion (0.1, 0.5, 0, 1, negative, subnormals), RangeError on NaN and infinities, 10 000 round trips"
    requirement: EST-07
    verification:
      - kind: unit
        ref: "web/tests/golden.best_response.test.ts#floatToRational"
        status: pass
      - kind: unit
        ref: "web/tests/prepared.test.ts#floatToRational : bornes"
        status: pass
    human_judgment: false
  - id: D2
    description: "preparedStrategy and oracleStrategy equal Python on all 16 cases of best_response.json: six probabilities, actions, tie, exact margin string, impossible, depends_on_start, parameters without data, and the exact value against five true J1"
    requirement: EST-07
    verification:
      - kind: unit
        ref: "web/tests/golden.best_response.test.ts#golden best_response"
        status: pass
    human_judgment: false
  - id: D3
    description: "Exact tie and threshold: margin 0 is a tie, 0 < margin < 1/1000 is near, 1/1000 is not; no float tolerance"
    requirement: EST-07
    verification:
      - kind: unit
        ref: "web/tests/prepared.test.ts#classifyMargin : seuil exact"
        status: pass
    human_judgment: false
  - id: D4
    description: "Nash fallback in an impossible situation is marked impossible with margin null; a parameter without data enters at 1/2; corner rule agrees with a 21-value sweep on 200 random estimates"
    requirement: EST-07
    verification:
      - kind: unit
        ref: "web/tests/prepared.test.ts#repli Nash dans une situation impossible (D-16)"
        status: pass
      - kind: unit
        ref: "web/tests/prepared.test.ts#valeur de depart : parametre sans donnee (D-06)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Oracle equals the best-response value; at Nash alpha = 1/6 the Nash, oracle and prepared values are the same (1/18)"
    requirement: EST-07
    verification:
      - kind: unit
        ref: "web/tests/prepared.test.ts#oracle : la meilleure reponse a la vraie CPD"
        status: pass
    human_judgment: false
---

# Phase 3 Plan 03: Exact best response to an estimate Summary

**J2's best response to a float estimate of J1 is now computed exactly in TypeScript: each double becomes the dyadic rational it is, the calculator's own `actionValues` and `bestResponse` decide, and the six probabilities, margins and values equal the Python reference on all 16 cases of `best_response.json`.**

## Performance

- **Duration:** about 11 min (not timed by the executor; estimated from file and commit times)
- **Completed:** 2026-12-14T10:18Z
- **Tasks:** 2 of 2
- **Files:** 4 created, 0 modified

## Accomplishments

- `floatToRational` reads the 64 bits of a double through a `DataView` and builds the exact fraction (subnormals included). `floatToRational(0.1)` is `3602879701896397/36028797018963968`, the same value as `Fraction(0.1)`; `toNumber()` returns the original double for 10 000 random values.
- `preparedStrategy(est, fallback = NASH_P2)` converts the estimate (null becomes 1/2, D-06), asks the calculator for each of the six situations, and returns J2's strategy with probabilities 0, 1/2 or 1. `oracleStrategy` does the same on the true CPD with no conversion. `strategyValue` is the exact `gameValue` against a true CPD.
- An impossible situation (zero likelihood for every card of J1) has `impossible = true`, `margin = null`, no action, and plays the fallback value (Nash by default, a custom fallback is honored) so the interface can show the mark (D-16).
- `dependsOnStart` follows the corner rule over the 2^|U| corners, mirrored from Python, and `startParams` names the unknown parameters that enter a dependent situation. A 200-estimate sweep with 21 replacement values confirms: independent means the same decision across the whole grid; dependent means at least two decisions at the corners.
- `classifyMargin` reads a margin exactly: zero is a tie, non-zero below 1/1000 is near, 1/1000 and above is a number. No `toNumber()` comparison appears in `prepared.ts` (acceptance grep returns 0).

## TDD Gate Compliance

- **Task 1 (tracer, tdd):** RED `1f0c9d9` (`test(03-03)`), GREEN `92d18ab` (`feat(03-03)`). The RED test imports `dyadic.ts` and `prepared.ts` as throwing stubs, committed with the test, so the target fails inside the test body and not at load time. Target: `golden.best_response.test.ts > floatToRational ... > vaut Fraction(x) de Python`, failing with `Error: floatToRational: non implemente`. `gsd-tools check tdd-red-evidence` returned `RED_EVIDENCE_OK` (`target_test_failed`, 67 failed, 1 passed). Semantic assessment: the target ran and failed because the behavior is absent, the intended reason; not a load, syntax or fixture fault. GREEN passed all 72 tests of `golden.best_response` and `purity` at the first run. The tracer gate (end-of-phase mode, automated-only verify) re-ran the plan's verify (`golden.best_response purity` plus `npm --prefix web run check`): green, so the plan expanded to task 2.
- **Task 2 (tdd):** RED `1cb90c4`, GREEN `2e344ad`. Target tests: the four `classifyMargin` tests (failing on the throwing stub) and `startParams d une situation check = phi_c de l adversaire` (failing on the planned assertion `V/check: expected 0 to be greater than 0`, startParams not yet filled). `RED_EVIDENCE_OK` (`target_test_failed`). Semantic assessment: the targets ran and failed for the intended reason; the other 13 tests of the file already passed against task 1's implementation (corner rule, Nash fallback, oracle values, RangeError), which is expected because task 1's golden comparison required them. No REFACTOR commit was needed.
- Evidence records live in the self-ignoring `.gsd/tdd-evidence/03-03/` and are not committed.

## Task Commits

1. **Task 1 (tracer): estimate to exact prepared strategy** - RED `1f0c9d9`, GREEN `92d18ab`
2. **Task 2: margin threshold, startParams, Nash fallback, oracle invariants** - RED `1cb90c4`, GREEN `2e344ad`

**Plan metadata:** this SUMMARY (docs commit). STATE.md and ROADMAP.md are left to the orchestrator.

## Files Created/Modified

- `web/src/core/num/dyadic.ts` - `floatToRational`
- `web/src/core/match/prepared.ts` - decision engine described above
- `web/tests/golden.best_response.test.ts` - exact comparison to `best_response.json` (16 cases x 17 comparisons, counted)
- `web/tests/prepared.test.ts` - corner-rule sweep, threshold, fallback, oracle, bounds

## Decisions Made

See `key-decisions`. Downstream plans (03-08 table, 03-10 and 03-12 match) read `Prepared.situations[i].{actions, tie, margin, near, impossible, dependsOnStart, startParams, p}` and `Prepared.cpd`. Compare margins as exact strings, never assume a dyadic denominator (03-01-SUMMARY).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Range check on estimates**
- **Found during:** Task 1 (`toExactP1`)
- **Issue:** The plan specifies RangeError for NaN and infinities only (through `floatToRational`). A finite estimate outside [0, 1] would flow into the network as a negative `1 - p` and yield an apparently exact but meaningless decision.
- **Fix:** `toExactP1` throws `RangeError` for any estimate outside [0, 1]; tested for -0.1 and 1.5 on both theta and phi.
- **Files modified:** `web/src/core/match/prepared.ts`, `web/tests/prepared.test.ts`
- **Commits:** `92d18ab`, `1cb90c4`

**2. [Rule 3 - Blocking] Stubs in the RED commits**
- **Found during:** Task 1 and Task 2 RED
- **Issue:** The tests import modules that do not exist yet; a static import of a missing file is a load failure, which the RED classifier refuses (`fixture_or_load_failure`), and a type-check of the RED commit would fail.
- **Fix:** committed throwing stubs of the planned exports with each RED test (`dyadic.ts` and `prepared.ts` in task 1, `classifyMargin` in task 2); GREEN replaces them.
- **Commits:** `1f0c9d9`, `1cb90c4`

**3. [Plan ordering] startParamsOf and the corner rule landed in task 1, exported helpers in task 2**
- **Issue:** Task 1's golden test compares `depends_on_start` to the fixture, so the corner rule had to exist in task 1, ahead of task 2 which the plan assigns it to.
- **Fix:** task 1 implements the corner rule with an internal helper and leaves `startParams` empty; task 2 exports `startParamsOf`, fills `startParams` and adds `classifyMargin`.

---

**Total deviations:** 3 (1 Rule 2, 1 Rule 3, 1 ordering)
**Impact on plan:** None on behavior or scope; the exports and contracts match the plan's interface block.

## Issues Encountered

- The container had no `web/node_modules`; ran `npm --prefix web ci` from the approved lockfile (no package added or changed).
- The 200-estimate sweep costs about 6 s because each `preparedStrategy` builds six exact networks (about 1 to 3 ms each); the test has an explicit 120 s timeout and the full web suite is 42 files in about 16 s.
- Two of the plan's claims were checked and hold: at Nash alpha = 1/6, `preparedStrategy` on the float true CPD (1/6 is not a double, so its ties break differently) still earns exactly 1/18, because every tie it breaks is a situation where J1 makes J2 indifferent.

## User Setup Required

None - no external service configuration required.

## Known Stubs

None. The throwing stubs of the RED commits were replaced in the GREEN commits; `prepared.ts` and `dyadic.ts` contain no stub, TODO or placeholder.

## Threat Flags

None. No network endpoint, auth path, file access or trust-boundary change. T-03-07 mitigated (exact `Rational.cmp` only, grep guard returns 0, fixture comparison); T-03-08 mitigated (`impossible = true` and `margin = null` exposed, dedicated test); T-03-09 accepted; T-03-SC: no package added, `npm ci` only.

## Next Phase Readiness

Ready for 03-08 (best-response table) and 03-10 / 03-12 (match): import `preparedStrategy`, `oracleStrategy`, `strategyValue`, `NEAR_MARGIN` and the `Prepared` type from `web/src/core/match/prepared.ts`. The estimate type `EstimateInput` is structurally identical to the `MaybeParams` pair of plan 03-02, so an EM or naive result passes straight in.

## Self-Check: PASSED

- Created files exist: `web/src/core/num/dyadic.ts`, `web/src/core/match/prepared.ts`, `web/tests/golden.best_response.test.ts`, `web/tests/prepared.test.ts`.
- Commits on the branch: `1f0c9d9`, `92d18ab`, `1cb90c4`, `2e344ad`.
- `npm --prefix web test -- prepared golden.best_response golden.calculator purity`: 161 tests pass; full `npm --prefix web test`: 42 files, 1443 tests pass; `npm --prefix web run check`: 0 errors, 0 warnings.
- Acceptance greps: `classifyMargin` export 1, `dependsOnStart` in prepared.test 5, `toNumber() <|>` in prepared.ts 0, `Rational.of(1, 1000)` 1, `best_response.json` in the golden test 2.
