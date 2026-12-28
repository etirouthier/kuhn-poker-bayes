---
phase: 05-agents-comparaison-et-visites-guid-es
plan: 11
subsystem: agents-ui
tags: [svelte5, svg-charts, regret, oracle-number, series-toggles, markers, ssr-tests, agents]

requires:
  - phase: 05-agents-comparaison-et-visites-guid-es
    provides: "reveal-guarded series accessors, toggleSeries, shownHand (05-07); RevealPanel, HandCursor ag-scrub-gain, agentRecords (05-14); DrawNumber marks accepted by live-marks (05-09); regretOf, oracleValue, cumulativeRegret (05-03)"
provides:
  - "OracleNumber: a number computed under the true CPD of J1 (data-source=oracle, data-value, agents.regret.kind badge, never a method)"
  - "AgentTable: You then the five agents in fixed order, no sort, rule under You; gain (Frac signed, focal), regret (OracleNumber), exploration (dash for You and the greedy agents)"
  - "AgentCurve (metric gain|regret): seven series told apart by stroke + mark + direct label + HTML legend, envelope-bounded, hands axis by handAxisMax, zero line labelled by the oracle on the regret chart"
  - "SeriesToggles: fieldset of 44 px check boxes, oracle offered only after the reveal and unticked by default"
  - "Marker shapes cross, plus, ring; charts/seriesStyle.ts and SeriesPicto.svelte as the single source of the series grammar"
  - "#agents-gain complete: reveal, lead, shared cursor ag-scrub-gain, series boxes, charts (left 7fr), focal ag-regret-you and table (right 5fr)"
affects: [05-12 average, 05-13 metamorphic test and UAT]

actuals:
  tokens: 26000
  tasks: 3
  commits: 6
plan_head_before: d1c66c73c380353e862c941bd0b437a1a15febbb
plan_head_after: b7380e2335ae8a5b3c02c575d42192bde7d7a187

tech-stack:
  added: []
  patterns:
    - "A new marked number nature (oracle) is a component with its own badge, exempted by name in the static float guard like TruthNumber"
    - "Series grammar (shape, stroke, name, style word) in one pure module read by the chart, its legend, the toggles and the table"
    - "Nothing of #agents-gain beyond the reveal block exists before the reveal; every curve/table value comes through the guarded store accessors"

key-files:
  created:
    - web/src/ui/OracleNumber.svelte
    - web/src/ui/AgentTable.svelte
    - web/src/ui/AgentCurve.svelte
    - web/src/ui/SeriesToggles.svelte
    - web/src/ui/SeriesPicto.svelte
    - web/src/ui/charts/seriesStyle.ts
    - web/tests/agents-gain.test.ts
    - web/tests/agents-curve-long.test.ts
  modified:
    - web/src/ui/Agents.svelte
    - web/src/ui/charts/Marker.svelte
    - web/tests/live-marks.ts
    - web/tests/agents-panel.test.ts
    - web/tests/posterior-number.test.ts

key-decisions:
  - "The row and series name of the learner is live.gain.you (the plan wrote live.style.you, which is the style word 'thick solid line, discs')"
  - "Gain of 'Vous' at the cursor hand comes from gainSeries().you[k-1] (only the learner field is read, never the Nash one); cumulativeGains() is a total and could not give the cursor hand"
  - "The hands axis is [0, handAxisMax(hands played)]; lines are always drawn through envelope (identity up to two points per column), so the point count is bounded without a threshold"
  - "Two series with the same final value share one direct label 'A, B'; labels are one name per line and a long name is split before its parenthesis so they fit the frame"
  - "The alt of each chart is the catalogue sentence followed by the ticked series names (agents.series.group : names); no new i18n key"
  - "On the regret chart the oracle zero label sits under the hands axis (the zero line is the bottom of the frame there)"

patterns-established:
  - "OracleNumber testid goes on the number itself (it carries data-source and data-value); the table cell for no data is a plain span, never a bare Flt"

