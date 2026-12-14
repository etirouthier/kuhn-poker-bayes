---
phase: 03-module-2-estimation-et-match
plan: 09
subsystem: ui
tags: [svelte, svg, charts, em, player, accessibility]

requires:
  - phase: 03-module-2-estimation-et-match
    provides: "estimation store, EmResult trace, EstimateTable, Estimation section, est.em.* / est.plot.* / est.mark.* catalogue (plans 03-02, 03-05, 03-07)"
  - phase: 03-module-2-estimation-et-match
    provides: "Flt and the static float guard (plan 03-15)"
  - phase: 02-module-1-inference-visualisee
    provides: "createPlayer, PlayerControls, ImpossibleBlock"
provides:
  - "web/src/ui/charts/scale.ts: linearScale, UNIT_TICKS, niceTicks, integerTicks, spreadLabels, markerPoints, tickLabel"
  - "web/src/ui/charts/Marker.svelte: diamond, square, disc, triangle (shape, x, y, size, opacity)"
  - "emPlayer in estimation.svelte.ts and the em prefix of PlayerControls"
  - "EmCurve (#est-em): player-driven log-likelihood curve, stop criterion, error blocks, collapsed iterations table"
  - "EstimatePlot: illustration of the comparison table, mounted by EstimateTable"
  - "--chart-marker: 8px token"
affects: [03-10, 03-11, 03-12, 03-13, 03-14, 03-16]

actuals:
  tokens: 15900  # chars/4 over the realized web/ diff (git diff -U0 5908ff5..7f6c0bb, 63501 chars)
  tasks: 2
  commits: 3
plan_head_before: 5908ff581be8cf5643927c5e3efab3c89d33e408
plan_head_after: 7f6c0bb13add4d806a6a59b797e6db71a6c547ad

tech-stack:
  added: []
  patterns:
    - "Hand-made SVG charts: every <text> is a translated word, a parameter name or a tick label from charts/scale.ts; values live in HTML tables rendered with Flt"
    - "Placeholder sentinel: t() called with U+2063 / U+2064 for {tol}, {from}, {to}, then split so the value renders as <sup> or as a Flt component"
    - "Series grammar by shape (Marker), accent reserved for the iteration shown"

key-files:
  created:
    - web/src/ui/charts/scale.ts
    - web/src/ui/charts/Marker.svelte
    - web/src/ui/EmCurve.svelte
    - web/src/ui/EstimatePlot.svelte
    - web/tests/em-curve.test.ts
    - web/tests/charts.test.ts
  modified:
    - web/src/ui/PlayerControls.svelte
    - web/src/state/estimation.svelte.ts
    - web/src/ui/Estimation.svelte
    - web/src/ui/EstimateTable.svelte
    - web/src/styles/tokens.css

key-decisions:
  - "EmCurve left margin is 64 (not 48): y tick labels are 14px (type scale) and a loglik tick such as '-10 500' at 10 000 deals is about 55px wide"
  - "A parameter with no EM weight shows 'aucune donnee' from iteration 1; at iteration 0 it shows the start value (it is a start, not an estimate)"
  - "The chart alternative (est.em.chart.alt) is a visually hidden HTML paragraph whose {from} and {to} are Flt components; the SVG references it with aria-labelledby"
  - "EstimatePlot reads estimation() itself (no props) and omits the EM mark when the EM did not finish, like the table's dash"
  - "When both naive and EM are absent for one parameter, two est.nodata texts are spread vertically with spreadLabels (naive above EM)"

patterns-established:
  - "charts/ vocabulary shared by the rest of the phase (03-11 to 03-14): scale.ts, Marker.svelte, --chart-marker"

requirements-completed: [EST-03, EST-04]

