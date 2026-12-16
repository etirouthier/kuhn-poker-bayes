---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
plan: 12
subsystem: web-live-stage-two-charts
tags: [svelte, svg, gain-curve, action-values, restart-confirmation, e2e]

requires:
  - phase: 04-03
    provides: PosteriorNumber, MethodBadge, live.* catalogue, unmarkedFloats
  - phase: 04-07
    provides: actionValuesAt, ActionValueEntry (legalA2 order, constants)
  - phase: 04-11
    provides: liveplay store (play, currentValues, decide, nextHand, restartGame), LiveHand, LivePlay, ActionValueCard
provides:
  - "liveplay.svelte.ts: gainSeries, setGainCursor, play.gainCursor"
  - "LiveGainCurve (lv-gain-curve, lv-gain-scrub, lv-gain-table, lv-gap, lv-gain-cum-*)"
  - "ActionIntervals (lv-ev-chart, lv-ev-table) and charts/actionAxis.ts (payoffBounds, axisTicks)"
  - "LiveHand: lv-restart, lv-restart-confirm, lv-restart-cancel (online confirmation, no modal)"
affects: [04-13, 04-14, 04-15]

actuals:
  tokens: 17860
  tasks: 3
  commits: 5
plan_head_before: 7520856f325ea63974b005b05e6e7483ac39d3e9
plan_head_after: a84b2f7a60cb54fa43ed41b472e39c336d3574a7

tech-stack:
  added: []
  patterns:
    - "gain series published as integer running totals behind an accessor; the chosen hand is store state (play.gainCursor), the component only calls setGainCursor"
    - "chart rows share one grammar (text, optional bar with two caps, disc): a constant is a disc alone, never a bar; axis bounds come from the payment engine, tick labels from a .ts function"
    - "wide table of posterior numbers sits in a positioned .scroll region (scroll-containment guard) so the document never scrolls horizontally at 390 px"

key-files:
  created:
    - web/src/ui/LiveGainCurve.svelte
    - web/src/ui/ActionIntervals.svelte
    - web/src/ui/charts/actionAxis.ts
    - web/tests/liveplay-charts.test.ts
    - web/e2e/live-play-gain.spec.ts
  modified:
    - web/src/state/liveplay.svelte.ts
    - web/src/ui/LivePlay.svelte
    - web/src/ui/LiveHand.svelte

key-decisions:
  - "gainSeries returns running totals without the leading zero (you[k-1] is the total after hand k); the curve plots hands 1..N on an x axis from 0 and draws no line for a single hand, only one marker per series"
  - "lv-gain-cum-* and lv-gap moved from LivePlay into LiveGainCurve and follow the chosen hand; LivePlay keeps the empty block, the lead and the mount"
  - "Only the cumulative Nash is shown, never a per-hand Nash gain (04-11 leak finding); scrubbing the cursor still lets a reader difference two cumulative values, which is inherent to D-15 and already flagged as a threat"
  - "Table cells use their own test ids (lv-evt-{action}-mean|lo|hi, lv-ev-row-{action}) so the card ids lv-ev-{action}-* and the e2e selector [data-testid^=lv-ev-][data-action] stay unique"
  - "The restart confirmation moves focus to 'Keep the game' when it opens (so Escape acts at once) and Escape is handled on the window while the confirmation is open"

requirements-completed: [LIVE-05, LIVE-06]

coverage:
  - id: D1
    description: "Gain curve of the learner against Nash on the same deals (integers, solid 3 px + discs vs dashes + triangles), zero line, direct labels, cursor, table; no drawing before the first finished hand; one point = one marker"
    requirement: LIVE-05
    verification:
      - kind: unit
        ref: "web/tests/liveplay-charts.test.ts#LiveGainCurve dans #live-gain"
        status: pass
      - kind: e2e
        ref: "web/e2e/live-play-gain.spec.ts#cinq mains : la courbe de gain, le curseur a la main 3..."
        status: pass
    human_judgment: false
  - id: D2
    description: "lv-gain-scrub (1..N, no autoplay) chooses the hand of lv-gap and lv-gain-table; the gap is an integer 'you minus Nash', never green or red"
    requirement: LIVE-05
    verification:
      - kind: unit
        ref: "web/tests/liveplay-charts.test.ts#30 mains : lv-gap = vous moins Nash a la main choisie"
        status: pass
      - kind: e2e
        ref: "web/e2e/live-play-gain.spec.ts#cinq mains (curseur a la main 3, couleur de l'ecart)"
        status: pass
    human_judgment: false
  - id: D3
    description: "ActionIntervals: one row per legal action in legalA2 order, same grammar for both, constant = disc without bar, axis from the payment engine, no posterior value written in the SVG, table with PosteriorNumber (method) or exact Frac"
    requirement: LIVE-06
    verification:
      - kind: unit
        ref: "web/tests/liveplay-charts.test.ts#ActionIntervals : une ligne par action, sur un axe commun"
        status: pass
      - kind: e2e
        ref: "web/e2e/live-play-gain.spec.ts#pendant une decision : le graphique des valeurs d'action et sa table"
        status: pass
    human_judgment: false
  - id: D4
    description: "Inline restart confirmation: neutral lv-restart once a hand is finished, confirm (only use of --destructive) and cancel, Escape and cancel give focus back to lv-restart, confirm restarts at hand 1 with locks lifted and step 1 kept, no dialog"
    requirement: LIVE-05
    verification:
      - kind: unit
        ref: "web/tests/liveplay-charts.test.ts#Recommencer la partie"
        status: pass
      - kind: e2e
        ref: "web/e2e/live-play-gain.spec.ts#recommencer : Echap annule et rend le focus ; confirmer repart de la main 1"
        status: pass
    human_judgment: false
  - id: D5
    description: "Visual quality of the two charts (readability of labels, caps and markers, no emphasis between the two action rows) on desktop and mobile"
    verification: []
    human_judgment: true
    rationale: "Absence of visual emphasis and chart legibility are judged by eye; only markup, computed colour of the gap and 390 px overflow are asserted automatically"