requirements-completed: [LIVE-09]

coverage:
  - id: D1
    description: "After the reveal #agents-gain has ag-table: six rows, You first then the five agents in fixed order, no sort; gain (integer, Frac signed), regret (OracleNumber), exploration (dash for You and the greedy agents); values equal the store series at the cursor hand"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-gain.test.ts#la table a la main du curseur (8 tests)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Regrets (agents and yours) are >= 0, never decrease from hand to hand, equal regretSeries/learnerRegretSeries, and every one is an OracleNumber with the agents.regret.kind badge; no data-source=oracle, table, focal value or curve before the reveal (T-05-27, T-05-28)"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-gain.test.ts##agents-gain avant Reveler J1 ; chaque regret est un OracleNumber ; les regrets sont >= 0, croissants"
        status: pass
    human_judgment: false
  - id: D3
    description: "ag-regret-you (role=status, aria-live=polite, never coloured) equals the learner's cumulative regret at the cursor hand"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-gain.test.ts#votre regret cumule : valeur focale ag-regret-you"
        status: pass
    human_judgment: false
  - id: D4
    description: "ag-curve-gain and ag-curve-regret: role=img SVGs (viewBox 0 0 360 264), one stroke and one mark shape per series, direct labels, HTML legend, zero line labelled agents.oracle.label on the regret chart, no data number in the SVG, hands axis by handAxisMax, points bounded by envelope on a 2500-hand series"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-gain.test.ts#AgentCurve ; web/tests/agents-curve-long.test.ts"
        status: pass
      - kind: unit
        ref: "web/tests/agents-gain.test.ts#charts/Marker.svelte : trois formes de plus"
        status: pass
    human_judgment: false
  - id: D5
    description: "Series boxes remove a series from both charts, labels, legend and alt but never from the table; none ticked says agents.series.none and draws nothing; the oracle appears only after the reveal, unticked, and only in the gain chart; ag-scrub-gain and ag-scrub-why are one state"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-gain.test.ts#SeriesToggles : cases des series"
        status: pass
    human_judgment: false
  - id: D6
    description: "At 390 px AgentTable (six rows, four columns) scrolls inside its own region without widening the page; legibility of the table, labels and series boxes with a finger"
    verification: []
    human_judgment: true
    rationale: "Backstop truth of the plan. A throwaway Playwright run (390 px and 1280 px, not committed) showed the table scrolling in its region (scrollWidth 504 in 358), no console error, series boxes 44 px high, labels inside the frame; the page itself still overflows by 35 px at 390 px, caused by the est-em spans of the estimation section (pre-existing, already noted in 05-09), not by #agents. Legibility is a human judgment."

duration: about 60 min
completed: 2026-12-28
status: complete
---

# Phase 5 Plan 11: Gain and regret after the reveal Summary

**After « Révéler J1 », `#agents-gain` compares your cumulative gain and pseudo-expected regret with the five agents on the same deals and the same J1: a fixed-order table at the cursor hand (you first, no ranking), your regret as a polite status value, and two series-toggleable SVG charts whose seven series are told apart by stroke, mark and direct label, never by colour.**

## Performance

- **Duration:** about 60 min
- **Started:** 2026-12-28T15:35:22Z
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files:** 8 created, 5 modified

## Accomplishments

- `OracleNumber` (new number nature, `data-source="oracle"`, badge `agents.regret.kind`, no method) and `AgentTable` (six rows, fixed order, 2 px rule under « Vous », gain focal column, regret, exploration with « — » for you and the greedy agents), mounted in `#agents-gain` with `ag-scrub-gain` and the focal `ag-regret-you`; nothing of it exists before the reveal.
- `AgentCurve` (`ag-curve-gain`, `ag-curve-regret`): same grammar as `LiveGainCurve`, hands axis by `handAxisMax`, marks every N/10 hands, one direct label per distinct final value (`A, B` when two coincide), HTML legend, accent only on the cursor line and its discs, regret zero line labelled by the oracle; `Marker` gained `cross`, `plus`, `ring`.
- `SeriesToggles` (44 px native check boxes with the same pictogram as the legend); unticking removes a series from both charts, labels, legend and alt but never from the table; the oracle gain series is offered only after the reveal.

