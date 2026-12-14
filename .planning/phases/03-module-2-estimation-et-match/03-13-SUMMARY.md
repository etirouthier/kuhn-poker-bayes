---
phase: 03-module-2-estimation-et-match
plan: 13
subsystem: ui
tags: [svelte, repetitions, batches, dot-plot, determinism, vitest]

requires:
  - phase: 03-module-2-estimation-et-match
    provides: "repetitions engine (03-06), batch runner (03-07), charts vocabulary (03-09), E-step panel and section layout (03-11), Flt and FltInterval (03-15)"
provides:
  - "Store of the repetitions experiment: state machine, launch snapshot, interruptible batch run, cancellation, memoised statistics, stale detection"
  - "RepetitionPlot (#est-repetitions): settings, progress, cancel, stale banner, dot plot by history size, statistics table, computed reading"
  - "jitter(i): pure low-discrepancy vertical offset"
affects: [03-17 repetitions e2e, 03-14, phase verification]

actuals:
  tokens: 15700
  tasks: 2
  commits: 3
plan_head_before: 7d29a71523744f0df03bff999771cea39d84acbb
plan_head_after: 0b0134d28bb8d5f856af6d155a7ae7078e2856fe

tech-stack:
  added: []
  patterns:
    - "Module store with $state.raw records reassigned at each batch, launch snapshot (key, true CPD) kept beside them"
    - "BatchIo wrapping: the store's cancel flag and progress are added to an injected io, never replaced"
    - "Sentence with component slots: translate with U+2063-delimited keys, split on the delimiters, render Flt/Frac at each slot"

key-files:
  created:
    - web/src/state/repetitions.svelte.ts
    - web/src/ui/charts/jitter.ts
    - web/src/ui/RepetitionPlot.svelte
    - web/tests/repetition-plot.test.ts
  modified:
    - web/src/ui/Estimation.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts

key-decisions:
  - "Statistics read the true CPD of the launch snapshot, so a stale table stays consistent with its own data"
  - "An EM run that did not end ok has its own sentence (est.rep.emfailed) and is subtracted from the EM no-data count: it is never shown as 'aucune donnee' for a parameter that had data"
  - "notConverged is shown in ordinary text colour, no icon, no alarm (D-15)"
  - "Cancel and progress of an injected BatchIo are combined with the store's own, so tests and the browser share one code path"

patterns-established:
  - "Store reads of est.* make staleness reactive without any effect: repStale() compares the launch key to repSituationKey()"
  - "SVG groups carry data-testid per band (points, stat) so tests count marks per band without parsing nested groups"

requirements-completed: [EST-06]

coverage:
  - id: D1
    description: "The learner chooses the number of repetitions and the displayed parameter, launches the computation by a click, and nothing is computed or drawn before (empty state)"
    requirement: EST-06
    verification:
      - kind: unit
        ref: "web/tests/repetition-plot.test.ts#a vide : le bloc vide, les reglages, aucun graphique ni table"
        status: pass
    human_judgment: false
  - id: D2
    description: "Interruptible batch computation: one run at a time, progress and cancel, aria-busy, exactly k repetitions kept on cancellation"
    requirement: EST-06
    verification:
      - kind: unit
        ref: "web/tests/repetition-plot.test.ts#annulation apres le 3e lot ; un second lancement pendant un calcul est ignore ; pendant le calcul : progression"
        status: pass
    human_judgment: false
  - id: D3
    description: "Same settings and seed give the same table; 500 repetitions begin with the 200 of the same seed"
    requirement: EST-06
    verification:
      - kind: unit
        ref: "web/tests/repetition-plot.test.ts#deux lancements ... memes statistiques ; 500 repetitions commencent par les 200"
        status: pass
    human_judgment: false
  - id: D4
    description: "Stale results: banner, marks at opacity 0.3, no automatic recompute; history size does not make results stale"
    requirement: EST-06
    verification:
      - kind: unit
        ref: "web/tests/repetition-plot.test.ts#une graine changee rend les resultats perimes ; apres un changement de graine : bandeau perime"
        status: pass
    human_judgment: false
  - id: D5
    description: "Dot plot: three size groups of two bands, hollow squares for naive and discs for EM, deterministic jitter, true-value line, mean triangle and sd bar, no mark without data"
    requirement: EST-06
    verification:
      - kind: unit
        ref: "web/tests/repetition-plot.test.ts#nuage de points (D-14, D-17) ; charts/jitter.ts"
        status: pass
    human_judgment: false
  - id: D6
    description: "Statistics table (six rows, FltInterval or degenerate text), non-convergence without alarm, naive-phi note, computed reading without the word 'biais' before the hint"
    requirement: EST-06
    verification:
      - kind: unit
        ref: "web/tests/repetition-plot.test.ts#apres un calcul : six lignes ; est.rep.reading"
        status: pass
    human_judgment: false
  - id: D7
    description: "Visual quality of the dot plot and of the two-column layout at 390 px and 960 px, and that the interface stays usable while 500 repetitions compute"
    verification: []
    human_judgment: true
    rationale: "Layout, legibility and non-freezing are not asserted by server-render tests; the browser e2e is plan 03-17 and cannot run in this container (Chromium missing)"