duration: about 40 min
completed: 2026-12-16
status: complete
---

# Phase 4 Plan 12: Stage 2 charts, gain against Nash and confirmed restart Summary

**Section `#jouer-j2` now draws the two actions on a common net-gain axis (disc and capped bar, a constant is a disc alone), plots the learner's integer cumulative gain against Nash's on the same deals with a cursor that drives the gap and an equivalent table, and restarts the game only after an inline, modal-free confirmation.**

## Accomplishments

- `liveplay.svelte.ts`: `gainSeries()` (integer running totals, one per finished hand), `setGainCursor(k)` (RangeError outside 1..N), `play.gainCursor` (last finished hand by default, 0 after a restart).
- `LiveGainCurve`: viewBox 360 x 264, "You" solid 3 px with discs and Nash dashed `8 6` with triangles, zero line, direct labels, cursor line 3 px `--accent`, HTML legend, `lv-gain-scrub` (44 px, no autoplay), `lv-gain-table` (`Frac signed`), `lv-gap`, `envelope` beyond 2 000 hands. No gain is written in the SVG. Nothing is drawn before the first finished hand.
- `ActionIntervals` and `charts/actionAxis.ts`: viewBox 360 x 152, one row per legal action in `legalA2` order with identical element grammar, disc 8 px + bar 2 px with two caps for a drawn value, a disc only for a constant; axis bounds -2..+2 read from `leafPaths()`/`payoffs()`; table `lv-ev-table` with `PosteriorNumber` (method) or exact `Frac`, a full `MethodBadge` in the caption when a value is drawn.
- `LiveHand`: `lv-restart` (neutral, shown once a hand is finished), inline confirmation (`live.restart.warn`, `lv-restart-confirm` with the cross icon and `--destructive`, `lv-restart-cancel`), Escape and cancel return the focus to `lv-restart`, confirm calls `restartGame()` and focuses the first action button. No `<dialog>`.

## Task Commits

1. **Task 1 (tracer): gain curve against Nash in #live-gain** - `3a7ad37` (feat)
2. **Task 2 (TDD): action values chart and table** - `c171329` (test, RED), `49e4646` (feat, GREEN)
3. **Task 3: inline restart and gain e2e** - `48e199e` (feat)
4. **Fix: table scroll region at 390 px** - `a84b2f7` (fix)

**Plan metadata:** committed with this SUMMARY (docs).

## Verification

- `npm --prefix web test`: 81 files, 2217 tests pass (`liveplay-charts.test.ts`: 31 tests added by this plan). `npm --prefix web run check`: 0 errors, 0 warnings. `build`, `check:dist` pass; `e2e:list` lists 6 `live-play-gain.spec.ts` tests (3 per project).
- Playwright (lock wrapper, fresh preview of the final build, viewport 390 px for the new spec): `live-play-gain.spec.ts` 6/6. Existing specs affected, run together with it on the final build: `live-play.spec.ts`, `mobile.spec.ts`, `i18n.spec.ts`, `smoke.spec.ts`, `live.spec.ts`: 80/80 passed (desktop and mobile, 4.0 min).
- Acceptance greps: `lv-gain-curve` in LiveGainCurve 2; `export function gainSeries` 1; `green|red|vert|rouge|--success|--danger` in LiveGainCurve 0; `lv-ev-table` and `role="img"` in ActionIntervals present, `.sort(` 0; `lv-restart-confirm` in LiveHand 1; `<dialog|role="dialog"` 0; `--destructive` only in LiveHand among `web/src/ui/`.

## TDD record (task 2)

The plan is `type: execute`, so `check tdd-red-evidence` was not run; RED was inspected by hand.

