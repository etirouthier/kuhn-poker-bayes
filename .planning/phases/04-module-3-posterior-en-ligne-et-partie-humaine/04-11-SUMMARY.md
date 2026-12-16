---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
plan: 11
subsystem: web-live-stage-two
tags: [svelte, runes, action-values, hidden-card, nash-comparison, e2e]

requires:
  - phase: 04-03
    provides: PosteriorNumber, PosteriorInterval, live.* catalogue, unmarkedFloats
  - phase: 04-06
    provides: stageTwoScripts, openStageTwo, resolveStageTwo, countPatterns path
  - phase: 04-07
    provides: actionValuesAt, ActionValueEntry
  - phase: 04-08
    provides: live store (lockLive, unlockLive, countsAt, liveTrueJ1, announceLive), section #apprentissage
provides:
  - "liveplay.svelte.ts: play, currentValues, currentPosterior, playCounts, postHands, learnerGains, nashGains, cumulativeGains, decide, nextHand, restartGame, resetLivePlay, syncPlay, playReady"
  - "section #jouer-j2 (LivePlay, LiveHand, ActionValueCard) and nav.liveplay link"
affects: [04-12, 04-13, 04-14, 04-15]

actuals:
  tokens: 18800
  tasks: 3
  commits: 4
plan_head_before: a9cc558d03af79ca0b8e5292f816a3d2a7d3f422
plan_head_after: 6c27fd6f688ec7ef4a18d85436999271dc702317

tech-stack:
  added: []
  patterns:
    - "stage-2 results published by $state.raw module variables behind accessor functions; a situation key says for which (seed, prior, position, deal) a result was computed and a result of another situation is never returned"
    - "deferred compute task through an injectable scheduler (setTimeout by default), generation token, errors kept in play.error, never rejected"
    - "component $effect calls syncPlay under untrack; the store never writes state from a getter or a render"

key-files:
  created:
    - web/src/state/liveplay.svelte.ts
    - web/src/ui/LivePlay.svelte
    - web/src/ui/LiveHand.svelte
    - web/src/ui/ActionValueCard.svelte
    - web/tests/liveplay-section.test.ts
    - web/tests/liveplay-store.test.ts
    - web/e2e/live-play.spec.ts
  modified:
    - web/src/App.svelte

key-decisions:
  - "Results are read through accessor functions over $state.raw module variables (a variable cannot be exported once reassigned); gains are exposed as learnerGains()/nashGains()/cumulativeGains(), 04-12 adds gainSeries on top"
  - "play carries two extra fields beyond the contract, deal (distribution counter, part of the situation key) and valuesHands (hands behind the displayed values, read by live.ev.after)"
  - "live.status.hand is announced on Next hand, and on a recompute only when the status zone is empty or holds our own previous hand text, so a stage-1 message (stopped, end of reader) is never overwritten"
  - "Values are computed first, the posterior of all seen hands second, each in its own deferred task, so the cards appear before the posterior is ready"
  - "Buttons stay aria-disabled while values are pending; an engine error does not block play (the decision does not depend on the values)"

patterns-established:
  - "Symmetry test: card markup reduced to its frame (no text, no data-/aria-/id attributes, value fields blanked) must be identical for the two cards of each of the six situations"

requirements-completed: [LIVE-05, LIVE-06, LIVE-04]

