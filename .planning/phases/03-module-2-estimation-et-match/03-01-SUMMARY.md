---
phase: 03-module-2-estimation-et-match
plan: 01
subsystem: testing
tags: [python-reference, fixtures, em, best-response, match, confidence-interval, common-random-numbers]

requires:
  - phase: 01-socle-verifie-et-calculateur-de-j2
    provides: decision.py (action_values, best_response, game_value), export_fixtures.py mechanics, estimators.json
  - phase: 02-module-1-inference-visualisee
    provides: fixture contract (fixtures.schema.test.ts), NASH_P2 cursors
provides:
  - "estimate.informative_counts and expected_counts (extraction of em's E-step, no behaviour change)"
  - "decision.prepared_strategy, PreparedStrategy, SituationDecision, SITUATIONS (corner rule, Nash fallback)"
  - "kuhn_bayes/match.py: HandScript, PlayedDeal, play_script, draw_scripts, Summary, summarize, paired_summary, Z_95"
  - "fixtures em_stop.json, best_response.json, match.json (oracles of module 2)"
affects: [03-02, 03-03, 03-04, module-2-web-engine, module-3]

actuals:
  tokens: 129000  # chars/4 over the realized diff (git diff -U0), generated fixtures included; about 21500 without them
  tasks: 3
  commits: 7
plan_head_before: 113e133a543c6617c23a2d9c19655b8ce8b5766c
plan_head_after: da5a87147ba191ce2190d7b4b20f4bab08c08517

tech-stack:
  added: []
  patterns:
    - "knife-edge guard on a stop iteration, refused with SystemExit before any fixture write"
    - "common random numbers: five numbers per deal, u_tie shared by J2's two nodes, prefix-stable scripts"
    - "corner rule (multi-affine form) for 'does the decision depend on the starting value'"

key-files:
  created:
    - kuhn_bayes/match.py
    - tests/test_match.py
    - web/tests/fixtures/em_stop.json
    - web/tests/fixtures/best_response.json
    - web/tests/fixtures/match.json
  modified:
    - kuhn_bayes/estimate.py
    - kuhn_bayes/decision.py
    - scripts/export_fixtures.py
    - tests/test_kuhn.py
    - tests/test_decision.py
    - tests/test_fixtures.py
    - web/tests/fixtures.schema.test.ts

key-decisions:
  - "em() and naive() now call expected_counts / informative_counts; same operations in the same order, so estimators.json is bit-for-bit unchanged (guarded by a regression test that replays the fixture)"
  - "A situation impossible under the estimate has actions = (), tie False, margin None, impossible True, and plays the Nash value of that slot (D-16)"
  - "depends_on_start by the corner rule over {0,1}^U, U = parameters without data that enter the situation (theta_c for c != c2; phi_c too after a check)"
  - "best_response.json cases built from a true CPD carry exact strings (exact: true), because float(1/12) is not 1/12 and would break the exact ties"
  - "play_script walks the single game tree (model.TREE, slot_probability): the game is not encoded a third time"

patterns-established:
  - "Fixture builders share EMStopRun / _prepare so em_stop, best_response and match estimate from the same four histories"
  - "RED tests import the module under test inside each test, so a missing module fails the target test and not the file load"

requirements-completed: [EST-03, EST-04, EST-07, EST-08]

coverage:
  - id: D1
    description: "informative_counts and expected_counts extracted from naive and em; em traces unchanged"
    requirement: EST-03
    verification:
      - kind: unit
        ref: "tests/test_kuhn.py#SufficientCounts"
        status: pass
      - kind: unit
        ref: "python3 -m scripts.export_fixtures --check (estimators.json, datasets.json, estep.json unchanged)"
        status: pass
    human_judgment: false
  - id: D2
    description: "em_stop.json: EM with stop at tol 1e-9 on four histories plus a capped case, no_data, informative counts, EM weights, knife-edge guard"
    requirement: EST-04
    verification:
      - kind: unit
        ref: "tests/test_fixtures.py#test_em_stop_shape_and_no_data"
        status: pass
      - kind: unit
        ref: "tests/test_fixtures.py#test_em_stop_refuses_a_knife_edge_stop"
        status: pass
      - kind: unit
        ref: "web/tests/fixtures.schema.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "prepared_strategy and best_response.json: exact best response to estimated CPDs, ties, margins, impossible situations, depends_on_start, value against five true J1"
    requirement: EST-07
    verification:
      - kind: unit
        ref: "tests/test_decision.py#PreparedStrategy"
        status: pass
      - kind: unit
        ref: "tests/test_fixtures.py#test_best_response_shape_and_coverage"
        status: pass
    human_judgment: false
  - id: D4
    description: "match.py and match.json: scripts of deals, per-deal gains of EM, naive, Nash and oracle, summaries, normal 95 percent intervals, paired gaps to Nash"
    requirement: EST-08
    verification:
      - kind: unit
        ref: "tests/test_match.py"
        status: pass
      - kind: unit
        ref: "tests/test_fixtures.py#test_match_shape_and_invariants"
        status: pass
      - kind: unit
        ref: "tests/test_fixtures.py#test_match_export_stops_when_j1_opens_differently_against_two_j2"
        status: pass
    human_judgment: false

