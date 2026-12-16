---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
plan: 02
subsystem: core-numerics
tags: [beta, posterior, sfc32, gamma, binomial, typescript, vitest]

requires:
  - phase: 03
    provides: Rational, floatToRational, mulberry32/deriveSeed/fmix32 streams, ParamName
provides:
  - priors spec/flat/wrong (D-17) with exact means
  - resolved constants of 04-RESEARCH and handAxisMax
  - lf, lBeta, betaCdf, betaPdf, Beta mixtures and a guarded mixQuantile
  - streams truth/deal/play, GIBBS_TAG, sfc32 and drawRng
  - gammaDraw, betaDraw, binomialDraw on an explicit Rng
affects: [04-04, 04-05, 04-06, 04-07]

actuals:
  tokens: 11500
  tasks: 3
  commits: 6
plan_head_before: 47ee4e50c8e51072c3ed24193cd9297829aa35bb
plan_head_after: 91c08a5442289984d28789186a3c1f2e706c7b59

tech-stack:
  added: []
  patterns:
    - "oracle written in the test (exact binomial sum in Rational), never copied from the engine"
    - "one expect per batch plus explicit timeouts for heavy statistical tests"

key-files:
  created:
    - web/src/core/posterior/constants.ts
    - web/src/core/posterior/priors.ts
    - web/src/core/posterior/special.ts
    - web/src/core/posterior/draws.ts
    - web/tests/posterior-special.test.ts
    - web/tests/posterior-draws.test.ts
  modified:
    - web/src/core/rng.ts
    - web/tests/rng.test.ts
    - web/tests/session.test.ts

key-decisions:
  - "drawRng words chained through fmix32 (lane, then index): distinct (lane, index) pairs give distinct states"
  - "mixQuantile takes an optional stats argument so a test can assert the 60-iteration bound"
  - "betaCdf throws on a non-converged continued fraction instead of returning a number"

requirements-completed: [LIVE-02, LIVE-04]

duration: 40min
completed: 2026-12-16
status: complete

coverage:
  - id: D1
    description: "Priors spec/flat/wrong in D-17 order with exact means; constants and handAxisMax"
    requirement: LIVE-02
    verification:
      - kind: unit
        ref: "web/tests/posterior-special.test.ts#priors (D-17, LIVE-02 ordering)"
        status: pass
    human_judgment: false
  - id: D2
    description: "betaCdf matches the exact binomial sum to 1e-12 for a, b in 1..30; edge limits of betaPdf"
    requirement: LIVE-02
    verification:
      - kind: unit
        ref: "web/tests/posterior-special.test.ts#betaCdf contre la somme binomiale exacte (Rational)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Guarded mixQuantile (Newton in a bracket, bisection fallback, at most 60 iterations)"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/posterior-special.test.ts#mixQuantile garde (Pitfall 5, T-04-04)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Streams truth/deal/play, sfc32 and drawRng, documented as distincts"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/rng.test.ts#flux truth, deal, play et GIBBS_TAG"
        status: pass
      - kind: unit
        ref: "web/tests/rng.test.ts#sfc32 et drawRng (Pitfall 4)"
        status: pass
    human_judgment: false
  - id: D5
    description: "gamma, beta and binomial draws follow their laws (KS, chi2)"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/posterior-draws.test.ts"
        status: pass
    human_judgment: false
---

# Phase 4 Plan 02: Numerical foundations of the online posterior Summary

**Priors, resolved constants, incomplete-Beta functions with a guarded mixture quantile, sfc32 streams and gamma/Beta/binomial draws, each checked against an oracle written in its test (exact binomial sum in Rational, Kolmogorov-Smirnov, chi-square).**

## Performance

- **Duration:** about 40 min (interrupted once by an API rate limit)
- **Tasks:** 3
- **Files:** 6 created, 3 modified

## Accomplishments

- `priors.ts`: three frozen priors in D-17 order, exact `priorMean` as a `Rational`.
- `special.ts`: `betaCdf` agrees with the exact sum to 1e-12 for all a, b in 1..30 at five abscissae; `betaPdf` applies the Pitfall 6 limits; `mixQuantile` is bracketed, bisection-guarded, bounded at 60 iterations and checked on a bimodal Beta(2,40)/Beta(40,2) mixture.
- `rng.ts`: `truth`, `deal`, `play` tags, `GIBBS_TAG`, `sfc32`, `drawRng`; documented as "distincts", never "independants" (a test reads the source to enforce it).
- `draws.ts`: Marsaglia-Tsang gamma, Beta as a gamma ratio, Knuth splitting beyond n = 40.

