---
phase: 05-agents-comparaison-et-visites-guid-es
plan: 03
subsystem: agents-engine
tags: [typescript, bayesian-posterior, greedy-agents, regret, golden-fixture]

requires:
  - phase: 05-agents-comparaison-et-visites-guid-es
    provides: "agents.json fixture and Python reference (05-01), agents constants TIE_EPS and AGENT_LANES (05-02)"
  - phase: 04-apprentissage-en-ligne
    provides: "buildExact, gibbsPosterior, valueOf, sufficientStats, drawJ1, stageOneScripts"
provides:
  - "agentPosterior and momentsOf: exact posterior under EXACT_BUDGET, Gibbs beyond, method returned, three moments per card"
  - "pluginValues and predictiveValues in legalA2 order"
  - "chooseGreedy and agentStep for the plug-in and predictive greedy agents, with the common tie rule; AgentDecision, ReasonKey, StepInput types"
  - "regretOf, oracleValue, cumulativeRegret under the true J1 CPD supplied by the caller"
affects: [05-05 explorers (epsilon, Thompson, VOI), 05-06 average over J1s, 05-07 agents store, 05-09 agents panel]

actuals:
  tokens: 9500
  tasks: 3
  commits: 4
plan_head_before: c796994d4974ebca1ea1e74390d5b1069477d099
plan_head_after: 3f35a8e171adb3d135bceca3ea2b49a2cbe34be1

tech-stack:
  added: []
  patterns:
    - "Agent engine takes observed counts, prior, seed, context and hand index only; the true CPD enters regretOf alone"
    - "Constant actions go through constantValue, so exact ties are never broken by rounding"
    - "Ties broken by one uniform common to all agents (drawRng(seed, AGENT_LANES.tie, k)), never by action order"

key-files:
  created:
    - web/src/core/agents/moments.ts
    - web/src/core/agents/values.ts
    - web/src/core/agents/step.ts
    - web/src/core/agents/regret.ts
    - web/tests/golden.agents.test.ts
    - web/tests/agents-values.test.ts
    - web/tests/agents-regret.test.ts
  modified: []

key-decisions:
  - "E[theta_c phi_c] is computed from the marginal mixture of theta_c alone (x_k = b_k minus prior b and revealed no); it equals the Python joint-component sum, arbitrated by the 1e-12 golden"
  - "A regret below 1e-12 is brought to 0 (05-RESEARCH Pitfall 6), so Nash (D, mise) gives exact 0 for both actions and no -0 or 1e-16 is ever shown"
  - "agentStep raises RangeError for eps, ts and voi: they belong to plan 05-05 and no wrong rule is answered in their place"
  - "Predictive values of constant actions come from constantValue (exact integers), not from the ratio of expectations"

requirements-completed: [LIVE-07, LIVE-09]

coverage:
  - id: D1
    description: "Agent posterior from counts, prior and seed (exact under EXACT_BUDGET, Gibbs beyond), method returned, three moments per card equal to Python at 1e-12"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "web/tests/golden.agents.test.ts#moments et valeurs de chaque contexte, pour chaque jeu et chaque prior"
        status: pass
      - kind: unit
        ref: "web/tests/agents-values.test.ts#agents : moments Gibbs (Rao-Blackwell) contre exact"
        status: pass
    human_judgment: false
  - id: D2
    description: "Plug-in (P) and predictive (B) values of each legal action equal agents.json at 1e-12; P = B except mise after check; the two concrete cases of 05-RESEARCH give check for P and mise for B"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "web/tests/golden.agents.test.ts#moments et valeurs de chaque contexte, pour chaque jeu et chaque prior"
        status: pass
      - kind: unit
        ref: "web/tests/agents-values.test.ts#agents : identites P contre B"
        status: pass
      - kind: unit
        ref: "web/tests/agents-values.test.ts#agents : deux cas concrets ou le plug-in et le predictif different (D-14)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Ties within TIE_EPS broken by a uniform common to all agents, never by action order; the decision carries tie true and reason tie"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "web/tests/agents-values.test.ts#agents : egalite commune a tous les agents"
        status: pass
    human_judgment: false
  - id: D4
    description: "Regret of a hand and cumulative regret under the true J1 CPD: >= 0, 0 for a best reply, equal to Python at 1e-12 per hand and 1e-9 cumulative, never decreasing"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "web/tests/agents-regret.test.ts#regret : proprietes"
        status: pass
      - kind: unit
        ref: "web/tests/golden.agents.test.ts#golden agents : regret et oracle au vrai J1 contre Python"
        status: pass
    human_judgment: false
  - id: D5
    description: "The engine takes no hidden card and no true CPD except in regretOf (T-05-06)"
    verification:
      - kind: unit
        ref: "web/tests/agents-regret.test.ts#ne prend aucune carte : seule la CPD fournie par l appelant entre (arite 4)"
        status: pass
      - kind: unit
        ref: "web/tests/purity.test.ts"
        status: pass
    human_judgment: true
    rationale: "The signature contract is checked by types and arity, but the absence of a leak through the callers (store, panel) is a property of plans 05-07 and 05-09 and of the static guard of 05-02"

duration: 16min
completed: 2026-12-28
status: complete
---

# Phase 5 Plan 03: TS engine of the deterministic agents Summary

**Posterior moments, plug-in and predictive greedy decisions with a common tie rule, and regret under the true J1 CPD, all equal to the Python reference at 1e-12.**

## Performance

- **Duration:** about 16 min
- **Started:** 2026-12-28T10:55:00Z (approximate)
- **Completed:** 2026-12-28T11:12:00Z
- **Tasks:** 3
- **Files modified:** 7 created, none modified

## Accomplishments

