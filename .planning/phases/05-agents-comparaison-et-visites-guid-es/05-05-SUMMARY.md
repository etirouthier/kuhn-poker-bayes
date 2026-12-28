---
phase: 05-agents-comparaison-et-visites-guid-es
plan: 05
subsystem: agents-engine
tags: [typescript, value-of-information, knowledge-gradient, epsilon-greedy, thompson, rng-lanes, golden-fixture]

requires:
  - phase: 05-agents-comparaison-et-visites-guid-es
    provides: "agents.json with F and KG (05-01), AGENT_LANES, AGENT_EPS, VOI_* constants (05-02), agentPosterior, predictiveValues, chooseGreedy, AgentDecision (05-03)"
provides:
  - "voi.ts: expectedGreedyValue (F), knowledgeGradient (exact reconstruction or reweighted draws), sampledKnowledgeGradient, KgResult"
  - "agentStep for the five agents: eps (lane 17), ts (lane 18), voi (Q = B + (H - 1) KG), one exploration definition for all three"
  - "STREAM_TAGS.avg and the agent lanes 16 to 19 documented in rng.ts (20 to 23 reserved)"
  - "AgentPosterior.draws: the source of the sampled bonus"
affects: [05-06 average over J1s (uses STREAM_TAGS.avg), 05-07 agents store, 05-09 agents panel, 05-10]

actuals:
  tokens: 11500
  tasks: 3
  commits: 5
plan_head_before: a05ba653b06c87e0f7219a40b176f8015c99f91b
plan_head_after: aa3d2e03317342e0fe5ddca152a3bf388365e9b9

tech-stack:
  added: []
  patterns:
    - "KG is computed once per hand and is independent of the horizon; H only scales the bonus"
    - "Exploration flag has one definition (action different from argmax B, none on a tie of B) shared by eps, ts and voi; the eps reason is derived from the flag, never from the draw alone"
    - "A sampled figure always carries method sampled; an exact posterior with an estimated bonus is reported as sampled for that decision"
    - "One lane per kind of draw, keyed by the hand index: tie 16, eps 17, ts 18, voi 19"

key-files:
  created:
    - web/src/core/agents/voi.ts
    - web/tests/agents-voi.test.ts
    - web/tests/agents-streams.test.ts
  modified:
    - web/src/core/agents/step.ts
    - web/src/core/agents/moments.ts
    - web/src/core/rng.ts
    - web/tests/rng.test.ts
    - web/tests/golden.agents.test.ts

key-decisions:
  - "The ASCII tag of the average stream is 'aver' (0x61766572); the plan fixed only 'four ASCII bytes distinct from the others'"
  - "KgResult.kg is Partial<Record<A2, number>> (only the legal actions of the context carry a value) instead of a Record over the four actions, so an illegal action can never read as a silent 0"
  - "The sampled level reweights the draws by the likelihood of each observable result; the mixture of the result moments is exactly the moments of D', so KG >= 0 follows from the convexity of F without any truncation beyond |x| < 1e-12 -> 0"
  - "A KG below -1e-9 raises PosteriorError('bug') instead of being rounded: only noise below 1e-12 is set to 0"
  - "A triggered epsilon draw on a tied B (no argmax B) is eps.drawn with explore false: an equality of B has no exploration move"

requirements-completed: [LIVE-07, LIVE-08]