duration: 36min
completed: 2026-12-14
status: complete
---

# Phase 3 Plan 13: Repetitions of the experiment Summary

**A click-to-run repetitions experiment (100 to 500 histories at three sizes) computed in interruptible 25 ms batches, drawn as a deterministic dot plot with a statistics table that shows the naive estimator tightening around a wrong value and the EM around the true one.**

## Performance

- **Duration:** 36 min
- **Started:** 2026-12-14T16:00:00Z (approx.)
- **Completed:** 2026-12-14T16:36:00Z (approx.)
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files modified:** 7 (4 created, 3 modified)

## Accomplishments

- `web/src/state/repetitions.svelte.ts`: `rep` state machine (`empty`, `running`, `done`, `cancelled`), `runRepetitions(io?)` taking a snapshot of J1, J2 and the seed at the click, running `createRepetitionRunner` on the `reps` stream through `runBatches`, ignoring a second launch, `cancelRepetitions()`, `setRepN`/`setRepParam` (RangeError off the grid), `repStale()`, memoised `repStats()`, `repPoints()`, `repTruth()`, `resetRepetitions()`. Announcements only at start, end and cancellation (real `k`).
- `RepetitionPlot` (`#est-repetitions`): count and parameter pills, `est-rep-run` (`aria-disabled`, never `disabled`, focus moves to Stop then back), progress, Stop button, stale banner above results, `aria-busy` results region, six-row statistics table (`Flt`, `FltInterval`, `mt.ci.degenerate`), per-size non-convergence sentence, naive-phi note, dot plot (viewBox 360 x 288), HTML legend, per-band no-data sentences, computed reading with `Flt` slots and a `Frac` true value, two columns from 960 px.
- `jitter(i)`: fractional part of `i x 0.618...`, pure, never `Math.random`.
- Navigation link `#est-repetitions` in `Estimation.svelte`.
- Tracer verified end-to-end before expansion: the Task 1 `<verify>` command passed (95 tests plus `svelte-check`), then Task 2 was built on it.

## Task Commits

1. **Task 1 (tracer): from the button to the statistics table, in interruptible batches** - `7d0840e` (feat)
2. **Task 2 (TDD): deterministic dot plot, stale marks, computed reading**
   - RED - `269f328` (test): 8 of 24 tests failed on the intended behaviour (`jitter` module absent, `est-rep-plot` absent from the render); the 16 earlier tests were not selected for that run.
   - GREEN - `0b0134d` (feat): all 24 pass.

No REFACTOR commit: nothing to clean up.

## Files Created/Modified

