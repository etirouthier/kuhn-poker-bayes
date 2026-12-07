<!-- GSD:project-start source:PROJECT.md -->

## Project

**Kuhn poker bayésien : simulateur interactif**

Un simulateur interactif dans le navigateur (site statique sur GitHub Pages, bilingue
français/anglais) qui enseigne les réseaux bayésiens avec le Kuhn poker. Il sert de
brique pour une future formation à la causalité et aux modèles graphiques. Il compte trois
modules : (1) l'inférence dans un réseau connu, visualisée comme un flux de probabilités ;
(2) l'estimation hors ligne de la CPD d'un adversaire à partir de parties passées, puis un
match joué avec la stratégie préparée ; (3) l'apprentissage bayésien en ligne de la CPD
de l'adversaire, avec le dilemme exploration/exploitation.

Le code Python existant (`kuhn_bayes/`) modélise déjà le jeu, simule des donnes vues par
J2 et estime les CPD de J1 (naïf, EM, Gibbs). Il sert de base et de référence au simulateur.

**Core Value:** L'apprenant **voit** le raisonnement probabiliste à l'œuvre sur un jeu concret, de
l'inférence à l'apprentissage puis à la décision, avec des calculs exacts et justes. Une
animation fausse ou approximative sans le dire serait pire que pas d'animation.

### Constraints

- **Hébergement** : site statique sur GitHub Pages — lien partageable, aucun serveur
- **Exactitude** : chaque nombre affiché doit être juste et concorder avec la référence Python — le premier critère de décision du workspace est l'exactitude
- **Langue** : interface bilingue FR/EN ; le code et les noms du domaine Python existants restent en français (V, D, R ; mise, check, suit, couche)
- **Modèle** : J1 stationnaire dans les trois modules
- **Technologie web** : moteur TypeScript strict (Svelte + Vite), validé contre des fixtures exportées par la référence Python

<!-- GSD:project-end -->

<!-- GSD:stack-start source:codebase/STACK.md -->

## Technology Stack

## Languages

- Python 3.11 - all code: `kuhn_bayes/model.py`, `kuhn_bayes/estimate.py`, `kuhn_bayes/__init__.py`, `scripts/*.py`, `tests/test_kuhn.py` (version stated in `README.md`)
- Not applicable (no other languages in the tracked source)

## Runtime

- CPython 3.11 (stated target in `README.md`; no `.python-version`, `.nvmrc` or `runtime.txt` present)
- Modules use `from __future__ import annotations` and built-in generics such as `dict[str, float]` (`kuhn_bayes/estimate.py`), which require Python 3.9+ at minimum.
- None. The project has no `pyproject.toml`, `setup.py`, `setup.cfg`, `requirements*.txt` or `Pipfile`.
- Lockfile: missing (not applicable: no dependencies declared)
- Virtual environment: `.venv/` is listed in `.gitignore` but nothing in the repo creates it.

## Frameworks

- None. The project uses only the Python standard library:
- `unittest` (standard library) - test file `tests/test_kuhn.py`
- Run command: `python3 -m unittest -v` (from the project root, as in `README.md`)
- Not detected. No build step, linter, formatter or type checker configuration is tracked.
- Scripts are run as modules: `python3 -m scripts.exact_probabilities`, `python3 -m scripts.compare_estimators`, `python3 -m scripts.gibbs_posterior`.

## Key Dependencies

- None third-party. `import` statements across the repo reference only the standard library and the local `kuhn_bayes` package.
- `kuhn_bayes` (local package, `kuhn_bayes/__init__.py`) - model, estimators and Gibbs sampler
- `scripts` and `tests` are local packages (each has an `__init__.py`)

## Configuration

- No environment variables are read (no `os.environ` or `os.getenv` usage found in `kuhn_bayes/`, `scripts/` or `tests/`).
- No `.env` file is present in the tracked tree.
- Runtime parameters are CLI flags parsed with `argparse` in each script, for example:
- `.gitignore` - ignores `__pycache__/`, `*.pyc`, `.venv/`
- No build configuration files.

## Platform Requirements

- Python 3.11 interpreter with the standard library
- No OS-specific code detected
- No network access or external services required
- Not applicable. This is a local analysis and teaching project; it is run from the command line and has no deployment target.

<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

## Naming Patterns

