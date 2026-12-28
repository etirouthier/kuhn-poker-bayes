---
phase: 05-agents-comparaison-et-visites-guid-es
plan: 01
subsystem: testing
tags: [python, fractions, bayes, knowledge-gradient, regret, fixtures, stdlib]

requires:
  - phase: 04-module-3-apprentissage-en-ligne
    provides: "kuhn_bayes.posterior.exact_posterior, kuhn_bayes.decision.action_values, export_fixtures builders and fixtures.schema contract"
provides:
  - "kuhn_bayes/agents.py: moments, plugin_values (P), predictive_values (B), numerators, legal_actions, expected_greedy_value (F), knowledge_gradient (KG), regret, aggregate"
  - "web/tests/fixtures/agents.json: moments, P, B, F, KG per dataset and prior, 12 J1 of regret, 4 aggregate vectors (un_seul with null stdev and centiles)"
  - "build_agents registered in BUILDERS; 'agents.json' in fixtures.schema EXPECTED_FILES"
affects: [05-03, 05-05, 05-09, 05-10]

actuals:
  tokens: 17400
  tasks: 2
  commits: 3

tech-stack:
  added: []
  patterns:
    - "agent values computed in exact Fractions from posterior moments, floats only at JSON write time"
    - "None (JSON null) for no data / impossible observation (D-15), never a substitute"
    - "generator guard stops with SystemExit naming the dataset when B never differs from P"

key-files:
  created:
    - kuhn_bayes/agents.py
    - tests/test_agents.py
    - web/tests/fixtures/agents.json
  modified:
    - scripts/export_fixtures.py
    - tests/test_fixtures.py
    - web/tests/fixtures.schema.test.ts

key-decisions:
  - "Fixture numbers are floats (float of an exact Fraction), as the plan's interface contract says; exact values are asserted in Fractions in tests/test_agents.py"
  - "knowledge_gradient and regret return None for an impossible situation (D-15) instead of raising"
  - "KG reconstructs D' as the q-weighted mixture of the moments of the posteriors with one hypothetical revealed hand per candidate card (moments are linear in a mixture)"

patterns-established:
  - "Cross-check F against decision.best_response_value at the posterior means when no hidden check-mise-fold hand couples theta and phi"
  - "Worked examples of 05-RESEARCH frozen as exact Fraction assertions (D,check KG = 1/160 and 3/640)"

requirements-completed: [LIVE-07, LIVE-09]

coverage:
  - id: D1
    description: "Exact moments and plug-in/predictive values reproduce the worked examples (D,mise tie -1; D,check 1/2 and 5/8; V,check -1 and -3/4; V,mise -2 and -1) and B - P equals -sum (2 s_c - 1) Cov / sum (1 - theta_c) exactly"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "tests/test_agents.py#WorkedExampleTests, PredictiveVersusPluginTests"
        status: pass
    human_judgment: false
  - id: D2
    description: "F and the exact knowledge gradient: KG(D,check) at the start = {check 1/160, mise 3/640}, KG >= 0 under three priors on nash_s5_n30, KG(couche) = 0, F equals best_response_value at the means when theta and phi are independent"
    requirement: LIVE-07
    verification:
      - kind: unit
        ref: "tests/test_agents.py#KnowledgeGradientTests, ExpectedGreedyValueTests"
        status: pass
    human_judgment: false
  - id: D3
    description: "Regret against the true J1 is >= 0, 0 for every best response, exact on Fraction(float) CPDs; 12 J1 x 6 contexts in the fixture"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "tests/test_agents.py#RegretTests"
        status: pass
      - kind: unit
        ref: "tests/test_fixtures.py#test_agents_shape_and_invariants"
        status: pass
    human_judgment: false
  - id: D4
    description: "aggregate (mean, stdev, type 7 centiles 5 and 95) with None for stdev and centiles of a single value, ValueError on empty input, and the un_seul vector in the fixture"
    requirement: LIVE-09
    verification:
      - kind: unit
        ref: "tests/test_agents.py#AggregateTests"
        status: pass
    human_judgment: false
  - id: D5
    description: "agents.json regenerates identically (--check) and the fixtures.schema contract recognises it"
    verification:
      - kind: integration
        ref: "python3 -m scripts.export_fixtures --check"
        status: pass
      - kind: unit
        ref: "web/tests/fixtures.schema.test.ts (npm --prefix web test -- fixtures.schema, 43 tests)"
        status: pass
    human_judgment: false

