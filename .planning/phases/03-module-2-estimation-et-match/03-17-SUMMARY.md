---
phase: 03-module-2-estimation-et-match
plan: 17
subsystem: testing
tags: [playwright, e2e, repetitions, concurrency, i18n]

requires:
  - phase: 03-module-2-estimation-et-match
    provides: "RepetitionPlot, repetitions store and batch runner (03-13); est-status, est-seed, lang-toggle (03-05, 03-07)"
provides:
  - "web/e2e/repetitions.spec.ts: six Chromium e2e tests of the repetitions experiment (desktop and mobile projects)"
  - "Measured duration of 500 repetitions in a real browser (annotation rep-500-ms)"
affects: [phase verification, EST-06 backstop on duration]

actuals:
  tokens: 6000
  tasks: 2
  commits: 2
plan_head_before: e39e14f628ade9b41e9fd6e85ce2cc16aa68e7d4
plan_head_after: 6eec365169f5ab6f1258565c487dcad3b4c9a6c5

tech-stack:
  added: []
  patterns:
    - "Bounded progress reads (getAttribute with a 1 s timeout, null when the bar detached) so a loop polling a transient element never hangs until the test timeout"
    - "Announcement fragments taken from the dictionaries (text after {n} for est.rep.done, before {k} for est.rep.cancelled), never copied strings"

key-files:
  created:
    - web/e2e/repetitions.spec.ts
  modified: []

key-decisions:
  - "est.rep.done begins with {n} in French, so the stable fragment is the text after {n}, not the text before it as the plan wording suggests"
  - "Duration test takes the best of at most two measurements and keeps the plan's 10 s assertion unchanged"
  - "REPETITION_SIZES is NOT changed here: option (c) of the UI-SPEC touches the engine, unit tests and the spec, outside this plan's single file"

requirements-completed: [EST-06]

coverage:
  - id: D1
    description: "Empty state at opening, then 100 repetitions end in est.rep.done and a six-row est-rep-table with a plot and no NaN"
    requirement: EST-06
    verification:
      - kind: e2e
        ref: "web/e2e/repetitions.spec.ts#etat vide a l ouverture, puis 100 repetitions"
        status: pass
    human_judgment: false
  - id: D2
    description: "Progress grows during the computation and an internal navigation link works while it runs (no freeze)"
    requirement: EST-06
    verification:
      - kind: e2e
        ref: "web/e2e/repetitions.spec.ts#la progression avance et la page reste utilisable"
        status: pass
    human_judgment: false
  - id: D3
    description: "Cancel mid-run announces est.rep.cancelled and keeps the table"
    requirement: EST-06
    verification:
      - kind: e2e
        ref: "web/e2e/repetitions.spec.ts#Arreter pendant le calcul"
        status: pass
    human_judgment: false
  - id: D4
    description: "Switching language mid-run neither stops nor restarts the run; completion is announced in English"
    requirement: EST-06
    verification:
      - kind: e2e
        ref: "web/e2e/repetitions.spec.ts#changer de langue pendant le calcul"
        status: pass
    human_judgment: false
  - id: D5
    description: "A new seed shows est-rep-stale without changing the table; relaunching clears the banner"
    requirement: EST-06
    verification:
      - kind: e2e
        ref: "web/e2e/repetitions.spec.ts#une nouvelle graine rend les resultats perimes"
        status: pass
    human_judgment: false
  - id: D6
    description: "500 repetitions at three sizes finish in under 5 s on a desktop computer (backstop); e2e asserts under 10 s"
    requirement: EST-06
    verification:
      - kind: e2e
        ref: "web/e2e/repetitions.spec.ts#500 repetitions aux trois tailles, duree mesuree"
        status: fail
    human_judgment: true
    rationale: "Measured 11.5 s (alone, desktop project), 12.1 to 16.4 s with both projects in parallel, in this container. The plan's fallback (largest size to 3 000) is a contract change for the orchestrator to decide; the human desktop check is still required."

duration: 35min
completed: 2026-12-14
status: complete
---

# Phase 3 Plan 17: Repetitions e2e Summary

**Six Chromium e2e tests prove the repetitions experiment on the real page (run, non-freezing, cancel, language change mid-run, stale banner), and measure 500 repetitions at 11.5 s in this container, above the 10 s e2e assertion.**

## Performance

- **Duration:** 35 min
- **Tasks:** 2 (1 tracer, 1 auto)
- **Files modified:** 1 (created)

## Accomplishments

