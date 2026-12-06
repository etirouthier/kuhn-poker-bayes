---
last_mapped_commit: e09cbaa2ada9f668ad9f6291d42d8df7f4e0bd24
last_mapped_at: 2026-12-06
---
# Technology Stack

**Analysis Date:** 2026-12-06

## Languages

**Primary:**
- Python 3.11 - all code: `kuhn_bayes/model.py`, `kuhn_bayes/estimate.py`, `kuhn_bayes/__init__.py`, `scripts/*.py`, `tests/test_kuhn.py` (version stated in `README.md`)

**Secondary:**
- Not applicable (no other languages in the tracked source)

## Runtime

**Environment:**
- CPython 3.11 (stated target in `README.md`; no `.python-version`, `.nvmrc` or `runtime.txt` present)
- Modules use `from __future__ import annotations` and built-in generics such as `dict[str, float]` (`kuhn_bayes/estimate.py`), which require Python 3.9+ at minimum.

**Package Manager:**
- None. The project has no `pyproject.toml`, `setup.py`, `setup.cfg`, `requirements*.txt` or `Pipfile`.
- Lockfile: missing (not applicable: no dependencies declared)
- Virtual environment: `.venv/` is listed in `.gitignore` but nothing in the repo creates it.

## Frameworks

**Core:**
- None. The project uses only the Python standard library:
  - `random` (`random.Random(seed)` for reproducible simulation and Gibbs sampling, `kuhn_bayes/model.py`, `kuhn_bayes/estimate.py`)
  - `fractions.Fraction` (exact probabilities, `kuhn_bayes/model.py`, `scripts/exact_probabilities.py`)
  - `dataclasses`, `typing`, `collections.defaultdict`, `argparse`

**Testing:**
- `unittest` (standard library) - test file `tests/test_kuhn.py`
- Run command: `python3 -m unittest -v` (from the project root, as in `README.md`)

**Build/Dev:**
- Not detected. No build step, linter, formatter or type checker configuration is tracked.
- Scripts are run as modules: `python3 -m scripts.exact_probabilities`, `python3 -m scripts.compare_estimators`, `python3 -m scripts.gibbs_posterior`.

## Key Dependencies

**Critical:**
- None third-party. `import` statements across the repo reference only the standard library and the local `kuhn_bayes` package.

**Infrastructure:**
- `kuhn_bayes` (local package, `kuhn_bayes/__init__.py`) - model, estimators and Gibbs sampler
- `scripts` and `tests` are local packages (each has an `__init__.py`)

## Configuration

**Environment:**
- No environment variables are read (no `os.environ` or `os.getenv` usage found in `kuhn_bayes/`, `scripts/` or `tests/`).
- No `.env` file is present in the tracked tree.
- Runtime parameters are CLI flags parsed with `argparse` in each script, for example:
  - `scripts/exact_probabilities.py`: `--alpha` (default `1/6`, exact `Fraction`)
  - `scripts/compare_estimators.py`: `--hands` (10000), `--seed` (0), `--iterations` (200), `--prior` (0 0)
  - `scripts/gibbs_posterior.py`: `--hands` (2000), `--seed` (0), `--gibbs-seed` (1), `--iterations` (3000), `--burn-in` (500), `--prior` (1 1)

**Build:**
- `.gitignore` - ignores `__pycache__/`, `*.pyc`, `.venv/`
- No build configuration files.

## Platform Requirements

**Development:**
- Python 3.11 interpreter with the standard library
- No OS-specific code detected
- No network access or external services required

**Production:**
- Not applicable. This is a local analysis and teaching project; it is run from the command line and has no deployment target.

---

*Stack analysis: 2026-12-06*