duration: not measured (the session was interrupted for about 65 hours mid-run, so wall time is meaningless)
completed: 2026-12-14
status: complete
---

# Phase 3 Plan 01: Reference oracles for module 2 Summary

**The Python reference now defines the EM stop rule with its sufficient counts, the exact best response to an estimated CPD (with Nash fallback and a corner-rule start-value flag) and a common-random-number match with normal 95 percent intervals, and exports all three as deterministic fixtures guarded before writing.**

## Performance

- **Duration:** not measured (interrupted for about 65 hours mid-run)
- **Completed:** 2026-12-14T10:03:12Z
- **Tasks:** 3 of 3
- **Files modified:** 12 (5 created, 7 modified)

## Accomplishments

- `estimate.py`: `informative_counts` (the integer counts `naive` divides) and `expected_counts` (the E-step of `em`) extracted without changing a float. A regression test replays `estimators.json` bit for bit; `--check` confirms `estimators.json`, `datasets.json` and `estep.json` are untouched.
- `em_stop.json`: five cases (the three histories of `datasets.json`, a fourth where J2 never bets after a check, and a 20-iteration capped case with `converged = false`). Each lists hands, `stop_k`, finals with `null` for no-data parameters, the `no_data` lists, the full trace, informative counts, EM weights and (extra) the naive estimate. The exporter refuses a knife-edge stop iteration (three conditions) with a `SystemExit` before any write.
- `decision.prepared_strategy`: exact best response to a float estimate (`Fraction(x)` is lossless), probabilities 1, 0 or 1/2 on an exact tie, Nash fallback on an impossible situation (D-16), and `depends_on_start` by the corner rule. A grid sweep in the tests agrees with the corner rule on every check situation.
- `best_response.json`: 16 estimates (naive and EM of the four histories, three hand-built edge cases, five oracle estimates), each with the six situations, the prepared strategy and its exact value against five true J1. Invariants checked before writing: oracle value equals `best_response_value`, the three values coincide at Nash (1/18), every probability is in {0, 1/2, 1} outside the fallback, no strategy exceeds the oracle.
- `match.py` and `match.json`: five numbers per deal, `u_tie` shared between J2's two nodes, scripts prefix-stable. Two cases (trop_prudent and bluffeur) with 200 listed scripts, four J2 strategies, exact expectations, summaries and paired gaps to Nash. Exporter invariants: gains in -2..2, `a1` common to the four strategies, oracle equals `best_response_value`.

## Task Commits

1. **Task 1 (tracer): sufficient counts and em_stop.json** - `ab4e33c` (feat)
2. **Task 2: prepared_strategy and best_response.json**
   - RED `cdd19fb` (test), GREEN `6765087` (feat), fixture `db3d94c` (feat)
3. **Task 3: match.py and match.json**
   - RED `d007404` (test), GREEN `af6fd12` (feat), fixture `da5a871` (feat)

**Plan metadata:** committed with this SUMMARY (docs).

## TDD Gate Compliance

- Task 2 RED: `tests.test_decision.PreparedStrategy.test_estimate_equal_to_the_true_cpd_is_the_oracle` failed with `AttributeError: module 'kuhn_bayes.decision' has no attribute 'prepared_strategy'`; `gsd-tools check tdd-red-evidence` returned `RED_EVIDENCE_OK` (`target_test_failed`). Semantic assessment: the target ran and failed on the absent function, the intended reason; not a syntax, load or fixture fault.
- Task 3 RED: `tests.test_match.PlayScript.test_bet_then_call_goes_to_showdown` failed with `ModuleNotFoundError: No module named 'kuhn_bayes.match'` raised inside the test body (module imported at call time); `RED_EVIDENCE_OK`. Semantic assessment: the target ran and failed because the module under test does not exist yet, the intended reason.
- RED precedes GREEN in both tasks (`test(03-01)` then `feat(03-01)`); no REFACTOR commit was needed. The evidence records live in the self-ignoring `.gsd/tdd-evidence/03-01/` and are not committed.
- Task 1 is `type="tracer"` (not `tdd="true"`): feature and tests landed in one commit. The tracer gate ran in `end-of-phase` mode with an automated-only verify: re-ran unit tests, `--check` and the web schema test, all green, then expanded.

## Files Created/Modified

