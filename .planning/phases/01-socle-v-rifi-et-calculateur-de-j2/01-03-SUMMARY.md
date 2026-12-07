---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 03
subsystem: python-reference
tags: [python, estimation, em, gibbs, validation, tdd]
requires: []
provides:
  - "posterior_c1 -> Optional[dict] (None for an impossible observation)"
  - "naive -> tuple[MaybeParams, MaybeParams] (None for a parameter without revealed data)"
  - "em -> EMResult(theta, phi, trace: list[EMStep], converged) with tol"
  - "observed_loglik, log_prior"
  - "ValueError validation in em and gibbs"
  - "pyproject.toml (stdlib only), .python-version"
affects: [01-04, 01-09, 01-15, 01-16]
tech-stack:
  added: []
  patterns:
    - "Library raises ValueError, scripts convert it to parser.error (exit 2, no traceback)"
    - "None is the explicit 'no data / no posterior' value, never NaN or a fallback law"
key-files:
  created: [pyproject.toml, .python-version]
  modified: [kuhn_bayes/estimate.py, tests/test_kuhn.py, scripts/gibbs_posterior.py, scripts/compare_estimators.py]
key-decisions:
  - "log_prior uses a*log p + b*log(1-p): a and b are pseudo-counts (Beta(a+1, b+1) prior, MAP), consistent with the M-step"
  - "Monotonicity is tested on log_posterior, not loglik (with a prior the loglik alone can drop)"
  - "em keeps 'parameter without data keeps its previous value' (documented), unlike naive which returns None"
metrics:
  duration: "about 25 min"
  completed: 2026-12-07
status: complete
commits: 4
plan_head_before: 3a18b22f45d323a4c1e43c831f467dba8bfa4ad3
plan_head_after: da24a192e1959892bcc3af9795c06fedb8406340
actuals:
  tokens: 4800
  tasks: 2
  commits: 4
requirements-completed: [REF-01, REF-03]
---

# Phase 1 Plan 03: Estimation reference fixes Summary

The Python estimators no longer hide impossible or missing data: `posterior_c1` and `naive` return `None`, `em` and `gibbs` raise `ValueError` on invalid input or an impossible hand, and `em` now returns an `EMResult` with a trace of the observed log-likelihood and log-posterior and a tolerance stop.

## What was done

**Task 1 (D-15)**
- `posterior_c1` returns `None` when every candidate has zero likelihood (no uniform fallback). `naive` returns `None` for a parameter with no revealed observation (phi_V is always `None` on simulated data).
- `em` validates `iterations >= 1`, `a >= 0`, `b >= 0`; `gibbs` validates `iterations >= 1`, `0 <= burn_in < iterations`, `a > 0`, `b > 0` before any draw. Both raise a `ValueError` naming the hand index and parameters for an impossible hand ("... is impossible under theta=...").
- `scripts/gibbs_posterior.py` wraps `gibbs()` in `try/except ValueError -> parser.error` (exit 2, no traceback).
- `pyproject.toml` (`requires-python = ">=3.11"`, `dependencies = []`, `[tool.setuptools] packages = ["kuhn_bayes"]`) and `.python-version` (`3.11`).

**Task 2 (D-17)**
- `observed_loglik`, `log_prior`, `EMStep`, `EMResult`; `em(..., tol=1e-9, on_iteration=None) -> EMResult`. `trace[0]` is the initial step; `tol == 0` runs exactly `iterations` iterations with `converged=False`; `tol > 0` stops when the log-posterior gain falls below `tol`.
- Docstrings corrected: a and b are pseudo-counts (Beta(a+1, b+1) prior), no longer "Beta(a, b)".
- `scripts/compare_estimators.py`: `fmt` prints `pas de donnee` for `None`, new `--tol`, final line with iteration count, convergence (`oui`/`non`) and final log-likelihood, `try/except ValueError -> parser.error`.

## TDD record

- RED (task 1): `Validation` class, 11 tests; 9 failed on the planned behavior (fallback law instead of `None`, NaN instead of `None`, missing `ValueError`, script exit 1 instead of 2). Two tests passed already (possible-hand posterior sums to 1, a regression guard, and the non-positive prior case, which Python's `random.betavariate` already rejects).
- RED (task 2): `EMTrace` class, 7 tests plus the adapted `test_em_recovers_true_parameters`; all 8 failed (`em()` had no `tol` argument and returned a tuple). The `gsd_run check tdd-red-evidence` classifier was not run: the plan is `type: execute`, not `type: tdd`, so the format-based RED gate does not apply; RED was confirmed from the unittest output.
- GREEN: commits a670ac4 and da24a19. No REFACTOR commit needed.
- Final suite: `python3 -m unittest` runs 26 tests, OK.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `fmt` in compare_estimators handled in Task 1 instead of Task 2**
- **Found during:** Task 1 (after `naive` started returning `None`, `scripts/compare_estimators.py` would crash with a format error, leaving a broken script at the task 1 commit).
- **Fix:** moved the `pas de donnee` formatting of `fmt` into the Task 1 commit; `--tol`, the summary line and the `parser.error` wrapper stay in Task 2.
- **Files modified:** `scripts/compare_estimators.py`
- **Commit:** a670ac4

**2. [Rule 3 - Blocking] Plan commit ledger not persisted**
- **Found during:** setup. Writing `gsd-plan-head-before-01-03` and the spawn-toplevel sentinel inside the shared git dir was refused by the worktree sandbox.
- **Fix:** used the base SHA from the dispatch prompt (3a18b22) directly for `plan_head_before` and `rev-list` measurements. No impact on the work.

Otherwise the plan was executed as written.

## Notes for downstream plans

- `scripts/compare_estimators.py` prints validation errors after the simulation header lines (validation happens inside `em`), still with exit 2 and no traceback.
- `em` still returns tuple-incompatible results: any caller unpacking `theta, phi = em(...)` must switch to `result.theta` / `result.phi` (only the tests and `compare_estimators` used it).
- `observed_loglik` and `log_prior` are public; plan 01-09 can build trace fixtures with `tol=0`.
- `commits: 4` counts task commits only; the SUMMARY docs commit follows `plan_head_after`.

## Known Stubs

None.

## Threat Flags

None. T-01-09 (silent wrong results) is mitigated by `None` and `ValueError` plus the `Validation` tests; T-01-SC: no package installed.

## Self-Check: PASSED

- FOUND: kuhn_bayes/estimate.py, tests/test_kuhn.py, scripts/gibbs_posterior.py, scripts/compare_estimators.py, pyproject.toml, .python-version
- FOUND commits: dc99840, a670ac4, 6ae3d05, da24a19
