---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
plan: 13
subsystem: web-live-reveal
tags: [svelte, reveal, coverage, truth-marks, e2e]

requires:
  - phase: 04-03
    provides: TruthNumber, PosteriorInterval, messageParts, live.reveal.* catalogue
  - phase: 04-07
    provides: posterior-calibration.test.ts (measured coverage)
  - phase: 04-10
    provides: PosteriorDensity, PosteriorBand, bandSeries
  - phase: 04-12
    provides: LiveHand with lv-restart
provides:
  - "core/posterior/reveal.ts: inside, insideSince, revealSummary, truthOf"
  - "live.svelte.ts: revealLive, revealedJ1, revealedTruth; a new seed clears live.revealed"
  - "RevealPanel (lv-reveal-obs, lv-reveal-play), RevealReport (lv-reveal-report)"
  - "PosteriorTable columns live.col.truth / live.col.inside; truth marks on densities (lv-truth-mark-*) and bands (lv-truth-line-*)"
affects: [04-14, 04-15]

actuals:
  tokens: 30000
  tasks: 3
  commits: 4
plan_head_before: 03c5848bfd31f3636c72f4f70b1bcd0faa56e791
plan_head_after: f92ed1fac4ee32f21e255c6a14c115c26b2eea48

tech-stack:
  added: []
  patterns:
    - "the true CPD is read by components only through revealedJ1()/revealedTruth(), which return null until live.revealed: nothing of it can reach the DOM before the click"
    - "report sentences are templates split by messageParts; numbers are TruthNumber / PosteriorInterval components, level and miss are pre-formatted text"

key-files:
  created:
    - web/src/core/posterior/reveal.ts
    - web/src/ui/RevealPanel.svelte
    - web/src/ui/RevealReport.svelte
    - web/tests/posterior-reveal.test.ts
    - web/tests/live-reveal.test.ts
    - web/e2e/live-reveal.spec.ts
  modified:
    - web/src/state/live.svelte.ts
    - web/src/ui/PosteriorTable.svelte
    - web/src/ui/PosteriorDensity.svelte
    - web/src/ui/PosteriorBand.svelte
    - web/src/ui/Live.svelte
    - web/src/ui/ObservationPlayer.svelte
    - web/src/ui/LiveHand.svelte

key-decisions:
  - "Reveal survives a game restart and drops only with a new seed (the more precise UI-SPEC sentence, 'LiveHand'); a prior change keeps it too (hypothesis flagged by the plan)"
  - "lv-reveal-obs lives in ObservationPlayer.svelte (the real #live-observation section), not Live.svelte, which only holds the report under the table"
  - "The button and its done text share one data-testid (button before, role=status paragraph after) so tests address one handle per slot"
  - "Density mark: vertical line + diamond on the axis; band mark: dashed horizontal line + diamond at the right end (dashes keep it apart from the solid mean line)"
  - "RevealReport is a div with role=region (a section would trigger svelte-check a11y_no_redundant_roles)"

requirements-completed: [LIVE-01, LIVE-02]

coverage:
  - id: D1
    description: "Reveal J1 from stage 1 and stage 2, same state, neutral button at 24 px or more from neighbours, replaced by live.reveal.done (role=status); survives restart, dropped by a new seed"
    requirement: LIVE-01
    verification:
      - kind: unit
        ref: "web/tests/live-reveal.test.ts#la revelation tient jusqu'a une nouvelle graine"
        status: pass
      - kind: e2e
        ref: "web/e2e/live-reveal.spec.ts#depuis l'etape 2 : le reglage est verrouille, la revelation arrive apres trois mains, survit au redemarrage et tombe avec une nouvelle graine"
        status: pass
    human_judgment: false
  - id: D2
    description: "Nothing of the true CPD in the DOM before the reveal (no data-source=truth, no marks, no columns, no report); after: truth and inside columns, six marks on densities and bands, no text added to SVGs"
    requirement: LIVE-01
    verification:
      - kind: unit
        ref: "web/tests/live-reveal.test.ts#avant la revelation : aucune valeur de la vraie CPD dans la page (T-04-28)"
        status: pass
      - kind: e2e
        ref: "web/e2e/live-reveal.spec.ts#avant la revelation : aucune vraie valeur dans la page"
        status: pass
    human_judgment: false
  - id: D3
    description: "Inside-interval verdict decided by the engine (bounds included), since only when true at every hand from k, one sentence per parameter with one key per state"
    requirement: LIVE-02
    verification:
      - kind: unit
        ref: "web/tests/posterior-reveal.test.ts"
        status: pass
      - kind: unit
        ref: "web/tests/live-reveal.test.ts#le rapport : une phrase par parametre, selon le verdict du moteur"
        status: pass
    human_judgment: false
  - id: D4
    description: "live.reveal.expect.spec only with the generating-law prior, expect.other otherwise; no coverage promised for this J1; average coverage and edge misses measured by posterior-calibration.test.ts (replayed green)"
    requirement: LIVE-02
    verification:
      - kind: unit
        ref: "web/tests/live-reveal.test.ts#le texte d'attente suit le prior (D-22)"
        status: pass
      - kind: unit
        ref: "web/tests/posterior-calibration.test.ts"
        status: pass
      - kind: e2e
        ref: "web/e2e/live-reveal.spec.ts#le texte d'attente suit le prior"
        status: pass
    human_judgment: false
  - id: D5
    description: "Each report sentence says only what is true for its cell, with each of the three priors (WR-01 to WR-05 lesson)"
    verification: []
    human_judgment: true
    rationale: "Truthfulness of a sentence against the numbers it accompanies is re-read by a person; tests assert the keys chosen, not the wording's adequacy"