- `agentPosterior(counts, prior, seed)` builds an agent's posterior by the learner's rule (exact under `EXACT_BUDGET` states, Gibbs on lanes 0 to 3 beyond) and returns its method; `momentsOf` gives E[theta], E[phi] and E[theta phi] per card from the marginals, equal to Python at 1e-12 on the exact path.
- `pluginValues` and `predictiveValues` give P and B for each legal action in `legalA2` order, equal to `agents.json` at 1e-12 (198 comparisons asserted). The two concrete cases of 05-RESEARCH reproduce: spec seed 12 / 30 hands (D, check) and spec seed 2 / 200 hands (V, check) both give `check` for P and `mise` for B, to 5e-6.
- `chooseGreedy` and `agentStep('plugin' | 'bayes')`: equality within `TIE_EPS` decided by the common uniform `drawRng(seed, AGENT_LANES.tie, k)`; the decision carries `tie: true`, reason `tie`, and the posterior's method.
- `regretOf`, `oracleValue`, `cumulativeRegret`: regret >= 0, exact 0 for a best reply, equal to the Python regret block at 1e-12 per hand and 1e-9 over a 72-hand cumulative series.

## Task Commits

1. **Task 1 (tracer): from observed counts to the predictive greedy action, golden against agents.json** - `031c752` (feat)
2. **Task 2: regret and oracle under the true CPD** - `1247ebf` (test, RED) then `75e3d8b` (feat, GREEN)
3. **Task 3: P/B identities, common tie, Gibbs moments** - `3f35a8e` (test)

**Plan metadata:** the SUMMARY commit that follows this file.

## TDD notes

- **Task 2, RED:** `agents-regret.test.ts` and the golden regret block failed on assertions of the planned behaviour (`graine 0 (V, mise) suit: expected -1 to be greater than or equal to 0`, `expected [] to deeply equal [0, 0.5, 0.5, 0.75]`, `j1_0 (V, mise) oracle: expected 1 to be less than or equal to 1e-12`) against a stub `regret.ts` that returns constants, so the failures are the target tests on their assertions, not import or syntax errors. The formal `gsd_run check tdd-red-evidence` classifier was not run (the plan is `type: execute`, not `type: tdd`); the semantic assessment is the one above. GREEN: `75e3d8b`.
- **Task 3, unexpected green, investigated:** `agents-values.test.ts` passed on its first run because the behaviours it pins (moments, P/B values, tie rule) were written in task 1 (tracer) as the plan prescribes: the tracer ships the full path and task 3 characterizes it. Non-vacuity was checked by mutation: replacing the covariance term by `theta * phi` in `values.ts` fails 4 tests (two golden, both concrete cases, the B-P identity); changing the tie test in `step.ts` to a strict comparison fails 6 tests. Both mutations were reverted with `git checkout -- <file>`. No GREEN commit exists for task 3 because no production change was needed.

## Files Created/Modified

- `web/src/core/agents/moments.ts` - agent posterior, three moments, joint draw for the Thompson agent
- `web/src/core/agents/values.ts` - plug-in and predictive values; comment on the measured rarity of P/B disagreement
- `web/src/core/agents/step.ts` - `chooseGreedy`, `agentStep` (plug-in, predictive), `AgentDecision`, `ReasonKey`, `StepInput`
- `web/src/core/agents/regret.ts` - `regretOf`, `oracleValue`, `cumulativeRegret`
- `web/tests/golden.agents.test.ts` - moments, P, B and regret against `agents.json`
- `web/tests/agents-values.test.ts` - start examples, identities, concrete cases, tie rule, Gibbs moments
- `web/tests/agents-regret.test.ts` - regret properties

## Decisions Made

- E[theta_c phi_c] is taken from the marginal mixture of theta_c alone, as 05-RESEARCH writes it; the 1e-12 golden confirms it equals the Python joint-component sum.
- Regret and information-bonus noise below 1e-12 is set to 0, so Nash ties give exact zero regrets.
- Constant actions use `constantValue` (exact integers) in the predictive values too, so no rounding can break an exact tie.
- `agentStep` raises for `eps`, `ts` and `voi` instead of falling back to a greedy rule.

## Deviations from Plan

None - plan executed exactly as written. (`agentPosterior` for the Gibbs branch uses the default chains, as the plan specifies; the sampler for the Thompson agent's joint draw, `sampleJoint`, is also provided here as the contract requires.)

**Total deviations:** 0.
**Impact on plan:** none.

## Issues Encountered

- `tsc` flagged the golden test's fixture type after the regret block was appended (the cast lacked `regret`); fixed in the same task before its commit.
- The worktree guard refuses compound git commands, so the commit ledger files were written with plain commands.

## Known Stubs

None. `agentStep` raising for the three explorer agents is the documented hand-off to plan 05-05, not a stub that reaches a user.

## Threat Flags

None. No new endpoint, auth path, file access or schema; the engine reads counts only.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plan 05-05 can build epsilon-greedy, Thompson and VOI on `agentPosterior`, `predictiveValues`, `chooseGreedy` and the `AgentDecision` shape. Verification of the exact-to-Gibbs switch rule for agents (hypothesis in the plan) is still to be confirmed at phase verification; the full vitest suite passed at the end of this plan (92 files, 2424 tests).

## Self-Check: PASSED

- Files exist: `web/src/core/agents/{moments,values,step,regret}.ts`, `web/tests/{golden.agents,agents-values,agents-regret}.test.ts`.
- Commits present on this branch: `031c752`, `1247ebf`, `75e3d8b`, `3f35a8e`.
- Plan verification `npm --prefix web test -- golden.agents agents-values agents-regret purity` (4 files, 25 tests) and `npm --prefix web run check` (0 errors) both pass.

---
*Phase: 05-agents-comparaison-et-visites-guid-es*
*Completed: 2026-12-28*