- Modules are lowercase snake_case nouns or verbs: `kuhn_bayes/model.py`, `kuhn_bayes/estimate.py`.
- CLI entry scripts are snake_case verb/noun phrases describing the action: `scripts/compare_estimators.py`, `scripts/exact_probabilities.py`, `scripts/gibbs_posterior.py`.
- Test file: `tests/test_kuhn.py` (single module, `test_` prefix).
- Every package directory carries an `__init__.py`: `kuhn_bayes/__init__.py` (one-line docstring), `scripts/__init__.py` and `tests/__init__.py` (empty).
- snake_case, verb-first for actions: `simulate_hand`, `hidden_probability`, `posterior_c1`, `naive`, `em`, `gibbs`, `summarize`.
- Private helpers prefixed with a single underscore and kept module-local: `_is_showdown` (`kuhn_bayes/model.py`), `_ratio` (`kuhn_bayes/estimate.py`).
- Short public estimator names are intentional and match the README table: `naive`, `em`, `gibbs`.
- snake_case. Domain-notation short names are the norm and are documented in docstrings: `c1`, `c2` (cards), `a1`, `a2`, `a3` (actions), `theta`, `phi`, `q`, `rng`, `hands`.
- Card values are single uppercase letters, `"V"`, `"D"`, `"R"` (Valet, Dame, Roi), defined once in `CARDS` and `RANK` in `kuhn_bayes/model.py`. Always iterate `CARDS` rather than hard-coding the tuple.
- Action strings are French lowercase literals: `"mise"`, `"check"`, `"suit"`, `"couche"`. Compare with these exact strings; there is no enum.
- Classes are PascalCase: `P1Strategy`, `P2Strategy`, `Hand`, `Counts`.
- Type aliases at module level: `Prob = float | Fraction` and `Params = dict[str, float]` (`kuhn_bayes/model.py`, `kuhn_bayes/estimate.py`).
- Constants are UPPER_SNAKE_CASE: `CARDS`, `RANK`, `NASH_P2`.

## Code Style

- No formatter configured (no `pyproject.toml`, `setup.cfg`, `.editorconfig`, or `.pre-commit-config.yaml` in the repo).
- Observed style: 4-space indentation, double quotes for strings, line length up to ~110 characters (longest lines in `kuhn_bayes/model.py` and `kuhn_bayes/estimate.py`). Follow the surrounding code; do not reformat unrelated lines.
- Trailing commas on multi-line call and literal arguments are common.
- Python reference: no linter configured (no ruff, flake8, pylint, or mypy config); keep the Python code compatible with stdlib-only tooling. Web code is type-checked by `svelte-check` and `tsc` through `npm --prefix web run check`.
- Identifiers, code comments, and most docstrings are in English (`kuhn_bayes/model.py`, `kuhn_bayes/estimate.py`).
- Domain vocabulary and CLI output are in French: action literals (`"mise"`, `"couche"`), the README (`README.md`), and argparse help strings in the scripts (e.g. `"donnes"`, `"cachee"`, `"moyenne"`, `"vrai"`). Script module docstrings are in English and feed argparse `description=__doc__`.
- When adding user-facing CLI text, match the French of the neighbouring output lines.

## Import Organization

- Library modules use relative imports internally: `from .model import CARDS, Hand` in `kuhn_bayes/estimate.py`.
- Tests and scripts use absolute package imports: `from kuhn_bayes.estimate import em, naive` (`tests/test_kuhn.py`, `scripts/compare_estimators.py`).
- Scripts are run as modules from the repo root with `python3 -m scripts.<name>`, so the package root must be the working directory.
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

- No custom exception classes. Invalid inputs raise `ValueError` with a clear message (`iterations < 1`, `burn_in >= iterations`, non-positive Beta prior in `gibbs`, an impossible hand in `em` and `gibbs`); "no data" and "impossible observation" are `None` (D-15). Scripts convert a library `ValueError` into `parser.error(str(e))`.
- Assertions are not used for runtime validation.
- Scripts validate CLI input through argparse types (`type=Fraction`, `type=int`, `type=float`, `nargs=2`). Do not add manual `try/except` around argparse-validated input; `try/except ValueError` is allowed only around the call into the library.
- Random sampling in `simulate_hand` and `gibbs` takes an explicit `random.Random` (or `seed`) so behaviour is reproducible. Never use the global `random` module.

## Logging

- No logging framework. Output is `print()` in `scripts/*.py` only. Library code (`kuhn_bayes/`) does not print; progress is exposed through the optional callback `on_iteration` in `em` (`kuhn_bayes/estimate.py`). Follow this pattern: observation hooks via callbacks, not prints in the library.

## Comments and Docstrings

