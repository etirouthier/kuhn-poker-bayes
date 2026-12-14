---
phase: 03-module-2-estimation-et-match
plan: 02
subsystem: web-engine
tags: [estimation, em, naive, patterns, seeds, history, typescript]

requires:
  - phase: 03-module-2-estimation-et-match
    provides: em_stop.json, estimators.json, datasets.json oracles (plan 03-01); estep.json and posteriorC1 (phase 1)
provides:
  - "web/src/core/learn/patterns.ts: EstHand, PathId, PATHS, PATTERN_SLOTS, pathOf, isHiddenPath, patternIndex, assertEstHand, countPatterns, patternEntries"
  - "web/src/core/learn/estimate.ts: naive, informativeCounts, expectedCounts, observedLoglik, classifyGain, em (trace, stop rule, null for no data), eStepDetail, EM_TOL, EM_MAX_ITERATIONS, EM_START"
  - "web/src/core/learn/history.ts: simulateHistory, observedHand, HISTORY_SIZES, DEFAULT_HISTORY_SIZE, HistoryHand, History"
  - "web/src/core/rng.ts: fmix32, STREAM_TAGS, deriveSeed, streamRng, DEFAULT_SEED, SEED_MAX, parseSeed"
affects: [03-05, 03-06, 03-07, 03-11, 03-13, 03-14]

actuals:
  tokens: 13200  # chars/4 over the realized diff (git diff -U0 34fa045..HEAD)
  tasks: 3
  commits: 5
plan_head_before: 34fa045c43d611c9c8047cf5b9fe57e568721ce7
plan_head_after: 009d8b96c6ffa46f5f2d9ac064ac322107518d24

tech-stack:
  added: []
  patterns:
    - "a history is 24 pattern counts; naive, EM and E-step detail run on the counts, never hand by hand"
    - "closed-form E-step (likelihood normalised over the candidates), posteriorC1 kept as the test oracle"
    - "separate seed streams: deriveSeed = fmix32(fmix32(seed) xor tag), one sequential generator per stream"
    - "EM never throws on data: status ok | impossible | bug with failedAt; null for a parameter without data"

key-files:
  created:
    - web/src/core/learn/patterns.ts
    - web/src/core/learn/estimate.ts
    - web/src/core/learn/history.ts
    - web/tests/golden.estimators.test.ts
    - web/tests/learn.test.ts
    - web/tests/rng.test.ts
    - web/tests/history.test.ts
  modified:
    - web/src/core/rng.ts

key-decisions:
  - "Hand legality lives in one place (assertEstHand in patterns.ts, built on assertLegalHand): countPatterns and eStepDetail both throw RangeError on an illegal hand, so bad data is never confused with an impossible observation"
  - "em returns theta/phi with null for a parameter whose EM weight is exactly zero at the final point (D-06), while the trace keeps the carried-over previous value as Python does"
  - "On a 'bug' status the offending step stays in the trace (as Python appends before raising); on 'impossible' the trace stops at the last valid step"
  - "eStepDetail explains a showdown-path hand with c1 = null as if hidden, so the estep.json grid (all six paths, no c1) can be compared with posteriorC1"

patterns-established:
  - "RED evidence for a vitest file is captured with the tap-flat reporter on the single target test (-t), because a whole-file run of failing tests with multi-line messages produces non-TAP lines"

requirements-completed: [EST-03, EST-04, EST-05, WEB-05]

coverage:
  - id: D1
    description: "Pattern counts, naive (toBe, null included) and EM with trace, stop_k, converged and null for no-data parameters match the Python reference"
    requirement: EST-03
    verification:
      - kind: unit
        ref: "web/tests/golden.estimators.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Closed-form E-step detail equals posteriorC1 to 1e-15 on the estep.json grid, independent of J2, impossible observation reported without fallback"
    requirement: EST-05
    verification:
      - kind: unit
        ref: "web/tests/learn.test.ts#forme fermee de l'etape E contre posteriorC1"
        status: pass
      - kind: unit
        ref: "web/tests/learn.test.ts#eStepDetail"
        status: pass
    human_judgment: false
  - id: D3
    description: "Pattern EM equals a by-hand EM (line-by-line port kept in the tests) on 20 random histories"
    requirement: EST-04
    verification:
      - kind: unit
        ref: "web/tests/learn.test.ts#EM par motifs contre EM main par main"
        status: pass
    human_judgment: false
  - id: D4
    description: "Seed streams (deriveSeed bijective, three distinct streams, parseSeed bounds) and a history that reads only its own stream, matching the exact enumeration to 4 sigma"
    requirement: WEB-05
    verification:
      - kind: unit
        ref: "web/tests/rng.test.ts"
        status: pass
      - kind: unit
        ref: "web/tests/history.test.ts"
        status: pass
    human_judgment: false

