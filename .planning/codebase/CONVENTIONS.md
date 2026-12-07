---
last_mapped_commit: e09cbaa2ada9f668ad9f6291d42d8df7f4e0bd24
last_mapped_at: 2026-12-06
---
<!-- refreshed: 2026-12-06 -->
# Coding Conventions

**Analysis Date:** 2026-12-06

## Naming Patterns

**Files:**
- Modules are lowercase snake_case nouns or verbs: `kuhn_bayes/model.py`, `kuhn_bayes/estimate.py`.
- CLI entry scripts are snake_case verb/noun phrases describing the action: `scripts/compare_estimators.py`, `scripts/exact_probabilities.py`, `scripts/gibbs_posterior.py`.
- Test file: `tests/test_kuhn.py` (single module, `test_` prefix).
- Every package directory carries an `__init__.py`: `kuhn_bayes/__init__.py` (one-line docstring), `scripts/__init__.py` and `tests/__init__.py` (empty).

**Functions:**
- snake_case, verb-first for actions: `simulate_hand`, `hidden_probability`, `posterior_c1`, `naive`, `em`, `gibbs`, `summarize`.
- Private helpers prefixed with a single underscore and kept module-local: `_is_showdown` (`kuhn_bayes/model.py`), `_ratio` (`kuhn_bayes/estimate.py`).
- Short public estimator names are intentional and match the README table: `naive`, `em`, `gibbs`.

**Variables:**
- snake_case. Domain-notation short names are the norm and are documented in docstrings: `c1`, `c2` (cards), `a1`, `a2`, `a3` (actions), `theta`, `phi`, `q`, `rng`, `hands`.
- Card values are single uppercase letters, `"V"`, `"D"`, `"R"` (Valet, Dame, Roi), defined once in `CARDS` and `RANK` in `kuhn_bayes/model.py`. Always iterate `CARDS` rather than hard-coding the tuple.
- Action strings are French lowercase literals: `"mise"`, `"check"`, `"suit"`, `"couche"`. Compare with these exact strings; there is no enum.

**Types:**
- Classes are PascalCase: `P1Strategy`, `P2Strategy`, `Hand`, `Counts`.
- Type aliases at module level: `Prob = float | Fraction` and `Params = dict[str, float]` (`kuhn_bayes/model.py`, `kuhn_bayes/estimate.py`).
- Constants are UPPER_SNAKE_CASE: `CARDS`, `RANK`, `NASH_P2`.

## Code Style

**Formatting:**
- No formatter configured (no `pyproject.toml`, `setup.cfg`, `.editorconfig`, or `.pre-commit-config.yaml` in the repo).
- Observed style: 4-space indentation, double quotes for strings, line length up to ~110 characters (longest lines in `kuhn_bayes/model.py` and `kuhn_bayes/estimate.py`). Follow the surrounding code; do not reformat unrelated lines.
- Trailing commas on multi-line call and literal arguments are common.

**Linting:**
- Python reference: no linter configured (no ruff, flake8, pylint, or mypy config); keep the Python code compatible with stdlib-only tooling. Web code is type-checked by `svelte-check` and `tsc` through `npm --prefix web run check`.

**Language:**
- Identifiers, code comments, and most docstrings are in English (`kuhn_bayes/model.py`, `kuhn_bayes/estimate.py`).
- Domain vocabulary and CLI output are in French: action literals (`"mise"`, `"couche"`), the README (`README.md`), and argparse help strings in the scripts (e.g. `"donnes"`, `"cachee"`, `"moyenne"`, `"vrai"`). Script module docstrings are in English and feed argparse `description=__doc__`.
- When adding user-facing CLI text, match the French of the neighbouring output lines.

## Import Organization

**Order (observed in every module):**
1. `from __future__ import annotations` (first statement after the module docstring, in every module and script).
2. Standard library: `import random`, `from dataclasses import dataclass`, `from fractions import Fraction`, `from typing import ...`.
3. Intra-package imports.

