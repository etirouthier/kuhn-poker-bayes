---
phase: 05-agents-comparaison-et-visites-guid-es
plan: 10
subsystem: agents-average
tags: [average, student, percentiles, gibbs-light, batches, staleness, svelte5]

requires:
  - phase: 05-agents-comparaison-et-visites-guid-es
    provides: "agentStep for the five agents, regretOf, STREAM_TAGS.avg, AVG_* constants, aggregate block of agents.json (05-01, 05-03, 05-05); agents store with the io factory and the reset listener (05-07)"
provides:
  - "core/agents/average.ts: studentQuantile, quantile7, aggregate, createAverageRun, types AvgPoint, AvgBase, AvgResult"
  - "agents.svelte.ts: agents.avg, runAverage, cancelAverage, setAvgMetric, avgStale, averageReady (test and e2e wait), resetAgents({ avgJ1Count })"
affects: [05-09 horizon picker (reads agents.horizon once at launch), 05-12 average UI (agents.avg.*, avgStale), 05-13 metamorphic test and UAT (d)]

actuals:
  tokens: 10600
  tasks: 2
  commits: 3
plan_head_before: 35b419b89cada540032d64730f16b45522a6ac84
plan_head_after: 5c8b959af2a1ae12bd664e174217df0e841b8b42

tech-stack:
  added: []
  patterns:
    - "Average as a pure run (createAverageRun) driven by runBatches: one step = one hand of one P1 for the five agents, P1 by P1; only finished P1s enter the aggregate"
    - "Light engine: Gibbs AVG_GIBBS for every posterior (memo by counts inside a P1), the VOI bonus switches to draws because the posterior method is not exact; every result is method sampled"
    - "Student quantile by bisection on the exact finite sums of A&S 26.7.3/26.7.4 (integer degrees of freedom), not on betaCdf"
    - "Settings read once at launch and kept as provenance (agents.avg.setting); avgStale compares each entry the learner can change"

key-files:
  created:
    - web/src/core/agents/average.ts
    - web/tests/agents-average.test.ts
  modified:
    - web/src/state/agents.svelte.ts
    - web/tests/golden.agents.test.ts

key-decisions:
  - "studentQuantile does not use betaCdf: betaCdf accepts integer Beta parameters only and the Student needs the parameter 1/2; the exact finite sums of Abramowitz and Stegun 26.7.3/26.7.4 give P(|T| < t) for integer degrees of freedom, and the quantile is a bisection on them"
  - "agents.avg.result stays null until the first P1 is finished (never an empty curve); cancel before that leaves status stopped and result null"
  - "A flat sample (zero standard error across P1s) still gets a zero-width interval from n >= 2, as the plan states; only n < 2 is null"
  - "The reset listener clears the average but keeps agents.avg.metric (a display choice)"

patterns-established:
  - "Test hook by option bag: resetAgents({ io, step, avgJ1Count }); a stepped io (one step per batch, yield released by tick()) makes cancel and horizon-during-run testable"

requirements-completed: [LIVE-09]

coverage:
  - id: D1
    description: "The average plays the five agents over simulated P1s drawn from the generating law (deriveSeed(seed, STREAM_TAGS.avg ^ j), drawJ1), with the learner's stage-1 length and min(hands, 200) stage-2 hands, in interruptible batches; every result is method sampled and reproducible from the same base"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-average.test.ts#createAverageRun : un J1 joue par les cinq agents avec le moteur leger"
        status: pass
      - kind: unit
        ref: "web/tests/agents-average.test.ts#le store lance la moyenne sur des J1 de simulation"
        status: pass
    human_judgment: false
  - id: D2
    description: "Student quantile (2.045230, 2.093024, 2.262157, 1.984217 to 5e-7), type 7 percentiles and mean equal to Python statistics at 1e-12 on the fixture; a single P1 gives null (never 0) for lo, hi, p05, p95 on both sides; aggregate([]) throws RangeError"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-average.test.ts#studentQuantile ; #quantile7 et aggregate"
        status: pass
      - kind: unit
        ref: "web/tests/golden.agents.test.ts#golden agents : l'agregat de la moyenne contre statistics de Python (D-10)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Stop keeps finished P1s only (stopped, j1Done), nothing from an unfinished P1; restart clears the average, also a running one"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-average.test.ts#arret partiel : seuls les J1 termines comptent ; #provenance et peremption"
        status: pass
    human_judgment: false
  - id: D4
    description: "Provenance kept; avgStale flags hands, horizon, prior and position without recomputing or replacing the result; the horizon is read once at launch (a setHorizon during the run changes nothing in it, then marks it stale); 230 hands play 200 and set capped"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-average.test.ts#provenance et peremption ; #horizon lu une seule fois ; #plafond de 200 mains"
        status: pass
    human_judgment: false
  - id: D5
    description: "The average over 30 P1s and up to 200 hands computes in about 100 s without freezing the page (batches of 25 ms, stop possible), on a real browser"
    requirement: LIVE-09
    verification: []
    human_judgment: true
    rationale: "Backstop truth of the plan: the real-browser budget is UAT item (d) of plan 05-13. The Node measure below (about 5 minutes extrapolated, on a loaded machine) is three times the plan's figure: the UAT must decide."

