---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
plan: 05
subsystem: core-posterior
tags: [gibbs, rao-blackwell, split-rhat, sfc32, typescript, vitest]

requires:
  - phase: 04-02
    provides: drawRng (sfc32), betaDraw, binomialDraw (Knuth), constants (GIBBS_*, HIST_BINS, DIAG_MAX)
  - phase: 04-04
    provides: SufficientStats, exactStateCount, buildExact, posteriorAt facade, PosteriorError
provides:
  - gibbs.ts: gibbsPosterior, sweep, buildModel, rbMixture, splitRhat, splitProb, maxRhat
  - posteriorAt switches exact to Gibbs at EXACT_BUDGET states (method gibbs, diag per parameter, histogram steps true)
affects: [04-07, 04-08, 04-10]

actuals:
  tokens: 8100
  tasks: 3
  commits: 5
plan_head_before: fcab9bc304ed3c118e2bf5e4edd6ef7b4c26d703
plan_head_after: 985b0c599375c82a51a137cb6b2eb0f916b41cf3

tech-stack:
  added: []
  patterns:
    - "Gibbs on sufficient statistics: one Knuth binomial per hidden type, six Beta conditionals per sweep"
    - "Displayed numbers from the Rao-Blackwell mixture of retained (m, x) states; raw draws only for R-hat and the histogram"
    - "Chain seed drawRng(seed, lane0 + c, 0), independent of the hand"
    - "R-hat computed lazily on first access of GibbsPosterior.rhat"

key-files:
  created:
    - web/src/core/posterior/gibbs.ts
    - web/tests/posterior-gibbs.test.ts
  modified:
    - web/src/core/posterior/posterior.ts
    - web/tests/posterior-mixture.test.ts

key-decisions:
  - "histogram(param) returns HIST_BINS + 1 edges in xs and HIST_BINS densities in ys (steps: true means one step per bin); the exact branch keeps equal-length xs and ys"
  - "GibbsPosterior exposes chainDraws (one array per chain) next to the concatenated draws, so the stuck-chain test and R-hat read the same data"
  - "rhat is a lazy getter: the action-value run of 04-07 does not pay for it"
  - "Constant sequences that disagree give R-hat = Infinity, identical constant sequences give 1, never NaN"
  - "Any non-PosteriorError Error thrown inside a chain (for example a vanished Gamma sum in betaDraw) is rethrown as PosteriorError('bug')"

patterns-established:
  - "A posterior result stays a pure function of (counts, prior, seed): same inputs, bit-identical numbers"

requirements-completed: [LIVE-04]

duration: 25min
completed: 2026-12-16
status: complete

coverage:
  - id: D1
    description: "Beyond EXACT_BUDGET, posteriorAt returns method gibbs with components null and chains/iters/burn set; exact at k - 1 hands, Gibbs at k (the method is a function of the counts)"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/posterior-gibbs.test.ts#posteriorAt au-dela du budget"
        status: pass
      - kind: unit
        ref: "web/tests/posterior-mixture.test.ts#sous Nash, la bascule vers Gibbs tombe entre la main 250 et la main 550 ; exact a k - 1, Gibbs a k"
        status: pass
    human_judgment: false
  - id: D2
    description: "Forced Gibbs agrees with the exact posterior on every dataset of posterior.json and every prior: means within 0.02, 2.5 % and 97.5 % bounds within 0.03"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/posterior-gibbs.test.ts#Gibbs force contre le posterior exact (posterior.json)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Split R-hat per parameter returned with the result: 0.99 to 1.02 on i.i.d. chains, above 2 on separated constant chains, at most 1.05 on 20 simulated sets at the retained setting, above 1.05 on at least half of them at 4 x 40"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/posterior-gibbs.test.ts#R-hat scinde; reglages retenus et reglage court"
        status: pass
    human_judgment: false
  - id: D4
    description: "Drawing histogram (40 bins of width 1/40, normalised) separate from the displayed numbers, which equal the quantiles and mean of the Rao-Blackwell mixture; NaN or null split probability raises PosteriorError bug"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/posterior-gibbs.test.ts#histogramme de dessin; garde NaN"
        status: pass
    human_judgment: false
  - id: D5
    description: "Near the edges (Nash and extreme J1, 100 hands, 3 priors) bounds within 0.03 of exact and no stuck chain; long games: 5 000 hands under 1 000 ms, 20 000 hands under 2 000 ms with theta_V within 0.01 of 1/6"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/posterior-gibbs.test.ts#pres des bords; longues parties"
        status: pass
    human_judgment: false