- Tracer (`e6d48d4`): empty title visible and no `est-rep-plot` at opening; `est-rep-n-100` then `est-rep-run`; `est-status` ends with the `est.rep.done` text; six `tbody` rows, plot visible, no `NaN`. The tracer `<verify>` chain (check, unit tests, build, check:dist, e2e:list) passed, and the spec was also run in Chromium, before expansion.
- Task 2 (`6eec365`): non-freeze (internal nav link clicked while the bar is shown, progress never decreases and increases over the observation), cancel, language switch mid-run (progress never drops, completion announced with `en['est.rep.done']`), stale banner after a seed change with the table text unchanged, then cleared by a relaunch, and the timed 500-repetition run.
- Ran on both Playwright projects (desktop and mobile): 10 of 12 pass. The two failures are the duration assertion (below).

## Duration of 500 repetitions (measured, not narrated)

| Context | 500 repetitions |
|---|---|
| Engine only, Node (vitest, 50 repetitions x 10) | about 9.3 s |
| Chromium desktop, run alone, workers=1 | 11.5 s (100: 2.0 s, 200: 4.3 s, 300: 6.4 s, 500: 11.5 s, linear) |
| Chromium, both projects in parallel | 12.1 s best of two (desktop), 13.8 s (mobile); first attempts 15.3 s and 16.4 s |

Cost is linear in the number of repetitions and dominated by the estimation engine (EM on 10 000-hand counts), not by rendering. In this container the budget of 5 s is exceeded by a factor of about 2.3 and the e2e assertion of 10 s fails. This container's CPU speed relative to a desktop is unknown, so the figure is not proof that a desktop misses the 5 s budget; the plan's human check on a desktop is still required. If it also misses, the plan's option (c) applies: the largest size goes from 10 000 to 3 000 in `REPETITION_SIZES` (`web/src/core/learn/repetitions.ts`), with its unit tests, `03-UI-SPEC.md` and the `est.rep.sizes` copy to follow. That change was not made here: it is outside this plan's single file and runs beside plan 03-14.

## Task Commits

1. **Task 1 (tracer): one path end to end** - `e6d48d4` (test)
2. **Task 2: non-freeze, cancel, language, stale, measured duration** - `6eec365` (test)

## Files Created/Modified

- `web/e2e/repetitions.spec.ts` - six tests (new)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Plan wording for the announcement fragment cannot work for `est.rep.done`**
- **Found during:** Task 1
- **Issue:** the plan says to cut the text "before `{n}`"; the French `est.rep.done` is `{n} répétitions terminées.`, so the text before `{n}` is empty and would match any status.
- **Fix:** the fragment is the text after `{n}` (` répétitions terminées.` / ` repetitions finished.`); for `est.rep.cancelled` it is the text before `{k}`.
- **Files modified:** `web/e2e/repetitions.spec.ts`
- **Commit:** `e6d48d4`

**2. [Rule 1 - Bug] Test hang on a transient progress bar**
- **Found during:** Task 2 (mobile run, language test timed out at 120 s)
- **Issue:** `count()` then `getAttribute('value')` races with the bar detaching at the end of the run; `getAttribute` has no default timeout and waited until the test timeout.
- **Fix:** `readProgress()` with a 1 s timeout returns `null` when the bar is gone; loops stop on `null`. The nav-link click now happens right after the bar appears, so that check can no longer be skipped silently.
- **Commit:** `6eec365`

**Total deviations:** 2 auto-fixed (tests only). **Impact:** none on scope.

## Issues Encountered

- **Duration backstop not met in this container** (see above): `[desktop]` and `[mobile]` runs of the `500 repetitions` test fail on the 10 s assertion. The assertion was deliberately not loosened. Orchestrator decision needed: accept pending the human desktop measurement, or apply option (c).
- A first attempt at a scaling probe cleared `est-status` text by hand, which detached Svelte's text node and hung the probe; it was a probe artefact, not a product issue. The probe files were deleted.

## Verification

- `npm --prefix web run check`: 0 errors, 0 warnings.
- `npm --prefix web test`: 63 files, 1875 tests passed.
- `npm --prefix web run build` and `check:dist`: OK.
- `npm --prefix web run e2e:list`: lists `repetitions.spec.ts` (12 tests across both projects).
- `npx playwright test e2e/repetitions.spec.ts`: 10 passed, 2 failed (duration test, desktop and mobile).
- Acceptance greps: `est-rep-run` 8, `est-rep-cancel` 2, `rep-500-ms` 2, `est-rep-stale` 3.

## Known Stubs

None.

## Threat Flags

None. T-03-42 (denial of service by the long computation) is covered by the non-freeze, cancel and duration tests; T-03-SC: no package added, `npm --prefix web ci` only.

## Self-Check: PASSED

- FOUND: `web/e2e/repetitions.spec.ts`
- FOUND commits: `e6d48d4`, `6eec365`