coverage:
  - id: D1
    description: "#jouer-j2 after #apprentissage with nav.liveplay; first hand dealt on opening: J2 card, J1 action, J1 seat face down, one value card per legal action in legalA2 order"
    requirement: LIVE-05
    verification:
      - kind: unit
        ref: "web/tests/liveplay-section.test.ts#la main 1 : carte de J2, action de J1, siege de J1 face cachee..."
        status: pass
      - kind: e2e
        ref: "web/e2e/live-play.spec.ts#a l'ouverture : la premiere main est distribuee..."
        status: pass
    human_judgment: false
  - id: D2
    description: "Starting posterior is the stage-1 reader position; moving the reader before the first decision recomputes the values and live.ev.after names the number of hands"
    requirement: LIVE-05
    verification:
      - kind: unit
        ref: "web/tests/liveplay-store.test.ts#avant la premiere decision : deplacer le lecteur de 0 a 30 change les valeurs et le nombre de mains"
        status: pass
      - kind: unit
        ref: "web/tests/liveplay-section.test.ts#a la position 20 du lecteur de l'etape 1, le texte de depart nomme 20 mains"
        status: pass
    human_judgment: false
  - id: D3
    description: "Each action card shows mean and 95 % interval with their method, or an exact integer Frac with live.ev.const for a constant (no interval, no method)"
    requirement: LIVE-06
    verification:
      - kind: unit
        ref: "web/tests/liveplay-section.test.ts#(V, mise) : deux constantes exactes (-2 et -1)..."
        status: pass
      - kind: unit
        ref: "web/tests/liveplay-section.test.ts#une valeur non constante porte son intervalle..."
        status: pass
    human_judgment: false
  - id: D4
    description: "The two action cards are strictly symmetric and carry no mark (no check, bold, sort, accent, best/indifferent wording)"
    requirement: LIVE-06
    verification:
      - kind: unit
        ref: "web/tests/liveplay-section.test.ts#symetrie : les deux cartes d'une decision ont la meme forme..."
        status: pass
      - kind: e2e
        ref: "web/e2e/live-play.spec.ts#aucune action n'est mise en avant..."
        status: pass
    human_judgment: false
  - id: D5
    description: "Playing an action resolves the hand: J1 replies from its true CPD on the script, integer net gain shown, J1 card in the DOM only at showdown otherwise live.hand.c1.hidden alone"
    requirement: LIVE-05
    verification:
      - kind: unit
        ref: "web/tests/liveplay-section.test.ts#une carte de J1 jamais montree n'a aucune trace dans le DOM..."
        status: pass
      - kind: e2e
        ref: "web/e2e/live-play.spec.ts#une partie de plusieurs mains..."
        status: pass
    human_judgment: false
  - id: D6
    description: "First decision locks stage-1 reader, prior and seed; no cap on the number of hands (600 hands, Gibbs beyond the exact budget); restart keeps J1, prior, position and reveal"
    requirement: LIVE-05
    verification:
      - kind: unit
        ref: "web/tests/liveplay-store.test.ts (verrou, 600 mains, recommencer)"
        status: pass
    human_judgment: false
  - id: D7
    description: "Posterior after each played hand equals posteriorAt on stage-1 counts at the frozen position plus the stage-2 counts; learner and Nash gains are integers on the same scripts with the gap lv-gap"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/liveplay-store.test.ts (posterior de depart, gains realises)"
        status: pass
      - kind: e2e
        ref: "web/e2e/live-play.spec.ts#une partie de plusieurs mains : ... ecart = vous - Nash"
        status: pass
    human_judgment: false
  - id: D8
    description: "No action looks recommended to the eye on desktop and mobile; look of the neutral buttons and the dashed disabled state in a real page"
    verification: []
    human_judgment: true
    rationale: "The plan's human check: absence of visual emphasis is judged by eye; only computed styles and markup are asserted automatically"

duration: about 2h (interrupted once by an API rate limit)
completed: 2026-12-16
status: complete
---

# Phase 4 Plan 11: Stage 2, play J2 against the hidden J1 Summary

**Section `#jouer-j2`: the learner plays J2 hand after hand against the J1 drawn in stage 1, sees the exact-or-sampled mean value and 95 % interval of each legal action under the online posterior (or an exact integer for the seven constant values), and compares its integer cumulative gain with Nash played on the same deals, with no cap on the number of hands and no action highlighted.**

## Accomplishments

- `liveplay.svelte.ts`: the game store. Deals come from the `play` stream in blocks of 100 without end; values come from `actionValuesAt(addCounts(countsAt(position), playCounts), prior, seed, c2, a1)` in a deferred task (`busy`, `error`, generation token, injectable scheduler); `decide` locks stage 1 on the first decision (`lockLive`), plays the learner's reply and Nash on the same script (`resolveStageTwo`) and adds the observed hand to the stage-2 counts; `currentPosterior` is the posterior of every seen hand; `restartGame` clears gains and counts, redeals hand 1, unlocks, and keeps J1, prior, position and `live.revealed`.
- `ActionValueCard`, `LiveHand`, `LivePlay`: symmetric cards (same tag, classes, field order, neutral button), seat of J1 face down until a showdown, gain as `Frac signed`, `lv-gain-cum-you`, `lv-gain-cum-nash` and `lv-gap` (`role="status"`), empty block before the first finished hand.
- `App.svelte`: `nav.liveplay` link and `<LivePlay />` after `<Live />`.
- Measured: with the learner always taking the first legal action (call, check) no card is ever hidden and the exact mixture stays at 1 state; always taking the second legal action (fold, bet after a check) crosses `EXACT_BUDGET` at about 150 hands (1.87 million states at 150, 375 552 at 100). The 600-hand test therefore plays the second action and asserts `gibbs` on the non-constant values.

## Task Commits

1. **Task 1 (tracer): one stage-2 hand played end to end in #jouer-j2** - `5187af8` (feat)
2. **Task 2 (TDD): posterior updated by played hands, Nash on the same deals, game without cap** - `949460f` (test, RED), `a2060da` (feat, GREEN)
3. **Task 3: card symmetry and a multi-hand e2e game** - `6c27fd6` (test)

**Plan metadata:** committed with this SUMMARY (docs).

## Verification