duration: 130min wall clock (about 113 min of it a pause between two tool calls)
completed: 2026-12-28
status: complete
---

# Phase 5 Plan 10: Average engine over 30 P1s Summary

**The five agents replayed over 30 simulated P1s with a light Gibbs engine, in stoppable batches, aggregated into a mean, a Student interval of the mean and type 7 percentile 5 and 95 bands, always marked « par tirages », with provenance, staleness flags and a 200-hand cap.**

## Performance

- **Duration:** about 130 min wall clock (includes a pause of about 113 min between two tool calls)
- **Started:** 2026-12-28T12:43:32Z
- **Completed:** 2026-12-28T14:53Z
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files modified:** 2 created, 2 modified

## Durée mesurée de la moyenne

Measured in Node under vitest, on a machine shared with other executors (load average 6 to 7, so upper bounds), by a temporary probe test (deleted, not committed). One P1, five agents, `horizon` 50, prior `spec`, stage 1 of 30 hands:

| Hands played against the P1 | Time for one P1 | Per hand (average) |
|---|---|---|
| 20 | 350 ms | 17.5 ms |
| 100 | 3.8 s | 38 ms |
| 200 | 10.3 s | 51 ms |

Cumulative time at 200 hands: 0.3 s at 20, 1.2 s at 40, 2.0 s at 60, 3.3 s at 80, 4.3 s at 100, 5.2 s at 120, 6.6 s at 140, 8.1 s at 160, 9.5 s at 180, 10.3 s at 200: the cost per hand grows with the number of hands (more aggregated states, larger counts per Gibbs sweep). Break-down measured on a 130-hand stage-1 history: one light Gibbs posterior (4 x 300 sweeps) 73 ms cold, its moments 3 ms; one decision (`agentStep`) 0.1 ms for the plug-in, predictive, epsilon and Thompson agents and 2.6 ms for the VOI. So the five Gibbs posteriors per hand, not the decisions, are the cost; they are not shared once the agents' counts diverge (they are shared at the first hand and while the agents observe the same hands).

**Extrapolated, not measured:** 30 P1s x 200 hands = 30 x 10.3 s, about **310 s (5 minutes)** on this loaded machine; at 100 hands about 115 s. The plan and `AVG_MAX_HANDS` assume about 100 s for 30 x 200 (05-RESEARCH: 17 ms per hand and P1, which matches the first 20 hands here but not the long ones). The batches keep the page responsive by construction (25 ms), and the learner can stop; but if the real-browser UAT item (d) of plan 05-13 finds 5 minutes unacceptable, the levers are: lower `AVG_MAX_HANDS` (100 hands: about 2 minutes), share one posterior across agents whose counts coincide (already done) or build the Gibbs posterior every few hands for the average only, or lower `AVG_GIBBS`. None of them was applied here: they change the constants of D-09, which are locked.

## Accomplishments

