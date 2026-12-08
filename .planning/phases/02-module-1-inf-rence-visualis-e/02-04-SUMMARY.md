---
phase: 02-module-1-inf-rence-visualis-e
plan: 04
subsystem: inference-ui
tags: [svelte, player, timer, playback, a11y, i18n, ssr-test, playwright]

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: "createPlayer(total), vePlayer, Inference.svelte with reset/prev/next and caption (plan 02-02)"
provides:
  - "web/src/ui/anim/timing.ts: Speed, SPEEDS, STEP_DELAY_MS (slow 2500, normal 1500, fast 750 ms)"
  - "web/src/state/player.svelte.ts: createPlayer(total, timers?) with injectable timer, play/pause/toggle/replay, speed, events, syncSituation"
  - "web/src/ui/PlayerControls.svelte: reusable control bar (prefix ve or ct, prop motion)"
  - "web/src/ui/StepCaption.svelte: step caption with dynamic aria-live"
  - "web/src/state/inference.svelte.ts: veSituationKey()"
  - "FR/EN ctl.* keys of the UI-SPEC catalogue (group, play, pause, replay, speed.*, scrub, step.text, state.*, reset.done, reset.auto, reduced)"
affects: [02-05, 02-06, 02-13, 02-14, 02-17]

actuals:
  tokens: 15500
  tasks: 2
  commits: 3

plan_head_before: b37eb9f43a26e459892392ee6ba5e36b028a9de9
plan_head_after: ed532b0a5124f368f9fc6124ad05c86be45da139

tech-stack:
  added: []
  patterns:
    - "Playback is a chain of timers.set started by play() and cut by every manual action; one timer handle at a time, never scheduled at creation"
    - "Timer injected (Timers = {set, clear}) so tests drive ticks by hand instead of using fake clocks"
    - "Handle and situation key are plain variables; syncSituation is called inside untrack() from a $effect so it cannot loop"
    - "Status zone reads player.lastEvent and is re-created per eventSeq ({#key}) so a repeated boundary press is announced again"
    - "Boundary announcements moved from component state into the store as events; a plain manual step emits null to clear the old message"

key-files:
  created:
    - web/src/ui/anim/timing.ts
    - web/src/ui/PlayerControls.svelte
    - web/src/ui/StepCaption.svelte
    - web/tests/player.test.ts
  modified:
    - web/src/state/player.svelte.ts
    - web/src/state/inference.svelte.ts
    - web/src/ui/Inference.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/tests/inference-section.test.ts
    - web/e2e/inference.spec.ts

key-decisions:
  - "A manual step outside playback emits a null event (and bumps eventSeq) so the status zone empties; a manual action during playback emits 'pause'"
  - "veSituationKey serialises c2, a1, profile, alphaK and cursors only: display and language never reset the animation"
  - "PlayerControls takes an optional stepTitle prop and StepCaption an optional kind prop (data-kind), both beyond the plan's prop list, to keep ctl.step.text and the 02-02 data-kind contract"

patterns-established:
  - "Reusable PlayerControls/StepCaption pair keyed by a prefix (ve now, ct in plan 02-14)"
  - "Player store events as the single source of status announcements"

requirements-completed: [WEB-06]

coverage:
  - id: D1
    description: "Player store plays one step per tick, stops by itself on the last step, pauses on any manual action, replays from step 0, changes speed live, and resets to step 0 (paused, 'auto-reset') when the situation key changes; nothing is scheduled at creation, reset or situation change"
    requirement: WEB-06
    verification:
      - kind: unit
        ref: "web/tests/player.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A two-step trace (start, impossible) keeps every control usable without error"
    requirement: WEB-06
    verification:
      - kind: unit
        ref: "web/tests/player.test.ts#lecteur : trace reduite a deux etapes"
        status: pass
    human_judgment: false
  - id: D3
    description: "PlayerControls and StepCaption render group attributes, primary button label by state, three radio speeds, scrubber with aria-valuetext, aria-live polite/off, status announcements in the active language, aria-disabled boundaries"
    requirement: WEB-06
    verification:
      - kind: unit
        ref: "web/tests/inference-section.test.ts (barre de controle, cle de situation)"
        status: pass
      - kind: e2e
        ref: "web/e2e/inference.spec.ts (7 new tests; listed by e2e:list, runs in CI only)"
        status: unknown
    human_judgment: true
    rationale: "44 px targets, two-row layout at 390 px and 1280 px, focus ring and the visual rhythm of real-time playback are not asserted by any local test; Chromium cannot run in this container"

duration: 25min
completed: 2026-12-08
status: complete
---

# Phase 2 Plan 04: Full step player for the elimination screen Summary

**The elimination screen now has the complete WEB-06 player: a store with an injectable timer (play, pause, replay, three named speeds, scrubber, automatic reset to step 0 when the situation changes) behind a reusable `PlayerControls` and a `StepCaption` whose `aria-live` goes from `polite` to `off` during playback.**

## Performance

- **Duration:** about 25 min
- **Tasks:** 2 (task 1 TDD: RED then GREEN; task 2 auto)
- **Files:** 4 created, 7 modified
- **Commits before this summary:** 3

## Accomplishments

