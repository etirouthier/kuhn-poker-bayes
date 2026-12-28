---
phase: 05-agents-comparaison-et-visites-guid-es
plan: 07
subsystem: agents-store
tags: [svelte5, runes, store, batches, agents, replay, reveal-guard]

requires:
  - phase: 05-agents-comparaison-et-visites-guid-es
    provides: "agentStep for the five agents, agentPosterior, regretOf/oracleValue/cumulativeRegret (05-03, 05-05)"
  - phase: 04-apprentissage-en-ligne
    provides: "liveplay store, live store (lockLive, revealedJ1, countsAt), runBatches/browserBatchIo"
provides:
  - "liveplay: onStageTwo listener socket, StageTwoDeal (resolve closes on the true CPD), stageTwoDeals, learnerContexts, resetLivePlay({ scripts }) test hook"
  - "agents.svelte.ts: agents/agentsStatus state, agentsReady, resetAgents, setHorizon, setCursor, shownHand, toggleSeries"
  - "agents.svelte.ts reveal-guarded accessors: agentRecords, agentGainSeries, regretSeries, learnerRegretSeries, oracleGainSeries, exploreCount (all null before « Reveler J1 »)"
  - "agents.restart.also paragraph in the « Recommencer la partie » confirmation"
affects: [05-08 guided tours (module 3 tour, start frozen by live.locked), 05-13 metamorphic test and UAT, 05-14 agents UI]

actuals:
  tokens: 10600
  tasks: 2
  commits: 3
plan_head_before: 751cb7df232043e8ea00c70cc52f81a611212a28
plan_head_after: 43cf0017524090541ed813667c639f93b9b67701

tech-stack:
  added: []
  patterns:
    - "Listener socket (onStageTwo) instead of an effect on statsVersion: the agents store registers at import, liveplay never imports it (no cycle)"
    - "The deal handed to listeners carries only { k, c2, a1, resolve }: resolve closes on the true CPD and the script inside liveplay"
    - "Work queue by agent progress: a step plays the oldest hand for every agent that has not played it, so a replaying agent catches up alone"
    - "Store accessors return null before live.revealed; regret additionally goes through revealedJ1()"

key-files:
  created:
    - web/src/state/agents.svelte.ts
    - web/tests/agents-store.test.ts
  modified:
    - web/src/state/liveplay.svelte.ts
    - web/src/ui/LiveHand.svelte

key-decisions:
  - "Hand index k is 0-based in StageTwoDeal, StepInput and learnerContexts (key of every random stream); the interface numbers (cursor, shownHand, agentRecords(k), errors.k, series) are 1-based"
  - "agentRecords(k) returns a Partial record (an agent in lag or stopped on an error is absent) instead of the contract's total Record, so one failing agent never blanks the others"
  - "exploreCount is also null before the reveal (it would describe agent actions), not only for the two greedy agents"
  - "The agents keep their own list of received deals; stageTwoDeals() is only the late-load backfill and the equivalence-tested rebuild"
  - "Lag is announced once per busy period (agents.busy for one pending hand, agents.lag from two); a horizon announcement is never overwritten during its replay"

patterns-established:
  - "Test hook by option bag: resetAgents({ io, step }) like resetLive({ engine, io }); deferred io makes 'decide returns before the agents' testable"

requirements-completed: [LIVE-07, LIVE-09]

