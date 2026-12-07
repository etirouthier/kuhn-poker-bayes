---
last_mapped_commit: e09cbaa2ada9f668ad9f6291d42d8df7f4e0bd24
last_mapped_at: 2026-12-06
---
<!-- refreshed: 2026-12-06 -->
# Testing Patterns

**Analysis Date:** 2026-12-06

## Test Framework

**Runner:**
- `unittest` (Python standard library). No pytest, tox, or nox configuration.
- Config: none. Discovery uses the default `unittest` discovery from the repo root.

**Assertion Library:**
- `unittest.TestCase` assertion methods: `assertEqual`, `assertAlmostEqual` (with `delta=`), `assertLessEqual`, `assertGreaterEqual`.

**Run Commands:**
```bash
python3 -m unittest -v                 # Run all tests (from repo root)
python3 -m unittest tests.test_kuhn    # Run the single test module
python3 -m unittest tests.test_kuhn.Estimators.test_em_recovers_true_parameters   # One test
```
- No watch mode, coverage command, or CI workflow is configured in the repository (no `.github/` directory).

## Test File Organization

**Location:**
- Separate `tests/` directory at the repo root, not co-located with the code.
- `tests/__init__.py` exists, so tests are importable as `tests.test_kuhn`.

**Naming:**
- File: `test_<subject>.py` (currently only `tests/test_kuhn.py`).
- Test classes: PascalCase grouping by subject, e.g. `ExactProbabilities`, `EStep`, `Estimators`.
- Test methods: `test_` + snake_case describing the behavioural claim, e.g. `test_hidden_card_probability`, `test_revealed_hand_is_certain`, `test_naive_is_biased_on_king_bet`, `test_gibbs_intervals_cover_truth`.

**Structure:**
```
tests/
├── __init__.py
└── test_kuhn.py
    ├── class ExactProbabilities   # exact Fraction identities under Nash strategies
    ├── class EStep                # posterior_c1 on hand-built Hand objects
    └── class Estimators           # naive / em / gibbs on 10 000 simulated hands
```

## Test Structure

**Suite Organization:**
```python
class Estimators(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.p1 = nash_p1()
        cls.hands = simulate(10_000, cls.p1, seed=0)

    def test_em_recovers_true_parameters(self):
        theta, phi = em(self.hands, iterations=200)
        for c in CARDS:
            self.assertAlmostEqual(theta[c], float(self.p1.bet[c]), delta=0.03)
```

**Patterns:**
- Expensive fixtures (simulated data, true strategies) are built once in `setUpClass` and stored on `cls`; not in `setUp`, because the simulation is costly.
- Tests are self-contained and do not share mutable state beyond the read-only class fixtures.
- Hand-built fixtures use the `Hand` dataclass positionally: `Hand("V", "mise", "couche", None, None)` (fields: `c2, a1, a2, a3, c1`). Pass `None` for unobserved fields and for hidden `c1`.
- Inline comments in the test document the expected value derivation (`# 17/108 + 27/108 = 11/27`, `# true value is 0.5`).
- Module ends with `if __name__ == "__main__": unittest.main()`.

**Setup/teardown:**
- Setup: `setUpClass` only. No teardown is needed (no I/O, no files, no network).

## Determinism and Seeds

- Every stochastic test fixes its seed: `simulate(10_000, cls.p1, seed=0)`, `gibbs(..., seed=1)`. Keep tests deterministic; a new stochastic test must pass an explicit seed.
- The `gibbs` test runs on a slice `cls.hands[:2000]` with `iterations=600, burn_in=100` to bound run time.
- Tolerances are explicit and documented by the `delta=` argument (0.02 for the naive bias check, 0.03 for EM recovery). When changing data size or seed, re-check the tolerance rather than loosening it silently.

## Mocking

**Framework:** None. No `unittest.mock` usage.

**Patterns:**
- Not needed: the code is pure computation. Inject behaviour through parameters instead of patching. Examples: `em(..., on_iteration=callback)` and explicit `P1Strategy` / `P2Strategy` objects in `kuhn_bayes/model.py`.
- Pass a plain `dict` for `theta` / `phi` and a `Hand` for observations (see `EStep` tests).

**What to Mock:**
- Nothing in the current codebase. If a future test needs randomness control, pass a seed rather than patching `random`.

**What NOT to Mock:**
- Do not mock `kuhn_bayes.model` or `kuhn_bayes.estimate` in tests; the exact-enumeration tests are the reference for the model.

## Fixtures and Factories

