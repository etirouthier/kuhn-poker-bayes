---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 04
subsystem: python-reference
tags: [kuhn-poker, bayes, exact-fractions, game-tree, tdd]
requires: ["01-02", "01-03"]
provides:
  - "single game tree TREE (Decision/Leaf) with outcomes, simulate_hand, hidden_probability derived from it"
  - "payoff(c1, c2, path) net gains, ante included"
  - "decision.py: bayes_table, action_values, best_response, game_value, best_response_value, exploitation"
  - "PROFILES (bluffeur, passif, trop_prudent, collant)"
  - "nash_p1 alpha validation (ValueError outside [0, 1/3])"
affects: [01-16, 01-06, 01-07]
tech-stack:
  added: []
  patterns: ["declarative game tree", "legacy-oracle tests for refactors", "None for impossible observation"]
key-files:
  created: [kuhn_bayes/decision.py, tests/test_decision.py]
  modified: [kuhn_bayes/model.py, scripts/exact_probabilities.py]
key-decisions:
  - "Impossible observation yields None (never a fallback law), D-05"
  - "Action expectation reads only J1's theta and phi; bayes_table/action_values take no J2 strategy, D-10"
status: complete
metrics:
  completed: 2026-12-07
actuals:
  tasks: 2
  commits: 4
plan_head_before: 76aca1ad90e29550fb1aef31ab8500d28bfe6806
---

# Phase 01 Plan 04: Single game tree and J2 decision oracle Summary

The Python reference now defines Kuhn poker once as a tree and derives enumeration, simulation, net payoffs, J2's exact Bayes table, per-action expected gains, best response and J1 exploitation from it, all in exact fractions.

## Tasks

| Task | Name | Commits |
| ---- | ---- | ------- |
| 1 | Single tree, net payoffs, alpha validation | 6fbde8b (RED), af96d80 (GREEN) |
| 2 | Bayes table, action values, best response, profiles | 00a8421 (RED), 7d68e18 (GREEN) |

## Verification

- `python3 -m unittest`: 49 tests OK (23 in `tests/test_decision.py`).
- `python3 -m scripts.export_fixtures --check`: fixtures up to date (outcomes unchanged by the refactor).
- `outcomes` and `simulate_hand` equal verbatim legacy copies (alpha 0, 1/6, 1/3, non-Nash J2; seeds 0, 1, 7, 3000 hands).
- Value of J2 Nash vs J1 Nash is 1/18 on the alpha grid; exploitation of Nash is 0; profile gains 1/9, 1/36, 1/9, 1/12; collant game value 11/108, best-response value 5/27.
- `scripts.exact_probabilities --alpha 0.34` exits 2 with an "alpha" message, no traceback.

## Deviations from Plan

**1. [Rule 1 - Bug] Wrong "other action" in simulate_hand.** First draft picked `node.branches[1]` as the complementary action; at the `bet2` node `first="mise"` is the second branch, so check/mise were swapped and seeds diverged from the legacy oracle. Caught by `test_simulation_matches_legacy`; fixed by selecting the branch whose action differs from `first`. Included in commit af96d80.

The plan's instruction to validate alpha in `nash_p1` is implemented (it was missing). No other deviations. No Known Stubs, no new threat surface.

## Self-Check: PASSED

Files `kuhn_bayes/decision.py`, `tests/test_decision.py`, `kuhn_bayes/model.py`, `scripts/exact_probabilities.py` exist; commits 6fbde8b, af96d80, 00a8421, 7d68e18 are on the branch.