coverage:
  - id: D1
    description: "F and the exact knowledge gradient equal agents.json at 1e-12 for every dataset, prior and context (78 comparisons: F plus 12 KG per dataset and prior); KG >= 0, KG(couche) = 0, +0 never -0"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "web/tests/golden.agents.test.ts#golden agents : F et KG contre Python a 1e-12"
        status: pass
      - kind: unit
        ref: "web/tests/agents-voi.test.ts#voi : proprietes de KG sur des historiques"
        status: pass
    human_judgment: false
  - id: D2
    description: "At the start (spec, no hand) in (D, check) KG = {check 1/160, mise 3/640} and the VOI plays mise at H = 10 and 50 and check at H = 200 (switch at H - 1 = 80); in (D, mise) the bonus breaks the tie of B toward suit"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "web/tests/agents-voi.test.ts#voi : au depart (prior spec, aucune main)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Epsilon-greedy and Thompson draw on their own lanes (17, 18) in a fixed order; frequencies of uEps < 0.1 and of exploration moves within 4 sigma on 2000 hands; the reason names the same event as the flag (eps.explore iff explore, eps.drawn for a triggered draw without exploration); one joint draw per hand for Thompson; the horizon changes none of the draws"
    requirement: LIVE-08
    verification:
      - kind: unit
        ref: "web/tests/agents-streams.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Above 60 000 states or with a Gibbs posterior the bonus is estimated by reweighting draws and the decision says sampled; on 30 non-constant contexts the sampled and exact VOI actions agree at H = 10, 50, 200 whenever the exact gap between the two Q exceeds 0.05"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "web/tests/agents-voi.test.ts#voi : bonus par repondération des tirages contre le niveau exact"
        status: pass
    human_judgment: false
  - id: D5
    description: "Lanes 16 to 19 documented and distinct from lanes 0 to 8; STREAM_TAGS.avg distinct from every other tag and from GIBBS_TAG"
    verification:
      - kind: unit
        ref: "web/tests/rng.test.ts#flux truth, deal, play et GIBBS_TAG"
        status: pass
      - kind: unit
        ref: "web/tests/agents-streams.test.ts#flux separes"
        status: pass
    human_judgment: false

duration: 12min
completed: 2026-12-28
status: complete
---

# Phase 5 Plan 05: Epsilon-greedy, Thompson and VOI agents Summary

**The three exploring agents decide main par main on their own random lanes: epsilon-greedy and Thompson from their streams, and the VOI agent from `Q = B + (H - 1) KG` with a knowledge gradient equal to the Python reference at 1e-12 (exact) or estimated by reweighted draws and marked « par tirages ».**

## Performance

- **Duration:** about 12 min
- **Started:** 2026-12-28T11:52:09Z
- **Completed:** 2026-12-28T12:04Z
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files modified:** 3 created, 5 modified

## Accomplishments

- `voi.ts`: `expectedGreedyValue` (F, from the moments), `knowledgeGradient` by exact reconstruction (2 posteriors after a bet, up to 5 after a check, from the observed counts plus one hypothetical hand, never mutated), and `sampledKnowledgeGradient` by reweighting the draws of the agent's posterior. F and KG equal `agents.json` at 1e-12 on both datasets, three priors and six contexts.
- The worked example of 05-RESEARCH reproduces: spec, no hand, (D, check): KG = {check 1/160, mise 3/640}; Q at H = 10 / 50 / 200 gives `mise`, `mise`, `check`; in (D, mise) the bonus breaks the exact tie of B and the VOI plays `suit` at every horizon, without counting it as exploration.
- `agentStep` is complete for the five agents. Epsilon-greedy reads `uEps` then `uAct` on lane 17 (always both), Thompson draws one joint (theta, phi) per hand on lane 18, VOI breaks ties with the common uniform of lane 16. The exploration flag has one definition for the three (action different from argmax B, none on a tie of B); the epsilon reason is derived from it: `eps.exploit`, `eps.explore` iff `explore`, `eps.drawn` for a triggered draw that lands on the greedy action or on a tied B.
- Measured on 2000 hands (spec, no hand, (D, check)): the frequency of `uEps < 0.1` and of exploration moves (0.05) stay within 4 sigma, and the count of `eps.explore` reasons equals the count of exploration moves.
- Sampled level: the VOI decision carries `method: 'sampled'` as soon as KG is an estimate (Gibbs posterior, or an exact posterior above 60 000 states, checked at 98 304 states with 160 hands and with 450 hands in Gibbs); an exact posterior under the threshold stays `exact`. On the 30-context test the sampled and exact actions agree on every decision with an exact Q gap above 0.05. An extra probe (not kept as a test) over 1080 such decisions (8 histories, 3 priors, 20 draw sets) found 0 inversions, with a median relative error of 0.10 on the nonzero KG values and a 90th percentile of 0.89: the estimate is rough, which is why it is always marked « par tirages ».
- `rng.ts`: `STREAM_TAGS.avg` ('aver') for the average over many J1, and the comment of `drawRng` documents lanes 16 (tie), 17, 18, 19 and the reserved 20 to 23.