**Path style:**
- Library modules use relative imports internally: `from .model import CARDS, Hand` in `kuhn_bayes/estimate.py`.
- Tests and scripts use absolute package imports: `from kuhn_bayes.estimate import em, naive` (`tests/test_kuhn.py`, `scripts/compare_estimators.py`).
- Scripts are run as modules from the repo root with `python3 -m scripts.<name>`, so the package root must be the working directory.

**Path Aliases:**
- Not used.

## Type Hints

- Public functions are fully annotated with the typing module style already in use: `list[Hand]`, `dict[str, float]`, `tuple[Params, Params]`, `Optional[str]`, `Iterator[tuple[...]]`.
- `Optional[X]` is used (not `X | None`) in signatures in `kuhn_bayes/model.py` and `kuhn_bayes/estimate.py`; `X | None` is acceptable only inside code already using `from __future__ import annotations`. Keep to the existing `Optional` style for consistency.
- Dataclass fields are annotated; mappings use `Mapping[str, Prob]` for read-only parameters.
- Minimum runtime is Python 3.11 (README). `float | Fraction` is evaluated at import time in `kuhn_bayes/model.py`, so the 3.10+ union syntax is required there.

## Dataclasses and Immutability

- Value objects are `@dataclass(frozen=True)`: `P1Strategy`, `P2Strategy`, `Hand` in `kuhn_bayes/model.py`.
- Mutable accumulators use a plain `@dataclass` with `field(default_factory=...)`: `Counts` in `kuhn_bayes/estimate.py`. Never use a mutable default argument.
- Strategies carry exact `Fraction` values by default (`nash_p1`), so exact probability checks stay rational. Floats are only introduced at the estimation layer.

## Numeric Conventions

- Use `fractions.Fraction` for exact enumeration (`outcomes`, `hidden_probability`, `nash_p1`); compare with `Fraction(...)` literals in tests.
- Use `float` in estimators; compare with `assertAlmostEqual(..., delta=...)`.
- Probabilities are assembled from complementary terms (`1 - p`) rather than recomputed independently, so each outcome set sums to one. Preserve this property when adding outcomes.
- "No data" and "impossible observation" are `None`, never `float("nan")` and never a substituted value: `naive` returns `None` for a parameter with no revealed card, `posterior_c1` returns `None` when the observation has zero likelihood (`kuhn_bayes/estimate.py`). `em` keeps the previous value when a parameter has no data; this is the one documented carry-over (D-15). Do not silently substitute zero.
- Zero-denominator guard pattern: return `None` when the total likelihood is zero (`posterior_c1`); `em` and `gibbs` turn that `None` into a `ValueError` naming the impossible hand. `_ratio` keeps its `total > 0` check. Never substitute a uniform posterior: it hides a model that cannot explain the data and would freeze wrong numbers into fixtures.

## Error Handling

**Patterns:**
- No custom exception classes. Invalid inputs raise `ValueError` with a clear message (`iterations < 1`, `burn_in >= iterations`, non-positive Beta prior in `gibbs`, an impossible hand in `em` and `gibbs`); "no data" and "impossible observation" are `None` (D-15). Scripts convert a library `ValueError` into `parser.error(str(e))`.
- Assertions are not used for runtime validation.
- Scripts validate CLI input through argparse types (`type=Fraction`, `type=int`, `type=float`, `nargs=2`). Do not add manual `try/except` around argparse-validated input; `try/except ValueError` is allowed only around the call into the library.
- Random sampling in `simulate_hand` and `gibbs` takes an explicit `random.Random` (or `seed`) so behaviour is reproducible. Never use the global `random` module.

## Logging

- No logging framework. Output is `print()` in `scripts/*.py` only. Library code (`kuhn_bayes/`) does not print; progress is exposed through the optional callback `on_iteration` in `em` (`kuhn_bayes/estimate.py`). Follow this pattern: observation hooks via callbacks, not prints in the library.

