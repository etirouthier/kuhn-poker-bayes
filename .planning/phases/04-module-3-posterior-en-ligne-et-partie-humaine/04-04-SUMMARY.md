---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
plan: 04
subsystem: core-posterior
tags: [beta-mixture, exact-posterior, typescript, vitest, oracle, sampling]

requires:
  - phase: 04-01
    provides: posterior.json (8 datasets x 3 priors) and the Python oracle
  - phase: 04-02
    provides: priors, constants, lBeta/mixQuantile/mixCdf/mixPdf, betaDraw, drawRng
  - phase: 03
    provides: PatternCounts, countPatterns, patternEntries, ParamName
provides:
  - stats.ts: ObservedHand (no c1 on a hidden hand), toEstHand, SufficientStats, sufficientStats, addCounts
  - mixture.ts: typeTable, exactStateCount (O(N), before any construction), buildExact (two sweeps), ExactPosterior, sampleExact
  - posterior.ts: posteriorAt facade, PosteriorResult, ParamPosterior, priorDensity, densityGrid, PosteriorError (re-export)
  - error.ts: PosteriorError with kind impossible / bug / budget
affects: [04-05, 04-06, 04-07, 04-08, 04-10]

actuals:
  tokens: 10500
  tasks: 3
  commits: 5
plan_head_before: 31c0542fd684d6458ab02f792153e2b17b532650
plan_head_after: f15f0e0697f0f4ca4c1a24436d3ad743df8b1ca2

tech-stack:
  added: []
  patterns:
    - "posterior as a product of two state tables (path 1 x path 4), two sweeps, no stored component"
    - "brute-force oracle written in the test (2^H assignments merged by key), independent of the engine"
    - "statistical tests for sampling: 4 standard errors on the mean, KS under 1.95/sqrt(n)"

key-files:
  created:
    - web/src/core/posterior/stats.ts
    - web/src/core/posterior/mixture.ts
    - web/src/core/posterior/posterior.ts
    - web/src/core/posterior/error.ts
    - web/tests/golden.posterior.test.ts
    - web/tests/posterior-mixture.test.ts
  modified: []

key-decisions:
  - "PosteriorError lives in its own module error.ts and posterior.ts re-exports it: mixture.ts must throw it and posterior.ts imports mixture.ts, so defining it in posterior.ts would be a cycle"
  - "exactStateCount uses a closed form (for each m0 the admissible m1 form an interval), O(N), independent of typeTable's loops; a test checks both agree on 50 random games"
  - "No reachable state is PosteriorError('impossible'); a non-finite maximum log-weight is 'bug'; never a uniform posterior"
  - "Quantile tails are the literal 0.025 and 0.975 (not (1 - CREDIBLE_LEVEL) / 2, which is 0.025000000000000022 in floating point)"

patterns-established:
  - "A posterior result is a pure function of (counts, prior): same inputs, bit-identical numbers"
  - "Heavy statistical tests build their draws lazily so that a failing sampler fails only its own tests"

requirements-completed: [LIVE-04, REF-04]

duration: 45min
completed: 2026-12-16
status: complete

