---
phase: 05-agents-comparaison-et-visites-guid-es
plan: 09
subsystem: agents-ui
tags: [svelte5, why-panel, value-table, draw-number, horizon-picker, ssr-tests, agents]

requires:
  - phase: 05-agents-comparaison-et-visites-guid-es
    provides: "AgentCard record/error props and cards fed by agentRecords(shownHand()) (05-14), store API setHorizon / exploreCount / agents.busy (05-07), horizon read once by the average (05-10)"
provides:
  - "AgentValueTable: per-action values of each agent in legalA2 order, posterior numbers marked with the agent's method, played row marked by a 3 px left border and agents.played only"
  - "DrawNumber and DrawMark: rule draws (eps u, Thompson CPD and values under it) marked data-source=draw with a ticket, never a method"
  - "DrawDisclosure: folded-by-default draw of the hand for eps and Thompson"
  - "HorizonPicker: three radio pills 10/50/200 writing agents.horizon through setHorizon, no free input"
  - "AgentCard: sentence of the engine's reason with marked numbers, hand gain, exploration count, VOI replay signal (aria-busy + progress)"
  - "Agents: ag-diff plug-in vs Bayes banner, agents.explore.def once"
affects: [05-11 gain and regret curves, 05-12 average, 05-13 metamorphic test and UAT]

actuals:
  tokens: 20000
  tasks: 3
  commits: 5
plan_head_before: ebb610b27003a3237a0710443b8f48275790f757
plan_head_after: 8a0b0cb2a36e11c2b2d5f5d506e232cc421ca928

tech-stack:
  added: []
  patterns:
    - "Every number of the panel is rendered by its marked component: PosteriorNumber (method of the agent at this hand) or DrawNumber (ticket); the played row is marked by an attribute selector (data-played) plus a border, no class or style"
    - "Cards stay store-free: Agents.svelte passes record, exploreCount and busy; HorizonPicker is the only child that reads and writes the store"

key-files:
  created:
    - web/src/ui/AgentValueTable.svelte
    - web/src/ui/DrawNumber.svelte
    - web/src/ui/DrawMark.svelte
    - web/src/ui/DrawDisclosure.svelte
    - web/src/ui/HorizonPicker.svelte
    - web/tests/agents-panel.test.ts
  modified:
    - web/src/ui/AgentCard.svelte
    - web/src/ui/Agents.svelte
    - web/tests/live-marks.ts

key-decisions:
  - "DrawNumber defaults to 3 decimals, not 2: the eps draw u is read against eps = 0,1, and two decimals would show 0,1004 as 0,10 'above 0,1'; a draw is a given number, not a sampling estimate, so the exact-number precision applies"
  - "eps stays plain text in the sentences (a fixed exact setting, as already in agents.eps.fixed); u, v1, v2 and the VOI bonus are marked components"
  - "VOI sentence: the bonus cited is the played action's bonus for voi.explore, and the other action's bonus for voi.exploit (the bonus that failed to compensate the gap)"
  - "VOI card is aria-busy when the queue runs behind (agents.busy and agents.computed < hands played): after a horizon change only VOI lags so this is its replay; on a new hand it also says VOI is computing, which is true"
  - "The VOI name is accompanied by its horizon in the same card (existing 05-02 tests require the title h4 to be exactly the name) and in the same caption element for the value table"

patterns-established:
  - "Draw marks: a ticket icon plus the word 'tirage de l'agent', distinct from the method badge, in a shared DrawMark (compact in numbers, full in a column header)"

requirements-completed: [LIVE-08, LIVE-07]

