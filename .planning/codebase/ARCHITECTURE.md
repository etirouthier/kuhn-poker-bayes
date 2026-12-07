---
last_mapped_commit: e09cbaa2ada9f668ad9f6291d42d8df7f4e0bd24
last_mapped_at: 2026-12-06
---
<!-- refreshed: 2026-12-06 -->
# Architecture

**Analysis Date:** 2026-12-06

## System Overview

```text
┌──────────────────────────────────────────────────────────────────────┐
│                  Entry points (CLI, `python3 -m scripts.*`)           │
├──────────────────────┬──────────────────────┬────────────────────────┤
│ `scripts/exact_      │ `scripts/compare_    │ `scripts/gibbs_        │
│  probabilities.py`   │  estimators.py`      │  posterior.py`         │
└──────────┬───────────┴──────────┬───────────┴───────────┬────────────┘
           │                      │                       │
           ▼                      ▼                       ▼
┌──────────────────────────────────────────────────────────────────────┐
│                 Learning layer `kuhn_bayes/estimate.py`               │
│   naive()  ·  em()  (MLE / MAP)  ·  gibbs()  ·  summarize()          │
│   E-step: posterior_c1()   M-step / counts: Counts, _ratio()          │
└──────────────────────────────┬───────────────────────────────────────┘
                               │ uses CARDS, Hand
                               ▼
┌──────────────────────────────────────────────────────────────────────┐
│                 Domain layer `kuhn_bayes/model.py`                    │
│   P1Strategy / P2Strategy · nash_p1() · NASH_P2 · Hand                │
│   outcomes() (exact enumeration) · hidden_probability()               │
│   simulate_hand() / simulate() (Monte Carlo sampling)                 │
└──────────────────────────────────────────────────────────────────────┘

Tests (`tests/test_kuhn.py`) exercise both layers directly.
```

## Pattern Overview

**Overall:** Single-purpose Python library (stdlib only) with a layered domain/learning split and thin command-line scripts on top. Not a service, framework, or app: there is no I/O beyond `print` in scripts, no persistence, and no configuration file.

**Key Characteristics:**
- Two library modules with a one-way dependency: `kuhn_bayes/estimate.py` imports `kuhn_bayes/model.py`; `model.py` imports nothing from the package.
- The only data contract between layers is the `Hand` dataclass (`kuhn_bayes/model.py`), an immutable record of one observed hand from J2's point of view.
- Two parallel representations of the same game: an exact enumerator (`outcomes()` in `kuhn_bayes/model.py`, `Fraction` arithmetic) and a sampler (`simulate_hand()` in `kuhn_bayes/model.py`, `random.Random`). Both encode the same game tree by hand; they are kept consistent only by convention and by the tests in `tests/test_kuhn.py`.
- Numeric type is polymorphic: strategy probabilities are typed `Prob = float | Fraction`, so the same `nash_p1()` feeds exact computation (`Fraction`) and float-based estimation.
- Randomness is always injected: every stochastic function takes a `seed` or a `random.Random` instance. No module-level RNG.
- Learning functions are pure with respect to inputs: they take `list[Hand]` and return parameter dicts (`Params = dict[str, float]`). Only `em()` offers a callback (`on_iteration`) for tracing.
- Scripts are the composition root: each script builds the true strategy, simulates data, calls one or more estimators, and prints a table.

## Layers

**Domain / game model:**
- Purpose: define the Kuhn poker game, strategies (CPDs), observed hands, exact outcome probabilities, and simulation.
- Location: `kuhn_bayes/model.py`
- Contains: constants `CARDS`, `RANK`, `NASH_P2`; dataclasses `P1Strategy`, `P2Strategy`, `Hand`; functions `nash_p1()`, `_is_showdown()`, `outcomes()`, `hidden_probability()`, `simulate_hand()`, `simulate()`.
- Depends on: standard library only (`random`, `dataclasses`, `fractions`, `typing`).
- Used by: `kuhn_bayes/estimate.py`, every script in `scripts/`, `tests/test_kuhn.py`.

**Learning / inference:**
- Purpose: estimate J1's parameters θ (bet by card) and φ (call by card) from hands in which J1's card may be hidden.
- Location: `kuhn_bayes/estimate.py`
- Contains: likelihood and E-step (`p1_likelihood()`, `candidates()`, `posterior_c1()`), sufficient statistics (`Counts`), estimators (`naive()`, `em()`, `gibbs()`), posterior summary (`summarize()`), and the private helper `_ratio()`.
- Depends on: `kuhn_bayes/model.py` (`CARDS`, `Hand`); standard library (`random`, `dataclasses`, `typing`).
- Used by: scripts in `scripts/` and `tests/test_kuhn.py`.