## Task Commits

1. **Task 1 (tracer): VOI agent end to end at the exact level** - `c14f472` (feat). Tracer gate (end-of-phase, automated-only verify): re-run end to end (`agents-voi golden.agents purity`, `npm --prefix web run check`), passed, expansion continued.
2. **Task 2 (TDD): epsilon-greedy and Thompson on their own lanes, documented lanes** - RED `047dd50` (test), GREEN `69507d1` (feat)
3. **Task 3 (TDD): sampled VOI bonus marked « par tirages »** - RED `385d7b1` (test), GREEN `aa3d2e0` (feat)

**Plan metadata:** the SUMMARY commit that follows this file.

## TDD notes

- **Task 2, RED:** `agents-streams.test.ts` (11 tests) failed in the target tests with `RangeError: agentStep : l'agent eps n'est pas encore implemente (plan 05-05)` (and the same for `ts`), and three `rng.test.ts` tests failed on their assertions (`expected 6 to be 7`, `expected 7 to be 8`, `STREAM_TAGS.avg` undefined). The eps decisions are computed lazily inside the tests, so the file loads and each failure is the target test hitting the absent feature, not a collection or fixture fault. The formal `gsd_run check tdd-red-evidence` classifier was not run (the plan is `type: execute`); this is the semantic assessment. GREEN `69507d1`: 50 tests pass in the four related files.
- **Task 3, RED:** five tests failed on the absent feature (`sampledKnowledgeGradient is not a function`, and `knowledgeGradient : le niveau par tirages n'est pas encore implemente`); the case-building helper of the 30-context test was first fixed (it produced 22 then 28 cases) so that the RED failure is the missing function, not a fixture shortage. GREEN `aa3d2e0`: the 30-context test and the four others pass.

## Files Created/Modified

- `web/src/core/agents/voi.ts` - F, exact KG, sampled KG, level choice by posterior method and `VOI_EXACT_STATES`
- `web/src/core/agents/step.ts` - `epsStep`, `tsStep`, `voiStep`, shared `exploration`, `agentStep` for five agents
- `web/src/core/agents/moments.ts` - `AgentPosterior.draws` (exact i.i.d. draws, or the retained Gibbs draws)
- `web/src/core/rng.ts` - `STREAM_TAGS.avg`, lane documentation
- `web/tests/agents-voi.test.ts` - start examples, KG properties, sampled against exact, method marks
- `web/tests/agents-streams.test.ts` - frequencies, reason/flag equivalence, tie case, single Thompson draw, stream separation
- `web/tests/golden.agents.test.ts` - F and KG blocks against `agents.json`
- `web/tests/rng.test.ts` - tag counts updated to seven stream tags, `avg` distinctness

## Decisions Made

See `key-decisions` above. Two worth stating in prose: the sampled bonus is judged by the decision it produces (same action as the exact level when the gap is above 0.05), not by closeness of KG itself, which is noisy (relative error 0.10 median); and an equality of B is never an exploration move, so the VOI breaking the tie of (D, mise) by its bonus is shown as exploitation.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `AgentPosterior.draws` added in `moments.ts`**
- **Found during:** Task 3
- **Issue:** the sampled level needs the posterior's draws, and `AgentPosterior` (05-03) exposed only `marginal` and `sampleJoint`. Calling `sampleJoint` 4000 times would walk the exact mixture each time; rebuilding the Gibbs run would recompute what the agent already holds. `moments.ts` is not in the plan's `files_modified`.
- **Fix:** one added method, `draws(rng, n)`: `exact.sample(n, rng)` for the exact branch, the retained draws for Gibbs. No existing behaviour changed; the one test that builds a fake posterior spreads a real one.
- **Files modified:** `web/src/core/agents/moments.ts`
- **Verification:** `agents-values`, `golden.agents`, `agents-streams` unchanged and passing; `npm --prefix web run check` 0 errors.
- **Committed in:** `aa3d2e0`