- **RED** (`c171329`): the test file failed to load, `Failed to resolve import '../src/ui/charts/actionAxis'`, because neither the module nor `ActionIntervals.svelte` existed. This is the planned reason (feature absent), but it also masks the already-green task-1 tests of the same file during that one commit.
- **GREEN** (`49e4646`): after the implementation, two test bugs of mine surfaced (a `95 %` literal that is not the formatter's space, and a `<circle` probe that also matched the table's no-data icon); both were fixed in the tests, not in the code. All pass. No REFACTOR commit.
- Tracer gate: `human_verify_mode` is end-of-phase and the tracer `<verify>` is automated only: vitest and svelte-check were green on the committed state before expansion.

## Decisions Made

See the frontmatter. In short: running totals without the leading zero, totals and gap moved into `LiveGainCurve`, only the cumulative Nash shown, separate test ids for the table cells, focus on "Keep the game" when the confirmation opens.

## Deviations from Plan

**1. [Rule 1 - Bug] The action values table overflowed the page at 390 px**
- **Found during:** Task 3 regression run (`mobile.spec.ts`, 9 failures on the first pass: scroll width 469 > 390).
- **Issue:** `lv-ev-table` has four columns of posterior numbers with method badges and measured 453 px, so the whole document scrolled horizontally.
- **Fix:** the table sits in a `.scroll` region (`role="region"`, `tabindex="0"`, `position: relative`, `overflow-x: auto`), the pattern of `PosteriorTable`, which also satisfies `scroll-containment.test.ts` (the compact badge's hidden text). The new e2e now runs at 390 px and asserts no horizontal scroll with the chart, the curve and the open confirmation.
- **Files modified:** `web/src/ui/ActionIntervals.svelte`, `web/e2e/live-play-gain.spec.ts`
- **Verification:** `mobile.spec.ts` 100 % green in the final 80/80 run.
- **Commit:** `a84b2f7`

**2. [Plan precision] Test ids and placement**
- Table cells use `lv-evt-{action}-{mean|lo|hi}` and rows `lv-ev-row-{action}`, chart rows `lv-ev-chart-row-{action}`; the card ids `lv-ev-{action}-*` and the `[data-action]` selector of the existing e2e stay unique. `lv-gain-cum-*` and `lv-gap` now live in `LiveGainCurve` (they follow the chosen hand) instead of `LivePlay`. A new `web/src/ui/charts/actionAxis.ts` holds the axis bounds and ticks (not in the plan's file list; the plan requires the tick formatting to be a `.ts` function).

**Total deviations:** 1 auto-fixed (Rule 1), 1 plan precision. **Impact:** none on the contract read by 04-13 to 04-15.

## Issues Encountered

- A first full e2e pass showed one `live.spec.ts` failure (`arreter un saut de 100 sous processeur ralenti`, mobile, 60 s click timeout on `lv-cancel`) while the other worktree was also computing; it passed in the final run. It involves only the stage-1 reader and a CPU-throttled page, none of this plan's files. Not investigated further.
- A positional wrinkle of `{n}` in the e2e: the posterior count in `live.play.count` is stage-1 position plus played hands (4 after two hands from position 2), which my first draft got wrong.

## Known Stubs

None.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: information-disclosure | web/src/ui/LiveGainCurve.svelte | The cursor lets a reader read the cumulative Nash at two consecutive hands and difference them, which gives Nash's per-hand gain and, when the learner folded, something about J1's hidden card. Only the cumulative value is written to the DOM (the per-hand value and any expected gain under the true CPD are absent), as D-15 requires Nash on the same scripts; same residual as flagged in 04-11. |

T-04-26 (accidental restart) is mitigated by the inline confirmation, Escape, focus return and the e2e; T-04-27 by `gainSeries` (realised gains only) and the absence of any expectation under the true CPD in the store.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 04-13 can mount the reveal panel beside `lv-restart` (keep at least 24 px of gap); 04-14 adds the compact posterior board on `currentPosterior()` and `playCounts()` in `#jouer-j2`.
- `MethodBadge` (full, `lv-method-badge`) now also appears in `lv-ev-table`'s caption; 04-14's `MethodPanel` in the same section reuses that test id, so its tests and e2e should scope by container.
- 04-10 ran in parallel on `Live.svelte` and the stage-1 board; this plan touched none of its files.

## Self-Check: PASSED

Created files present (`LiveGainCurve.svelte`, `ActionIntervals.svelte`, `charts/actionAxis.ts`, `liveplay-charts.test.ts`, `live-play-gain.spec.ts`); commits `3a7ad37`, `c171329`, `49e4646`, `48e199e`, `a84b2f7` are ancestors of HEAD; `STATE.md` and `ROADMAP.md` untouched (orchestrator-owned).

---
*Phase: 04-module-3-posterior-en-ligne-et-partie-humaine*
*Completed: 2026-12-16*