---

# Phase 4 Plan 05: Gibbs posterior beyond the exact budget Summary

**Gibbs sampler on the sufficient statistics (Knuth binomial per hidden type, six Beta conditionals, sfc32 chains independent of the hand) with Rao-Blackwell numbers, split R-hat per parameter and a drawing histogram, taking over from the exact mixture at `EXACT_BUDGET` states in `posteriorAt`.**

## Performance

- **Duration:** about 25 min
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files:** 2 created, 2 modified (4 files, 635 insertions)

## Accomplishments

- `gibbs.ts`: `sweep` draws, for each hidden type and each of its two candidate cards, one binomial (Knuth splitting from `binomialDraw`) with `splitProb`, then the six Beta conditionals; four chains of 1 200 sweeps (200 warm-up) on `drawRng(seed, lane0 + c, 0)`, uniform starts; `marginal(param)` is the empirical mixture of the Beta conditionals over the retained (m, x) states (identical states merged, increasing order).
- `posteriorAt` switches to Gibbs when `exactStateCount(stats) >= EXACT_BUDGET`: `method: 'gibbs'`, `components: null`, `chains/iters/burn` set, `diag` = split R-hat per parameter, `density` = histogram with `steps: true`. Mean, bounds and width come from the mixture (`mixMean`, `mixQuantile`), asserted equal to the direct call in a test.
- Against the exact posterior on the 8 datasets x 3 priors of `posterior.json`: means within 0.02 and bounds within 0.03 (tolerances of the plan, all met).
- At the retained setting the maximal R-hat is at most 1.05 on 20 simulated sets; the 4 x 40 setting without warm-up exceeds 1.05 on at least half of them.
- Near the edges (Nash J1 with theta_D = 0, phi_R = 1; extreme J1 theta_V = 0.005, phi_R = 0.995; 100 hands; 3 priors; 3 histories each) the bounds stay within 0.03 of exact and no chain is stuck at a border.
- Long games under Vitest: the 5 000-hand test (history simulation, one checked call, three timed calls) lasts 405 ms and the 20 000-hand test 526 ms, so a call is well under the bounds of 1 000 and 2 000 ms; per-call times were not recorded separately.

## Task Commits

1. Task 1 (tracer): `6f25f56` feat, Gibbs engine and the `posteriorAt` branch, tests against the exact posterior
2. Task 2: `b60bdd2` test (RED), `45819b9` feat (GREEN): split R-hat, histogram, diag
3. Task 2 side effect: `d85d4ca` test, the 04-04 switch test now expects Gibbs at the budget
4. Task 3: `985b0c5` test, edges, long games, cost

## TDD record (task 2)

`workflow.tdd_mode` is not enabled and the plan is `type: execute`, so `check tdd-red-evidence` was not run; RED was inspected by hand.

- **RED:** 6 of 19 tests failed on the planned behaviour: four on `PosteriorError: splitRhat: pas encore implemente`, one on `histogram: pas encore implemente`, one on the Gibbs density (`steps` false, `diag` null). The `splitProb` and `sweep` guard tests were already green because `splitProb` is needed by the tracer's sweep; they are characterisation tests.
- **GREEN:** `splitRhat`, `histogramOf`, `diag` and `steps: true` in `posteriorAt`; 32 of 32 tests pass.
- No REFACTOR commit.
- Task 3: the implementation already existed, so its tests were green on first run (characterisation of edges, long games and cost).
- Tracer feedback gate: `human_verify_mode` is end-of-phase and the tracer verify is automated only; it was re-run end to end (vitest posterior-gibbs, golden.posterior, purity, then svelte-check and tsc) and passed before expansion.