**2. [Rule 1 - Consistency] `KgResult.kg` typed `Partial<Record<A2, number>>`**
- **Found during:** Task 1
- **Issue:** the plan's contract writes `Record<A2, number>`, but only two of the four actions are legal in a context; a total record would need a fabricated `0` for the illegal ones, which could read as a value.
- **Fix:** `Partial<Record<A2, number>>` with exactly the legal actions of the context present, in `legalA2` order. `step.ts` reads `kg[action] ?? 0` for the legal actions only.
- **Verification:** the golden test asserts the key sets equal those of the fixture.
- **Committed in:** `c14f472`

**3. [Rule 1 - Consistency] Existing tag-count tests of `rng.test.ts` updated**
- **Found during:** Task 2
- **Issue:** adding `avg` makes seven stream tags and eight tags with `GIBBS_TAG`; two existing assertions pinned six and seven.
- **Fix:** the counts became seven and eight, and `avg` joined the list of streams compared with `drawRng`'s first draws.
- **Committed in:** `047dd50` (RED commit, then satisfied by `69507d1`)

---

**Total deviations:** 3 auto-fixed (1 blocking, 2 consistency). **Impact on plan:** none on behaviour; one extra method on a type of 05-03.

## Issues Encountered

- The worktree guard refuses compound git commands and some multi-line shell, so the commit ledger file was written with a plain command and ad-hoc probes were written as scratch test files (deleted before committing).
- The sampled estimate of KG is noisy (median relative error 0.10, 90th percentile 0.89 on nonzero values at 4000 draws); no decision inversion was found above the 0.05 gap, but a decision with a smaller gap can differ from the exact one. The panel must keep the « par tirages » mark (T-05-11).

## Known Stubs

None.

## Threat Flags

None. No new endpoint, auth path, file access or schema; the agents read counts and the agent's own posterior only (the hidden card and the true CPD stay out of every signature, as in 05-03).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plans 05-06 (average, `STREAM_TAGS.avg`, light Gibbs engine) and 05-07 (agents store, which memoizes posteriors by counts and calls `agentStep` for the five agents) can proceed. For the store: `knowledgeGradient` is independent of the horizon, so compute it once per hand and rescale for the three horizons; its exact level costs 3 to 5 posterior builds per call near the 60 000-state threshold. Open hypothesis from the plan (an agent can alternate `exact` and `sampled` between hands near the threshold) is true by construction and left visible in `AgentDecision.method`.

## Self-Check: PASSED

- Files exist: `web/src/core/agents/voi.ts`, `web/tests/agents-voi.test.ts`, `web/tests/agents-streams.test.ts`; modified files present.
- Commits present on this branch: `c14f472`, `047dd50`, `69507d1`, `385d7b1`, `aa3d2e0`.
- Plan verification `npm --prefix web test -- agents-voi agents-streams golden.agents agents-values agents-regret rng purity` (7 files, 77 tests) and `npm --prefix web run check` (0 errors) pass.
- Full vitest suite: 89 of 95 files passed on the first run, 7 tests failed only by timeout while another executor was loading the machine (5 s page-render timeouts, a 10 000-deal timing budget, 2 long Monte-Carlo and 600-hand tests); the six files re-run alone: 4 passed, and the 2 page-render files (`agents-section`, `live-section`) passed on a third, quiet run (27 tests, 5 s). None of them imports code changed here except through the page bundle.
- Acceptance greps: `knowledgeGradient` 1, `expectedGreedyValue` 1, `AGENT_LANES.ts` 2, `avg:` 1, `eps.drawn` 4 in the streams test, `AGENT_LANES.voi` 2, `'sampled'` 4.

---
*Phase: 05-agents-comparaison-et-visites-guid-es*
*Completed: 2026-12-28*
