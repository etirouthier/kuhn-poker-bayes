---
phase: 05-agents-comparaison-et-visites-guid-es
plan: 12
subsystem: agents-ui
tags: [svelte5, svg-charts, average, sampled, small-multiples, bands, provenance, staleness, ssr-tests]

requires:
  - phase: 05-agents-comparaison-et-visites-guid-es
    provides: "average store contract: agents.avg, runAverage, cancelAverage, setAvgMetric, avgStale, averageReady (05-10); OracleNumber, HandCursor ag-scrub-avg, SeriesPicto, seriesStyle, AgentCurve grammar (05-11, 05-14)"
provides:
  - "SimNumber: a number of the average by simulation (data-source simulation, data-method sampled, compact par tirages mark; null is no data, never 0)"
  - "MaskedValue: eye-slash and agents.masked.short, no value prop, never a number or data-value"
  - "AveragePanel: lead, metric radios, run (aria-disabled, never disabled), stop, determinate progress, aria-busy, focus to stop then back to run, done and stopped lines, error line, provenance ag-avg-at, prior statement, staleness, cap"
  - "AverageTable: five agents in fixed order, mean, 95 % interval of the mean, 5-95 percentile spread, then a Votre partie row (gain integer, regret OracleNumber after the reveal, MaskedValue before)"
  - "AverageBand: one small multiple per agent (mean 2 px, light spread band with 2 4 dotted edges, dark band of the mean with solid edges, learner curve 3 px with discs), common axis and vertical scale"
  - "AverageLegend: the single HTML legend and the three notes; charts/averageBand.ts: averageDomain, bandRuns, runAreaPath, runEdgePath"
  - "#agents-moyenne complete in Agents.svelte, visible before and after Reveler J1"
affects: [05-13 e2e, guards, metamorphic reveal test and UAT (a 390 px check, real-browser average timing)]

actuals:
  tokens: 27000
  tasks: 3
  commits: 5
plan_head_before: f5b60399b39a6bc65f0e5ce42750116ebd03179f
plan_head_after: afb030ae6881bcadae326ea1552f5888198cdf29

tech-stack:
  added: []
  patterns:
    - "A sixth number nature (simulation) is a component with its own mark, exempted by name in the static float guard like TruthNumber and OracleNumber"
    - "Provenance, prior statement and staleness all read agents.avg.setting (the computation), never the current prior or horizon, including the VOI name in rows and chart titles"
    - "A missing band bound (fewer than two J1) cuts the band: bandRuns returns no run, nothing is drawn, no 0 invented"
    - "Pure geometry module charts/averageBand.ts, tested without the DOM"

key-files:
  created:
    - web/src/ui/SimNumber.svelte
    - web/src/ui/MaskedValue.svelte
    - web/src/ui/AveragePanel.svelte
    - web/src/ui/AverageTable.svelte
    - web/src/ui/AverageBand.svelte
    - web/src/ui/AverageLegend.svelte
    - web/src/ui/charts/averageBand.ts
    - web/tests/agents-average-ui.test.ts
  modified:
    - web/src/ui/Agents.svelte
    - web/tests/live-marks.ts
    - web/tests/posterior-number.test.ts

key-decisions:
  - "The single J1 regret band can dip below 0 (Student interval of the mean): averageDomain keeps the true lower bound instead of clamping at 0"
  - "The cursor ag-scrub-avg is mounted as soon as a result exists, before the reveal: it moves a hand number only, and the average does not depend on the learner's J1"
  - "The VOI row name and chart title use the horizon of the computation (setting.horizon), not the current picker value"
  - "The metric word inside agents.avg.chart.title and agents.avg.alt is lowercased (the catalogue sentences put it after a colon or in mid-sentence)"
  - "The caption of AverageTable carries the full sampled MethodBadge; each interval or spread cell carries a wrapper with data-source simulation plus one compact mark per bound"

patterns-established:
  - "Test hook for SSR of a running state: write agents.avg directly (status running, done, total, setting)"

requirements-completed: [LIVE-09]