coverage:
  - id: D1
    description: "After the reveal each card shows, in the fixed agent order and in legalA2 order, the values the agent computed per its rule; none before the reveal"
    requirement: LIVE-08
    verification:
      - kind: unit
        ref: "web/tests/agents-panel.test.ts#les valeurs de chaque agent, dans l'ordre legal, marquees de leur methode"
        status: pass
      - kind: unit
        ref: "web/tests/agents-panel.test.ts#le panneau « pourquoi » n'existe qu'apres la revelation"
        status: pass
    human_judgment: false
  - id: D2
    description: "Posterior numbers carry the agent's method at this hand; draws are DrawNumber with a ticket; Thompson's table has no PosteriorNumber; every float is marked"
    requirement: LIVE-08
    verification:
      - kind: unit
        ref: "web/tests/agents-panel.test.ts#chaque nombre du posterior porte data-method egal a la methode de l'agent"
        status: pass
      - kind: unit
        ref: "web/tests/agents-panel.test.ts#DrawNumber : un tirage de regle, marque d'un ticket"
        status: pass
    human_judgment: false
  - id: D3
    description: "The played row has a left border and agents.played only (no class, style, bold, mark); the sentence of the engine's reason names the played action; a tie says agents.why.tie"
    requirement: LIVE-08
    verification:
      - kind: unit
        ref: "web/tests/agents-panel.test.ts#la ligne jouee porte agents.played et data-played"
        status: pass
      - kind: unit
        ref: "web/tests/agents-panel.test.ts#une egalite dit agents.why.tie"
        status: pass
    human_judgment: false
  - id: D4
    description: "eps sentences: 'il explore' only on a hand counted in agents.explore.count, eps.drawn never says 'il explore'; over 60 scripted hands the number of 'il explore' sentences equals exploreCount('eps', 60)"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "web/tests/agents-panel.test.ts#phrase et decompte de l'epsilon-glouton"
        status: pass
    human_judgment: false
  - id: D5
    description: "Draw disclosures for eps and Thompson folded by default (aria-expanded false, nothing rendered), open shows the eps draw and drawn action, or the six-line drawn CPD"
    requirement: LIVE-08
    verification:
      - kind: unit
        ref: "web/tests/agents-panel.test.ts#divulgation du tirage : repliee par defaut"
        status: pass
    human_judgment: false
  - id: D6
    description: "ag-diff banner: names check (plug-in) and mise (Bayes) on the research case (spec, seed 12, 30 hands, (D, check)); agents.diff.same when they agree; absent before the reveal"
    requirement: LIVE-08
    verification:
      - kind: unit
        ref: "web/tests/agents-panel.test.ts#bandeau plug-in contre bayesien (D-14)"
        status: pass
    human_judgment: false
  - id: D7
    description: "HorizonPicker: three radios (10, 50, 200), 50 checked, no free input; VOI card aria-busy with a determinate progress during the replay, other cards untouched; VOI name never without its horizon"
    requirement: LIVE-08
    verification:
      - kind: unit
        ref: "web/tests/agents-panel.test.ts#HorizonPicker : pastilles fermees sur VOI_HORIZONS"
        status: pass
      - kind: unit
        ref: "web/tests/agents-panel.test.ts#rejeu de l'agent VOI apres un changement d'horizon"
        status: pass
    human_judgment: false
  - id: D8
    description: "At 390 px the agent cards and value tables fit without horizontal page scroll (internal scroll regions, sticky first column); legibility with a finger"
    verification: []
    human_judgment: true
    rationale: "Backstop truth (scrollWidth is asserted in plan 05-13). A throwaway Playwright run on Pixel 7 and desktop showed no overflow inside #agents and a working picker, draw toggles and replay, but touch legibility is a human judgment; the page itself overflows by 13 px at 390 px outside #agents (pre-existing, est-e-table and Flt spans of the estimation section)."

duration: about 35 min
completed: 2026-12-28
status: complete
---

# Phase 5 Plan 09: Why panel Summary

**After « Révéler J1 », each agent card shows its per-action values by its own rule (posterior numbers marked with the agent's method, Thompson's values and the eps draw as ticket-marked draws), the sentence of the engine's reason with every number in a marked component, a plug-in vs Bayes banner, folded draw disclosures, and a VOI horizon picker (10/50/200) whose replay sets `aria-busy` and a progress bar.**

## Performance

- **Duration:** about 35 min
- **Started:** 2026-12-28T15:05:27Z
- **Completed:** 2026-12-28T15:26:02Z
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files modified:** 9 (6 created, 3 modified)

## Accomplishments

- `AgentValueTable`: caption `agents.val.caption` (VOI name with its horizon), focusable scroll region, columns per agent (VOI: now, bonus, total), full `MethodBadge` of the agent's method in each column header (ticket for Thompson), played row by `data-played` plus a 3 px border and the check icon and `agents.played`.
- `AgentCard`: sentence `agents.why.{reason}` from the engine's reason (`messageParts`; `{v1}`, `{v2}`, `{u}`, `{bonus}` rendered by `PosteriorNumber` or `DrawNumber`), gain, `agents.explore.count` (« — » for the greedy agents), `DrawDisclosure` for eps and ts, VOI setting = `HorizonPicker` + `agents.horizon.def`.
- `Agents`: `ag-diff` banner after the cursor (once), `agents.explore.def` once, replay state for the VOI card.
- Research case verified: spec, seed 12, 30 stage-1 hands, first stage-2 hand (D, check): banner names « check » for the plug-in and « mise » for the Bayesian agent.
- 39 server-rendering tests in `agents-panel.test.ts`.

## Task Commits

1. **Task 1 (tracer): value table and sentences** - `4f334a5` (feat). Tracer gate (end-of-phase, automated-only verify): re-ran `agents-panel agents-section posterior-number live-static i18n` and `npm --prefix web run check`, passed; expansion continued.
2. **Task 2 (TDD): draws and banner** - RED `8d585b6` (test), GREEN `a42888f` (feat)
3. **Task 3 (TDD): horizon picker** - RED `b9cc4df` (test), GREEN `8a0b0cb` (feat)

**Plan metadata:** the SUMMARY commit that follows this file.

## TDD notes