duration: 8 min
completed: 2026-12-14
status: complete
---

# Phase 3 Plan 02: Estimation engine for module 2 Summary

**A history reduces to 24 pattern counts on which the naive estimate, the EM (trace, stop rule, null for no data) and the E-step detail run in closed form, validated against the Python fixtures, with separate seed streams (fmix32 derivation) and a simulated history that reads only its own stream.**

## Performance

- **Duration:** 8 min
- **Started:** 2026-12-14T10:09Z
- **Completed:** 2026-12-14T10:18Z
- **Tasks:** 3 of 3
- **Files:** 8 (7 created, 1 modified)

## Accomplishments

- `patterns.ts`: five paths, 60 slots with 24 reachable, `countPatterns` with a RangeError on any illegal hand, on a null card on a revealed path, on a known card on a hidden path and on `c1 === c2`.
- `estimate.ts`: `naive` equal to Python with `toBe` (null included) on the three datasets and the four `em_stop.json` histories; `em` with the stop rule of Python (`EM_TOL = 1e-9`, 200 iterations, start 1/2) giving the same `stop_k` and `converged` on all five cases (stops at 45, 150, 46, 37 and the 20-iteration cap), exactly `maxIterations` iterations at `tol = 0`. Parameters match to 1e-12, log-likelihood to 1e-10, informative counts are equal integers, EM weights to 1e-12. A parameter without data is `null` (J2 never betting after a check gives `phi = { V: null, D: null, R: null }`).
- `eStepDetail`: candidate rows, likelihoods, normalised weights, computed `total`, `adds` in the order theta then phi; equal to `posteriorC1` to 1e-15 on the four-set by six-hand grid of `estep.json`, with the uniform J2 and with `OTHER_P2`; `{ ok: false, impossible: true }` on an impossible observation.
- Pattern EM equals a by-hand EM (port of `em` and `observed_loglik`, in `learn.test.ts` only) on 20 random histories of 300 hands, 30 iterations at `tol = 0`.
- `rng.ts`: `deriveSeed` bijective per tag (10 000 consecutive seeds, three tags), `parseSeed` exact on 0, 4294967295, 4294967296 and the malformed texts.
- `history.ts`: history drawn by `sampleHand` and `resolve` only, independent of other streams, prefix-stable; pattern frequencies of 100 000 hands within 4 sigma of the exact enumeration.

## Task Commits

1. **Task 1 (tracer): patterns, naive, EM with stop rule against em_stop.json** - `511666e` (feat)
2. **Task 2: E-step detail, anchor on posteriorC1, by-hand EM**
   - RED `aba049f` (test), GREEN `420edeb` (feat)
3. **Task 3: seed streams and simulated history**
   - RED `8645a79` (test), GREEN `009d8b9` (feat)

**Plan metadata:** committed with this SUMMARY (docs).

## TDD Gate Compliance

- Task 2 RED: target `tests/learn.test.ts > eStepDetail : ... > main revelee : une ligne, poids 1, total 1` failed with `TypeError: eStepDetail is not a function`; `gsd-tools check tdd-red-evidence` returned `RED_EVIDENCE_OK` (`target_test_failed`). Semantic assessment: the target ran and failed because the function under test does not exist yet, the intended reason; not a syntax, load or fixture fault. 30 of 63 tests failed in the whole file (all eStepDetail and posteriorC1-grid tests); the other 33 (by-hand EM, countPatterns errors, classifyGain, em arguments) already passed because Task 1 shipped that behaviour.
- Task 3 RED: target `tests/rng.test.ts > streamRng > est reproductible pour une graine et un flux` failed with `TypeError: streamRng is not a function`; `RED_EVIDENCE_OK`. Same semantic assessment. `history.test.ts` failed to load (module missing) in the same commit; it is not the recorded target.
- RED precedes GREEN in both tasks (`test(03-02)` then `feat(03-02)`); no REFACTOR commit was needed. Evidence records live in the self-ignoring `.gsd/tdd-evidence/03-02/` and are not committed.
- Task 1 is `type="tracer"` with `tdd="true"`: feature and tests landed in one `feat` commit, as the plan shapes it (the tracer proves the slice end to end against the fixtures). The tracer gate ran in `end-of-phase` mode with an automated-only verify: tests, purity and type check re-ran green before expansion.

## Files Created/Modified

- `web/src/core/learn/patterns.ts` - paths, slots, `countPatterns`, `assertEstHand`, `patternEntries`
- `web/src/core/learn/estimate.ts` - naive, closed-form E-step, EM, `eStepDetail`
- `web/src/core/learn/history.ts` - `simulateHistory`, `observedHand`, sizes
- `web/src/core/rng.ts` - stream derivation and `parseSeed`
- `web/tests/golden.estimators.test.ts`, `learn.test.ts`, `rng.test.ts`, `history.test.ts` - oracles and properties

