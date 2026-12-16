---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
plan: 08
subsystem: web-live-stage-one
tags: [svelte, runes, player, batches, posterior, hidden-card, e2e]

requires:
  - phase: 04-03
    provides: posterior marking components (PosteriorNumber, PosteriorInterval, MethodBadge, TruthNumber), live.* i18n keys
  - phase: 04-05
    provides: runBatches and the batched executor
  - phase: 04-06
    provides: drawJ1, stageOneScripts, observe, learningStates
provides:
  - live.svelte.ts: store of module 3 (seed, prior, per-position cache, batched compute, lock, status zone)
  - player.svelte.ts: optional ready gate (ready, request, frozen), waiting and settle
  - section #apprentissage with the stage-1 observation player, the posterior table and the learning indicator
affects: [04-09, 04-10, 04-11, 04-12, 04-13, 04-14]

actuals:
  tokens: 90000
  tasks: 3
  commits: 5
plan_head_before: a4d230c4dd967b1c3f7ea9615eaab7468e0c09e2
plan_head_after: 68354a4c264961cb90fbeaa2eaf0c7a88e1ce752

tech-stack:
  added: []
  patterns:
    - "per-position posterior cache in a plain Map outside reactivity; live.computed and epoch are the reactive triggers"
    - "generation token: a batch of a superseded prior or seed never writes to the cache"
    - "ready gate on the player: the player never shows a position that is not computed; without a gate its behaviour is unchanged"
    - "engine errors are kept in live.error with the kept position; the request promise never rejects"

key-files:
  created:
    - web/src/state/live.svelte.ts
    - web/src/ui/ObservedHandCard.svelte
    - web/src/ui/ObservationPlayer.svelte
    - web/src/ui/PosteriorTable.svelte
    - web/src/ui/Live.svelte
    - web/tests/live-section.test.ts
    - web/tests/live-store.test.ts
    - web/e2e/live.spec.ts
  modified:
    - web/src/state/player.svelte.ts
    - web/src/ui/PlayerControls.svelte
    - web/src/App.svelte
    - web/tests/player.test.ts
    - web/e2e/calculator.spec.ts

key-decisions:
  - "The gate is optional on createPlayer: the five existing players are untouched; waiting/settle exist only for the module 3 player"
  - "Prior or seed change is validated before the lock test, then restarts at hand 0 through syncSituation, which emits the auto-reset event the control strip already knows"
  - "A stopped compute consumes its target (runTarget = 0): the next step does not silently resume the interrupted jump"
  - "The lv player status test id is lv-player-status so it does not clash with the module status zone lv-status"

requirements-completed: [LIVE-01, LIVE-03, LIVE-04, LIVE-10]

duration: long
completed: 2026-12-16
status: complete

coverage:
  - id: D1
    description: "Section #apprentissage opens at hand 0, paused, with the exact prior mean and the exact posterior equal to the prior for the six parameters"
    requirement: LIVE-04
    verification:
      - kind: e2e
        ref: "web/e2e/live.spec.ts (ouverture, desktop and mobile)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A jump of 100 gives the same numbers as 100 single steps at equal seed; position never exceeds 500"
    requirement: LIVE-03
    verification:
      - kind: e2e
        ref: "web/e2e/live.spec.ts#un saut de 100 mene a la main 100 ..."
        status: pass
      - kind: e2e
        ref: "web/e2e/live.spec.ts#a la main 500 ..."
        status: pass
    human_judgment: false
  - id: D3
    description: "Cancelling a long compute keeps the position on the last computed hand and announces live.obs.stopped; prior or seed change cancels and returns to hand 0; engine errors do not reject"
    requirement: LIVE-03
    verification:
      - kind: unit
        ref: "web/tests/live-store.test.ts"
        status: pass
      - kind: e2e
        ref: "web/e2e/live.spec.ts#arreter un saut de 100 sous processeur ralenti ..."
        status: pass
    human_judgment: false
  - id: D4
    description: "The hidden J1 card is absent from the DOM of an observed hand (no card attribute, no card name); true J1 is not in the DOM before the reveal"
    requirement: LIVE-01
    verification:
      - kind: e2e
        ref: "web/e2e/live.spec.ts#les 60 premieres mains ..."
        status: pass
      - kind: unit
        ref: "web/tests/live-section.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "Each lv-learn-{param} cell carries data-state and the live.learn.* text with its icon and both counts; every float is wrapped as posterior or truth"
    requirement: LIVE-10
    verification:
      - kind: unit
        ref: "web/tests/live-section.test.ts (unmarkedFloats, static guards)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Language toggle at hand 37 changes neither the position nor any value"
    requirement: LIVE-03
    verification:
      - kind: e2e
        ref: "web/e2e/live.spec.ts#basculer la langue a la main 37 ..."
        status: pass
    human_judgment: false