coverage:
  - id: D1
    description: "Exact posterior of the six parameters from pattern counts only; component count equals components.aggregated and means match the Python oracle to 1e-12 on 8 datasets x 3 priors"
    requirement: REF-04
    verification:
      - kind: unit
        ref: "web/tests/golden.posterior.test.ts#prior spec/flat/wrong : composantes et moyennes de chaque jeu"
        status: pass
    human_judgment: false
  - id: D2
    description: "CDF at 1/2, q025 and q975 match the oracle to 1e-12 on every dataset x prior x parameter"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/golden.posterior.test.ts#CDF en 1/2 et quantiles q025, q975 de chaque jeu"
        status: pass
    human_judgment: false
  - id: D3
    description: "Empty cases: zero hand gives the prior, one hidden hand gives exactly two components, no hidden hand gives one, phi without data equals a/(a+b) to 1e-15; 50 random games agree with a brute force on means (1e-12) and on the number of distinct components"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/posterior-mixture.test.ts#zero main et cas simples; force brute independante"
        status: pass
    human_judgment: false
  - id: D4
    description: "State count computed before construction, monotone under added hidden hands, switch under Nash between hands 250 and 550 with exact at k-1 and budget at k; construction at about 9e5 states well under 1500 ms"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/posterior-mixture.test.ts#taille calculee avant toute construction; cout de la construction"
        status: pass
    human_judgment: false
  - id: D5
    description: "Densities on the 103-point grid without NaN (prior density on the same grid, Beta(1, 3) is 3 at 0); exact i.i.d. sampling of the mixture (mean within 4 standard errors, KS under 1.95/sqrt(n), shuffled order, deterministic)"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/posterior-mixture.test.ts#densite sur la grille du graphique; echantillonnage i.i.d."
        status: pass
    human_judgment: false
---

# Phase 4 Plan 04: Exact posterior engine Summary

**Exact posterior of J1's six parameters as a mixture of Beta products built from pattern counts only (two state tables, two sweeps, no stored component), with the `posteriorAt` facade, 103-point densities, and i.i.d. exact sampling; the component counts and means, CDF at 1/2 and 2.5 % / 97.5 % quantiles equal the Python oracle to 1e-12.**

## Performance

- **Duration:** about 45 min
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files:** 6 created, none modified

## Accomplishments

- `stats.ts`: `sufficientStats(counts)` reads only the 60 pattern cells; a hidden path with a known card, or a revealed path without one, raises a `RangeError`. `ObservedHand` has no `c1` field when `shown` is false.
- `mixture.ts`: `typeTable` enumerates the reachable (m0, m1, m2) states of one path with the log multiplicity by log-sum-exp; `buildExact` sweeps the S1 x S4 product twice (maximum, then accumulation of the per-card tables W_c) and keeps no component; marginals come out in (m, x) increasing order.
- `posterior.ts`: `posteriorAt(counts, prior, seed)` returns means, equal-tail 95 % intervals (`mixQuantile` at 0.025 and 0.975), widths and densities; at or beyond `EXACT_BUDGET` states it throws `PosteriorError('budget')`, the branch plan 04-05 replaces by Gibbs.
- Agreement with the oracle: component counts equal `components.aggregated` on all 24 records; means, CDF in 1/2 and quantiles within 1e-12 for all 144 values of each kind.
- Under Nash the exact posterior stops fitting the budget in the 250 to 550 hand window (asserted), exact at k - 1, budget at k.
- Construction at 909 181 states (n1 = 20/20/20, n4 = 15/15/15) with the six means takes about 400 ms under Vitest (bound 1 500 ms, best of three).

## Task Commits

1. Task 1 (tracer): `feat` engine, golden means and components
2. Task 2: `test` RED (4 density tests fail), `feat` GREEN (densities, priorDensity, densityGrid)
3. Task 3: `test` RED (5 sampling tests fail on a throwing stub), `feat` GREEN (sample, sampleExact)

See `git log --oneline 31c0542..HEAD` for the hashes (5 commits before this summary).

## TDD record (tasks 2 and 3)

The plan is `type: execute` with `tdd="true"` on tasks 2 and 3; `workflow.tdd_mode` is not enabled, so `check tdd-red-evidence` was not run. RED was inspected by hand.

- **RED task 2:** 4 of 20 tests failed on the planned behaviour (`densityGrid`, `priorDensity` missing, empty densities); the CDF/quantile, brute-force, empty-case and determinism tests were already green because the tracer had already produced `lo`/`hi` and exact means. They act as characterisation tests.
- **RED task 3:** `sample` was committed in the tracer as a throwing stub, so the 5 sampling tests fail on `PosteriorError: sample: pas encore implemente`; the budget, monotonicity, switch and cost tests were already green (they depend on code from the tracer).
- No REFACTOR commit.
- Tracer feedback gate: `workflow.human_verify_mode` is end-of-phase and the tracer verify is automated only; it was re-run end to end (vitest golden.posterior + purity, svelte-check, tsc) and passed before expansion.

