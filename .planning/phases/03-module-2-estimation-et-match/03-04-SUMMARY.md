---
phase: 03-module-2-estimation-et-match
plan: 04
subsystem: testing
tags: [typescript, vitest, match, common-random-numbers, confidence-interval]

requires:
  - phase: 03-module-2-estimation-et-match
    provides: "03-01 Python oracle kuhn_bayes/match.py and the match.json fixture"
provides:
  - "web/src/core/match/script.ts: drawScripts (5 draws per deal), playScript, playMatch, STRATEGY_IDS, MATCH_SIZES, DEFAULT_MATCH_SIZE, toNumberCpd"
  - "web/src/core/match/stats.ts: Z_95, summarize, pairedSummary, cumulative"
  - "golden.match.test.ts replaying the listed scripts of match.json; match-engine.test.ts properties and statistical checks"
affects: [03-06, 03-10, 03-12]

actuals:
  tokens: 6200
  tasks: 2
  commits: 3

tech-stack:
  added: []
  patterns:
    - "Common random numbers: five draws per deal, never conditional, so a short match is the prefix of a long one"
    - "Summary never carries NaN: null below two values, degenerate = true when the standard error is zero"

key-files:
  created:
    - web/src/core/match/script.ts
    - web/src/core/match/stats.ts
    - web/tests/golden.match.test.ts
    - web/tests/match-engine.test.ts
  modified: []

key-decisions:
  - "Gains stored as Int8Array per strategy (integers in -2..2), paired gaps built in a Float64Array"
  - "A null interval (N < 2 or degenerate) counts as not covering in the coverage test, so a false certainty cannot inflate coverage"
  - "toNumberCpd takes the structural shape shared by P1Cpd and P2Cpd, one function for both"

patterns-established:
  - "Statistical tests with fixed mulberry32 seeds; thresholds from RESEARCH (4 sigma, coverage bands)"

requirements-completed: [EST-08]

coverage:
  - id: D1
    description: "playScript replays the moves and integer J2 gain of Python for the four strategies on every listed script of match.json"
    requirement: EST-08
    verification:
      - kind: unit
        ref: "web/tests/golden.match.test.ts#playScript rejoue les coups et le gain entier de J2 de Python"
        status: pass
    human_judgment: false
  - id: D2
    description: "summarize and pairedSummary equal Python (mean, sd, interval, degenerate flag) to 1e-12"
    requirement: EST-08
    verification:
      - kind: unit
        ref: "web/tests/golden.match.test.ts#summarize egale summaries / pairedSummary egale gaps"
        status: pass
    human_judgment: false
  - id: D3
    description: "Common random numbers: exactly 5 draws per deal, prefix-stable match, same a1 for the four J2, same-probability strategies play the same move (D_i = 0)"
    requirement: EST-08
    verification:
      - kind: unit
        ref: "web/tests/match-engine.test.ts#drawScripts / nombres aleatoires communs"
        status: pass
    human_judgment: false
  - id: D4
    description: "Interval edge cases (0, 1, equal values, [1,-1]) never produce NaN or a false certain interval"
    requirement: EST-08
    verification:
      - kind: unit
        ref: "web/tests/match-engine.test.ts#summarize et pairedSummary : cas limites"
        status: pass
    human_judgment: false
  - id: D5
    description: "Observed means over 200 000 deals match exact game values at 4 sigma; 95 percent interval coverage within bands at N = 100 and N = 1 000"
    requirement: EST-08
    verification:
      - kind: unit
        ref: "web/tests/match-engine.test.ts#verification statistique deterministe"
        status: pass
    human_judgment: false

plan_head_before: 34fa045c43d611c9c8047cf5b9fe57e568721ce7
plan_head_after: 79dccebff98add7f625f63a5bc7e9514ea9853b6

duration: 12min
completed: 2026-12-14
status: complete
---

# Phase 3 Plan 04: Match engine Summary

**Match engine with five fixed draws per deal, four J2 strategies played on shared scripts, and normal 95 % intervals replayed against Python to 1e-12**

## Performance

- **Duration:** 12 min
- **Started:** 2026-12-14T10:05:00Z
- **Completed:** 2026-12-14T10:17:00Z
- **Tasks:** 2
- **Files modified:** 4 (all created)

## Accomplishments