coverage:
  - id: D1
    description: "After each hand the learner finishes, the five agents play the same deal (same c2, a1, k) with their own action, from the stage-1 counts at the frozen position; a folding agent never observes J1's card"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "web/tests/agents-store.test.ts#les cinq agents jouent la donne de l'apprenant (D-02)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Start counts are copied synchronously in the first hand(deal); after it, moving the reader or requesting another position leaves the five agents' start unchanged (coupling with the tour of plan 05-08)"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "web/tests/agents-store.test.ts#apres la premiere main, requestPosition et le lecteur ne bougent plus : le depart des agents est inchange"
        status: pass
    human_judgment: false
  - id: D3
    description: "decide and nextHand return before the agents compute (deferred io); lag announced once and drained; a failing Thompson stops alone; restartGame/resetLivePlay clear histories, counts, queue, cursor, memo"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "web/tests/agents-store.test.ts#file en lots : decide ne attend pas les agents, retard, erreurs, remise a zero (D-02)"
        status: pass
      - kind: unit
        ref: "web/tests/agents-store.test.ts#depart des agents et remise a zero (D-01, D-02)"
        status: pass
    human_judgment: false
  - id: D4
    description: "setHorizon replays only the VOI from hand 1, identical record by record to a game played from the start with the new horizon; the other four agents are unchanged; one announcement; replay cost measured"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "web/tests/agents-store.test.ts#rejeu du VOI quand l'horizon change (D-11)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Before the reveal agentRecords, agentGainSeries, regretSeries, learnerRegretSeries, oracleGainSeries and exploreCount return null; after it the series have one entry per hand and regrets are >= 0 and non-decreasing"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-store.test.ts#curseur, series cochees et acces gardes par la revelation (D-06 amende, T-05-16)"
        status: pass
      - kind: unit
        ref: "web/tests/live-static.test.ts#phase 5 : gardes statiques des composants et stores des agents et de la visite"
        status: pass
    human_judgment: false
  - id: D6
    description: "The confirmation of « Recommencer la partie » says the five agents also start again (agents.restart.also)"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "web/tests/agents-store.test.ts#la confirmation de « Recommencer la partie » dit que les agents repartent aussi"
        status: pass
      - kind: e2e
        ref: "web/e2e/live-play-gain.spec.ts and web/e2e/live-a11y.spec.ts (16 passed, desktop and mobile)"
        status: pass
    human_judgment: false
  - id: D7
    description: "On a long game the five agents (VOI included) catch up without freezing the page: Next hand answers and agents.lag decreases (real-browser budget)"
    requirement: LIVE-07
    verification: []
    human_judgment: true
    rationale: "Backstop truth (plan frontmatter): the browser budget is a UAT item named in plan 05-13; the store is only measured here in vitest. The replay at 450 hands took 21 s (see Performance measure)."

duration: 18min
completed: 2026-12-28
status: complete
---

# Phase 5 Plan 07: Agents store wired to the game Summary

**A listener socket on `liveplay` hands every finished hand to a new agents store, which makes the five agents play the same deal in interruptible batches from the frozen stage-1 posterior, replays only the VOI when its horizon changes, and returns nothing before « Reveler J1 ».**

## Performance

- **Duration:** about 18 min
- **Started:** 2026-12-28T12:16:59Z
- **Completed:** 2026-12-28T12:34Z
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files modified:** 2 created, 2 modified

## Performance measure of the VOI replay (D-11, T-05-18)

Measured with a synchronous batch io on one machine shared with other executors (so upper bounds), by a temporary probe test (deleted) and by the kept test `[mesure rejeu VOI]`. `setHorizon(200)` after N hands, to the end of the queue; the page stays responsive by construction (batches of 25 ms), the measure is the total wait.

| Hands replayed | Replay total | of which VOI decisions | Per hand (average) |
|---|---|---|---|
| 50 | 19 ms (kept test) | | 0.4 ms |
| 220 | 2.5 s | 1.8 s | about 11 ms |
| 450 | 21.5 s | 8.0 s | about 48 ms |

Cumulative cost of the first game by agent at 450 hands: plug-in 10 ms, predictive 8 ms, epsilon 18 ms, Thompson 3.9 s, VOI 9.5 s (decisions only, posterior builds excluded). The cost per hand grows with the number of hands (more aggregated states, then Gibbs and the sampled bonus past `VOI_EXACT_STATES`); the rest of the 450-hand replay (13.5 s) is posterior construction for the VOI's own counts, which the 48-entry memo no longer holds at that length.

Extrapolation, not a measure: 2000 hands were not run. Past about 450 hands every posterior is Gibbs and every bonus is sampled, so the cost per replayed hand should stop growing with the exact-state count but stays at the 40 to 50 ms order of the last measured hands, that is on the order of a minute and a half for 2000 hands. The UAT item of plan 05-13 must check on a real browser that this wait is announced (`agents.horizon.changed`, then `agents.lag`) and acceptable; if not, the incremental replay of 05-RESEARCH A8 or a larger posterior memo is the lever.

## Accomplishments