duration: about 1 h (interrupted once by a network error)
completed: 2026-12-16
status: complete
---

# Phase 4 Plan 13: Reveal J1 Summary

**"Reveal P1" works from both stages: a click adds the true value and an engine-decided "inside the interval" verdict to the posterior table, a diamond mark to every density and band, and a report whose expectation text depends on the prior and never promises coverage for this P1.**

## Accomplishments

- `core/posterior/reveal.ts` (pure): `inside` (bounds included), `insideSince` (smallest hand from which the truth stays inside through the last hand, `null` if outside at the last), `revealSummary` (six verdicts plus count), `truthOf`.
- Store: `revealLive()` (one way, announces `live.reveal.done`), `revealedJ1()` / `revealedTruth()` (null before the click, the only path by which a component reads the truth); `setLiveSeed` with a new seed clears `live.revealed`, `setLivePrior` and `restartGame` do not.
- `RevealPanel`: neutral pill with an eye icon, replaced by the `live.reveal.done` status paragraph under the same test id; placed under the player (`lv-reveal-obs`) and above "Restart the game" (`lv-reveal-play`, 32 px apart).
- `PosteriorTable`: after the reveal, `live.col.truth` (`TruthNumber`) and `live.col.inside` (tick or cross plus yes/no, `data-inside`).
- `PosteriorDensity` / `PosteriorBand`: diamond and 2 px line at the true value (density), dashed 2 px line and diamond (band), `live.legend.truth` in both legends; no `<text>` added.
- `RevealReport`: title, `live.reveal.at`, six sentences (`in` or `out`), `since` only when true, count, `expect.spec` (generating-law prior only) or `expect.other`, `edge`, `truth.kind.note`; numbers are components placed by `messageParts`; `{miss}` = `Math.round(100 * (1 - CREDIBLE_LEVEL))` = 5.

## TDD (task 2)

- RED (1f679a1): 11 of 25 tests failed on the planned behaviour (report, expectation texts, truth marks absent: "lv-reveal-report absent du rendu", "marque de theta_V: expected null not to be null"); the 14 task-1 tests stayed green. Semantic assessment: every failure is the planned element missing, not a syntax or fixture fault. The formal `gsd_run check tdd-red-evidence` classifier was not run (the plan is `type: execute`, not `type: tdd`).
- GREEN (6608139): all pass, 123 tests across live-reveal, live-board, posterior-number, posterior-calibration, i18n, purity.

## Verification

- `npm --prefix web test`: 85 files, 2313 tests passed. `npm --prefix web run check`: 0 errors, 0 warnings. `build`, `check:dist`, `e2e:list` OK (`live-reveal.spec.ts` lists 10 tests: 5 per project).
- Calibration (04-07) replayed green before the average-coverage sentence was shown (5 tests; spec coverage about 0.95, wrong prior 0.36, phi_R above 0.98 misses 0.43 per the 04-07 line).
- e2e `live-reveal.spec.ts`: see the full-suite line below.

- Full Playwright suite (desktop and mobile projects, built `dist`, fresh preview via the lock wrapper): 474 tests, 473 passed, 1 skipped, 0 failed, 9.4 min. This includes the existing live*, mobile and live-reveal specs. The first `live-reveal.spec.ts` run had 8 of 10 passing; the 2 stage-2 failures were the aria-disabled hang fixed in deviation 3.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `lv-reveal-obs` placed in `ObservationPlayer.svelte`, not `Live.svelte`**
- **Found during:** Task 1
- **Issue:** `#live-observation` is the section rendered by `ObservationPlayer`; `Live.svelte` renders it as a child, so a button put in `Live.svelte` would sit outside that section.
- **Fix:** `RevealPanel testid="lv-reveal-obs"` at the end of `ObservationPlayer`; `Live.svelte` holds only `RevealReport` under the table.
- **Files modified:** web/src/ui/ObservationPlayer.svelte (not in the plan's file list), web/src/ui/Live.svelte
- **Commit:** 75aeb67, 6608139

**2. [Rule 1 - Bug] a11y warning on the report region**
- **Found during:** Task 2
- **Issue:** `<section role="region">` raised svelte-check `a11y_no_redundant_roles`.
- **Fix:** `<div role="region" aria-labelledby=...>`; the test slices the report up to the first `</div>`.
- **Commit:** 6608139

**3. [Rule 1 - Bug] e2e hung on aria-disabled controls**
- **Found during:** Task 3 (first run: the stage-2 test timed out at 300 s on both projects)
- **Issue:** Playwright treats `aria-disabled` as disabled, so `click`/`fill` on the locked seed field and "New P1" waited forever.
- **Fix:** `{ force: true }` for those gestures, which the page must refuse; the test then asserts nothing changed.
- **Commit:** f92ed1f

**Total deviations:** 3 auto-fixed. **Impact:** none on behaviour; one extra file touched.

## Known Stubs

None. `truth?` props of `PosteriorDensity` / `PosteriorBand` now override the store value; `PosteriorBoard`'s reserved `truth` prop is still unused (plan 04-14 may pass it).

## Threat Flags

None. T-04-28 (truth before reveal) is covered by unit and e2e tests; T-04-29 (coverage promise) by the per-prior text tests and the replayed calibration test.

## Self-Check: PASSED

All created files exist; commits 75aeb67, 1f679a1, 6608139 and f92ed1f are on the branch; the working tree is clean apart from this file.

## Notes for next plans

- Assumption kept: the reveal survives a restart and a prior change, and is dropped only by a new seed.
- The compact posterior of stage 2 (04-14) already shows truth marks after the reveal, because densities read the store.