duration: 32min
completed: 2026-12-28
status: complete
plan_head_before: dca26ce7a040ed2026ff9f864d595381b5aca9ce
plan_head_after: c9e5b5038757a55996d6f66df82ef8e94569a82c
commits: 3
---

# Phase 5 Plan 01: Python reference of the agents and agents.json Summary

**Exact-Fraction Python reference for the plug-in and predictive agents, the expected greedy value F, the knowledge gradient (reconstruction exacte) and the regret, exported as the `agents.json` golden fixture the TS engine must reproduce to 1e-12.**

## Performance

- **Duration:** about 32 min (start time not recorded precisely at launch)
- **Completed:** 2026-12-28T10:44Z
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files modified:** 6 (3 created, 3 modified)

## Accomplishments

- `kuhn_bayes/agents.py` (stdlib only, layered on `model`, `decision`, `posterior`): `moments` from the joint components, `plugin_values` through `decision.action_values` at the posterior means, `predictive_values` as the ratio of expectations E[w_c G_a]/E[w_c], `expected_greedy_value` (F), `knowledge_gradient` (KG, exact reconstruction, 2 to 5 hypothetical posteriors per context), `regret`, `aggregate`.
- Worked examples of 05-RESEARCH reproduced exactly: (D,mise) tie at -1, (D,check) check 1/2 / mise 5/8, (V,check) -1 / -3/4, (V,mise) -2 / -1, KG(D,check) = {check 1/160, mise 3/640}, KG(D,mise) = {couche 0, suit 1/160}.
- Identity B - P = -sum (2 s_c - 1) Cov(theta_c, phi_c) / sum (1 - E[theta_c]) holds as an exact Fraction equality on `nash_s5_n30` under the three priors; P = B everywhere else; the fixture exhibits |B - P| up to about 0.017 (prior flat, J2 holding V) on that dataset, and the generator stops (SystemExit naming the dataset) otherwise.
- `agents.json`: 2 datasets (`aucune_main`, `nash_s5_n30`) x 3 priors x 6 contexts (moments, F, P, B, KG), 12 regret J1, 4 aggregate vectors; `un_seul` carries `null` stdev/p05/p95.
- `python3 -m scripts.export_fixtures --check` byte-identical; `fixtures.schema` expects `agents.json` (43 vitest tests).

## Task Commits

1. **Task 1 (tracer): moments, P and B, from the reference to agents.json read by the web contract** - `1c91e4a` (feat)
   Tracer gate (end-of-phase, automated-only verify): `<verify>` re-run end-to-end, passed (47 unittest in agents+fixtures, `--check`, vitest `fixtures.schema`); expansion continued.
2. **Task 2 (TDD): F, KG, regret, aggregates**
   - RED `a92feda` (test): 11 tests error because the feature is absent.
   - GREEN `c9e5b50` (feat): all 22 tests of `tests.test_agents` pass; full suite 243 tests OK.

**Plan metadata:** committed after this file (docs: complete plan).

## TDD Gate Compliance

- RED: `tests/test_agents.py` and the shape test in `tests/test_fixtures.py`; target test `tests.test_agents.KnowledgeGradientTests.test_worked_example_at_the_start` errored with `AttributeError: module 'kuhn_bayes.agents' has no attribute 'knowledge_gradient'`; `gsd_run check tdd-red-evidence` returned `RED_EVIDENCE_OK` (`target_test_failed`, 22 tests, 11 pass, 11 fail). Semantic assessment: the target executed and failed because the planned feature does not exist yet, not because of a syntax, import or fixture fault; the 11 task-1 tests still passed.
- GREEN: minimal implementation of F, KG, regret and aggregate; tests pass.
- REFACTOR: none needed.