- `npm --prefix web test`: 79 files, 2173 tests pass. `npm --prefix web run check`: 0 errors, 0 warnings. `build` and `check:dist` pass; `e2e:list` lists 12 `live-play.spec.ts` tests (6 per project).
- Playwright (through the lock wrapper, fresh preview of this build): `live-play.spec.ts` 12/12 (desktop and mobile). Existing specs affected by the new section, run on the final build in one pass with `live-play.spec.ts`: `live.spec.ts`, `mobile.spec.ts`, `i18n.spec.ts`, `smoke.spec.ts`, `calculator.spec.ts`: 124/124 passed (desktop and mobile, 5.0 min).
- Acceptance greps: `href="#jouer-j2"` in App.svelte 1; `actionValuesAt(` 1; `lockLive(` 2; `export function restartGame` 1; `NASH_P2` 1 (in the `decide` doc comment: the Nash reply is played by `resolveStageTwo`, there is no second code path to name it in); `expected|espérance` 0 in the store; `best|meilleur|recommand|<strong|<b>` 0 in ActionValueCard; `symmetr` and `lv-gap` present in the tests.

## TDD record (task 2)

The plan is `type: execute`, so `check tdd-red-evidence` was not run; RED was inspected by hand.

- **RED** (`949460f`): 3 of 14 tests failed on the planned reason, `currentPosterior is not a function` (2) and `restartGame is not a function` (1). The other 11 pass already (postHands, Nash on the same scripts, verrou, 600 hands, error path) because the tracer store already implements them: they are characterisation tests, as in 04-07.
- An earlier draft of the 600-hand test failed on an assertion of mine, not on the code: always taking the first legal action never hides a card, so the exact mixture never grows. The test was corrected to play the second action before the RED commit.
- **GREEN** (`a2060da`): posterior step in the deferred pipeline, `restartGame`. All 14 pass. No REFACTOR commit.
- Tracer gate: `human_verify_mode` is end-of-phase and the tracer `<verify>` is automated only: it was re-run (vitest, check, build, check:dist, e2e) before expansion and passed.

## Decisions Made

See the frontmatter. In short: accessor functions over `$state.raw` variables, two extra `play` fields (`deal`, `valuesHands`), a non-overwriting `live.status.hand` announcement, values before posterior, buttons disabled while values are pending but not on an engine error.

## Deviations from Plan

**1. [Rule 1 - Bug avoided] `live.status.hand` would have overwritten stage-1 announcements**
- **Found during:** Task 1 design, reading `web/e2e/live.spec.ts` (it asserts `lv-status` text equal to `live.obs.stopped` and `live.obs.end` after a position change).
- **Issue:** announcing `live.status.hand` unconditionally when the reader moves (plan text) races with the stage-1 messages that are written in the same status zone.
- **Fix:** announce on a recompute only if the zone is empty or holds our own previous hand text; always announce on "Next hand". Nothing is announced at page opening.
- **Files modified:** `web/src/state/liveplay.svelte.ts`
- **Verification:** `live.spec.ts` 26/26 on the final build.

**2. [Plan precision] Contract shape**
- `gains` as `$state.raw` arrays is exposed through `learnerGains()`, `nashGains()` and `cumulativeGains()` (a reassigned module variable cannot be exported); `play` gains `deal` and `valuesHands`; `syncPlay` and `playReady` are exported (the section calls `syncPlay` from a `$effect`, tests await `playReady`). Plan 04-12 adds `gainSeries` as it specifies.

**Total deviations:** 1 auto-fixed (Rule 1), 1 plan precision. **Impact:** none on the contract read by 04-12 to 04-14.

## Issues Encountered

- The values compute runs on every stage-1 position change before the first decision (and now also the posterior). It is coalesced by the generation token, so the 100-step and jump e2e of `live.spec.ts` stay green.
- The restart confirmation UI (`lv-restart`) is plan 04-12, as that plan states; only `restartGame()` is delivered here.

## Known Stubs

None.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: information-disclosure | web/src/ui/LivePlay.svelte | The cumulative Nash gain is computed on the same deals as the learner. When the learner folds to a bet, the change of the Nash cumulative reveals whether Nash's call would have won, hence something about J1's hidden card. This is inherent to D-15 (the plan displays the Nash gain on the same scripts) and no per-hand Nash gain or card is written to the DOM (`data-nash` was removed); flagged for the phase review. |

T-04-23 (J1 card only at showdown) is covered by a server test over 12 hands and by the e2e fold test; T-04-24 by the symmetry test and the source guard; T-04-25 by `lockLive()` and the store test (`setLivePrior` and `setLiveSeed` return false).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 04-12 can add `gainSeries`, `play.gainCursor`, `ActionIntervals`, `lv-restart` (calling `restartGame()`) on this store; 04-13 the reveal panel beside `lv-restart`; 04-14 the compact posterior board on `currentPosterior()` and `playCounts()`.
- 04-09 runs in parallel on `Live.svelte`, `SeedField` and the prior picker; this plan touched none of its files. The prior picker's lock is covered here by the store test (`setLivePrior` returns false after the first decision).

## Self-Check: PASSED

Created files present (store, three components, two vitest files, e2e spec); commits `5187af8`, `949460f`, `a2060da`, `6c27fd6` are ancestors of HEAD; `STATE.md` and `ROADMAP.md` untouched (orchestrator-owned).

---
*Phase: 04-module-3-posterior-en-ligne-et-partie-humaine*
*Completed: 2026-12-16*
