---
phase: 03-module-2-estimation-et-match
plan: 06
subsystem: web-engine
tags: [estimation, repetitions, batches, naive, em, statistics, typescript]
status: complete

requires:
  - phase: 03-module-2-estimation-et-match
    provides: "em, naive, PatternCounts, streamRng (03-02); summarize, ParamName (03-03, 03-04)"
provides:
  - "web/src/core/learn/history.ts: sampleCounts (pattern counts without hand objects, same stream consumption as simulateHistory)"
  - "web/src/core/learn/repetitions.ts: REPETITIONS, DEFAULT_REPETITIONS, REPETITION_SIZES, SizeResult, RepetitionRecord, ParamStats, createRepetitionRunner, summarizeParam, notConvergedCount"
  - "web/src/state/batches.ts: BATCH_BUDGET_MS, BatchIo, runBatches, browserBatchIo"
affects: [03-13]

actuals:
  tokens: 8100  # chars/4 over the realized diff (git diff -U0 39bea23..HEAD, before this SUMMARY)
  tasks: 2
  commits: 3
plan_head_before: 39bea235196f780ad5292a553b460a3f507ece27
plan_head_after: 729e4bd37fcf03c8b937b5999c3f0faab4f70c96

tech-stack:
  added: []
  patterns:
    - "one repetition is a pure function of ONE sequential stream (streamRng(seed, 'reps')): 500 repetitions begin with the 200 of the same seed"
    - "clock, timer and hand-back to the UI live only in state/batches.ts, injected through BatchIo and Timers; core stays pure"
    - "a failed EM run carries all-null parameters and its status; statistics skip nulls and count them apart (noData)"

key-files:
  created:
    - web/src/core/learn/repetitions.ts
    - web/src/state/batches.ts
    - web/tests/repetitions.test.ts
    - web/tests/batches.test.ts
  modified:
    - web/src/core/learn/history.ts

key-decisions:
  - "RepetitionRecord.index counts from 1 (as hands are numbered from 1)"
  - "A repetition whose EM did not end ok stores null parameters (status says why): summarizeParam counts it in noData for the EM and notConvergedCount counts only status ok runs that hit the cap (D-15)"
  - "runBatches calls yieldToUi after every batch, the last one included (ceil(total / batch) yields); cancellation is read only at the start of a batch, so done is always exactly the finished steps"
  - "browserBatchIo takes optional Timers and now() so the browser wiring is testable without a real timer"

patterns-established:
  - "Statistics over estimates skip null explicitly and report the skipped count; no value is ever substituted"

requirements-completed: [EST-06]

coverage:
  - id: D1
    description: "A repetition draws one history per size (100, 1 000, 10 000) from the shared repetition stream and computes naive and EM; same seed gives the same records and a short series is the prefix of a long one"
    requirement: EST-06
    verification:
      - kind: unit
        ref: "web/tests/repetitions.test.ts#createRepetitionRunner"
        status: pass
    human_judgment: false
  - id: D2
    description: "Per size and method statistics: count, noData, mean, sd, bias, normal CI of the bias, degenerate; non-converged EM runs counted per size; never NaN"
    requirement: EST-06
    verification:
      - kind: unit
        ref: "web/tests/repetitions.test.ts#summarizeParam"
        status: pass
      - kind: unit
        ref: "web/tests/repetitions.test.ts#notConvergedCount"
        status: pass
    human_judgment: false
  - id: D3
    description: "Batched execution yields to the UI between batches, never runs two steps at once, cancels between batches keeping exactly the finished repetitions, and gives the same records whatever the batch budget"
    requirement: EST-06
    verification:
      - kind: unit
        ref: "web/tests/batches.test.ts#runBatches"
        status: pass
    human_judgment: false
  - id: D4
    description: "The repetition screen (plan 03-13) stays responsive for 100 to 500 repetitions in a real browser"
    requirement: EST-06
    human_judgment: true
    rationale: "Real-browser responsiveness of the UI is not asserted by the engine tests; plan 03-13 owns the screen."
---

# Phase 3 Plan 06: Repetition engine and batch executor Summary

**A repetition engine that draws naive and EM estimates at three history sizes from one sequential stream, with statistics that skip missing data and a main-thread batch executor that yields to the UI and cancels cleanly.**

## Accomplishments

- `sampleCounts(net, n, rng)` in `history.ts`: pattern counts of `n` hands with no hand objects. It makes one `sampleHand` call per hand, so it advances the stream exactly as `simulateHistory` does. A test checks equal counts and an equal next draw.
- `createRepetitionRunner(p1, p2, rng)` builds the network once. Each `next()` draws a history at each size in `REPETITION_SIZES` and computes `naive` and `em` with the engine defaults (start 1/2, tol 1e-9, 200 iterations).
- `summarizeParam` and `notConvergedCount` give per size and per method: `count`, `noData`, mean, sd, bias (mean minus truth), the normal 95 % CI of the bias (null and `degenerate` when the sd is zero) and the number of EM runs that reached the 200-iteration cap.
- `runBatches` and `browserBatchIo` in `state/batches.ts`: batches of 25 ms with at least one step each, a `yieldToUi` after every batch, progress after every batch, cancellation read between batches. The clock and timer are injectable.
- 32 new tests across two files. The full suite is 1628 tests in 50 files and passes. `npm --prefix web run check` reports 0 errors and 0 warnings.