## Task Commits

1. **Task 1 (tracer): table and your regret after the reveal** - `26ec5d2` (feat). Tracer gate (end-of-phase, automated-only verify): `agents-gain agents-section live-static i18n` and `npm --prefix web run check` re-run, passed, expansion continued.
2. **Task 2 (TDD): curves and marker shapes** - RED `3c84f06` (test), GREEN `4d530f5` (feat)
3. **Task 3 (TDD): series check boxes** - RED `bbbf83b` (test), GREEN `1703e59` (feat)
4. **Fix after a real-browser look** - `b7380e2` (fix): clipped direct labels, oracle zero label outside the frame, static guards

**Plan metadata:** the SUMMARY commit that follows this file.

## TDD notes

- **Task 2 RED:** 12 tests failed on the planned assertions (`<line>` count of the new marker shapes was 0, `data-testid="ag-curve-gain"` absent, legend and label hooks absent); the 18 older tests passed. The file loaded, each failing test reached the absent feature: assertion-level RED. `gsd_run check tdd-red-evidence` was not run (plan `type: execute`); this is the semantic assessment. `agents-curve-long.test.ts` was added with the GREEN commit (it would have failed at import, not on an assertion).
- **Task 3 RED:** 7 tests failed (`ag-series` absent, `SeriesToggles.svelte` missing for the three tests that read or import it); tests of behaviour already delivered by Task 2 (oracle in the gain chart, shared cursor) passed. Load-level for the three file/import tests, assertion-level for the others.
- **GREEN:** 40 tests in `agents-gain`, then the plan verification set and `svelte-check` (0 errors).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `live-marks.ts` accepts `data-source="oracle"` as a mark**
- **Found during:** Task 1
- **Issue:** `unmarkedFloats` only knew truth, draw and posterior marks, so every regret float was reported unmarked.
- **Fix:** `oracle` added next to `draw`, with the reason in a comment.
- **Files modified:** `web/tests/live-marks.ts`. **Committed in:** `26ec5d2`

**2. [Rule 3 - Blocking] Static float guard and free-input guard of earlier plans updated**
- **Found during:** full vitest run after Task 3
- **Issue:** `posterior-number.test.ts` flags any component importing `core/posterior` and rendering `<Flt` (`OracleNumber`, like `TruthNumber`); `agents-panel.test.ts` required every input to be radio or range, and the series boxes are checkboxes.
- **Fix:** `OracleNumber.svelte` added to the guard's exempt marked components; `AgentTable` no longer renders a bare `Flt` (plain no-data span); the input guard accepts `checkbox` but only for `ag-series-*`.
- **Files modified:** `web/tests/posterior-number.test.ts`, `web/tests/agents-panel.test.ts`, `web/src/ui/AgentTable.svelte`. **Committed in:** `1703e59`, `b7380e2`

**3. [Rule 1 - Bug] Direct labels clipped and oracle zero label outside the viewBox**
- **Found during:** real-browser look (throwaway Playwright, not committed)
- **Issue:** « Plug-in, Bayésien » and « Oracle (gain espéré) » ran past the 360 px frame (SVG clips them); the zero label at BOTTOM + 40 was below 264.
- **Fix:** labels one name per line (long names split before the parenthesis), plot area narrower (RIGHT 196), bottom raised to 220, zero label at BOTTOM + 36.
- **Files modified:** `web/src/ui/AgentCurve.svelte`. **Committed in:** `b7380e2`