- `drawScripts` draws each deal as `deal` (2 numbers) then `uA1`, `uTie`, `uA3`, always five numbers. A counting `Rng` proves 5n draws, and the 100-deal match is the prefix of the 1 000-deal match.
- `playScript` / `playMatch` replay every listed script of both `match.json` cases (200 scripts, four strategies) with identical moves and integer gains. `summarize` and `pairedSummary` equal the fixture summaries and gaps to 1e-12, `degenerate` included.
- Edge cases are explicit and NaN-free: 0 values give a null mean, 1 value a null sd and interval, equal values a null interval with `degenerate = true`, `[1, -1]` gives 0 ± 1.96.
- Statistical checks with fixed seeds: 200 000 deals agree with `gameValue` at 4 sigma for the four strategies. Coverage of the 95 % interval over 2 000 matches measured 0.945 / 0.944 (mean, oracle / EM) and 0.9215 / 0.9455 (paired gap) at N = 100, and 0.939 / 0.948 (mean) and 0.9425 / 0.955 (gap) at N = 1 000, inside the planned bands.

## Task Commits

1. **Task 1 (tracer): scripts, four-J2 play and summaries replayed against match.json**
   - RED `18b4ce3` (test): golden test with typed stubs; 9 of 10 tests failed on "not implemented", the fixture-reading test passed
   - GREEN `0e9617c` (feat): implementations, 14/14 tests green with `purity`, `npm --prefix web run check` clean
2. **Task 2: common random number properties, interval edge cases and coverage** - `79dccebf` (test)

**Plan metadata:** the docs commit carrying this SUMMARY.

## Files Created/Modified

- `web/src/core/match/script.ts` - HandScript, drawScripts, playScript, playMatch, STRATEGY_IDS, MATCH_SIZES, DEFAULT_MATCH_SIZE, toNumberCpd
- `web/src/core/match/stats.ts` - Z_95, Summary, summarize, pairedSummary, cumulative
- `web/tests/golden.match.test.ts` - replay of the listed scripts against `match.json`
- `web/tests/match-engine.test.ts` - draws, common random numbers, edge cases, statistical checks

## Decisions Made

- Gains in an `Int8Array` per strategy; paired differences go through a `Float64Array` into `summarize`.
- In the coverage test a null interval counts as a miss, so the rare degenerate paired sample at N = 100 lowers coverage instead of hiding.
- `toNumberCpd` is typed on the structural shape shared by `P1Cpd` and `P2Cpd`.
- The test strategies are direct `P2Cpd<Rational>` values (Nash, all 1/2, the bluffeur oracle and the trop_prudent EM strategy read from `match.json`); nothing from plan 03-03 is imported.

## Deviations from Plan

None - plan executed exactly as written.

Task 2 was written after the implementation (plan order), so its tests were green at their first run: they are property and statistical checks on code already proven by the Task 1 RED/GREEN cycle, not a new RED. TDD gate for the plan: RED `test(03-04)` precedes GREEN `feat(03-04)`.

## Issues Encountered

- In the full `npm --prefix web test` run, `tests/concordance.test.ts > 66 situations x 9 strategies de J2` exceeded its default 5 s timeout once under parallel load (5.4 s), then passed in a second full run and in isolation. The file is outside this plan and was left unchanged. It runs the same CPU-bound pool as the 200 000-deal test, which may make the contention more likely: a candidate for an explicit timeout in a later plan.

## Known Stubs

None.

## Threat Flags

None - no new network, auth, file or schema surface (pure computation module and tests).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plans 03-06, 03-10 and 03-12 can import `playMatch`, `summarize`, `pairedSummary`, `cumulative`, `MATCH_SIZES` and `DEFAULT_MATCH_SIZE`; the interface contract (`HandScript`, `PlayedDeal`, `MatchPlay`, `Summary`, `Interval`) matches the plan's interfaces block.
- The stream for a match is injected as an `Rng`: the caller (plan 03-02's named streams) decides the seed.

## Self-Check: PASSED

- Files present: script.ts, stats.ts, golden.match.test.ts, match-engine.test.ts
- Commits present: 18b4ce3, 0e9617c, 79dccebf
- Acceptance criteria re-run: all pass (`respondA3` count 0, `Z_95 = 1.96` count 1, `summaries` in golden test, `degenerate` / `timeout: 60_000` present, no `Math.random`, no `match/prepared`)
- `npm --prefix web test -- golden.match match-engine purity` and `npm --prefix web run check`: pass

---
*Phase: 03-module-2-estimation-et-match*
*Completed: 2026-12-14*