---

# Phase 4 Plan 08: stage-1 observation player and posterior table Summary

The `#apprentissage` section: a player over the observed hands 0..500 whose hand k shows the exact or Gibbs posterior of the six parameters, never faster than the computation, with batched jumps, cancellation and the hidden-card privacy guarantee.

## Tasks

| Task | Name | Commits |
| ---- | ---- | ------- |
| 1 | Tracer: section, player, hand card, posterior table, nav link | 9b5f735 |
| 2 | Store gate, generation token, errors, lock (TDD) | f4af7a1 (RED), 3091b2d (GREEN) |
| 3 | Jumps, progress, cancel, stop/error texts, e2e bounds, language and privacy | 96ba1d6 |
| fix | Calculator spec scoped to its own section | 68354a4 |

## Verification

- Vitest: 74 files, 2123 tests pass. `svelte-check` and `tsc`: 0 errors, 0 warnings. `npm run build` and `check:dist` pass.
- Full Playwright suite (desktop and mobile): 424 tests; 422 passed on the first run, the 2 failures (calculator spec) were fixed in 68354a4 and the spec re-run: 50/50. `live.spec.ts`: 26/26 (13 desktop, 13 mobile).
- Acceptance greps: `live.svelte.ts` imports neither `./scenario`, `./estimation` nor `./match`; no `<Flt` in the module 3 components.

## TDD notes

Task 2 followed RED (f4af7a1: tests for the gate, jumps, cancellation, errors, lock, with an `unhandledRejection` listener) then GREEN (3091b2d). Task 1 is a `tracer` task, committed as production code.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Phase-1 calculator spec asserted page-wide absence of a "Posterior" column header**
- **Found during:** full e2e run after Task 3
- **Issue:** the new table legitimately has a "Posterior" column; `calculator.spec.ts:95` failed on desktop and mobile
- **Fix:** scoped the assertion to `#calculateur`, which is what it meant
- **Files modified:** `web/e2e/calculator.spec.ts` (outside `files_modified`, caused by this plan)
- **Commit:** 68354a4

**2. [Rule 1 - Bug] A stopped compute resumed the interrupted jump on the next step**
- **Found during:** Task 3 review of the store
- **Fix:** the target is consumed at the end of a run (`runTarget = 0`); unit test added
- **Commit:** 96ba1d6

**3. [Rule 3 - Blocking] `goto`/`next` event ordering with the gate**
- **Found during:** Task 2 GREEN. `gate.request` can synchronously trigger a prior change whose `auto-reset` event was then overwritten by the player's own emit. The event is now emitted before the request.
- **Commit:** 3091b2d

**4. [Rule 3 - Blocking] e2e at hand 500 timed out at 180 s**
- **Found during:** Task 3. The exact enumeration grows to about 650 000 components around hand 350 and Gibbs takes over at 395; a jump to 500 costs about 40 s on this machine. Timeouts for that test raised to 240 s (position wait 200 s), and the click on an `aria-disabled` +10 uses `force` (it is intentionally not `disabled`).
- **Commit:** 96ba1d6

## Known Stubs

None. Jump, cancel, progress, stopped and error texts are all wired. Stage 2 and the reveal are out of scope (plans 04-09 onward); `lockLive`/`unlockLive` are exposed for them.

## Threat Flags

None. No new network surface; the hidden-card threat (T-04-xx) is covered by the e2e privacy test, the generation token covers stale results (T-04-18).

## Self-Check: PASSED

All created files exist; commits 9b5f735, f4af7a1, 3091b2d, 96ba1d6, 68354a4 are ancestors of HEAD.