- `kuhn_bayes/estimate.py` - `informative_counts`, `expected_counts`; `naive` and `em` call them
- `kuhn_bayes/decision.py` - `SITUATIONS`, `SituationDecision`, `PreparedStrategy`, `prepared_strategy`
- `kuhn_bayes/match.py` - scripts, `play_script`, `Summary`, `summarize`, `paired_summary`, `Z_95` (depends on `model.py` only)
- `scripts/export_fixtures.py` - `build_em_stop`, `build_best_response`, `build_match`, knife-edge guard, shared `EMStopRun` and `_prepare`
- `tests/test_kuhn.py`, `tests/test_decision.py`, `tests/test_match.py`, `tests/test_fixtures.py` - tests and fixture shape and invariant tests
- `web/tests/fixtures.schema.test.ts` - three new files in `EXPECTED_FILES`
- `web/tests/fixtures/{em_stop,best_response,match}.json` - generated by the exporter, never edited by hand

## Decisions Made

See `key-decisions` in the frontmatter. The two that downstream web plans must know: an impossible situation exports `actions: []` and `margin: null` (the web must not invent a decision), and an oracle estimate in `best_response.json` is `exact: true` with fraction strings (the web must parse it with `Rational.parse`, not `Rational.of(double)`).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Margin is not dyadic in general**
- **Found during:** Task 2 (GREEN), `test_float_estimate_is_converted_exactly`
- **Issue:** The plan and RESEARCH call the margin a "fraction dyadique". A margin is `best EV - other EV`, with posteriors `product / total`, so it is an exact reduced rational but not dyadic. My first test asserted a power-of-two denominator and failed on correct code.
- **Fix:** The test now recomputes the margin exactly from `Fraction(float)` and compares. The fixture exports the reduced fraction string as planned. Web plans should compare margins as exact strings (as the plan says) and must not assume a dyadic denominator.
- **Files modified:** `tests/test_decision.py`
- **Committed in:** `6765087`

**2. [Rule 2 - Missing critical] Exact flag for estimates that are a true CPD**
- **Found during:** Task 2 (fixture design)
- **Issue:** The plan asks for "l'estimation egale a chaque vraie CPD (oracle)" in `best_response.json`. Exported as floats, 1/12 would become `Fraction(0.08333...)`, which is not 1/12 and silently breaks the exact ties the oracle case exists to show.
- **Fix:** Cases built from a true CPD carry `exact: true` and fraction strings for `theta`/`phi`; float estimates carry `exact: false` and numbers or `null`.
- **Files modified:** `scripts/export_fixtures.py`
- **Committed in:** `db3d94c`

**3. [Rule 2 - Additive] Extra `naive` field in em_stop.json cases**
- **Found during:** Task 1
- **Issue:** The fourth history (`trop_prudent_j2_jamais_mise_s3_n200`) is not in `estimators.json`, so the web would have no oracle for its naive estimate.
- **Fix:** Each `em_stop.json` case also carries `naive: {theta, phi}` (`null` = no data). All planned fields are present unchanged.
- **Files modified:** `scripts/export_fixtures.py`
- **Committed in:** `ab4e33c`

---

**Total deviations:** 3 (1 Rule 1 wording/test, 2 Rule 2 additive)
**Impact on plan:** No scope creep and no change to any planned field. Deviation 1 corrects a wrong claim in the plan text; 2 and 3 add information the web plans need.

## Issues Encountered

- The container had no `web/node_modules`; ran `npm --prefix web ci` from the approved lockfile (no package added or changed) to run the web schema test.
- The full Python suite is slow (about 90 s, 192 tests; `tests/test_fixtures.py` renders every fixture repeatedly). Not changed here; worth a cache of `render_all()` in a later cleanup.
- The session was interrupted for about 65 hours during a long test run; nothing was lost and no work was repeated.

## User Setup Required

None - no external service configuration required.

## Known Stubs

None.

## Threat Flags

None. No network endpoint, auth path or trust-boundary change; fixtures contain no `date`, `commit`, `python` or `timestamp` keys (checked by the Python and web contract tests). T-03-01, T-03-02 and T-03-03 are mitigated as planned (knife-edge guard, oracle and common-a1 invariants, forbidden-key tests). T-03-SC: no package added; `match.py` has no numpy, scipy or pandas import.

## Next Phase Readiness

Ready for the web plans of wave 2 onward: `em_stop.json` (03-02), `best_response.json` (03-03), `match.json` (03-04) are the oracles they compare against. Read the two notes in "Decisions Made" before writing the TypeScript loaders.

## Self-Check: PASSED

- Created files exist: `kuhn_bayes/match.py`, `tests/test_match.py`, `em_stop.json`, `best_response.json`, `match.json`.
- Commits found on the branch: `ab4e33c`, `cdd19fb`, `6765087`, `db3d94c`, `d007404`, `af6fd12`, `da5a871`.
- `python3 -m unittest`: 192 tests OK. `python3 -m scripts.export_fixtures --check`: `fixtures a jour`. `npm --prefix web test -- fixtures.schema`: 37 tests pass.
- Plan-level check: `git diff --stat 113e133..HEAD -- web/tests/fixtures/` lists only the three new files.
