---
last_mapped_commit: e09cbaa2ada9f668ad9f6291d42d8df7f4e0bd24
last_mapped_at: 2026-12-06
---
# Codebase Structure

**Analysis Date:** 2026-12-06

## Directory Layout

```
kuhn-poker-bayes/
├── kuhn_bayes/          # Library package: game model and estimators
│   ├── __init__.py      # Package docstring only, no exports
│   ├── model.py         # Kuhn poker game: strategies, Hand, exact enumeration, simulation
│   └── estimate.py      # Learning: naive, EM (MLE/MAP), Gibbs, posterior summary
├── scripts/             # Runnable demos, one per analysis (python3 -m scripts.<name>)
│   ├── __init__.py      # Empty
│   ├── exact_probabilities.py  # Exact fractions of each observable situation
│   ├── compare_estimators.py   # Naive vs EM, convergence trace
│   └── gibbs_posterior.py      # Gibbs posterior means and 95 % credible intervals
├── tests/               # unittest suite
│   ├── __init__.py      # Empty (makes tests a package for discovery)
│   └── test_kuhn.py     # Exact probabilities, E-step, estimator accuracy
├── README.md            # Problem statement, estimator table, run commands, reference results
├── .gitignore           # __pycache__/, *.pyc, .venv/
├── .claude/             # GSD tooling (agents, commands, gsd-core). Not project code.
└── .planning/           # GSD planning state and generated codebase maps (this directory)
    └── codebase/        # ARCHITECTURE.md, STRUCTURE.md, and other mapper outputs
```

No build file, no `pyproject.toml`, no `requirements.txt`, no lockfile: the project uses only the standard library.

## Directory Purposes

**`kuhn_bayes/`:**
- Purpose: the importable library. Everything reusable lives here; scripts contain no algorithms.
- Contains: Python modules only. Two substantive files (`model.py` about 118 lines, `estimate.py` about 147 lines) and an empty-ish package marker.
- Key files: `kuhn_bayes/model.py` (game rules and data contract), `kuhn_bayes/estimate.py` (estimators).

**`scripts/`:**
- Purpose: command-line entry points. Each file has a module docstring (used as `--help` description), an `argparse` parser, and a `main()` guarded by `if __name__ == "__main__":`.
- Contains: three analysis scripts, each 30 to 45 lines.
- Key files: `scripts/compare_estimators.py` (naive vs EM), `scripts/gibbs_posterior.py` (Bayesian posterior), `scripts/exact_probabilities.py` (exact enumeration).

**`tests/`:**
- Purpose: unit and accuracy tests.
- Contains: one test module, `tests/test_kuhn.py`, with three `TestCase` classes: `ExactProbabilities`, `EStep`, `Estimators`.
- Key files: `tests/test_kuhn.py`.

**`.planning/`:**
- Purpose: GSD workflow state. Created by GSD tooling, not part of the library.
- Generated: Yes (by GSD mapper and planning commands). Committed: depends on project policy; `.gitignore` does not exclude it.

**`.claude/`:**
- Purpose: Claude Code and GSD tooling configuration (`agents/`, `commands/`, `gsd-core/`).
- Generated: Installed by GSD. Committed: yes in this repository (commit `e09cbaa`). Excluded from project analysis.

## Key File Locations

**Entry Points:**
- `scripts/exact_probabilities.py`: exact probabilities of each situation under Nash strategies.
- `scripts/compare_estimators.py`: naive vs EM comparison and convergence trace.
- `scripts/gibbs_posterior.py`: Gibbs posterior summary.
- `tests/test_kuhn.py`: test entry point, run through `python3 -m unittest`.

**Configuration:**
- `.gitignore`: ignored paths (`__pycache__/`, `*.pyc`, `.venv/`).
- No application configuration. Runtime parameters are CLI flags on the scripts and default arguments in `kuhn_bayes/estimate.py` and `kuhn_bayes/model.py`.

**Core Logic:**
- `kuhn_bayes/model.py`: game definition, `nash_p1()`, `NASH_P2`, `Hand`, `outcomes()`, `simulate()`.
- `kuhn_bayes/estimate.py`: `posterior_c1()` (E-step), `Counts`, `em()`, `gibbs()`, `naive()`, `summarize()`.