## Files Created/Modified

- `kuhn_bayes/agents.py` - agents' exact values, F, KG, regret, aggregate
- `tests/test_agents.py` - 22 unittest tests (worked examples, identities, KG >= 0, regret >= 0, no-leak signature checks)
- `scripts/export_fixtures.py` - `build_agents` (cached) and its helpers, registered first in `BUILDERS`
- `tests/test_fixtures.py` - `agents.json` in the builder list and `test_agents_shape_and_invariants`
- `web/tests/fixtures/agents.json` - golden fixture (schema 1, tolerance 1e-12)
- `web/tests/fixtures.schema.test.ts` - `'agents.json'` in `EXPECTED_FILES`

## Decisions Made

- Fixture numbers are `float(Fraction)` as the plan's interface contract specifies; exactness is asserted in Fractions in the Python tests (05-PATTERNS suggested `frac()` strings for some values, the plan's contract wins).
- `knowledge_gradient` and `regret` return `None` (not a dict) for an impossible situation, per D-15 and the project rule against substitutes; it cannot occur with Beta priors and the fixture's CPDs.
- KG reconstruction uses the linearity of moments: D' is the q-weighted mixture of the moments of the posteriors after one hypothetical revealed hand per candidate card.

## Deviations from Plan

### Auto-fixed Issues

None - plan executed as written, with one measured difference from the plan's estimate:

**1. [Estimate miss, not a defect] `--check` cost of the new builder**
- **Found during:** Task 2
- **Issue:** 05-RESEARCH assumption A5 expected about +4 s; `build_agents` adds about 58 s (63 exact posteriors of about 300 components for `nash_s5_n30`, KG included). `--check` now takes about 90 s, the full `unittest` about 250 s.
- **Fix:** none applied (the builder is `functools.cache`d so `tests/test_fixtures.py` pays it once). If CI time matters, drop `nash_s5_n30` to a shorter history or memoize the base posterior across the six contexts (saves about 18 %).

**Total deviations:** 0 auto-fixed. **Impact:** none on correctness.

## Issues Encountered

- The worktree guard refuses heredocs and complex shell in Bash; edits were done with the Edit tool and a scratchpad script for the RED evidence record.
- `npm --prefix web ci` was needed once in the worktree (lockfile unchanged).

## Known Stubs

None.

## Threat Flags

None. No new network, auth or file-access surface; the reference stays stdlib-only; `agent-value` functions take the posterior only and a static test checks their signatures and source for `.c1` and the true CPD (T-05-02 mitigations: Fractions end to end, `SystemExit` guard on P = B, `ValueError` on KG < 0; T-05-01: `--check` identical).

## Next Phase Readiness

- Ready for 05-03, 05-05, 05-09 and 05-10: the TS goldens read `agents.json` (`moments`, `f`, `contexts[].plugin|bayes|kg`, `regret[].rows`, `aggregate[]`, `tolerance`). Changing its shape requires editing those tests together (costly reversibility, as the plan states).
- The TS posterior marginal path computes E[theta_c phi_c] differently from the joint-component sum used here; the 1e-12 golden is the arbiter (plan note).

## Self-Check: PASSED

- Files exist: `kuhn_bayes/agents.py`, `tests/test_agents.py`, `web/tests/fixtures/agents.json`.
- Commits `1c91e4a`, `a92feda`, `c9e5b50` are ancestors of HEAD.
- Acceptance greps pass (`def predictive_values`, `def knowledge_gradient`, `"agents.json": build_agents`, `'agents.json'`, `"generator"`, `"kg"`, `"regret"`, `"un_seul"` == 1).
- `python3 -m unittest -v` (243 tests OK), `python3 -m scripts.export_fixtures --check` ("fixtures a jour"), `npm --prefix web test -- fixtures.schema` (43 passed).

---
*Phase: 05-agents-comparaison-et-visites-guid-es*
*Completed: 2026-12-28*