**Entry points / presentation:**
- Purpose: run a scenario and print results to stdout.
- Location: `scripts/exact_probabilities.py`, `scripts/compare_estimators.py`, `scripts/gibbs_posterior.py`. `scripts/__init__.py` is empty.
- Contains: `argparse` setup and `main()` for each script; `fmt()` helper in `scripts/compare_estimators.py`.
- Depends on: both library modules.
- Used by: a human at the command line (documented in `README.md`).

**Package marker:**
- `kuhn_bayes/__init__.py` contains only a module docstring. It exports nothing; callers import submodules explicitly (`from kuhn_bayes.estimate import em`).

## Data Flow

### Simulation then estimation (scripts)

1. Build the true strategy: `nash_p1(alpha)` returns a `P1Strategy` with `Fraction` values (`kuhn_bayes/model.py`).
2. Generate data: `simulate(n, p1, p2=NASH_P2, seed)` creates a `random.Random(seed)` and calls `simulate_hand()` n times, returning `list[Hand]` (`kuhn_bayes/model.py`).
3. Hidden cards are encoded as `Hand.c1 is None`. Known cards are kept only at showdown.
4. Estimate: pass the same `list[Hand]` to one of `naive()`, `em()`, or `gibbs()` (`kuhn_bayes/estimate.py`).
5. Print: the script formats the returned dicts or `summarize()` output to stdout (`scripts/*.py`).

### Expectation-Maximisation loop (`em()`)