**Testing:**
- `tests/test_kuhn.py`: all tests. There is no test configuration file, and no coverage tool is configured.

**Documentation:**
- `README.md`: the only prose documentation. Contains the modelling assumptions, the estimator table, run commands, and reference results (for example `P(carte J1 cachee) = 11/27`).

## Naming Conventions

**Files:**
- Modules are `snake_case.py`: `model.py`, `estimate.py`, `compare_estimators.py`, `exact_probabilities.py`.
- Test files are `test_<topic>.py`: `test_kuhn.py`.
- Scripts are named by the analysis they perform, using a verb-free noun or noun phrase (`gibbs_posterior.py`), except `compare_estimators.py` and `exact_probabilities.py`.

**Functions:**
- `snake_case` throughout. Private helpers are prefixed with an underscore: `_is_showdown()`, `_ratio()`.
- Estimators are named after the method: `naive()`, `em()`, `gibbs()`.

**Variables and parameters:**
- Card values are single uppercase letters in strings: `"V"`, `"D"`, `"R"` (`CARDS` in `kuhn_bayes/model.py`).
- Actions are French-derived lowercase strings: `"mise"` (bet), `"check"`, `"suit"` (call), `"couche"` (fold).
- Math symbols are spelled out in ASCII in identifiers and docstrings: `theta`, `phi`, `alpha`, `q` for posterior weights, `a` and `b` for Beta prior pseudo-counts.
- Hand fields follow the Kuhn notation: `c1`, `c2` (cards), `a1`, `a2`, `a3` (actions by turn order).

**Types:**
- Dataclasses for records (`Hand`, `P1Strategy`, `P2Strategy`, `Counts`). `frozen=True` for immutable value objects, default mutable for `Counts`.
- Type aliases: `Prob`, `Params`.

**Language:**
- Code identifiers and docstrings in `kuhn_bayes/` are English. Script and CLI help text, and the README, are in French. Keep new CLI help in French and new library docstrings in English, following existing files.

## Where to Add New Code

**New estimator (learning method):**
- Implementation: `kuhn_bayes/estimate.py`. Follow the signature pattern `(hands: list[Hand], ...) -> tuple[Params, Params]` (or a list of samples, as in `gibbs()`).
- Shared helpers: reuse `posterior_c1()`, `Counts`, `_ratio()`.
- Tests: `tests/test_kuhn.py`, in a new `TestCase` class next to `Estimators`.
- Demo: a new file in `scripts/` following the `argparse` plus `main()` template.

**New game variant or opponent strategy:**
- Implementation: `kuhn_bayes/model.py`. Add the strategy as a `P1Strategy` or `P2Strategy` instance next to `NASH_P2`. Update both `outcomes()` and `simulate_hand()` (see the anti-pattern in ARCHITECTURE.md).
- Tests: add exact-probability tests in `tests/test_kuhn.py` under `ExactProbabilities`.

**New analysis or demonstration:**
- Implementation: `scripts/<analysis_name>.py`, with a module docstring, `argparse`, and `if __name__ == "__main__": main()`.
- Run it with `python3 -m scripts.<analysis_name>` from the project root.

**New tests:**
- Add to `tests/test_kuhn.py` unless the file becomes large; in that case add `tests/test_<topic>.py`. `tests/__init__.py` already exists, so `python3 -m unittest` discovers new modules.

**Utilities:**
- Shared helpers belong in `kuhn_bayes/`. Do not add a `utils` module unless at least two modules need the helper; currently the only shared helpers are in `model.py`.

## Special Directories

**`.claude/`:**
- Purpose: GSD and Claude Code tooling (agents, commands, gsd-core scripts). Not project code.
- Generated: Yes (installed by GSD).
- Committed: Yes in this repository.

**`.planning/`:**
- Purpose: GSD planning artifacts and the codebase map.
- Generated: Yes.
- Committed: Not excluded by `.gitignore`; follow the project's GSD policy.

**`__pycache__/` (not present in the tree but created on run):**
- Purpose: Python bytecode cache.
- Generated: Yes. Committed: No (ignored by `.gitignore`).

---

*Structure analysis: 2026-12-06*
