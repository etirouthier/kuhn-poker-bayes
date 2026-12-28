---
phase: 05-agents-comparaison-et-visites-guid-es
plan: 14
subsystem: agents-ui
tags: [svelte5, reveal-guard, hand-cursor, ssr-tests, agents]

requires:
  - phase: 05-agents-comparaison-et-visites-guid-es
    provides: "agents store with reveal-guarded accessors (05-07), section #agents and AgentCard (05-02)"
provides:
  - "RevealPanel testid lv-reveal-agents: third place of the same live.revealed state, in #agents-gain"
  - "Agents.svelte: hidden state (agents.hidden.*) before the reveal, cards fed by agentRecords(shownHand()) after it, agents.lag, one polite status zone"
  - "AgentCard.svelte: record and error props; hand line, played action (no emphasis) and signed gain; children snippet kept for 05-09"
  - "HandCursor.svelte: shared native range cursor (ag-scrub-why|gain|avg) bound to setCursor/shownHand"
affects: [05-09 why panel, 05-11 gain and regret curves, 05-12 average, 05-13 metamorphic test and UAT]

actuals:
  tokens: 7800
  tasks: 2
  commits: 3
plan_head_before: 35b419b89cada540032d64730f16b45522a6ac84
plan_head_after: fc16155664ee56d8ba082bf1afe4dfb915e3bd88

tech-stack:
  added: []
  patterns:
    - "One indicator (live.revealed) drives the hidden block, the reveal text and the cards; the only agent data read goes through agentRecords (null before the reveal)"
    - "Cards take optional record/error props; the section decides what a card may know, the card never reads the store"
    - "Shared cursor: every HandCursor instance reads shownHand() and writes setCursor(), so moving one moves the others"

key-files:
  created:
    - web/src/ui/HandCursor.svelte
  modified:
    - web/src/ui/RevealPanel.svelte
    - web/src/ui/Agents.svelte
    - web/src/ui/AgentCard.svelte
    - web/tests/agents-section.test.ts

key-decisions:
  - "The stop of an agent (agents.err.agent) is rendered only after the reveal: when an agent stops depends on the J1 cards it observed, so showing it earlier could leak (T-05-35); before the reveal the section only counts hands"
  - "The cursor range is 0..agents.computed as specified, but the store accepts only 1..n: the left stop is clamped back to hand 1 in the handler and the field value is reset"
  - "The cursor is not moved to null when dragged to the last hand: an explicit hand stays until the learner moves it; only setCursor(null) follows the last hand again"
  - "agents.why.hand moves = the name of J1's first action only (the shared deal); the agent's own action is the separate played line, so no new i18n key was needed"
  - "agents.status text is rendered once in a visually hidden role=status zone in #agents, as the store's comment promised; the visible agents.lag paragraph is not live, so nothing is announced twice"

requirements-completed: [LIVE-07, LIVE-08]

coverage:
  - id: D1
    description: "Reveal from #agents-gain: lv-reveal-agents appears once on the page; agents.reveal.hint before the reveal, live.reveal.done after; one shared one-way state with the two other places"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "web/tests/agents-section.test.ts#revelation depuis #agents-gain (plan 05-14, D-06 amende)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Before the reveal #agents shows only rules, settings and agents.hidden.* with the number of hands: no data-value, data-source, cursor, played action, hand line or gain"
    requirement: LIVE-08
    verification:
      - kind: unit
        ref: "web/tests/agents-section.test.ts#avant « Reveler J1 » : seulement les regles, les reglages et le nombre de mains (LIVE-08, T-05-35)"
        status: pass
    human_judgment: false
  - id: D3
    description: "After the reveal each card, in the fixed AGENT_IDS order, shows the learner's own deal (J2's card, J1's first move), the played action without emphasis and the signed hand gain"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "web/tests/agents-section.test.ts#apres « Reveler J1 » : la main, l'action jouee et le gain de chaque agent (LIVE-07, D-02, D-05)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Shared hand cursor ag-scrub-why: native range 0..n, labelled, absent before the reveal and without a computed hand, bound to setCursor/shownHand (setCursor(1) shows hand 1, setCursor(null) follows the last)"
    requirement: LIVE-08
    verification:
      - kind: unit
        ref: "web/tests/agents-section.test.ts#curseur de main partage (LIVE-08, plan 05-14 tache 2)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Empty state after the reveal, agents.lag while the agents catch up, one status zone, and a stopped Thompson shown in its own card without hiding the four others"
    requirement: LIVE-08
    verification:
      - kind: unit
        ref: "web/tests/agents-section.test.ts#etats vide, retard et erreur (D-02, LIVE-08)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Touch target (44 px), focus visibility and reading order of the cursor, the reveal block and the cards in a real browser at 390 px and desktop"
    verification: []
    human_judgment: true
    rationale: "Layout, 44 px targets and keyboard order are asserted by Playwright and the UAT of plan 05-13, not by server rendering; no e2e is added here."