- `createPlayer(total, timers?)`: one timer handle at a time, cut by `pause`, `reset`, `goto`, `next`, `prev` and `syncSituation`; `play()` on the last step replays from 0; `setSpeed` reprograms the pending tick; events `play | pause | end | reset | auto-reset | at-start | at-end` with a monotonic `eventSeq`.
- No automatic playback anywhere: the prohibition is covered by tests for creation, `reset()` and a changed situation (no callback scheduled).
- `PlayerControls`: `role="group"` with `data-step/playing/speed/motion`, four buttons of at least 44 px that wrap, `aria-disabled` (never `disabled`) on Previous and Next at the bounds, primary button Play / Pause / Replay, three radio speed pills, range scrubber (`aria-valuetext` from `ctl.step.text`), status zone driven by `lastEvent`, optional reduced-motion note.
- `StepCaption`: position, title, sentence; `aria-live` is `off` while playing and `polite` otherwise; wraps, no truncation.
- `Inference.svelte` now composes both components and runs `$effect` + `untrack(() => vePlayer.syncSituation(veSituationKey()))`.

## Task Commits

1. **Task 1 RED:** `0e8c300` (test) - failing `player.test.ts` plus `timing.ts` and an inert `Player` skeleton
2. **Task 1 GREEN:** `a9d206a` (feat) - real player store
3. **Task 2:** `ed532b0` (feat) - `PlayerControls`, `StepCaption`, `veSituationKey`, `ctl.*` keys, SSR tests, e2e

## TDD record (Task 1)

- **RED:** `npm --prefix web test -- player` gave 20 failed of 27 (7 passed were behaviors the 02-02 store already had: creation state, clamping, `goto`). The 20 failures are on the planned assertions: `play()` scheduled nothing so `fire()` found no pending callback, `lastEvent` stayed `null`, `speed` stayed `'normal'` after `setSpeed`, `syncSituation` returned `false` on a changed key. The skeleton kept the old `next/prev/reset/goto` and stubbed the new members, so the tests ran and failed on behavior rather than on an import error. `gsd_run check tdd-red-evidence` was not run: the plan is `type: execute` with `workflow.tdd_mode` off, so the gate is advisory; the semantic assessment is this paragraph.
- **GREEN:** `a9d206a`; 27 of 27 pass, `svelte-check` 0 errors.
- **REFACTOR:** none needed.

## Deviations from Plan

None - plan executed exactly as written.

Notes that are not deviations:

- `PlayerControls` gets an optional `stepTitle` prop and `StepCaption` an optional `kind` prop, which the plan's prop list does not name. They carry the `{title}` of `ctl.step.text` and the `data-kind` attribute that the 02-02 tests and e2e rely on ("mêmes data-testid qu'en 02-02").
- The inline status state of `Inference.svelte` (a `MessageKey` in a component `$state`) moved into the store as `lastEvent`; the 02-02 behavior (empty after a normal step, `ctl.at.*` after a boundary press, retranslated on language switch) is unchanged and still covered by the existing tests and e2e.
- Tests for the new components were added to `web/tests/inference-section.test.ts` (existing SSR file) instead of a new file; the plan's `files_modified` does not list it.
- Primary button styling reuses `--accent` border and `--accent-soft` fill: no white-on-accent token exists in `tokens.css` and no token was added.

**Total deviations:** 0 auto-fixed, 0 process deviations.

## Verification

- `npm --prefix web test`: 20 files, 536 tests pass (player: 27; inference-section: 20)
- `npm --prefix web run check`: 0 errors, 0 warnings
- `npm --prefix web run build` and `check:dist`: OK
- `npm --prefix web run e2e:list`: lists the inference.spec.ts tests for desktop and mobile; **not run** (Chromium unavailable in this container, CI only)
- `node web/scripts/audit-lockfile.mjs`: OK; `python3 -m unittest`: 98 tests OK; `python3 -m scripts.export_fixtures --check`: fixtures a jour
- Acceptance greps of both tasks all return at least 1

## Known Stubs

None. `motion` is accepted and posed as `data-motion`; it is always `'full'` until plan 02-06 wires the system preference, which is planned and not a placeholder in shipped markup.

## Threat Flags

None. No network endpoint, auth path or file access added; no npm package added (`npm ci` from the approved lockfile only). T-02-04 mitigated by `player.test.ts` (single handle, `clear` called, no callback after the end or at creation); T-02-05 mitigated by `goto` bounding to [0, total - 1] and `step` clamped on read.

## Issues Encountered

None.

## Next Phase Readiness

Plan 02-06 can pass `motion` from the system preference into `PlayerControls` and exempt only `timing.ts` from the numeric-literal guard. Plan 02-13 adds the elimination order to `veSituationKey`, plan 02-17 the J2 strategy, and plan 02-14 reuses both components with `prefix="ct"`. The human-check of this plan (two rows at 390 px and 1280 px, 44 px targets, playback running and stopping on its own) remains to be done on the real page.

## Self-Check: PASSED

- All created files exist on disk (`timing.ts`, `PlayerControls.svelte`, `StepCaption.svelte`, `player.test.ts`).
- Commits `0e8c300`, `a9d206a` and `ed532b0` are ancestors of HEAD; `commits: 3` measured from the ledger base `b37eb9f`.
- Acceptance criteria of both tasks re-run and pass.