## Comments and Docstrings

**When to Comment:**
- Module docstrings state the model, notation, and mathematical role (e.g. the game rules and the MAR assumption in `kuhn_bayes/model.py` and `kuhn_bayes/estimate.py`).
- Inline comments give the identity being used: `# P(C1) * P(C2 | C1) = 1/3 * 1/2` (`kuhn_bayes/model.py`), `# 17/108 (J1 mise, J2 couche) + 27/108 ...` (`tests/test_kuhn.py`).
- Comments explain why, especially for statistical choices (e.g. "Counts are recomputed from scratch each sweep, never accumulated", `gibbs` docstring).

**Docstring style:**
- Single-line docstrings for simple functions and modules; multi-line docstrings with a short summary then a blank line then prose for estimators.
- No Sphinx/Google/NumPy section headers; prose with bullet-like `-` lists is used (`kuhn_bayes/estimate.py` module docstring).
- Dataclass docstrings describe the role of the object, and field comments give the mathematical meaning (`theta_c = P(A1 = mise | C1 = c)`), see `P1Strategy` in `kuhn_bayes/model.py`.
- Use Unicode math symbols (θ, φ, ≈) in docstrings and comments as the existing files do.

## Function Design

**Size:** Functions are short (typically under 20 lines). `em` and `gibbs` are the longest. Split helpers instead of adding branches.

**Parameters:**
- Model objects are passed positionally, then keyword-only-by-convention options with defaults: `em(hands, iterations=200, a=0.0, b=0.0, init=0.5, on_iteration=None)`.
- Probability parameters are named after the Greek letter or role: `alpha`, `a`, `b`, `seed`, `burn_in`.
- Pass a `seed` (int) rather than a `Random` instance at public entry points (`simulate`, `gibbs`); `simulate_hand` takes the `Random` instance.

**Return Values:**
- Return fresh dicts keyed by card string: `Params = dict[str, float]`; return tuples for paired results: `tuple[Params, Params]` for `(theta, phi)`.
- Return generators for enumeration (`outcomes` yields tuples), never lists.

## Module Design

**Exports:**
- No `__all__` declarations. Names are imported explicitly by name from the defining module.
- `kuhn_bayes/__init__.py` does not re-export; import from submodules (`kuhn_bayes.estimate`, `kuhn_bayes.model`).

**Barrel Files:**
- Not used. Do not add re-exports to `kuhn_bayes/__init__.py` without a reason.

**Dependency direction:**
- `kuhn_bayes/estimate.py` depends on `kuhn_bayes/model.py`; `model.py` depends on nothing internal. Scripts depend on both. Keep this one-way layering.

## Script Conventions

- Every script in `scripts/` has: a module docstring (used as argparse `description=__doc__`), `from __future__ import annotations`, a `main()` function, and an `if __name__ == "__main__": main()` guard.
- Parse arguments in `main()` with `argparse.ArgumentParser(description=__doc__)`; defaults mirror the README reference values (10 000 hands, seed 0, 200 EM iterations, Beta(1, 1) prior for Gibbs).
- Print results with f-strings and fixed-width formatting (`f"{c}={params[c]:.3f}"`, `f"{p:>7s}"`).

## Things to Avoid

- Do not introduce global mutable state; pass `rng` and parameters explicitly.
- Do not use the global `random` module; always build `random.Random(seed)`.
- Do not hard-code card lists or action strings in new code; reuse `CARDS` and the existing literals.
- Do not accumulate counts across Gibbs sweeps (see `gibbs`).
- Do not add third-party dependencies to the Python reference (`kuhn_bayes/`, `scripts/`, `tests/`): it stays stdlib-only (D-19). The web simulator (`web/`) uses only the npm devDependencies pinned in `web/package.json` and approved in phase 1; a new package needs `web/scripts/audit-lockfile.mjs` and a human approval checkpoint.

---

*Convention analysis: 2026-12-06*