## Deviations from Plan

**1. [Rule 1 - Bug] The 04-04 switch test asserted the old budget error**
- **Found during:** Task 3 (full run of the suite)
- **Issue:** `posterior-mixture.test.ts` asserted that `posteriorAt` throws `PosteriorError('budget')` at the switch hand; replacing the budget branch by Gibbs makes that obsolete (the plan calls this test "étendu ici à la branche Gibbs").
- **Fix:** the test now asserts `method` `exact` at k - 1 and `gibbs` at k.
- **Files modified:** web/tests/posterior-mixture.test.ts
- **Commit:** `d85d4ca`

**2. [Plan precision] `rhat` is a lazy getter and `GibbsPosterior` has extra fields**
- The contract lists `rhat` as a field. It is a getter evaluated on first access, structurally identical for callers, so the tracer could keep `splitRhat` as a stub until task 2 and the action-value run (04-07) does not pay for it. `chains`, `iters`, `burn` and `chainDraws` are added to the contract.

**3. [Plan precision] Histogram axis**
- The plan says "`xs` les bords": `xs` has 41 edges and `ys` 40 densities (one step per bin). The exact branch keeps equal-length `xs` and `ys` (103 points). The chart of 04-10 (`densityPath(xs, ys, scale, steps)`) must read the two shapes accordingly.

**4. [Test mechanics] Timeouts as a number**
- Vitest 5 (repo version 5.1.2) takes the timeout as the third numeric argument, as noted in 04-04; tests use `60_000`.

**Total deviations:** 4 (1 Rule 1, 3 plan precisions). **Impact:** none on the contract beyond the histogram shape and the extra fields.

## Issues Encountered

- `web/node_modules` was absent in the worktree: installed from the approved lockfile with `npm --prefix web ci` (no package added).
- The acceptance grep `grep -c "mulberry32" gibbs.ts == 0` forced the header comment to avoid the name; it now says "the 32-bit generator of the deals".

## Known Stubs

None.

## Threat Flags

None. T-04-10 is mitigated (`splitProb` raises `PosteriorError('bug')` on a null or non-finite total, a non-finite Beta draw or any error thrown inside a chain is rethrown as `bug`; tests on `splitProb` and on a NaN state in `sweep`). T-04-11 is mitigated (R-hat per parameter returned in `diag`; the display threshold `DIAG_MAX` is applied by the interface in 04-10; threshold tests at both settings). No package added (T-04-SC).

## Next Phase Readiness

- 04-07 can call `gibbsPosterior(stats, prior, seed, { lane0: 4, iters: EV_GIBBS_ITERS, burn: EV_GIBBS_BURN })` and read `draws`.
- 04-08 receives `PosteriorError('bug')` from `splitProb` and from chain failures.
- 04-10 reads `diag` (compare `maxRhat(diag)` with `DIAG_MAX`) and the histogram shape described in deviation 3.

## Self-Check: PASSED

- Files present: gibbs.ts, posterior-gibbs.test.ts, posterior.ts, posterior-mixture.test.ts.
- Commits present (ancestors of HEAD): `6f25f56`, `b60bdd2`, `45819b9`, `d85d4ca`, `985b0c5`.
- Acceptance greps: `export function gibbsPosterior` 1, `mulberry32` 0, `drawRng` 3, `gibbsPosterior` in posterior.ts 2, `export function splitRhat` 1, `'bug'` 5, `HIST_BINS` 7, `20000|20_000` 2, `timeout` 1.
- Verification: `npm --prefix web test` (70 files, 2052 tests) and `npm --prefix web run check` (0 errors) pass.
