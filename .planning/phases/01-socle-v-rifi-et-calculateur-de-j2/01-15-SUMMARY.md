---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 15
subsystem: docs
tags: [conventions, error-handling, D-15, D-17, documentation]
requires:
  - phase: 01-01
    provides: stdlib-only rule scoped to the Python reference (kept intact)
  - phase: 01-03
    provides: em() returns EMResult; None / ValueError conventions in estimate.py
provides:
  - D-15 convention (ValueError for invalid input, None for no data / impossible observation) in CONVENTIONS.md and its generated copy in CLAUDE.md
  - ARCHITECTURE, TESTING and CONCERNS cards aligned with the code delivered in 01-03
affects: [01-04, 01-09, 01-16]
tech-stack:
  added: []
  patterns: ["explicit failure (ValueError / None) over silent fallback (NaN, uniform posterior)"]
key-files:
  created: []
  modified:
    - .planning/codebase/CONVENTIONS.md
    - .claude/CLAUDE.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/TESTING.md
    - .planning/codebase/CONCERNS.md
key-decisions:
  - "Documented only the ValueError cases that the code actually raises; alpha outside [0, 1/3] is not validated in model.py, so it is not cited as an example"
requirements-completed: [REF-01, REF-03]
status: complete
actuals:
  tokens: 3000
  tasks: 2
  commits: 2
plan_head_before: 66050d1bba4679a63f44f1b7afaa38329f8072fc
plan_head_after: 0273c29454c52f9f97d353733a7f94585236d5a5
commits: 2
---

# Phase 1 Plan 15: Conventions D-15 / D-17 Summary

**Docs-only alignment: every convention an executor reads now prescribes ValueError for invalid input and None for "no data" / "impossible observation", and describes the traced EM, replacing the NaN and uniform-posterior rules.**

## Accomplishments
- `CONVENTIONS.md` and the `GSD:conventions` block of `.claude/CLAUDE.md` received identical replacements (Numeric Conventions, Error Handling, argparse bullet now allowing `try/except ValueError` around the library call).
- `GSD:architecture` block of `CLAUDE.md` and `ARCHITECTURE.md` describe `None` / `ValueError`, the documented EM carry-over, `EMResult` trace (D-17), and `gibbs` refusing `burn_in >= iterations`.
- `TESTING.md`: the four now-tested gaps removed; Error Testing describes `Validation` / `EMTrace`, `assertRaises` / `assertIsNone`, log-posterior monotonicity.
- `CONCERNS.md`: silent fallbacks marked "resolved in phase 1 (D-15)"; `naive` / MAP removed from the untested list, `summarize` kept.
- The plan 01-01 stdlib-only rule (`web/package.json`) is untouched.

## Task Commits
1. Task 1 (conventions at source and in CLAUDE.md): `e08376c`
2. Task 2 (architecture, testing, concerns): `0273c29`

## Deviations from Plan

**1. [Rule 1 - Accuracy] Alpha validation not cited**
- **Issue:** The plan's rule text lists "alpha outside [0, 1/3]" as a ValueError case, but `kuhn_bayes/model.py` does not validate alpha.
- **Fix:** The documented examples are only those the code raises (`iterations < 1`, `burn_in >= iterations`, non-positive Beta prior, impossible hand).
- **Files:** CONVENTIONS.md, CLAUDE.md, ARCHITECTURE.md

**2. [Verify-driven rewording]** My first wording contained the string "fall back to a uniform distribution" ("Never fall back to ..."), which the negative grep forbids; reworded to "Never substitute a uniform posterior".

## Known Stubs
None.

## Threat Flags
None. Documentation only, no package installed (T-01-SC); stale-convention greps (T-01-34) return 0 outside the plan file itself.

## Self-Check: PASSED
- Both `<automated>` commands exit 0; commits `e08376c` and `0273c29` are ancestors of HEAD; `git rev-list --count` from base = 2.