coverage:
  - id: D1
    description: "ag-avg-run is aria-disabled with agents.avg.need until a stage-2 hand is played; while running the panel is aria-busy with a determinate progress and a stop button; the average never starts alone"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-average-ui.test.ts#lancement"
        status: pass
    human_judgment: false
  - id: D2
    description: "AverageTable: five rows in fixed order, no sort; every number a SimNumber (data-source simulation, data-method sampled, no exact mark); an absent interval or spread is est.nodata, never 0"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-average-ui.test.ts#la table par tirages a la main du curseur"
        status: pass
    human_judgment: false
  - id: D3
    description: "Five ag-avgband charts in fixed order with the same vertical domain and hands axis; mean, light dotted-edge band, dark solid-edge band, learner curve; no band with a single J1; no data number inside the SVG; one legend and the notes"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-average-ui.test.ts#AverageBand ; #legende unique ; #charts/averageBand"
        status: pass
    human_judgment: false
  - id: D4
    description: "In regret, the learner curve and the Votre partie value are absent before the reveal (MaskedValue, no number, agents.masked.reveal under the first chart); present after; gain shown before and after"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-average-ui.test.ts#AverageBand : votre partie ; #avant Reveler J1"
        status: pass
    human_judgment: false
  - id: D5
    description: "Provenance line, prior statement and the four staleness flags all read the computation's setting; cap (200 of 230), partial stop (k of n), error message"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-average-ui.test.ts#AveragePanel : provenance ; #le prior du calcul ; #arret partiel"
        status: pass
    human_judgment: false
  - id: D6
    description: "Focus moves to the stop button at launch and returns to the run button at the end (checked in a throwaway real-browser run: during=ag-avg-cancel, after=ag-avg-run, desktop and 390 px); no page-level horizontal scroll at 390 px; legibility of the two bands to the eye"
    verification: []
    human_judgment: true
    rationale: "Backstop truth of the plan: the focus move is not testable under the node environment of vitest (plan 05-13 e2e owns it) and the legibility of the two bands at 390 px is a human judgment. A throwaway Playwright look (not committed) showed the focus move working, the table and charts inside the page width (document scrollWidth 390 at 390 px), and bands readable with 4 hands."

duration: about 20 min of work (wall clock 16:12 to 16:30 UTC, 5 commits)
completed: 2026-12-28
status: complete
---

# Phase 5 Plan 12: Average UI Summary

**`#agents-moyenne` launches, follows and stops the 30-J1 average from the page and shows it as a sampled table at the cursor hand plus five small multiples with two distinct bands (dispersion between J1, uncertainty on the mean), with provenance, staleness, cap and a learner regret that stays masked until the reveal.**

## Performance

- **Duration:** about 20 min (16:12 to 16:30 UTC)
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files:** 8 created, 3 modified (production files: 7 components, 1 pure module)

## Accomplishments

- `SimNumber` (new number nature `simulation`, always `sampled`, null is no data), `AveragePanel` (run, stop, progress, `aria-busy`, focus), `AverageTable` (fixed order, mean, interval, spread), wired into `#agents-moyenne` before and after the reveal (tracer).
- `AverageBand` x 5 on one vertical domain (`averageDomain`), dispersion band at opacity 0.12 with `2 4` edges, band of the mean at 0.35 with solid edges, mean 2 px, learner 3 px with discs; `MaskedValue` and the Votre partie row; `AverageLegend` with the three notes, shown once.
- Provenance `ag-avg-at`, the prior statement and the staleness (`stale.hands`, `stale.horizon`, `stale.start` for prior or position) all read `agents.avg.setting`; `agents.avg.capped`, `agents.avg.stopped`, `agents.err.avg`.

## Task Commits

1. **Task 1 (tracer): launch and sampled table** - `8621589` (feat). Tracer gate (end-of-phase, automated-only verify): `agents-average-ui agents-average agents-section live-static i18n` (140 tests) and `npm --prefix web run check` re-run, passed; expansion continued.
2. **Task 2 (TDD): small multiples, bands, your game** - RED `92bbdfc` (test), GREEN `b162acb` (feat)
3. **Task 3 (TDD): provenance, staleness, cap, prior, partial stop** - RED `a38770a` (test), GREEN `afb030a` (feat)

**Plan metadata:** the SUMMARY commit that follows this file.

## TDD notes

- **Task 2 RED (`92bbdfc`):** 12 tests failed, all on the absent feature: `ag-avgband-plugin absent` (7), `ligne you absente`, the legend text absent, `Cannot find module charts/averageBand` (the dynamic-import test of `averageDomain`), a zero count where one legend was expected. The 15 earlier tests passed. Assertion-level for the render tests, load-level for the pure-module test. `gsd_run check tdd-red-evidence` not run (plan `type: execute`); this is the semantic assessment.
- **Task 2 GREEN (`b162acb`):** 27 tests of the file; two assertions of my own were corrected in the same commit: the regret lower bound is not 0 (a Student interval of the mean can go below 0), and the Task 1 guard against `data-source="game"` before the reveal now allows the learner's own realised gain (it is not agent data).
- **Task 3 RED (`a38770a`):** 12 tests failed on text absent from the panel (`agents.avg.at`, the stale, capped, prior and stopped sentences, `agents.err.avg`) and `expected null not to be null`. Assertion-level.
- **Task 3 GREEN (`afb030a`):** 44 tests in the file pass at the first run after the panel change. No REFACTOR commit.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `live-marks.ts` and the float guard know `simulation`**
- **Found during:** Task 1
- **Issue:** `unmarkedFloats` only accepted truth, draw, oracle and posterior marks, so every `SimNumber` was reported unmarked; `posterior-number.test.ts` flags any component that imports `core/posterior` and renders `<Flt` (SimNumber imports `DIGITS_APPROX`).
- **Fix:** `simulation` with `data-method="sampled"` added as a mark in `live-marks.ts`; `SimNumber.svelte` added to the guard's exempt marked components (as `OracleNumber` in 05-11).
- **Files modified:** `web/tests/live-marks.ts`, `web/tests/posterior-number.test.ts`. **Committed in:** `8621589`