## Deviations from Plan

**1. [Rule 3 - Blocking] `PosteriorError` placed in `error.ts`**
- **Found during:** Task 1
- **Issue:** the contract puts `PosteriorError` in `posterior.ts`, but `mixture.ts` throws it and `posterior.ts` imports `mixture.ts`: a cycle.
- **Fix:** new `web/src/core/posterior/error.ts`; `posterior.ts` re-exports `PosteriorError`, so consumers still import it from `posterior.ts`.
- **Files:** web/src/core/posterior/error.ts, posterior.ts, mixture.ts
- **Commit:** the tracer commit

**2. [Rule 1 - Spec precision] Quantile tails written as literals**
- `(1 - CREDIBLE_LEVEL) / 2` is `0.025000000000000022` in floating point, which would shift every quantile by a hair for no reason. `posterior.ts` uses the literals 0.025 and 0.975 (D-09), with a comment.

**3. [Plan precision] Prior Beta functions left out of the log-weights**
- The plan says to subtract `lBeta` of the prior from the table L_c. That term is a constant of the whole mixture and cancels in the normalisation (and in the maximum shift), so it is omitted with a comment; the means match the oracle to 1e-12 regardless.

**4. [Test mechanics] Timeouts as a number, not an options object**
- The plan's `{ timeout: 30_000 }` is the Vitest 3 signature, removed in Vitest 4 (the repo uses 5.1.2): an options object as the third argument throws at collection. Tests use the numeric third argument, with a comment containing the word "timeout" for the acceptance grep.

**Total deviations:** 4 (1 Rule 3, 1 Rule 1, 2 plan precisions). **Impact:** none on the contract.

## Issues Encountered

- A first draft of the sampling test drew the sample at `describe` time, so a failing sampler failed the whole file at collection; the draws are now computed lazily.
- Cost remark, not tested: `typeTable` is O(states x fibre length). With a single hidden type per path the product S1 x S4 stays small only if N stays under about 1 000 per path; the budget bounds the product, not S1 alone. In the measured regimes (Nash and the six-type worst case) the cost is a few hundred ms at 1e6 states.

## Known Stubs

None.

## Threat Flags

None. T-04-08 is mitigated (state count first, `>= EXACT_BUDGET` raises `budget`, cost test); T-04-09 is mitigated (input is `PatternCounts`, `ObservedHand` has no `c1` on a hidden hand, `grep -cE "\.c1\b" mixture.ts` is 0); no package added (T-04-SC).

## Next Phase Readiness

04-05 (Gibbs) can replace the `budget` branch of `posteriorAt` without changing its signature (`_seed` is already in the signature) and throw `PosteriorError` from `error.ts`. 04-07 can call `sampleExact(stats, prior, 20000, drawRng(seed, 8, 0))` for action values. Contract details for the next plans: `ExactPosterior.marginal(param)` returns a normalised `BetaMixture`; `densityGrid()` is shared by the posterior and the prior densities.

## Self-Check: PASSED

- Files present: stats.ts, mixture.ts, posterior.ts, error.ts, golden.posterior.test.ts, posterior-mixture.test.ts.
- Commits present (ancestors of HEAD): the five task commits of `31c0542..HEAD`.
- Acceptance greps: `export function posteriorAt` 1, `export function exactStateCount` 1, `posterior.json` in golden 3, `.c1` in mixture.ts 0, `q025` in golden 3, `export function priorDensity` 1, "brute|force" in the mixture test 11, `EXACT_BUDGET` in posterior.ts 4, `.sort()` without comparator in mixture.ts 0, `timeout` in the mixture test 2.
- Verification: `npm --prefix web test` (68 files, 1989 tests) and `npm --prefix web run check` (0 errors) pass.