## Decisions Made

See `key-decisions` in the frontmatter. Downstream web plans (03-05, 03-06) should read two points: `em` exposes `theta`/`phi` with `null` for no-data parameters but the `trace` keeps the carried-over value (a chart of the trace must not plot a `null`); and an `em` result with `status !== 'ok'` has `weights: null` and `failedAt` set, so the screen must branch on `status`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Zero-probability assignments of the joint table broke the frequency test**
- **Found during:** Task 3 (GREEN), `history.test.ts`
- **Issue:** `joint(net).entries()` also lists assignments outside the game tree (for example `a1=mise, a2=suit, a3=suit`) with probability zero; `pathOf` rightly refused them, so the exact-frequency test threw `RangeError` on correct production code.
- **Fix:** the test skips entries whose probability is zero (`sample.test.ts` already tolerates them). No production change.
- **Files modified:** `web/tests/history.test.ts`
- **Commit:** `009d8b9`

**2. [Rule 2 - Additive] `assertEstHand` extracted in patterns.ts**
- **Found during:** Task 2
- **Issue:** `eStepDetail` needs the same legality check as `countPatterns` (RangeError on illegal hands) but without the hidden-path rule, since the `estep.json` grid explains showdown paths as hidden.
- **Fix:** one exported `assertEstHand(hand, label)` shared by both; `countPatterns` adds the hidden/revealed rule on top. Behaviour of `countPatterns` is unchanged.
- **Files modified:** `web/src/core/learn/patterns.ts`
- **Commit:** `420edeb`

---

**Total deviations:** 2 (1 Rule 1 test bug, 1 Rule 2 additive refactor). **Impact:** none on the contract or on any planned field; `assertEstHand` is an extra export.

## Issues Encountered

- The container had no `web/node_modules`; ran `npm --prefix web ci` from the approved lockfile (nothing added or changed).
- Whole-file RED reports with multi-line vitest messages contain non-TAP lines and are classified `invalid_record`; the RED evidence was captured on the single target test with the `tap-flat` reporter instead.
- The e2e specs and Playwright were not touched by this plan.

## User Setup Required

None - no external service configuration required.

## Known Stubs

None.

## Threat Flags

None. No network endpoint, auth path or trust-boundary change. T-03-04 mitigated (status `impossible` or `bug` with `failedAt`, loop bounded by `maxIterations`, `z === 0` gives null, never NaN); T-03-05 (purity test scans `learn/` and `rng.ts`, green; no `Math.random`, `Date.now` or browser global); T-03-06 (`parseSeed` is `^\d{1,10}$` plus the `SEED_MAX` bound, tested at 0, SEED_MAX and SEED_MAX + 1); T-03-SC: no package added.

## Verification

- `npm --prefix web test`: 44 files, 1480 tests pass (includes `golden.estimators`, `learn`, `rng`, `history`, `sample`, `golden.estep`, `purity`).
- `npm --prefix web run check`: 0 errors, 0 warnings.
- `python3 -m scripts.export_fixtures --check`: `fixtures a jour` (fixtures untouched).
- Prohibitions: no `posteriorC1` in `estimate.ts` (grep 0); no `seed + i` in `history.ts` (grep 0).

## Edge probe coverage

EST-05 stays an unclassified edge (assumption recorded in the plan): the revealed hand (one row), the hidden hand (two rows, computed total) and the impossible hand are tested here; the on-screen behaviour is for plan 03-11. WEB-05 ordering is covered at the engine level (history reads only its stream); the interface side is plan 03-14.

## Next Phase Readiness

Ready for 03-05 (estimation screen), 03-06 (repetitions) and the match plans: they can call `countPatterns`, `naive`, `em`, `eStepDetail`, `simulateHistory`, `streamRng` and `parseSeed`.

## Self-Check: PASSED

- Created files exist: `patterns.ts`, `estimate.ts`, `history.ts`, `golden.estimators.test.ts`, `learn.test.ts`, `rng.test.ts`, `history.test.ts`; `rng.ts` modified.
- Commits on the branch: `511666e`, `aba049f`, `420edeb`, `8645a79`, `009d8b9` (measured: `git rev-list --count 34fa045..HEAD` = 5 before this SUMMARY commit).
- Acceptance greps: `EM_TOL = 1e-9` x1, `stop_k` x4, `export function eStepDetail` x1, `OTHER_P2` in learn.test, `1e-15` in learn.test, `export function deriveSeed` x1, `4294967295` in rng.ts, `sampleHand` in history.ts, no `seed + i`.