## TDD record (tasks 2 and 3)

- **RED task 2** (`2fce9e9`): 12 of 23 tests failed because `sfc32`, `drawRng`, `GIBBS_TAG` and the three tags did not exist (assertion and "not a function" failures on the target tests).
- **GREEN task 2** (`24b6714`).
- **RED task 3** (`c195d36`): `draws.ts` committed as a throwing stub so all 16 target tests fail on the planned behaviour (not on a missing module).
- **GREEN task 3** (`703650f`).
- No REFACTOR commit. `workflow.tdd_mode` is not enabled, so `check tdd-red-evidence` was not run; RED was inspected by hand.
- Task 1 is the tracer: committed as `feat` (`8eb55e6`), verify re-run green before expansion.

## Task Commits

1. Task 1 (tracer): `8eb55e6` feat
2. Task 2: `2fce9e9` test, `24b6714` feat
3. Task 3: `c195d36` test, `703650f` feat
4. Fix of two existing tests broken by the new tags: `91c08a5`

## Deviations from Plan

**1. [Rule 1 - Bug] Existing tests asserted exactly three STREAM_TAGS**
- **Found during:** Task 2 and the full suite run after Task 3
- **Issue:** `rng.test.ts` (`Set(Object.values(STREAM_TAGS)).size === 3`) and `session.test.ts` (same assertion) fail once `truth`, `deal`, `play` join the tags. The plan said to keep existing tests unchanged, which is impossible with the new tags.
- **Fix:** `rng.test.ts` expects 6; `session.test.ts` (outside `files_modified`) now checks the three module-2 streams by name. Intent preserved.
- **Files modified:** web/tests/rng.test.ts, web/tests/session.test.ts
- **Commit:** `24b6714` (rng test, in RED), `91c08a5` (session test)

**2. [Rule 3 - Blocking] Timeouts of heavy statistical tests under parallel load**
- **Found during:** full suite run
- **Issue:** the 100 000-draw chi-square test timed out at 5 s with one `expect` per draw while other files ran in parallel.
- **Fix:** one `expect` per batch and explicit timeouts (30 s, 60 s for the binomial tests).
- **Commits:** `703650f`, `91c08a5`

**3. [Rule 2 - Missing critical] Optional `stats` argument on `mixQuantile`**
- The plan requires a test of "at most 60 iterations"; the iteration count was not observable, so `mixQuantile(m, q, stats?)` records it. Exported constant `QUANTILE_MAX_ITER = 60`.

**Total deviations:** 3 auto-fixed. **Impact:** none on the contract of the plan.

## Issues Encountered

- A first full-suite run showed 2 failures, a later one 1: the first extra failure was a timing flake, not reproduced after the timeout fix. The final full run passes (66 files, 1957 tests) and `npm --prefix web run check` reports 0 errors.
- Commit `24b6714` leaves `session.test.ts` red until `91c08a5`; the history is otherwise green.

## Known Stubs

None.

## Threat Flags

None. T-04-03 and T-04-04 are mitigated as planned (distinct tags tested, "distincts" wording enforced by a test, bounded quantile with a bimodal test); no package was added (T-04-SC).

## Next Phase Readiness

04-04 (exact engine) and 04-05 (Gibbs) can import `constants`, `priors`, `special`, `draws` and `drawRng`. `betaCdf` throws if a fraction does not converge (never seen for the tested ranges, a+b up to 200).

## Self-Check: PASSED

- All created files present; commits `8eb55e6`, `2fce9e9`, `24b6714`, `c195d36`, `703650f`, `91c08a5` are ancestors of HEAD.
- Acceptance greps: PRIOR_IDS 1, mixQuantile 1, EXACT_BUDGET 1, `.sort()` 0, Rational in test 23, 0x74727574 1, sfc32 1, distincts 1, independent 0, binomialDraw 1, Math.random 0, betaCdf in draws test 4.
- Verification: full vitest suite and `npm --prefix web run check` pass.