- `core/agents/average.ts`: `createAverageRun(base)` with `total = j1Count x hands`; P1 `j` is `drawJ1(deriveSeed(seed, STREAM_TAGS.avg ^ j))`, its stage 1 is `position` hands observed under Nash, its stage 2 is `stageTwoScripts`; each hand every agent decides with `agentStep` from a light Gibbs `AgentPosterior`, plays against the simulated P1 (`resolveStageTwo`), updates its own counts and accumulates realised gain, regret under that P1 and exploration moves. The result is `method: 'sampled'` and holds finished P1s only. The module reads nothing of the learner (no hand, no card, no CPD).
- `aggregate`, `quantile7`, `studentQuantile`: mean, 95 % interval of the mean (Student, m +/- t s / sqrt(n)), percentiles 5 and 95 of type 7; null below two P1s, `RangeError` on no value.
- `agents.svelte.ts`: `agents.avg` (`status`, `done`, `total`, `result`, `setting`, `capped`, `metric`, plus `error`), `runAverage()` (refuses without a stage-2 hand or while running; reads the horizon once), `cancelAverage()`, `setAvgMetric()`, `avgStale()` with the four flags, `averageReady()`; the reset listener clears the average (a running one included) and keeps the display metric.

## Task Commits

1. **Task 1 (tracer): one P1 of the average played by the five agents with the light engine, from the store to the aggregate** - `e5b7439` (feat). Tracer gate (end-of-phase, automated-only verify): `agents-average agents-store purity live-static` (49 tests) and `npm --prefix web run check` re-run end to end, passed; acceptance greps 1, 2, 1; expansion continued.
2. **Task 2 (TDD): Student interval, type 7 percentiles, partial stop, staleness and cap** - RED `4c89a07` (test), GREEN `5c8b959` (feat)

**Plan metadata:** the SUMMARY commit that follows this file.

## TDD notes (Task 2)

- **RED (`4c89a07`):** 28 tests failed on the planned behaviour: `TypeError: studentQuantile is not a function`, `quantile7 is not a function`, `cancelAverage is not a function`, `avgStale is not a function`, and, on code that existed, assertion failures (`aggregate` two values: `actual value must be number or bigint, received "object"` because `lo` was null; `aggregate([])` did not throw). The files loaded and each target test hit the absent feature; this is a coarse RED (missing exports) like plan 05-07, not assertion-level for every test. The formal `gsd_run check tdd-red-evidence` classifier was not run (plan `type: execute`); this is the semantic assessment.
- **GREEN (`5c8b959`):** `agents-average golden.agents agents-store purity live-static` pass (86 tests); one test of mine failed first for a test-side reason (the position must be moved with `livePlayer.goto` after `requestPosition`, not by `requestPosition` alone) and was corrected in the same commit.
- No REFACTOR commit.

## Files Created/Modified

- `web/src/core/agents/average.ts` - the pure average run, Student quantile, type 7 percentile, aggregate
- `web/src/state/agents.svelte.ts` - `agents.avg`, `runAverage`, `cancelAverage`, `setAvgMetric`, `avgStale`, `averageReady`, reset of the average
- `web/tests/agents-average.test.ts` - 34 tests (run, quantiles, aggregate, stop, staleness, horizon during a run, cap)
- `web/tests/golden.agents.test.ts` - block `aggregate` against `statistics` of the fixture

## Decisions Made