- Module docstrings state the model, notation, and mathematical role (e.g. the game rules and the MAR assumption in `kuhn_bayes/model.py` and `kuhn_bayes/estimate.py`).
- Inline comments give the identity being used: `# P(C1) * P(C2 | C1) = 1/3 * 1/2` (`kuhn_bayes/model.py`), `# 17/108 (J1 mise, J2 couche) + 27/108 ...` (`tests/test_kuhn.py`).
- Comments explain why, especially for statistical choices (e.g. "Counts are recomputed from scratch each sweep, never accumulated", `gibbs` docstring).
- Single-line docstrings for simple functions and modules; multi-line docstrings with a short summary then a blank line then prose for estimators.
- No Sphinx/Google/NumPy section headers; prose with bullet-like `-` lists is used (`kuhn_bayes/estimate.py` module docstring).
- Dataclass docstrings describe the role of the object, and field comments give the mathematical meaning (`theta_c = P(A1 = mise | C1 = c)`), see `P1Strategy` in `kuhn_bayes/model.py`.
- Use Unicode math symbols (θ, φ, ≈) in docstrings and comments as the existing files do.

## Function Design

- Model objects are passed positionally, then keyword-only-by-convention options with defaults: `em(hands, iterations=200, a=0.0, b=0.0, init=0.5, on_iteration=None)`.
- Probability parameters are named after the Greek letter or role: `alpha`, `a`, `b`, `seed`, `burn_in`.
- Pass a `seed` (int) rather than a `Random` instance at public entry points (`simulate`, `gibbs`); `simulate_hand` takes the `Random` instance.
- Return fresh dicts keyed by card string: `Params = dict[str, float]`; return tuples for paired results: `tuple[Params, Params]` for `(theta, phi)`.
- Return generators for enumeration (`outcomes` yields tuples), never lists.

## Module Design

- No `__all__` declarations. Names are imported explicitly by name from the defining module.
- `kuhn_bayes/__init__.py` does not re-export; import from submodules (`kuhn_bayes.estimate`, `kuhn_bayes.model`).
- Not used. Do not add re-exports to `kuhn_bayes/__init__.py` without a reason.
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

<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

## System Overview

```text

```

## Pattern Overview

- Two library modules with a one-way dependency: `kuhn_bayes/estimate.py` imports `kuhn_bayes/model.py`; `model.py` imports nothing from the package.
- The only data contract between layers is the `Hand` dataclass (`kuhn_bayes/model.py`), an immutable record of one observed hand from J2's point of view.
- Two parallel representations of the same game: an exact enumerator (`outcomes()` in `kuhn_bayes/model.py`, `Fraction` arithmetic) and a sampler (`simulate_hand()` in `kuhn_bayes/model.py`, `random.Random`). Both encode the same game tree by hand; they are kept consistent only by convention and by the tests in `tests/test_kuhn.py`.
- Numeric type is polymorphic: strategy probabilities are typed `Prob = float | Fraction`, so the same `nash_p1()` feeds exact computation (`Fraction`) and float-based estimation.
- Randomness is always injected: every stochastic function takes a `seed` or a `random.Random` instance. No module-level RNG.
- Learning functions are pure with respect to inputs: they take `list[Hand]` and return parameter dicts (`Params = dict[str, float]`). Only `em()` offers a callback (`on_iteration`) for tracing.
- Scripts are the composition root: each script builds the true strategy, simulates data, calls one or more estimators, and prints a table.

## Layers

- Purpose: define the Kuhn poker game, strategies (CPDs), observed hands, exact outcome probabilities, and simulation.
- Location: `kuhn_bayes/model.py`
- Contains: constants `CARDS`, `RANK`, `NASH_P2`; dataclasses `P1Strategy`, `P2Strategy`, `Hand`; functions `nash_p1()`, `_is_showdown()`, `outcomes()`, `hidden_probability()`, `simulate_hand()`, `simulate()`.
- Depends on: standard library only (`random`, `dataclasses`, `fractions`, `typing`).
- Used by: `kuhn_bayes/estimate.py`, every script in `scripts/`, `tests/test_kuhn.py`.
- Purpose: estimate J1's parameters θ (bet by card) and φ (call by card) from hands in which J1's card may be hidden.
- Location: `kuhn_bayes/estimate.py`
- Contains: likelihood and E-step (`p1_likelihood()`, `candidates()`, `posterior_c1()`), sufficient statistics (`Counts`), estimators (`naive()`, `em()`, `gibbs()`), posterior summary (`summarize()`), and the private helper `_ratio()`.
- Depends on: `kuhn_bayes/model.py` (`CARDS`, `Hand`); standard library (`random`, `dataclasses`, `typing`).
- Used by: scripts in `scripts/` and `tests/test_kuhn.py`.
- Purpose: run a scenario and print results to stdout.
- Location: `scripts/exact_probabilities.py`, `scripts/compare_estimators.py`, `scripts/gibbs_posterior.py`. `scripts/__init__.py` is empty.
- Contains: `argparse` setup and `main()` for each script; `fmt()` helper in `scripts/compare_estimators.py`.
- Depends on: both library modules.
- Used by: a human at the command line (documented in `README.md`).
- `kuhn_bayes/__init__.py` contains only a module docstring. It exports nothing; callers import submodules explicitly (`from kuhn_bayes.estimate import em`).