- `liveplay.svelte.ts`: `onStageTwo(listener)` (returns the unsubscribe), `StageTwoDeal { k, c2, a1, resolve(a2) }` whose `resolve` closes on the true CPD and the script inside the module (nothing hidden leaves), `stageTwoDeals()`, `learnerContexts()`, and the test hook `resetLivePlay({ scripts })`. `decide` calls every `hand(deal)` after the learner's gains are stored (game already locked); `restartGame` and `resetLivePlay` call `reset()`.
- `agents.svelte.ts`: start counts, prior and seed copied synchronously in the first `hand(deal)`; per-agent counts (never mutated, `addCounts`), posterior memo by (prior, seed, counts); one `AgentHandRecord` per agent and hand; queue by `runBatches` with a first yield so `decide` returns before any agent computes; lag announced once; a failing agent stops alone (`agents.errors.<agent> = { k, kind }`).
- `setHorizon` replays only the VOI from hand 1 through the same queue; its history is identical record by record to a game played from the start with the new horizon (asserted by `toEqual` on all five agents).
- Reveal-guarded accessors and the UI-facing cursor and series state of plan 05-14.
- `LiveHand.svelte`: `agents.restart.also` under `live.restart.warn` in the confirmation box.

## Task Commits

1. **Task 1 (tracer): a hand of the learner makes the five agents play the same deal** - `d993881` (feat). Tracer gate (end-of-phase, automated-only verify): re-run end to end (`agents-store liveplay-store liveplay-section live-static` 61 tests, `npm --prefix web run check`), passed, expansion continued.
2. **Task 2 (TDD): queue, lag, errors, reset, horizon replay, series and guarded accessors** - RED `e8f69fb` (test), GREEN `43cf001` (feat)

**Plan metadata:** the SUMMARY commit that follows this file.

## TDD notes (Task 2)

- **RED:** the 19 tests of `agents-store.test.ts` failed with `TypeError: agentsReady is not a function` (and the missing `setHorizon`, `setCursor`, accessors), the file loaded and each test hit the absent feature; this is a coarse RED (the earlier task-1 tests were converted to `await agentsReady()` so they fail for the same reason) rather than assertion-level failures. The formal `gsd_run check tdd-red-evidence` classifier was not run (plan `type: execute`); this is the semantic assessment. GREEN `43cf001`: 19 tests pass, then the full vitest suite (97 files, 2581 tests) passes.
- A first GREEN run failed one test by the 5 s default timeout while the machine was loaded; fixed by an explicit file-level `testTimeout` of 30 s (phase 3 lesson), not by loosening an assertion.

## Files Created/Modified

- `web/src/state/liveplay.svelte.ts` - listener socket, `StageTwoDeal`, `stageTwoDeals`, `learnerContexts`, `scripts` test hook
- `web/src/state/agents.svelte.ts` - the store (state, queue, replay, cursor, series, guarded accessors)
- `web/src/ui/LiveHand.svelte` - `agents.restart.also` in the restart confirmation (+ one margin rule)
- `web/tests/agents-store.test.ts` - 19 tests

## Decisions Made

See `key-decisions`. In prose: the full replay of the VOI was kept (plan choice) because identity with a game played under the new horizon is then true by construction; the measure above shows its price at long games, which is a UAT matter, not a defect of the identity.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Consistency] `agentRecords(k)` typed `Partial<Record<AgentId, AgentHandRecord>> | null`**
- **Found during:** Task 1
- **Issue:** the contract writes `Record<AgentId, AgentHandRecord> | null`, but a lagging agent (VOI replaying) or an agent stopped on an error has no record for hand `k`; a total record would need a fabricated entry or would hide the four healthy agents.
- **Fix:** partial record, `null` when no agent has hand `k` or before the reveal. Plan 05-14 must render a missing agent as « computing » or « stopped ».
- **Committed in:** `d993881`, kept in `43cf001`

**2. [Rule 2 - Missing critical] `exploreCount` is also `null` before the reveal**
- **Found during:** Task 2
- **Issue:** the contract only makes it `null` for the greedy agents, but an exploration count describes agent actions on the learner's game, which D-06 (amended) and the plan prohibition keep hidden before « Reveler J1 ».
- **Fix:** gated on `live.revealed` as the other accessors; tested before and after the reveal.
- **Committed in:** `43cf001`