See `key-decisions`. The one that changes a plan statement is the Student quantile (deviation 1).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Student quantile not built on `betaCdf`**
- **Found during:** Task 2
- **Issue:** the plan (and its interface note « paramètres réels ») computes the Student CDF as `1 - 1/2 I_x(df/2, 1/2)` by `betaCdf` and bisection. `betaCdf` (and `lBeta`) assert integer parameters >= 1 (they read a log-factorial table), and the parameter 1/2 is not an integer, so the call would throw. Changing `special.ts` (shared, outside this plan's files) to accept real parameters would need a log-gamma and re-validation of the posterior code.
- **Fix:** `studentQuantile` bisects on the exact finite sums of Abramowitz and Stegun 26.7.3 (odd degrees) and 26.7.4 (even degrees), valid for any integer degrees of freedom >= 1 (here n - 1). Same method of bisection, same tolerance target; verified against table values (29, 19, 9, 99, 1, 2, 3, 4 degrees, to 5e-7) and against the fixture intervals.
- **Files modified:** `web/src/core/agents/average.ts`
- **Committed in:** `5c8b959`

**2. [Rule 2 - Missing critical] `agents.avg.error` and `averageReady`**
- **Found during:** Task 1
- **Issue:** the contract has no place for a failure of the run (a `PosteriorError` or a bug thrown inside a step would otherwise leave a promise rejection and a `running` status), and the tests and e2e need to wait for the computation like `agentsReady`.
- **Fix:** `agents.avg.error` (`PosteriorError.kind` or `bug`, `null` otherwise; status `stopped`) and `averageReady()`. Plan 05-12 may ignore `error` or render a generic message; no i18n key was added here.
- **Committed in:** `e5b7439`

**3. [Rule 3 - Blocking] Test hook `resetAgents({ avgJ1Count })`**
- **Found during:** Task 1
- **Issue:** the store runs `AVG_J1_COUNT` = 30 P1s, far too slow for a unit test; `AvgBase.j1Count` is reduced "only by the tests" but the store had no way to pass it.
- **Fix:** option `avgJ1Count` of `resetAgents` (like `io` and `step`), default `AVG_J1_COUNT`; `agents.avg.setting.n` records the value used.
- **Committed in:** `e5b7439`

---

**Total deviations:** 3 auto-fixed (1 blocking dependency of the plan, 1 missing critical, 1 blocking test hook). **Impact on plan:** none on behaviour; the Student quantile is numerically the same quantity by another exact route.

## Issues Encountered

- The worktree guard refuses compound shell commands with a heredoc, so test text was written with the Write tool and appended in a separate command.
- Under parallel load (load average 6 to 7) the full vitest run failed three tests of files this plan does not touch (`estimation-store` 100 ms budget, `liveplay-board`, `liveplay-charts`); all 72 tests of those three files pass when run alone. Not fixed (out of scope); the plan's own tests carry explicit 120 s timeouts.
- The average is slower than the plan's figure (see « Durée mesurée de la moyenne »): reported, not hidden, left to UAT (d).

## Known Stubs

None. The average is not yet mounted in a component (plan 05-12 does it), so in the running app `runAverage` has no caller; the store and the core are fully wired and tested.

## Threat Flags

None. No new endpoint, auth path, file access or schema. T-05-24 mitigated: `createAverageRun` takes only seed, prior, position, hands and horizon; its P1s come from `deriveSeed(seed, STREAM_TAGS.avg ^ j)`; `live-static` (phase 5 static guard on `agents.svelte.ts`: no `.nash`, no `liveTrueJ1`, no `localStorage`) passes. T-05-25: batches of 25 ms, `cancelAverage`, caps `AVG_J1_COUNT` and `AVG_MAX_HANDS`, manual launch only; the real-browser budget is backstop truth (UAT (d)). T-05-26: every result carries `method: 'sampled'`; Student and type 7 are tested against table values and Python; null below two P1s.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plan 05-12 (average UI) reads `agents.avg` (`status`, `done`, `total`, `result`, `setting`, `capped`, `metric`), `runAverage`, `cancelAverage`, `setAvgMetric`, `avgStale()` (map `hands`, `horizon` and `prior` or `position` to `agents.avg.stale.hands`, `.horizon`, `.start`) and must render `null` bands as « aucune donnée » (`est.nodata`). Plan 05-09 (horizon picker) can rely on the declared order: the run reads `agents.horizon` once at launch. UAT (d) of plan 05-13 must time the average on a real browser against the figures above (about 5 minutes extrapolated for 30 x 200).

## Self-Check: PASSED

- Files exist: `web/src/core/agents/average.ts`, `web/tests/agents-average.test.ts`; modified `web/src/state/agents.svelte.ts`, `web/tests/golden.agents.test.ts`.
- Commits present on this branch: `e5b7439`, `4c89a07`, `5c8b959`.
- Acceptance greps: `export function createAverageRun` 1, `STREAM_TAGS.avg` 2, `export function runAverage` 1, `export function studentQuantile` 1, `export function cancelAverage` 1, `2.04523` 1, `setLivePrior` 2 in `agents-average.test.ts`.
- Plan verification `npm --prefix web test -- agents-average golden.agents agents-store purity` (and `live-static`) and `npm --prefix web run check` (0 errors, 0 warnings) pass; the full vitest suite has 2616 of 2619 passing, the three failures being unrelated timing tests that pass alone.

---
*Phase: 05-agents-comparaison-et-visites-guid-es*
*Completed: 2026-12-28*