## Data Flow

### Simulation then estimation (scripts)

### Expectation-Maximisation loop (`em()`)

### Gibbs sampling loop (`gibbs()`)

- No mutable global state. Each estimator owns its local `theta`, `phi`, and `Counts`. `Counts` and the `Params` dicts are mutated in place within a single call only.
- The `Hand` dataclass is `frozen=True`, so hands can be shared freely across estimators (the comparison script reuses one `hands` list).

## Key Abstractions

- Purpose: one observed hand from J2's view.
- Fields: `c2`, `a1`, `a2`, `a3`, `c1` (None when hidden). Properties `j1_faces_bet` (J1 checked then J2 bet, so φ is involved) and `hidden`.
- Location: `kuhn_bayes/model.py`
- Pattern: immutable value object; action strings (`"mise"`, `"check"`, `"suit"`, `"couche"`) are plain strings, not enums.
- Purpose: CPD containers. `P1Strategy` holds the learnable parameters (`bet` = θ, `call` = φ). `P2Strategy` holds J2's known CPDs.
- Location: `kuhn_bayes/model.py`
- Pattern: frozen dataclasses with `Mapping[str, Prob]` fields keyed by card.
- Purpose: sufficient statistics. `bet[c]` and `call[c]` are `[yes, no]` float lists per card, weighted by posterior mass.
- Location: `kuhn_bayes/estimate.py`
- Pattern: mutable accumulator; `add()` routes each hand to the right slot.
- `outcomes()` yields `(c1, c2, a1, a2, a3, probability)`. This tuple shape is consumed by `hidden_probability()` and by `scripts/exact_probabilities.py`. Its probabilities are exact `Fraction`s when fed `nash_p1()`.
- `Params = dict[str, float]`, a card-keyed mapping used for θ and φ throughout `estimate.py`.

## Entry Points

- Location: `tests/test_kuhn.py`
- Triggers: `python3 -m unittest -v` from the project root.
- Responsibilities: verify exact probabilities (`11/27` hidden, `17/108` bet-then-fold), E-step formulas, and estimator accuracy (naive bias, EM recovery, Gibbs coverage).
- Location: `scripts/exact_probabilities.py`
- Triggers: `python3 -m scripts.exact_probabilities [--alpha F]`
- Responsibilities: print the exact probability of each observable action sequence and the hidden-card probability.
- Location: `scripts/compare_estimators.py`
- Triggers: `python3 -m scripts.compare_estimators [--hands N --seed S --iterations K --prior A B]`
- Responsibilities: simulate, run `naive()` and `em()`, print an EM convergence trace.
- Location: `scripts/gibbs_posterior.py`
- Triggers: `python3 -m scripts.gibbs_posterior [--hands N --iterations K --burn-in B --prior A B]`
- Responsibilities: simulate, run `gibbs()`, print posterior means and 95 % credible intervals.

## Architectural Constraints

- **Threading:** single-threaded, synchronous. No concurrency primitives are used.
- **Global state:** none. No module-level mutable state; `NASH_P2` is an immutable module constant in `kuhn_bayes/model.py`.
- **Circular imports:** none. `estimate` → `model` is the only intra-package import.
- **Python version:** code relies on `float | Fraction` evaluated at import time (`kuhn_bayes/model.py`), so Python 3.10+ is required; the README states 3.11.
- **Package execution:** scripts must be run as modules from the project root (`python3 -m scripts.<name>`) so that `kuhn_bayes` resolves. There is no `pyproject.toml` or installable package.
- **Game fixed at 3 cards and 2 players:** `CARDS`, `RANK`, the deal probability `1/6`, and the action tree in `outcomes()` and `simulate_hand()` are hard-coded for Kuhn poker. `RANK` is defined but not used by any function.
- **Fixed opponent:** J2 is always `NASH_P2` in the scripts; `simulate()` accepts another `P2Strategy`, but no script exposes it.

## Anti-Patterns

### Game tree encoded twice

### Action and card values are untyped strings

### Estimator-specific fallbacks

## Error Handling

- Invalid inputs raise `ValueError`; "no data" and "impossible observation" return `None` (D-15). `em` keeps the previous value for a parameter with no data.
- `gibbs()` refuses `burn_in >= iterations` with `ValueError`.

## Cross-Cutting Concerns

<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-fast` for a trivial task inline, with no subagents and no PLAN.md
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
