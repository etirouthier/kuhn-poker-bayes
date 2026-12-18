---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
plan: 14
subsystem: web-live-play-posterior
tags: [svelte, posterior, learning-indicator, bands, testid-prefix, e2e]

requires:
  - phase: 04-06
    provides: learningStates
  - phase: 04-10
    provides: PosteriorBoard, ParamCard, PosteriorDensity, PosteriorBand, MethodPanel
  - phase: 04-11
    provides: liveplay store (play, playCounts, currentPosterior, postHands)
  - phase: 04-13
    provides: truth marks and reveal state read by the densities and bands
provides:
  - "testidPrefix ('lv' | 'lv-s2') on PosteriorBoard, ParamCard, PosteriorDensity, PosteriorBand, PosteriorTable, MethodPanel"
  - "#live-posterior in LivePlay: compact board, method panel and table of the posterior of all hands seen (lv-s2-*)"
  - "liveplay.svelte.ts: playLearning(), playBandPoints(param)"
  - "lv-play-bands-toggle: six bands prolonged by the stage 2 hands, with a 2 px stage-start line"
affects: [04-15]

actuals:
  tokens: 15600
  tasks: 3
  commits: 5
plan_head_before: c189564100cc5f1b812b4cf71caf4b21e9f40336
plan_head_after: 92b7b10d067b3fdc7f2f24385d556d6f25835bb3

tech-stack:
  added: []
  patterns:
    - "one prefix prop renames every id and data-testid of a reusable component, so two instances can share a page without a duplicate"
    - "optional result/hands props override the stage 1 reader (undefined = stage 1 behaviour, null = computing)"

key-files:
  created:
    - web/tests/liveplay-board.test.ts
    - web/e2e/live-play-board.spec.ts
    - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/deferred-items.md
  modified:
    - web/src/ui/PosteriorBoard.svelte
    - web/src/ui/ParamCard.svelte
    - web/src/ui/PosteriorDensity.svelte
    - web/src/ui/PosteriorBand.svelte
    - web/src/ui/PosteriorTable.svelte
    - web/src/ui/MethodPanel.svelte
    - web/src/ui/LivePlay.svelte
    - web/src/state/liveplay.svelte.ts
    - web/tests/live-board.test.ts

key-decisions:
  - "The compact table, board and panel take optional `result` and `hands` props (not only `learn` and `scope`): without them they would keep showing the frozen stage 1 posterior while the game adds hands"
  - "The compact MethodPanel has no switch line and does not announce the switch: both belong to the stage 1 reader"
  - "The bands toggle keeps the literal testid `lv-play-bands-toggle` named by the plan (one instance, no collision) while every other compact testid is `lv-s2-*`"
  - "Band points of the game are produced by the store (`playBandPoints`) and passed through the board's `extraSeries`; PosteriorBand stays generic and only gains `stageStart`"
  - "A hand played before the previous computation ended gets its band point backfilled from a kept history of counts, so the band has one point per finished hand"

requirements-completed: [LIVE-10, LIVE-04, LIVE-05]

coverage:
  - id: D1
    description: "#live-posterior shows the posterior of all hands seen, with the method and its {k}, updated when a hand ends, with no id or data-testid duplicated with stage 1"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/liveplay-board.test.ts#aucun id en double et aucun data-testid en double dans la page, hors la pastille de methode"
        status: pass
      - kind: e2e
        ref: "web/e2e/live-play-board.spec.ts#une seule page, un seul jeu d'identifiants"
        status: pass
    human_judgment: false
  - id: D2
    description: "LIVE-10 on stage 2: indicator computed on the learner's own hands, 'no chance yet' distinct from 'not learned with your strategy', named sentence from the engine, theta always fed"
    requirement: LIVE-10
    verification:
      - kind: unit
        ref: "web/tests/liveplay-board.test.ts#indicateur LIVE-10 de l'etape 2"
        status: pass
      - kind: e2e
        ref: "web/e2e/live-play-board.spec.ts#jouer sans jamais miser apres un check"
        status: pass
    human_judgment: false
  - id: D3
    description: "An unlearned parameter keeps the posterior stage 1 learned (mean equals posteriorAt on the combined counts and differs from the prior mean)"
    requirement: LIVE-10
    verification:
      - kind: unit
        ref: "web/tests/liveplay-board.test.ts#un phi non appris garde le posterior de l'etape 1"
        status: pass
    human_judgment: false
  - id: D4
    description: "Six bands behind lv-play-bands-toggle (collapsed, 44 px, aria-expanded), prolonged by the game hands on the axis of position + hands played, with the stage-start line; one gap-free point per finished hand with its own method"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/liveplay-board.test.ts#playBandPoints"
        status: pass
      - kind: e2e
        ref: "web/e2e/live-play-board.spec.ts#jouer sans jamais miser apres un check"
        status: pass
    human_judgment: false
  - id: D5
    description: "Readability of the LIVE-10 lesson on the page (wording next to the numbers, ten hands without betting after a check)"
    verification: []
    human_judgment: true
    rationale: "The plan's human-check: whether the lesson reads clearly is a judgment no assertion makes; the tests assert the state, the sentence's slots and the card name"