**Test Data:**
```python
p1 = nash_p1()                              # Kuhn Nash equilibrium for J1 (alpha = 1/6)
hands = simulate(10_000, p1, seed=0)        # simulated observations, J2 plays NASH_P2
theta = {"V": 0.2, "D": 0.05, "R": 0.5}     # hand-picked parameter values
phi = {c: 0.5 for c in CARDS}
```
- Factories are plain functions in `kuhn_bayes/model.py`: `nash_p1(alpha)`, `simulate(n, p1, p2=NASH_P2, seed=0)`, `simulate_hand(p1, p2, rng)`.
- Constant strategies `NASH_P2` and `CARDS` are the shared reference fixtures.

**Location:**
- No separate fixtures module. Test data is built inside `tests/test_kuhn.py`.

## Coverage

**Requirements:** None enforced. No coverage tool is configured.

**View Coverage:**
```bash
python3 -m coverage run -m unittest && python3 -m coverage report -m   # requires coverage installed; not a project dependency
```

**Current gaps (not covered by any test):**
- `gibbs` with hidden-card sampling for `Hand` where `c1` is None beyond the one-hand E-step test.
- `summarize` with level other than 0.95 and with very small sample sizes (index clamping `min(n - 1, ...)`).
- `outcomes` with non-Nash `P1Strategy` / `P2Strategy` (other than `nash_p1(alpha)` default).
- `hidden_probability` for alpha values other than 1/6.
- All scripts in `scripts/` (no tests; they are exercised only manually via `python3 -m scripts.<name>`).

## Test Types

**Unit Tests:**
- Exact-arithmetic checks on enumeration (`outcomes`, `hidden_probability`) with `Fraction` equality.
- Single-hand E-step checks on `posterior_c1` with hand-built `Hand` objects.

**Integration Tests:**
- Estimator checks on simulated data (`naive`, `em`, `gibbs`) against the true parameters from `nash_p1()`. These are statistical tests: they assert that the estimator is biased in the documented way (naive) or recovers the truth within a tolerance (EM, Gibbs credible intervals).

**E2E Tests:**
- Not used. Scripts are not tested.

## Common Patterns

**Exact probability assertion:**
```python
def test_hidden_card_probability(self):
    # 17/108 (J1 mise, J2 couche) + 27/108 (check, J2 mise, J1 couche) = 11/27
    self.assertEqual(hidden_probability(nash_p1(), NASH_P2), Fraction(11, 27))
```
Use `Fraction` literals for exact identities; never compare exact results against floats.

**Float estimate assertion:**
```python
self.assertAlmostEqual(theta["R"], 1 / 7, delta=0.02)
```
Always pass `delta=` explicitly; do not rely on the default 7-decimal places for stochastic results.

**Interval coverage assertion (Bayesian):**
```python
_, lo, hi = summarize([s[0][c] for s in samples])
self.assertLessEqual(lo, float(self.p1.bet[c]))
self.assertGreaterEqual(hi, float(self.p1.bet[c]))
```
Check that the true value lies inside the 95 % credible interval from `summarize` (`kuhn_bayes/estimate.py`).

**Distribution-sum assertion:**
```python
self.assertEqual(sum(p for *_, p in outcomes(nash_p1(), NASH_P2)), 1)
```
Probabilities over all outcomes must sum to exactly 1 (exact arithmetic).

**Error Testing:**
- Error paths are tested in the `Validation` and `EMTrace` classes of `tests/test_kuhn.py`: `assertRaises(ValueError)` for invalid input and impossible hands, `assertIsNone` for "no data" (`naive`) and "impossible observation" (`posterior_c1`). When adding a degenerate-input behaviour, add a test asserting the documented `ValueError` or `None`.
- EM monotonicity is tested on the log-posterior (the quantity EM actually maximizes, also for the MAP prior), not on the raw likelihood (D-17); `EMTrace` also covers `tol`, `converged` and the `on_iteration` callback.

**Async Testing:**
- Not applicable.

## Guidance for New Tests

- Add new test modules under `tests/` named `test_<subject>.py`, with a `unittest.TestCase` subclass per subject.
- Use `Fraction` for exact identities and `assertAlmostEqual(..., delta=...)` for stochastic estimates; always fix seeds.
- Reuse `nash_p1()`, `NASH_P2`, and `simulate(..., seed=...)` rather than redefining strategies.
- Keep statistical tolerances in the test body, and document the expected value in a comment.
- Keep the suite runnable with `python3 -m unittest -v` from the repo root, with no extra dependencies.

---

*Testing analysis: 2026-12-06*