1. Initialise θ and φ to `init` (default 0.5) for every card.
2. E-step per hand: `posterior_c1(hand, theta, phi)` returns `q_m(c)` over candidate cards (the single known card, or all cards except J2's own when hidden).
3. Accumulate fractional counts into `Counts` with `Counts.add(hand, c, q)`.
4. M-step: `theta[c] = _ratio(counts.bet[c], a, b, theta[c])`, similarly φ. With `a = b = 0` this is maximum likelihood; otherwise MAP under Beta(a, b).
5. Repeat for `iterations`, optionally calling `on_iteration(k, theta, phi)`.

### Gibbs sampling loop (`gibbs()`)

1. Initialise θ and φ by drawing from Beta(a, b).
2. Each sweep: for each hand, use the known card, or draw `C1` from `posterior_c1()` when hidden.
3. Build a fresh `Counts` from the completed data. Counts are never accumulated across sweeps (see docstring in `kuhn_bayes/estimate.py`).
4. Draw θ and φ from Beta(a + N_yes, b + N_no) per card.
5. Store `(theta, phi)` after `burn_in` sweeps; `summarize()` then computes mean and equal-tailed interval per parameter.

**State Management:**
- No mutable global state. Each estimator owns its local `theta`, `phi`, and `Counts`. `Counts` and the `Params` dicts are mutated in place within a single call only.
- The `Hand` dataclass is `frozen=True`, so hands can be shared freely across estimators (the comparison script reuses one `hands` list).

## Key Abstractions

**`Hand`:**
- Purpose: one observed hand from J2's view.
- Fields: `c2`, `a1`, `a2`, `a3`, `c1` (None when hidden). Properties `j1_faces_bet` (J1 checked then J2 bet, so φ is involved) and `hidden`.
- Location: `kuhn_bayes/model.py`
- Pattern: immutable value object; action strings (`"mise"`, `"check"`, `"suit"`, `"couche"`) are plain strings, not enums.

**`P1Strategy` / `P2Strategy`:**
- Purpose: CPD containers. `P1Strategy` holds the learnable parameters (`bet` = θ, `call` = φ). `P2Strategy` holds J2's known CPDs.
- Location: `kuhn_bayes/model.py`
- Pattern: frozen dataclasses with `Mapping[str, Prob]` fields keyed by card.

**`Counts`:**
- Purpose: sufficient statistics. `bet[c]` and `call[c]` are `[yes, no]` float lists per card, weighted by posterior mass.
- Location: `kuhn_bayes/estimate.py`
- Pattern: mutable accumulator; `add()` routes each hand to the right slot.

**Outcome tuples:**
- `outcomes()` yields `(c1, c2, a1, a2, a3, probability)`. This tuple shape is consumed by `hidden_probability()` and by `scripts/exact_probabilities.py`. Its probabilities are exact `Fraction`s when fed `nash_p1()`.

**Params:**
- `Params = dict[str, float]`, a card-keyed mapping used for θ and φ throughout `estimate.py`.

## Entry Points

**Test suite:**
- Location: `tests/test_kuhn.py`
- Triggers: `python3 -m unittest -v` from the project root.
- Responsibilities: verify exact probabilities (`11/27` hidden, `17/108` bet-then-fold), E-step formulas, and estimator accuracy (naive bias, EM recovery, Gibbs coverage).

**Exact probabilities:**
- Location: `scripts/exact_probabilities.py`
- Triggers: `python3 -m scripts.exact_probabilities [--alpha F]`
- Responsibilities: print the exact probability of each observable action sequence and the hidden-card probability.

**Naive vs EM comparison:**
- Location: `scripts/compare_estimators.py`
- Triggers: `python3 -m scripts.compare_estimators [--hands N --seed S --iterations K --prior A B]`
- Responsibilities: simulate, run `naive()` and `em()`, print an EM convergence trace.

**Gibbs posterior:**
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

**What happens:** The Kuhn action tree is written out once in `outcomes()` (exact enumeration) and again in `simulate_hand()` (sampling), both in `kuhn_bayes/model.py`.
**Why it's wrong:** A change to the rules or to the branching order must be made in both places. Divergence would not be caught by type checking; only the tests in `tests/test_kuhn.py` (`test_outcomes_sum_to_one`, `test_hidden_card_probability`) partially guard against it, and they check only the Nash case.
**Do this instead:** When changing the game, update `outcomes()` and `simulate_hand()` together, then add a test comparing the empirical frequency of `simulate()` with the exact probabilities from `outcomes()`. Keep both in `kuhn_bayes/model.py`.

### Action and card values are untyped strings

**What happens:** `Hand.a1`, `Hand.a2`, `Hand.a3`, and card keys are bare `str` values such as `"mise"`, `"suit"`, `"V"`. Typos are only caught at runtime, and `_is_showdown()` and `Counts.add()` compare literal strings.
**Why it's wrong:** A misspelled action silently falls into the `else` branch (for example `Counts.add` treats anything other than `"mise"` as a check).
**Do this instead:** Follow the existing string convention for consistency, but when adding new actions, validate them at `Hand` construction or introduce `Literal` / `Enum` types in `kuhn_bayes/model.py`.

### Estimator-specific fallbacks

**What happens:** The estimators handle missing data differently, but each convention is explicit (D-15). `naive()` returns `None` for a parameter with no revealed data. `posterior_c1()` returns `None` when the observation has zero likelihood, and `em()` and `gibbs()` turn that `None` into a `ValueError` naming the impossible hand. `em()` keeps the previous value (`theta[c]`) for a parameter with no data; this carry-over is documented in its docstring.
**Why it matters:** A silent fallback (NaN, uniform posterior) would let a fit look converged while the model cannot explain the data, and would freeze wrong numbers into fixtures.
**Do this instead:** Document the convention at the call site when adding an estimator; use `None` for "no data" or "impossible observation" and `ValueError` for invalid input. `em()` also returns an `EMResult` with a per-iteration trace (observed log-likelihood and log-posterior, `tol`, `converged`) so convergence is checked, not assumed (D-17).

## Error Handling

**Strategy:** Explicit failure over silent fallback (D-15). Division by zero is avoided explicitly: `_ratio()` returns `default` when the total is zero, and `posterior_c1()` returns `None` when the total likelihood is zero. Invalid CLI arguments are handled by `argparse`; a `ValueError` raised by the library is converted by the scripts into `parser.error(str(e))`.

**Patterns:**
- Invalid inputs raise `ValueError` (`iterations < 1`, `burn_in < 0`, non-positive Beta prior, an impossible hand in `em` and `gibbs`); "no data" and "impossible observation" return `None`. `em` keeps the previous value for a parameter with no data.
- `gibbs()` refuses `burn_in >= iterations` with `ValueError` instead of returning an empty list, so `summarize()` always receives a non-empty `samples`.

## Cross-Cutting Concerns

**Logging:** None. Output is `print` in `scripts/*.py` only; library modules are silent.
**Validation:** Minimal. The `--alpha` argument is documented as in `[0, 1/3]` but not checked in `scripts/exact_probabilities.py`. Probability inputs are not validated in `P1Strategy`.
**Authentication:** Not applicable.
**Reproducibility:** Every stochastic path takes an explicit seed (`simulate(seed=)`, `gibbs(seed=)`, script `--seed` and `--gibbs-seed`).

---

*Architecture analysis: 2026-12-06*