duration: about 30 min of work (a 1 h 54 tool wait inside the run is not counted)
completed: 2026-12-28
status: complete
---

# Phase 5 Plan 14: Agents visible state Summary

**`#agents` now shows nothing of the five agents before « Révéler J1 » except their rules, settings and the number of hands they played; after the reveal (offered from `#agents-gain`), each card shows the learner's own deal, the action the agent played (no emphasis) and its signed hand gain, with a shared native hand cursor, a lag line, a status zone and a per-agent stop that never hides the other four.**

## Performance

- **Duration:** about 30 min of work
- **Completed:** 2026-12-28
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files modified:** 5 (1 created, 4 modified)

## Accomplishments

- `RevealPanel.svelte`: `'lv-reveal-agents'` added to the testid union; same `live.revealed` state, one-way.
- `Agents.svelte`: `RevealPanel` first in `#agents-gain` (hint before the reveal, `live.reveal.done` after); in `#agents-why` the empty state, then (after the reveal and with a computed hand) the cursor, `agents.lag` while behind, and the `agents.hidden.*` block before the reveal; cards in `AGENT_IDS` order fed by `agentRecords(shownHand())`; one visually hidden `role="status"` zone.
- `AgentCard.svelte`: `record` and `error` props; hand line `agents.why.hand`, played action with a check icon and `agents.played` (no bold, colour or background, D-05), signed gain through `Frac` (`agents.hand.gain` split by `messageParts`), `children` snippet kept between the two for the why panel of plan 05-09.
- `HandCursor.svelte`: native range 0..`agents.computed`, 44 px, `aria-label`/`aria-valuetext`, three testids ready for plans 05-11 and 05-12.
- 33 server-rendering tests in `agents-section.test.ts` (9 new groups of checks: reveal, hidden state, shown state, cursor, empty, lag, status, error before and after the reveal).

## Task Commits

1. **Task 1 (tracer): reveal, hidden state, cards after the reveal** - `6521029` (feat). Tracer gate (end-of-phase, automated-only verify): re-ran `agents-section agents-store live-reveal liveplay-board live-static i18n` and `npm --prefix web run check`, passed (a first run hit 5 s timeouts in `liveplay-board` under machine load; both files pass alone and on the second full run), expansion continued.
2. **Task 2 (TDD): cursor, lag, status, error** - RED `adc8dfb` (test), GREEN `fc16155` (feat)

**Plan metadata:** the SUMMARY commit that follows this file.

## TDD notes (Task 2)

- **RED:** 7 new tests failed on the planned assertions (`ag-scrub-why absent`, the `agents.lag` text not in `#agents-why`, no `role="status"` zone, `agents.err.agent` not in the Thompson card); the 4 new tests that must hold before the feature (no cursor before the reveal, empty state) passed. The file loaded and each failing test reached the absent feature, so this is an assertion-level RED. `gsd_run check tdd-red-evidence` was not run (plan `type: execute`); this is the semantic assessment.
- **GREEN:** `HandCursor.svelte` plus the wiring in `Agents.svelte`; 33 tests pass, then the plan verification (6 files, 152 tests) and `svelte-check` (0 errors).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] An agent's stop is shown only after the reveal**
- **Found during:** Task 2
- **Issue:** the plan shows `agents.err.agent` for a stopped agent without saying when; when an agent stops depends on the J1 cards it observed (its counts), so rendering it before the reveal could carry information on the hidden card (T-05-35).
- **Fix:** the section passes `error` to a card only when `live.revealed`; a test asserts the text is absent before the reveal.
- **Files modified:** `web/src/ui/Agents.svelte`, `web/tests/agents-section.test.ts`
- **Committed in:** `adc8dfb`, `fc16155`