- `web/src/state/repetitions.svelte.ts` - store, snapshot, batch run, cancel, stats, stale
- `web/src/ui/RepetitionPlot.svelte` - settings, progress, plot, legend, table, reading
- `web/src/ui/charts/jitter.ts` - deterministic vertical offset
- `web/src/ui/Estimation.svelte` - mounts `RepetitionPlot` after `#est-etape-e`, adds the `est.nav.reps` link
- `web/src/i18n/fr.ts`, `web/src/i18n/en.ts` - one new key, `est.rep.emfailed`
- `web/tests/repetition-plot.test.ts` - 24 tests (simulated io: 30 ms per clock read, immediate `yieldToUi`)

## Decisions Made

See `key-decisions`. In short: statistics use the snapshot's true CPD; an EM that did not end ok is not "no data"; non-convergence is plain text; an injected `BatchIo` is wrapped, not replaced.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] A failed EM run was counted as "no data"**
- **Found during:** Task 1 (the required reading flagged it for 03-06/03-07)
- **Issue:** `summarizeParam` counts an EM run that did not end `ok` in `noData`; showing `est.rep.nodata` for it would tell the learner a parameter had no data when it had.
- **Fix:** the EM no-data count is `noData - emFailed`; a failed run gets its own sentence, new catalogue key `est.rep.emfailed` (fr and en, same parameters, French non-breaking space before the colon).
- **Files modified:** `web/src/state/repetitions.svelte.ts`, `web/src/ui/RepetitionPlot.svelte`, `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`
- **Commit:** `7d0840e`

### Plan precisions (no behaviour change)

- **Dot plot band geometry.** The plan gives a jitter span of 28 px in a 36 px band and a mean/sd row "under each band". Six bands plus axis in 288 px leave no room for a row below each band, and 28 px of jitter would put points on top of the mean marker. The bands are 38 px, points spread over 20 px from 4 px, and the mean triangle and sd bar sit at 33 px, inside the band. The offset is still `jitter(index)`, deterministic.
- **Reading slots.** Instead of one reserve character per parameter, each placeholder is wrapped as `U+2063 key U+2063` and the translated text is split on those delimiters. Same visible result; it does not depend on the order of the placeholders in either language.
- **Group labels** are written on two `<text>` lines (number, word) so `10 000 donnes` fits the 48 px margin.
- **Test fixes in the GREEN commit** (tests only): comparisons normalise whitespace (`textOf` turns U+202F and U+00A0 into a plain space), and the `Frac` regex tolerates the SSR hydration comments.

**Total deviations:** 1 auto-fixed (Rule 2), 4 plan precisions. **Impact:** none on scope; the EM failure sentence is the only addition visible to the learner.

## Issues Encountered

None. Playwright cannot run here (Chromium libnspr4 missing): `npm --prefix web run e2e:list` lists 368 tests and the existing specs do not reference the navigation anchors, so adding the sixth link breaks none of them. The repetitions e2e (non-freezing, cancel, language, stale, duration of 500 repetitions) is plan 03-17.

## Verification

- `npm --prefix web test`: 62 files, 1872 tests passed (this plan's file: 24 tests, about 18 s alone).
- `npm --prefix web run check`: 0 errors, 0 warnings.
- `npm --prefix web run build` and `npm --prefix web run check:dist`: OK.
- Acceptance criteria: `runBatches` 4, `'reps'` 1, `est-rep-cancel` 2, `est.rep.notconverged` 2, `RepetitionPlot` in `Estimation.svelte` 2, `export function jitter` 1, `Math.random` in `jitter.ts` 0, `est-rep-reading` 2, `est-rep-stale` 1.

## Known Stubs

None.

## Threat Flags

None. No network, auth or file access added; T-03-34 (batches, single run, cancel), T-03-35 (snapshot, `repStale`, banner, opacity 0.3) and T-03-36 (pure `jitter`, `reps` stream) are mitigated as planned; T-03-SC: no package added, `npm --prefix web ci` only.

## Self-Check: PASSED

- FOUND: `web/src/state/repetitions.svelte.ts`, `web/src/ui/charts/jitter.ts`, `web/src/ui/RepetitionPlot.svelte`, `web/tests/repetition-plot.test.ts`
- FOUND commits: `7d0840e`, `269f328`, `0b0134d`