duration: about 1 h 30 (split over two sessions by an API limit; e2e runs dominate)
completed: 2026-12-18
status: complete
---

# Phase 4 Plan 14: Compact posterior, stage 2 learning indicator and extended bands Summary

**Stage 2 now shows the posterior of every hand seen (the next hand's posterior) with the stage 1 components in compact form under a `lv-s2-` prefix, a LIVE-10 indicator read only on the learner's own hands ("not learned with your strategy" once a phi had a chance and the learner never bet after that check), and the six bands prolonged by the game behind a toggle.**

## Performance

- **Tasks:** 3 (tracer, TDD, auto)
- **Files modified:** 11 (3 created, 8 modified, plus this summary and `deferred-items.md`)
- **Commits:** 5 task commits (`2655fa0`, `6271e77`, `8fcf54e`, `b649148`, `92b7b10`)

## Accomplishments

- `testidPrefix` on the six posterior components: every `data-testid` and every HTML `id` (including the SVG hatch pattern id) is built from it; with `'lv'` the stage 1 render is unchanged (the existing live-board, live-reveal, live-section tests pass untouched, apart from one source-text assertion).
- `#live-posterior` between `#live-main` and `#live-gain`, linked in the internal navigation: `MethodPanel`, `PosteriorBoard compact`, `PosteriorTable scope="play"`, all fed by `currentPosterior()` and `postHands()`; `null` while computing, never another situation's posterior.
- `playLearning()` = `learningStates(playCounts())`: theta "fed at every hand" from the start, phi "no chance yet" until J1 checks against a card other than c, then "fed" or "not learned" depending on the learner's bets; the sentence `live.learn.unfed.long` takes its count and card from the engine.
- `playBandPoints(param)`: one summary (mean, bounds, width, method) per finished hand at `k = frozen position + j`, no density kept, gap-free, emptied by `restartGame`; `PosteriorBand` gained `stageStart` (2 px vertical line, no text).
- `lv-play-bands-toggle` in the compact board: one 44 px button for the six cards, collapsed by default, showing the six bands on the axis `handAxisMax(position + hands played)`.

## Task Commits

1. **Task 1 (tracer): compact posterior with the lv-s2 prefix** - `2655fa0` (feat). The tracer verify (targeted vitest + svelte-check) passed; expansion continued.
2. **Task 2 (TDD): LIVE-10 on stage 2** - RED `6271e77` (test: 4 of the new tests failed on `playLearning is not a function` and the empty-count indicator), GREEN `8fcf54e` (feat).
3. **Task 3: bands prolonged by the game, e2e** - `b649148` (feat: `playBandPoints`, board wiring and store tests), `92b7b10` (test: `live-play-board.spec.ts`). The toggle, `stageStart` and the prefix on the band came with the tracer commit.

## Files Created/Modified

- `web/src/ui/PosteriorBoard.svelte` - prefix, `result` / `hands` / `busy` / `stageStart`, bands toggle in compact mode.
- `web/src/ui/ParamCard.svelte`, `PosteriorDensity.svelte`, `PosteriorBand.svelte` - prefix; `bands` and `stageStart` pass-through; stage-start line.
- `web/src/ui/PosteriorTable.svelte`, `MethodPanel.svelte` - prefix, `result` / `hands` overrides; `learn` and `scope` on the table.
- `web/src/ui/LivePlay.svelte` - `#live-posterior` section.
- `web/src/state/liveplay.svelte.ts` - `playLearning`, `playBandPoints`, band backfill and reset.
- `web/tests/liveplay-board.test.ts` (16 tests), `web/e2e/live-play-board.spec.ts` (3 tests x 2 projects).

## Decisions Made

See `key-decisions` above. The four that matter for later plans: `result` / `hands` overrides on table, board and panel; no switch line in the compact panel; the unprefixed `lv-play-bands-toggle`; band points flow through `extraSeries`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Table, board and panel needed `result` and `hands` props**
- **Found during:** Task 1
- **Issue:** the plan's contract gave `PosteriorTable` only `learn` and `scope`, but without a posterior override the compact table would keep reading the frozen stage 1 position, contradicting "posterior of all hands seen" (D-12). The same holds for `PosteriorBoard` (`result`) and `MethodPanel` (`{k}`).
- **Fix:** optional `result` / `hands` (and `busy`, `stageStart` on the board); `undefined` keeps the stage 1 behaviour.
- **Files modified:** PosteriorBoard, PosteriorTable, MethodPanel, ParamCard.
- **Committed in:** `2655fa0`

**2. [Rule 1 - Bug] Source-text guard in an existing test**
- **Found during:** Task 1
- **Issue:** `live-board.test.ts` asserted the literal `lv-method-panel` in `MethodPanel.svelte`; the testid is now built from the prefix.
- **Fix:** it asserts `-method-panel` and the `'lv'` default instead.
- **Files modified:** web/tests/live-board.test.ts
- **Committed in:** `2655fa0`

**3. [Rule 2 - Missing critical] Gap-free band points**
- **Found during:** Task 3
- **Issue:** the store computes the posterior only for the latest situation; a hand played before the previous computation finished would have left a hole in the band.
- **Fix:** a history of the game counts and `recordBands`, which computes the missing earlier points with the same engine call (settings are frozen after the first decision, so points stay valid until a restart).
- **Files modified:** web/src/state/liveplay.svelte.ts (test: "aucun trou")
- **Committed in:** `b649148`

**4. [Design note] `playBandPoints` is consumed by `LivePlay`, not by `PosteriorBand`**
- The plan's key link names PosteriorBand; I kept the component generic and passed the points through the existing `extraSeries` prop of the board. No behaviour differs; the acceptance greps (`stageStart` in PosteriorBand, `lv-play-bands-toggle` in PosteriorBoard, `export function playBandPoints`) pass.

**Total deviations:** 3 auto-fixed (1 blocking, 1 bug, 1 missing critical) and 1 design note. **Impact:** none on the plan's behaviour; the added props are optional.

## Issues Encountered

- The API limit interrupted the run between task 3's store work and its e2e; the worktree was intact and was resumed from its uncommitted store, LivePlay and test changes.
- e2e results (desktop and mobile projects, fresh preview of this build through the lock wrapper):
  - `live-play-board.spec.ts`: 6 passed.
  - Existing `live*` and `mobile` specs: 101 passed, 1 skipped, 2 failed (`live.spec.ts:181`, `mobile.spec.ts:405`).
  - Full suite once: 472 passed, 1 skipped, 7 failed in 19.7 min (the machine was much slower than for 04-13's 9.4 min run). The 7: the 2 above (x desktop and mobile for `live.spec.ts:181`, desktop for `mobile.spec.ts:405`), plus `live-board.spec.ts:125` and `repetitions.spec.ts:34` / `:137`, which are load-sensitive and passed on rerun (5 passed, 1 skipped).
  - The two persistent failures fail identically on the untouched base c189564 (built from `git archive` in the scratchpad, same wrapper): not caused by this plan. They are logged in `deferred-items.md`.
- `npm --prefix web test`: 86 files, 2329 tests passed. `check`: 0 errors, 0 warnings. `build`, `check:dist`, `e2e:list` OK (`live-play-board.spec.ts` lists 6).

## Known Stubs

None. (The tracer used an empty-count learning state in `LivePlay` only until task 2's GREEN commit replaced it with `playLearning()`.)

## Threat Flags

None. T-04-30 (stage 1 hands counted at stage 2) is covered by `playLearning` tests with the engine's own counts and the "pas encore d'occasion" state; T-04-31 (duplicate identifiers) by the server-render and e2e uniqueness tests (only the shared, unprefixed `lv-method-badge` repeats, by construction).

## Self-Check: PASSED

Created files exist (`liveplay-board.test.ts`, `live-play-board.spec.ts`, `deferred-items.md`); commits `2655fa0`, `6271e77`, `8fcf54e`, `b649148`, `92b7b10` are ancestors of HEAD; the acceptance greps return 9 / 1 / 4 (task 1), 1 / 1 / 1 (task 2) and 1 / 2 / 5 (task 3).

## Next Phase Readiness

04-15 can reuse `testidPrefix` and the `result` / `hands` overrides. Human check still open: play ten hands without betting after a check and read the LIVE-10 wording on the page.