**4. [Rule 3 - Blocking] Unplanned files**
- `web/src/ui/charts/seriesStyle.ts`, `web/src/ui/SeriesPicto.svelte` (one source for the series grammar shared by chart, legend, toggles and table; avoids four copies of stroke and shape tables), and `web/tests/agents-curve-long.test.ts` (a 2500-hand synthetic game with the store mocked, because five real agents cannot play that many hands in a test). No behaviour beyond the plan.

**5. [Rule 1 - Consistency] Row name is `live.gain.you`, not `live.style.you`** (the plan's key is the style word); gain of « Vous » at the cursor read from `gainSeries().you[k-1]`, since `cumulativeGains()` is a total.

---

**Total deviations:** 5 (2 blocking guards, 1 bug, 1 structure, 1 key correction). **Impact on plan:** none on scope; the first two tighten existing guards for the new number nature and input type.

## Issues Encountered

- The worktree guard refuses compound shell commands and heredocs: git and file edits were done as separate calls.
- `npm --prefix web ci` was needed first; no package added or changed.
- Under full-suite load `liveplay-board` timed out once at 5 s (known from 05-14); it passes alone and on the next full run. `agents-gain.test.ts` got a 60 s file timeout (05-07 lesson) after its 30-hand test timed out once under load.
- The page overflows horizontally by 35 px at 390 px, from `est-e*` spans in the estimation section (listed by an element scan); not from `#agents`. Already noted by 05-09; left for the phase UAT (plan 05-13).

## Known Stubs

None. `#agents-moyenne` still holds only its title: plan 05-12 (named in the plan), not a stub of this plan's goal. A lagging or stopped agent shows « aucune donnée » in the table, never 0.

## Threat Flags

None. T-05-27 (oracle numbers before the reveal): every oracle number, the focal value and both charts render only after `live.revealed` and only from guarded accessors; SSR tests assert no `data-source="oracle"`, table, focal value, cursor or curve before the reveal. T-05-28: regrets carry the `agents.regret.kind` badge and are tested >= 0, non-decreasing and equal to the store. T-05-SC: no package added. The static phase 5 guard (no `.nash`, no `liveTrueJ1`) passes on the new components.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plan 05-12 can reuse `HandCursor testid="ag-scrub-avg"`, `OracleNumber` (learner regret row of the average table), `SeriesPicto` and `seriesStyle.ts`. Plan 05-13 owns the real-browser checks (390 px legibility, 44 px targets, keyboard order, the page-level overflow of the estimation section) and the metamorphic reveal test.

## Self-Check: PASSED

- Files exist: `web/src/ui/OracleNumber.svelte`, `AgentTable.svelte`, `AgentCurve.svelte`, `SeriesToggles.svelte`, `SeriesPicto.svelte`, `web/src/ui/charts/seriesStyle.ts`, `web/tests/agents-gain.test.ts`, `web/tests/agents-curve-long.test.ts`.
- Commits present on this branch: `26ec5d2`, `3c84f06`, `4d530f5`, `bbbf83b`, `1703e59`, `b7380e2` (`git rev-list --count d1c66c7..HEAD` = 6 before this SUMMARY).
- Acceptance greps: `data-source="oracle"` 1 in `OracleNumber.svelte`; `ag-row-` 1 in `AgentTable.svelte`; `ag-regret-you` 2 in `Agents.svelte`; `'cross'` 2 in `Marker.svelte`; `agents.oracle.label` 1 in `AgentCurve.svelte`; `ag-series-` 1 and `toggleSeries(` 1 in `SeriesToggles.svelte`.
- Plan verification `npm --prefix web test -- agents-gain agents-panel agents-section charts liveplay-charts live-static i18n` (plus `agents-store`, `agents-curve-long`, `posterior-number`) and `npm --prefix web run check` (0 errors) pass; the full vitest suite passes (2751 tests) apart from the load-only `liveplay-board` timeout above, which passes alone.

---
*Phase: 05-agents-comparaison-et-visites-guid-es*
*Completed: 2026-12-28*