**Timing mark for plan 03-13.** 48 repetitions (3 sizes each, jsdom-free vitest worker) took 379 ms, about 8 ms per repetition including warm-up. That extrapolates to about 4 s for 500 repetitions, under the 5 s budget but above the RESEARCH Q3 estimate of 2.7 s. The container is not a desktop machine, so the screen should still cut it into 25 ms batches as planned.

## Task Commits

1. Task 1 (tracer, TDD) RED: `1394d54` test(03-06): failing tests and contract stubs
2. Task 1 GREEN: `abca8d4` feat(03-06): runner, statistics, `sampleCounts`, `batches.ts`
3. Task 2: `729e4bd` test(03-06): batch executor tests

Tracer gate: after Task 1 the plan's automated verify (`npm --prefix web test -- repetitions history purity && npm --prefix web run check`) was re-run and passed (30 tests, 0 type errors), so expansion to Task 2 proceeded.

## TDD Gate Compliance

- **RED (Task 1):** `1394d54`. The target tests fail on assertions of the planned behaviour (13 of 17 fail; the 4 that pass are constants and an invalid-input check that the stubs satisfy). Semantic assessment: the failures are `expected 0 to be 1`, `expected null to be close to 0.7`, and similar assertion errors, not import, syntax or load faults. To get assertion failures instead of an import error, the RED commit carries contract stubs (types, constants, wrong-valued bodies); they are replaced in the GREEN commit. `gsd_run check tdd-red-evidence` was not run because this is a `type: execute` plan and `workflow.tdd_mode` is not enabled.
- **GREEN (Task 1):** `abca8d4`, 17 repetition tests pass.
- **Task 2:** the tests were written after the implementation, because the plan places `batches.ts` in Task 1 (the tracer). They therefore pass on first run and there is no RED commit for them. A mutation check stands in for it: removing the `yieldToUi` call makes 7 tests fail, and removing the time-budget condition makes 8 fail; both were reverted.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Task 2 test helper did not advance the fake clock**
- **Found during:** Task 2
- **Issue:** the cancellation test that reuses the real runner called the step without advancing the fake time, so the 8 steps ran as one batch and the cancellation never fired.
- **Fix:** the step now advances the fake clock by 10 ms.
- **Files modified:** `web/tests/batches.test.ts`
- **Commit:** `729e4bd` (fixed before the commit)

### Interpretations of the plan

- The plan says the cancellation "devient vrai au 3e appel de `yieldToUi`" and expects `{ done: 6 }`. A flag raised during the 3rd yield would come after the 3rd batch (`done = 9`). I read it as `isCancelled` returning true on its 3rd call (read before batch 3, so `done = 6`). A second test raises the flag during the 2nd yield, which also gives `done = 6`. The plan's wording matches neither reading exactly; both are covered.
- "Répétitions de taille réduite" for the batching-independence test: the runner's sizes are fixed by the contract, so the test runs 12 real repetitions (about 100 ms) instead of reduced ones.

**Total deviations:** 1 auto-fixed (test bug), 2 interpretation notes. **Impact:** none on the delivered contract.

## Known Stubs

None. The RED-commit stubs were removed in the GREEN commit.

## Threat Flags

None. No network, auth or file access was added, no package was added, and there is no Web Worker.

## Notes for plan 03-13

- `RepetitionRecord.index` is 1-based.
- A failed EM run has all-null EM parameters; `summarizeParam(..., 'em', ...)` counts it in `noData`. Real runs from the trop_prudent profile with Nash J2 never failed in the tests.
- `runBatches` calls `onProgress` after each batch and never after a cancellation, so the screen reads `done` from the return value for the final count.
- The `e2e` specs were not touched (Playwright cannot run in this container).

## Self-Check: PASSED

- Files exist: `web/src/core/learn/repetitions.ts`, `web/src/state/batches.ts`, `web/tests/repetitions.test.ts`, `web/tests/batches.test.ts` (and `history.ts` modified).
- Commits `1394d54`, `abca8d4`, `729e4bd` are on the branch.
- Acceptance criteria: `createRepetitionRunner` export 1 (>= 1), `setTimeout|performance` in `repetitions.ts` 0 (== 0), `BATCH_BUDGET_MS` in `batches.ts` 2 (>= 1), `sampleCounts` export 1 (>= 1), `cancelled: true` in `batches.test.ts` 4 (>= 1), `yieldToUi` in `batches.test.ts` 3 (>= 1).
- Plan verification: `npm --prefix web test` passes (1628 tests, 50 files); `npm --prefix web run check` reports 0 errors.