- **Task 2 RED:** 8 new tests failed on the planned assertions (no `ag-draw-toggle-*` button, no `ag-diff`, an empty disclosure). `DrawDisclosure.svelte` was committed as an empty stub so the test file loads; the 22 other tests, including the DrawNumber and Thompson-table ones (already satisfied by task 1, see deviation 1), passed. Assertion-level RED by semantic assessment; `gsd_run check tdd-red-evidence` not run (plan `type: execute`).
- **Task 3 RED:** 6 new tests failed (no `ag-horizon`, no `aria-busy` during the replay, `HorizonPicker.svelte` absent for the two source-reading checks, which fail with ENOENT on the missing feature). The three that describe an invariant already true (no free input, name with horizon, announcement once) passed.
- **GREEN:** both greens pass the plan verification (6 files, 171 tests) and `svelte-check` (0 errors, 0 warnings).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Ordering] `DrawNumber` and `DrawMark` created in task 1, not task 2**
- **Found during:** Task 1
- **Issue:** the plan stages Thompson's values and the eps `u` as `PosteriorNumber` until task 2. That would label a rule draw as a posterior estimate (T-05-21 spoofing) and has no component for `{u}`.
- **Fix:** the two draw components ship with task 1, and the Thompson column and sentence use them at once. Task 2 keeps `DrawDisclosure`, the banner and its tests.
- **Files modified:** `web/src/ui/DrawNumber.svelte`, `web/src/ui/DrawMark.svelte`, `web/src/ui/AgentValueTable.svelte`, `web/src/ui/AgentCard.svelte`
- **Committed in:** `4f334a5`

**2. [Rule 2 - Missing critical] `live-marks.ts` helper accepts `data-source="draw"`**
- **Found during:** Task 1
- **Issue:** the test helper that finds unmarked floats knew only posterior and truth marks, so a marked draw read as unmarked.
- **Fix:** `draw` counts as a mark (module-3 tests contain no draw, so they are unaffected).
- **Files modified:** `web/tests/live-marks.ts`
- **Committed in:** `4f334a5`

**3. [Rule 1 - Interpretation] Draw precision is 3 decimals**
- **Found during:** Task 1
- **Issue:** the eps draw `u` is compared with ε = 0,1; at 2 decimals a draw of 0,1004 would read « 0,10 au-dessus de 0,1 ».
- **Fix:** `DrawNumber` defaults to 3 decimals (callers can override).

**4. [Interpretation] « same element » for the VOI name**
- **Issue:** existing 05-02 tests require the card title `<h4>` to be exactly the agent name, so the horizon cannot sit inside that element. The horizon is in the same card (picker, rule) and, for the other occurrence of the name (the table caption), in the same `<caption>`. The test states this reading.

**Total deviations:** 4 (1 ordering, 1 missing helper support, 2 interpretations). **Impact:** none on the delivered behavior.

## Issues Encountered

- Full `npm --prefix web test`: one timeout in `tests/match-engine.test.ts` (5 s, unrelated file, machine under load); it passes alone (19 tests).
- The commit-ledger file for `commits:` could not be written into the shared git directory from this worktree; `commits` and `plan_head_before` come from the base commit given in the prompt (`git rev-list --count` over `ebb610b..8a0b0cb` = 5).
- The page overflows by 13 px at 390 px outside `#agents` (estimation section: `est-e-table`, `Flt` spans); not caused by this plan, left for 05-13's `scrollWidth` check.

## Observations for the verifier

- At 3 decimals the plug-in values of the research case read « ≈ +0,426 » for both actions while the plug-in plays check (0,42620 vs 0,42577); the decision is exact, only the display rounds (D-23 locked). The sentence « (≈ 0,426 contre ≈ 0,426) » can look odd; raising the digits for that table would need a decision.
- For a VOI decision whose bonus is estimated, `record.method` is `sampled`, so the immediate value carries the `sampled` mark even if the posterior behind it is exact (the mark never promises more precision than the decision has).

## Known Stubs

None. (`DrawDisclosure.svelte` was an empty stub in the task 2 RED commit only.)

## Threat Flags

None. No new endpoint, storage or trust boundary; the panel renders only what `agentRecords` returns after the reveal, and the horizon field is closed on `VOI_HORIZONS`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 05-11 and 05-12 can reuse `DrawNumber`-style marks and the shared cursor; 05-13 should assert `scrollWidth` at 390 px for `#agents` and cover the horizon-change flow in a browser.

## Self-Check: PASSED

- Created files present: `AgentValueTable`, `DrawNumber`, `DrawMark`, `DrawDisclosure`, `HorizonPicker`, `agents-panel.test.ts`.
- Commits `4f334a5`, `8d585b6`, `a42888f`, `b9cc4df`, `8a0b0cb` are in the branch.
- Acceptance greps of the three tasks pass; plan verification (`agents-panel agents-section agents-store posterior-number live-static i18n`, 171 tests) and `npm --prefix web run check` pass.

---
*Phase: 05-agents-comparaison-et-visites-guid-es*
*Completed: 2026-12-28*