coverage:
  - id: D1
    description: "#est-em: the EM log-likelihood curve is walked iteration by iteration with the phase 2 player (prefix em), no autoplay; the iteration shown carries a 3 px accent vertical line, and the six parameters, the log-likelihood and the gain follow it"
    requirement: EST-04
    verification:
      - kind: unit
        ref: "web/tests/em-curve.test.ts#EmCurve : courbe, controles et critere d'arret (EST-04)"
        status: pass
      - kind: unit
        ref: "web/tests/player.test.ts, web/tests/motion-static.test.ts, web/tests/anim-static.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Stop criterion marked: converged gives est.em.mark.stop and est.em.stop.ok with tol = 1 x 10^-9 in <sup>; ceiling gives est.em.mark.max and est.em.stop.max"
    requirement: EST-04
    verification:
      - kind: unit
        ref: "web/tests/em-curve.test.ts#EM convergee ... and #plafond atteint (converged = false)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Interrupted EM shows ImpossibleBlock est.em.error in place of the stop phrase and stops the curve at the last valid iteration; a log-likelihood decrease shows a role=alert block est.em.bug; never NaN"
    requirement: EST-04
    verification:
      - kind: unit
        ref: "web/tests/em-curve.test.ts#EmCurve : erreurs rendues visibles (T-03-23)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Collapsed-by-default iterations table (est-em-table-toggle, aria-expanded) with iteration, log-likelihood and gain in Flt"
    requirement: EST-04
    verification:
      - kind: unit
        ref: "web/tests/em-curve.test.ts#EmCurve : tableau des iterations (collapsed state)"
        status: pass
      - kind: e2e
        ref: "web/e2e/em-curve.spec.ts (plan 03-16, expanded state, reduced motion)"
        status: unknown
    human_judgment: false
  - id: D5
    description: "Changing a setting resets the EM player to iteration 0, paused, with ctl.reset.auto (store-level check; browser check in plan 03-16)"
    requirement: EST-04
    verification:
      - kind: unit
        ref: "web/tests/em-curve.test.ts#un changement de reglage remet l'iteration a 0 en pause"
        status: pass
    human_judgment: false
  - id: D6
    description: "EstimatePlot illustrates the comparison table: six rows, 0 to 1 axis, filled diamond (true), hollow square (naive), filled disc (EM), no mark and est.nodata for an absent value, HTML legend with the same pictograms"
    requirement: EST-03
    verification:
      - kind: unit
        ref: "web/tests/charts.test.ts#EstimatePlot : illustration de la table de comparaison (EST-03)"
        status: pass
    human_judgment: false
  - id: D7
    description: "No data number in any SVG <text> of EmCurve and EstimatePlot; charts have role=img, title and alternative; series never use the accent colour"
    verification:
      - kind: unit
        ref: "web/tests/charts.test.ts#garde : aucun nombre de donnee dans un <text> de SVG (T-03-22)"
        status: pass
    human_judgment: false
  - id: D8
    description: "Visual quality of the curve and the plot at 390 px and 1280 px (label placement near the stop and cursor lines, marker overlap, two-column layout from 960 px, 44 px toggle)"
    verification: []
    human_judgment: true
    rationale: "Appearance and layout cannot be asserted by a server-render test and Chromium cannot run in this container (libnspr4 missing); the e2e spec of plan 03-16 and the human check cover it"

duration: 40 min
completed: 2026-12-14
status: complete
---

# Phase 3 Plan 09: EM curve and comparison plot Summary