**2. [Rule 3 - Blocking] Unplanned files**
- `web/src/ui/charts/averageBand.ts` (pure `averageDomain`, `bandRuns`, area and edge paths, so the domain and the null-bound rule are testable without the DOM) and `web/src/ui/AverageLegend.svelte` (the single legend and the notes, matched by the phase 5 static guard `Average\w*`). No behaviour beyond the plan. **Committed in:** `b162acb`

**3. [Rule 1 - Consistency] Metric word lowercased in two catalogue sentences**
- `agents.avg.chart.title` and `agents.avg.alt` take `{metric}` after a colon or mid-sentence; the metric labels (`agents.avg.metric.*`) are capitalised, so the word is lowercased in those two sentences. No catalogue change.

**4. [Rule 1 - Bug in my own test] Task 1 row-count assertion and Task 2 regret bound**
- The Task 1 test counted five `ag-avg-row-` once the `you` row existed (now six: five agents plus you); the Task 2 test expected a regret domain starting at 0 but a Student interval can go below 0. Both corrected in `b162acb`.

---

**Total deviations:** 4 (1 blocking guard update, 1 structure, 2 consistency or own-test corrections). **Impact on plan:** none on scope.

## Issues Encountered

- The worktree guard refuses compound shell commands (and some heredocs): git calls and file edits were done as separate plain calls.
- The 230-hand test takes about 15 s (230 hands played through the store with a stubbed agent step); the file carries a 120 s test timeout.
- The page-level 35 px overflow at 390 px mentioned in 05-09 and 05-11 did not show in the throwaway run (document scrollWidth equal to the 390 px viewport after the average was computed); not investigated, left to 05-13.

## Known Stubs

None. The only unit not wired is out of this plan (the guided tour, plan 05-13 and later).

## Threat Flags

None. T-05-29: every number of the average goes through `SimNumber` (`data-method="sampled"`), `MethodBadge` in the table caption and each chart corner; a test asserts no `data-method="exact"` or `gibbs` and no unmarked float in `#agents-moyenne`; fewer than two J1 renders `est.nodata`. T-05-30: `MaskedValue` has no value prop; the learner curve is absent while `learnerRegretSeries()` is null; SSR tests assert no number in the masked row and no `data-source="oracle"` before the reveal. T-05-31: `ag-avg-at`, the prior statement and `ag-avg-stale` are rendered from `agents.avg.setting` (tests: prior changed after the computation names the computation's prior and says `stale.start`; position changed says `stale.start`; hands and horizon flags). T-05-SC: no package added; the static phase 5 guard (no `.nash`, no `liveTrueJ1`, no raw HTML) passes on the new components.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plan 05-13 owns the real-browser checks of the average: focus move (throwaway run here showed `ag-avg-cancel` during and `ag-avg-run` after), 390 px legibility and overflow (the two bands, the table), the timing of the 30 x 200 average (05-10 estimate: about 5 minutes), and the metamorphic reveal test. Testids available: `ag-avg-panel`, `ag-avg-run`, `ag-avg-cancel`, `ag-avg-progress`, `ag-avg-metric-{gain|regret}`, `ag-avg-at`, `ag-avg-stale`, `ag-avg-capped`, `ag-avg-prior`, `ag-avg-done`, `ag-avg-stopped`, `ag-avg-table`, `ag-avg-row-{agent|you}`, `ag-avg-cell-{agent}-{mean|ci|spread}`, `ag-avgband-{agent}` (and `-mean`, `-you`, `-spread-*`, `-ci-*`), `ag-avg-legend`, `ag-avg-reveal`, `ag-scrub-avg`.

## Self-Check: PASSED

- Files exist: `SimNumber.svelte`, `MaskedValue.svelte`, `AveragePanel.svelte`, `AverageTable.svelte`, `AverageBand.svelte`, `AverageLegend.svelte`, `charts/averageBand.ts`, `tests/agents-average-ui.test.ts`; modified `Agents.svelte`, `live-marks.ts`, `posterior-number.test.ts`.
- Commits on this branch: `8621589`, `92bbdfc`, `b162acb`, `a38770a`, `afb030a` (`git rev-list --count f5b6039..HEAD` = 5 before this SUMMARY).
- Acceptance greps: `data-source="simulation"` 1 in `SimNumber.svelte`; `runAverage(` 1 in `AveragePanel.svelte`; `ag-avg-cell-` 5 in `AverageTable.svelte`; `ag-avgband-` 1 in `AverageBand.svelte`; `agents.masked.short` 1 in `MaskedValue.svelte`; `MaskedValue` 3 in `AverageTable.svelte`; `ag-avg-at` 1, `agents.avg.capped` 2, `agents.avg.stale` 3, `agents.avg.stale.start` 1 in `AveragePanel.svelte`.
- Plan verification `npm --prefix web test -- agents-average-ui agents-average agents-section charts live-static i18n` and `npm --prefix web run check` (0 errors, 0 warnings) pass; the full vitest suite passes (102 files, 2795 tests).

---
*Phase: 05-agents-comparaison-et-visites-guid-es*
*Completed: 2026-12-28*