**3. [Rule 3 - Blocking] Test and consumer hooks added to the store**
- **Found during:** Task 2
- **Issue:** the plan's `resetAgents(options: { io })` cannot simulate an agent failure, and the tests and plan 05-14 need to wait for the queue and to read the frozen start.
- **Fix:** `resetAgents({ io, step })` (like `resetLive({ engine, io })`), `agentsReady()` (like `playReady`), `agentStartCounts()` (stage-1 counts only, public to the learner).
- **Committed in:** `d993881`, `43cf001`

**4. [Rule 3 - Blocking] A late-loaded store backfills from `stageTwoDeals()`**
- **Found during:** Task 1
- **Issue:** the plan builds the replay from `stageTwoDeals()`, but rebuilding the closure array on every step would be quadratic on long games, and a store imported after the game began would miss hands.
- **Fix:** the store keeps the deals it receives (identical objects in effect); `stageTwoDeals()` is used only to backfill when `deals.length !== deal.k`, and is tested equal to the received deals (`c2`, `a1`, `k`).
- **Committed in:** `d993881`

**5. [Rule 2 - Consistency] Reactive reads in `stageTwoDeals` and `learnerContexts`**
- **Found during:** Task 2
- **Issue:** both read plain arrays, so a derived series built on them would not update when a hand ends.
- **Fix:** a `void gains` read (the `$state.raw` of the learner's gains) in each.
- **Committed in:** `43cf001`

---

**Total deviations:** 5 auto-fixed (2 consistency/typing, 1 critical gate, 2 blocking hooks). **Impact on plan:** none on behaviour or scope; two small additions to the public surface that plan 05-14 reads.

## Issues Encountered

- The worktree guard refuses compound shell commands, so scratch scripts were run as separate commands and a temporary probe test (deleted before committing) took the long-game measure.
- `npm --prefix web ci` was needed first in this fresh worktree (no `node_modules`); no package was added or changed.
- The replay cost at 450 hands (21.5 s) is higher than a casual reader would expect; it is reported above, not hidden, and left to the plan 05-13 UAT.

## Known Stubs

None. The store is not yet imported by any component (plan 05-14 mounts it), so in the running app `onStageTwo` has no listener and `decide` behaves exactly as before.

## Threat Flags

None. No new endpoint, auth path, file access or schema. T-05-16 and T-05-17 are mitigated as planned: the accessors return `null` before the reveal (tested), `StageTwoDeal` carries no script or card, and `live-static` (the phase 5 static guard on `agents.svelte.ts`: no `.nash`, no `liveTrueJ1`, no `localStorage`) passes.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plan 05-08 (tours) can rely on `live.locked`: once the first hand is played the agents' start no longer changes (tested). Plans 05-13 and 05-14 read the accessors above; 05-14 must render a missing agent in `agentRecords(k)` and `agents.errors` (`agents.err.agent`), `agents.busy`/`agentsStatus` and the hidden state before the reveal. UAT of 05-13 owns the real-browser catch-up and the horizon-replay wait (21.5 s at 450 hands here).

## Self-Check: PASSED

- Files exist: `web/src/state/agents.svelte.ts`, `web/tests/agents-store.test.ts`; modified files `web/src/state/liveplay.svelte.ts`, `web/src/ui/LiveHand.svelte`.
- Commits present on this branch: `d993881`, `e8f69fb`, `43cf001`.
- Acceptance greps: `onStageTwo` 1, `stageTwoDeals` 1, `agentStep(` 1, `runBatches(` 1, `setHorizon` 1, `setCursor` 1, `mesure rejeu VOI` 1, `agents.restart.also` 1 in `LiveHand.svelte`.
- Plan verification `npm --prefix web test -- agents-store liveplay-store liveplay-section batches live-static i18n` and `npm --prefix web run check` (0 errors) pass; full vitest suite 97 files, 2581 tests pass; Playwright `live-a11y` and `live-play-gain` 16 passed (desktop and mobile) on a fresh build.

---
*Phase: 05-agents-comparaison-et-visites-guid-es*
*Completed: 2026-12-28*