**A player-driven EM log-likelihood curve (#est-em) with a marked stop criterion, visible failure blocks and an accessible iterations table, plus the comparison plot and the shared `charts/` vocabulary (scale.ts, Marker, `--chart-marker`), with a guard that no data number is ever written in an SVG.**

## Performance

- **Duration:** about 40 min
- **Tasks:** 2 of 2 (tracer, then TDD)
- **Files:** 11 (6 created, 5 modified, plus this SUMMARY)

## Accomplishments

- `emPlayer` (one step per iteration, 0 to K) and the `em` prefix of `PlayerControls`, the only change to that shared component (a type union; module 1 markup and `data-testid` are untouched).
- `EmCurve`: polyline, a disc at each iteration up to 40 (multiples of 10 and the last beyond), a 3 px accent line and disc on the iteration shown, a stop marker (`est.em.mark.stop` or `est.em.mark.max`), the stop phrase with `1 × 10⁻⁹` rendered in `<sup>` from `formatSci(EM_TOL)`, the six parameters at the iteration shown, and a collapsed iterations table (320 px scroll, sticky header). Failed runs render `ImpossibleBlock` (`est-em-error`) or a `role="alert"` block (`est-em-bug`); an EM that fails at iteration 0 has an empty trace and renders only the error.
- `charts/scale.ts` (pure, tested without DOM) and `charts/Marker.svelte`.
- `EstimatePlot` mounted by `EstimateTable` right after the table (7fr / 5fr from 960 px), with an HTML legend using the same `Marker` pictograms at the `--chart-marker` size.
- Static and server-render guards: every `<text>` of both charts belongs to an allow-list (parameter names, translated words, ticks computed from `scale.ts`); the series never use `--accent`.

## Task Commits

1. **Task 1 (tracer): EM curve driven by the player, from the engine trace to #est-em** - `07d4caf` (feat). Tracer gate in `end-of-phase` mode with an automated-only verify: `npm --prefix web test -- em-curve player anim-static motion-static purity` and `npm --prefix web run check` were green before expansion. "Tracer verified end-to-end, expanding."
2. **Task 2 (TDD): comparison plot, markers and the SVG text guard**
   - RED - `049fc5b` (test)
   - GREEN - `7f6c0bb` (feat)
   - REFACTOR: none.

**Plan metadata:** committed with this SUMMARY (docs). STATE.md and ROADMAP.md are left to the orchestrator (parallel worktree mode).

## TDD Notes (Task 2)

- **RED:** 12 of 22 tests failed on the intended behaviour: `--chart-marker` token absent (assertion), `Marker.svelte` and `EstimatePlot.svelte` absent (loaded by lazy `import()` inside each test so only those tests fail, not the whole file), `EstimateTable` not mounting the plot (assertion), the plot text guard. The 10 others (scale behaviours, EmCurve text guard, the source scan) already passed because `scale.ts` and `EmCurve` landed with the tracer task.
- **Semantic assessment:** the failures are the planned ones (missing component, token and mount), not syntax or fixture faults. The plan runs with `type: execute` and `workflow.tdd_mode` unset, so the `tdd-red-evidence` classifier was not run. One RED-time test was dropped before the RED commit: a check that `scale.ts` contains no `≈`, which tripped on its own doc comment and added no value.
- **GREEN:** 22 of 22 pass; full suite green except two timing tests under load (see Issues).

## Files Created/Modified

- `web/src/ui/charts/scale.ts`, `charts/Marker.svelte` - chart vocabulary
- `web/src/ui/EmCurve.svelte`, `EstimatePlot.svelte` - the two charts
- `web/src/ui/PlayerControls.svelte` (prefix union), `web/src/state/estimation.svelte.ts` (`emPlayer`), `web/src/ui/Estimation.svelte` (mount and `#est-em` link), `web/src/ui/EstimateTable.svelte` (plot and layout), `web/src/styles/tokens.css` (`--chart-marker`)
- `web/tests/em-curve.test.ts`, `web/tests/charts.test.ts`

## Decisions Made

See `key-decisions`. The i18n catalogue was complete; `fr.ts` and `en.ts` were not touched.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `web/node_modules` absent in the worktree**
- **Fix:** `npm --prefix web ci` from the approved lockfile; nothing added or changed.

**2. [Rule 1 - Layout bug] Left margin 64 instead of 48 in `EmCurve`**
- **Found during:** Task 1
- **Issue:** the plan fixes a 48 px left margin, but tick labels are 14 px (the type scale has no 12 px) and a log-likelihood tick such as "−10 500" (10 000 deals) is about 55 px wide, so it would be clipped.
- **Fix:** `LEFT = 64` in `EmCurve` (the plot area is 280 wide). `EstimatePlot` keeps 48 because its left labels are two characters.
- **Files modified:** `web/src/ui/EmCurve.svelte`; **Commit:** `07d4caf`

**3. [Plan wording] `EmCurve` switched to `Marker` in Task 2**
- `EmCurve.svelte` is not in Task 2's file list, but `Marker.svelte` only exists from Task 2; Task 1 drew plain circles and the GREEN commit swaps them for `Marker` so the series grammar has a single source. No behaviour change. **Commit:** `7f6c0bb`

**4. [Rule 2 - Missing critical] Carried-over EM value never shown as an estimate**
- Per the 03-02 and 03-05 summaries, the trace keeps the previous value for a parameter with no data while the final value is `null`. `EmCurve` renders `aucune donnee` for such a parameter from iteration 1 (test `un parametre sans donnee n'affiche jamais le report ...`).

---

**Total deviations:** 4 (1 Rule 3, 1 Rule 1, 1 Rule 2, 1 wording). **Impact:** none on the contract; every planned id, key and behaviour exists.

## Issues Encountered

- Playwright and Chromium cannot run in this container (libnspr4 missing). `e2e:list` lists 308 tests; the EM e2e is plan 03-16's file.
- Two existing timing tests fail intermittently when the whole suite runs with 55 parallel workers (`concordance.test.ts` 5 s timeout, `estimation-store.test.ts` 10 000-deal mean 102 ms against a 100 ms limit). Both pass when run alone (41 tests) and neither touches code changed here. Not fixed (out of scope); worth raising the limits or serialising them if CI is tight.
- Limitation: for a failed EM (`impossible` or `bug`) the engine reports an empty `noData` list, so a parameter with no weight cannot be told apart and the trace's carried value is shown. Rendering is otherwise safe (no NaN, no stop marker, no EM mark in the plot).

## Known Stubs

None.

## Threat Flags

None. No network endpoint, auth path or file access added. T-03-22 mitigated (SSR allow-list of `<text>` for both charts, values only in HTML tables); T-03-23 mitigated (`role="alert"` and `ImpossibleBlock`, tests on synthetic results); T-03-24 accepted (markers limited beyond 40 iterations, one polyline); T-03-SC: no package added, `npm --prefix web ci` only.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plans 03-11 to 03-14 can import `charts/scale.ts`, `Marker.svelte` and `--chart-marker`; plan 03-16 owns `web/e2e/em-curve.spec.ts` (selectors: `est-em-chart`, `est-em-stop`, `est-em-table-toggle`, `est-em-table`, `est-em-error`, `est-em-bug`, `est-em-params`, `est-em-cursor`, `est-em-iter`, `em-*` controls, `est-plot`, `est-plot-legend`). Pending human checks: curve and plot appearance at 390 px and 1280 px.

## Self-Check: PASSED

- Files exist: `EmCurve.svelte`, `EstimatePlot.svelte`, `charts/scale.ts`, `charts/Marker.svelte`, `em-curve.test.ts`, `charts.test.ts` (found).
- Commits `07d4caf`, `049fc5b`, `7f6c0bb` are ancestors of HEAD; `git rev-list --count 5908ff5..HEAD` = 3 before this SUMMARY commit.
- Acceptance greps: `'em'` in PlayerControls 1, `emPlayer` in estimation.svelte.ts 1, `prefix="em"` in EmCurve 1, `est-em-bug` in EmCurve 1, `chart-marker` in tokens.css 1, `EstimatePlot` in EstimateTable 2, `var(--accent` in EstimatePlot 0, `spreadLabels` in charts.test.ts 6.
- Plan verification: `npm --prefix web test` 56 files, 1744 of 1746 pass (the two timing tests above pass alone); `npm --prefix web run check` 0 errors, 0 warnings; `build` and `check:dist` OK; `e2e:list` 308 tests.