**2. [Rule 3 - Blocking] Cursor left stop clamped to hand 1**
- **Found during:** Task 2
- **Issue:** the plan sets the range at 0..n, but `setCursor` refuses 0 (`RangeError`), so dragging to the left stop would throw.
- **Fix:** the handler clamps to 1..n and resets the field value; the range attributes stay `min=0 max=n` as specified.
- **Files modified:** `web/src/ui/HandCursor.svelte`
- **Committed in:** `fc16155`

**3. [Rule 3 - Blocking] `moves` of `agents.why.hand` is J1's first move only**
- **Found during:** Task 1
- **Issue:** the catalogue has no key to name the sequence of moves, and adding keys is outside the plan's files; the agent's own move already has its own line.
- **Fix:** `moves` = the translated action of J1 (`action.<a1>`), identical for the five agents (they play the learner's deal).
- **Files modified:** `web/src/ui/AgentCard.svelte`
- **Committed in:** `6521029`

---

**Total deviations:** 3 auto-fixed (1 missing critical, 2 blocking). **Impact on plan:** none on scope; the first one tightens the reveal guard.

## Issues Encountered

- The worktree guard refuses compound shell commands, so git and ledger commands were run as separate calls.
- A first run of the plan verification timed out twice in `liveplay-board` (5 s default, machine loaded by other executors); both files pass alone and in the next full run. No timeout was changed.
- `npm --prefix web ci` was needed first in this fresh worktree; no package was added or changed.

## Known Stubs

None. `#agents-gain` still holds only the reveal block and `#agents-moyenne` only its title: they are filled by plans 05-11 and 05-12 (named in the plan), not stubs of this plan's goal. A lagging agent absent from `agentRecords(k)` renders nothing in its card; the section-level `agents.lag` line says the agents are catching up.

## Threat Flags

None. No new endpoint, auth path, file access or schema. T-05-35 is mitigated as planned (rendering conditioned on `agentRecords`, SSR tests for `data-value`, `data-source`, cursor and played action before the reveal; the metamorphic test stays with plan 05-13) and tightened by deviation 1. T-05-36: the played action carries no bold, colour or background (tested on its markup). T-05-SC: no package added.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plans 05-09 (why panel: value tables, sentence, draw disclosure inside the `children` snippet of `AgentCard`), 05-11 (curves and table: reuse `HandCursor testid="ag-scrub-gain"`, `RevealPanel` already placed) and 05-12 (average: `ag-scrub-avg`) can build on this skeleton. Plan 05-13 owns the real-browser checks (44 px targets, reading order, keyboard) and the metamorphic DOM test. Note for 05-09: the card's `children` snippet is rendered between the played line and the gain line, so the value table lands above the gain.

## Self-Check: PASSED

- Files exist: `web/src/ui/HandCursor.svelte`, `web/src/ui/Agents.svelte`, `web/src/ui/AgentCard.svelte`, `web/src/ui/RevealPanel.svelte`, `web/tests/agents-section.test.ts`.
- Commits present on this branch: `6521029`, `adc8dfb`, `fc16155` (`git rev-list --count 35b419b..HEAD` = 3).
- Acceptance greps: `lv-reveal-agents` 2 in `RevealPanel.svelte` (>= 1) and 1 in `Agents.svelte`; `agents.hidden.body` 1; `agentRecords(` 1; `type="range"` 1 and `setCursor(` 1 in `HandCursor.svelte`; `ag-scrub-why` 1 in `Agents.svelte`.
- Plan verification `npm --prefix web test -- agents-section agents-store live-reveal liveplay-board live-static i18n` (6 files, 152 tests) and `npm --prefix web run check` (0 errors) pass.

---
*Phase: 05-agents-comparaison-et-visites-guid-es*
*Completed: 2026-12-28*
