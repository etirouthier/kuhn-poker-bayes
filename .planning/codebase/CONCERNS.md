---
last_mapped_commit: e09cbaa2ada9f668ad9f6291d42d8df7f4e0bd24
last_mapped_at: 2026-12-06
---
# Codebase Concerns

**Analysis Date:** 2026-12-06

## Scope and Overall Health

The project is small: about 430 lines of Python across `kuhn_bayes/` (model and estimators), `scripts/` (CLI entry points) and `tests/` (8 unit tests, all passing in about 7 s). It has no third-party dependencies, no network access, no secrets and no persistence. Most concerns below are input validation, numerical edge cases, performance of pure-Python loops, and gaps in test coverage. There is no real-data ingestion path yet, so the main risks are about correctness of the statistics, not security.

## Tech Debt

**Hard-coded J2 strategy and card-deal constant:**
- Issue: J2's CPDs are fixed to the Nash values in `NASH_P2` and the deal probability is hard-coded as `deal = Fraction(1, 6)` with an inline comment, instead of being derived from `CARDS`.
- Files: `kuhn_bayes/model.py` (`NASH_P2` lines 50-53, `outcomes` line 86)
- Impact: Any change to the card set (e.g., a 4-card variant) or to J2's strategy silently produces wrong probabilities. `exact_probabilities.py` always uses `NASH_P2`, and there is no CLI option to change it.
- Fix approach: Compute the deal probability as `Fraction(1, len(CARDS)) * Fraction(1, len(CARDS) - 1)`, and accept `p2` as a parameter in `scripts/exact_probabilities.py` and `scripts/compare_estimators.py`.

**Estimator and simulator share one data model without validation:**
- Issue: `Hand` is a plain frozen dataclass (`kuhn_bayes/model.py` lines 56-73). Nothing checks invariants such as "`a3` is set only when `a1 == 'check'` and `a2 == 'mise'`", "`c1` is None exactly when the hand was folded", or "`c1 != c2`".
- Files: `kuhn_bayes/model.py`, `kuhn_bayes/estimate.py`
- Impact: Once real hand histories are loaded, malformed rows will flow into `p1_likelihood` and `Counts.add` and produce wrong counts without an error. `Counts.add` in particular indexes `[0 if ... else 1]` and treats any non-`"mise"` value as "check".
- Fix approach: Add a `__post_init__` check on `Hand`, or a parser that raises `ValueError` on inconsistent rows, before any estimator is called.

**Silent fallbacks that hide model problems:**
- Issue: `posterior_c1` returns a uniform posterior when the observation has zero probability under the current parameters (`kuhn_bayes/estimate.py` lines 43-44). `_ratio` keeps the previous value when a parameter has no data (line 63, with `default=theta[c]` in `em`). `naive` returns `nan` for a card never revealed.
- Files: `kuhn_bayes/estimate.py` lines 43-44, 61-63, 99-100, 74-75
- Impact: With `a = b = 0`, an EM run can drive some `theta[c]` to exactly 0 or 1. A later hand that is impossible under those values then gets a uniform posterior instead of an error, and the fit can look converged while it is not. `nan` values flow into the output tables (`phi_V = nan` for `naive`, as shown in the README) and into any downstream averaging.
- Fix approach: Count and report zero-likelihood hands (warn or raise), and make the no-data behaviour explicit in the return value, for example by returning `None` instead of carrying forward an old value.
- Status: resolved in phase 1 (D-15) — None for no data / impossible observation, ValueError in em and gibbs.

**No convergence criterion for EM:**
- Issue: `em` runs a fixed `iterations=200` loop (`kuhn_bayes/estimate.py` lines 79-103). The observed-data log-likelihood is never computed, so convergence cannot be checked. `scripts/compare_estimators.py` prints a hard-coded set of iterations (`shown = {1, 2, 3, 6, 21, ...}`) as a proxy.
- Files: `kuhn_bayes/estimate.py`, `scripts/compare_estimators.py` line 33
- Impact: The number of iterations is a guess. Too few leaves the estimate unconverged; too many wastes time.
- Fix approach: Add a log-likelihood per iteration and a `tol` argument that stops when the change is below it. Return the trace.

**Unpinned Python version and no packaging metadata:**
- Issue: The README says Python 3.11, but the code relies on `float | Fraction` evaluated at import time (`kuhn_bayes/model.py` line 23), which needs Python 3.10+. There is no `pyproject.toml`, `requirements` file or `.python-version`, and `kuhn_bayes/__init__.py` only has a docstring.
- Files: `kuhn_bayes/model.py` line 23, `README.md`
- Impact: Running on 3.8 or 3.9 fails with a `TypeError` at import time, with no clear message.
- Fix approach: Add a `.python-version` (3.11) and a minimal `pyproject.toml` declaring `requires-python`.

## Known Bugs

**Gibbs script crashes when burn-in is not below the iteration count:**
- Symptoms: `python3 -m scripts.gibbs_posterior --iterations 100 --burn-in 200` exits with `IndexError` from `summarize` (`kuhn_bayes/estimate.py` line 145), because `gibbs` returns an empty sample list.
- Files: `scripts/gibbs_posterior.py` (no check on arguments), `kuhn_bayes/estimate.py` (`gibbs` lines 125-137, `summarize` lines 141-147)
- Trigger: `burn_in >= iterations` on the command line. The test `tests/test_kuhn.py` uses `iterations=600, burn_in=100`, so the bad path is untested.
- Workaround: Pass `--burn-in` smaller than `--iterations`.

**Gibbs script crashes with a zero prior:**
- Symptoms: `python3 -m scripts.gibbs_posterior --prior 0 0` fails with `ValueError: gammavariate: alpha and beta must be > 0.0` from `rng.betavariate` in `gibbs` (`kuhn_bayes/estimate.py` lines 122-123). The `--prior` help text does not mention the restriction.
- Files: `scripts/gibbs_posterior.py` line 92, `kuhn_bayes/estimate.py` lines 122-123
- Trigger: Any prior with `a <= 0` or `b <= 0`.
- Workaround: Use a strictly positive prior such as `--prior 1 1` (the default). Note that `em` accepts `a = b = 0` (maximum likelihood), so the two estimators accept different priors.

**`exact_probabilities` accepts an out-of-range alpha and prints nonsense:**
- Symptoms: `python3 -m scripts.exact_probabilities --alpha 0.5` runs without error and prints probabilities. Under this alpha, `bet["R"] = 3 * alpha = 1.5`, which is not a probability. The output (for example `P(check -> mise -> couche) = 13/108`, and a total that still sums to 1) looks valid.
- Files: `kuhn_bayes/model.py` `nash_p1` (lines 42-47, no check; the docstring says alpha is in `[0, 1/3]`), `scripts/exact_probabilities.py` line 57
- Trigger: Any `--alpha` outside `[0, 1/3]`.
- Fix approach: Validate in `nash_p1` (raise `ValueError`) and show the range in the argparse help.

**Gibbs 95% interval for phi_R excludes the true value in the reference run:**
- Symptoms: The README reference output reports `phi_R 1.000 0.887 [0.718 ; 0.994]`. The true value 1.0 lies outside the reported 95% credible interval. This may be a real coverage miss, a sampler mixing problem for the rare situation, or the boundary effect of a Beta prior near 1.
- Files: `scripts/gibbs_posterior.py`, `kuhn_bayes/estimate.py` `gibbs`
- Trigger: `python3 -m scripts.gibbs_posterior` with default arguments.
- Workaround: None yet. Check with more hands, more iterations, or several Gibbs seeds before trusting the interval for `phi_R`. Note that the test only checks `theta_V` and `theta_R`, so `phi_*` coverage is never tested.

## Security Considerations

**Not applicable in practice, with one note:**
- Risk: The project reads no external input other than CLI arguments, makes no network calls, and stores no credentials. No `.env` or secret files were found in the repository.
- Files: none sensitive
- Current mitigation: Not needed at the current scope.
- Recommendations: When real hand-history files are added, parse them as data (no `eval`, `pickle` or dynamic code loading) and validate them as described under Tech Debt. The `random` module is not cryptographically secure, which is fine for simulation but should not be used for any security-sensitive sampling.

## Performance Bottlenecks

**Gibbs sampler rebuilds per-hand work on every sweep:**
- Problem: Every sweep loops over all hands in pure Python, calls `posterior_c1` (which builds dicts) for every hidden hand, and rebuilds `Counts` from scratch. The default `--hands 2000` and `--iterations 3000` take about 12 s here.
- Files: `kuhn_bayes/estimate.py` `gibbs` (lines 125-137), `posterior_c1` (lines 38-45)
- Cause: Each hand is processed individually, although a hand is fully described by a small number of types. `Hand` is a hashable frozen dataclass, so the hands can be grouped.
- Improvement path: Group identical hands with `collections.Counter` and sample hidden cards per group with a multinomial draw. The same grouping would speed up `em` (`--hands 10000`, 200 iterations, which is the test suite's main cost at about 7 s).

**EM runs every hand every iteration:**
- Problem: `em` recomputes `posterior_c1` for each hand in each of its 200 iterations (`kuhn_bayes/estimate.py` lines 94-102).
- Files: `kuhn_bayes/estimate.py` lines 94-102
- Cause: No aggregation of identical hands; no early stopping.
- Improvement path: Same grouping as above, plus the convergence check from Tech Debt.

## Fragile Areas

**Statistical correctness depends on the MAR assumption and on J2's fixed CPD:**
- Files: `kuhn_bayes/estimate.py` (module docstring, lines 7-9), `kuhn_bayes/model.py` (`NASH_P2`)
- Why fragile: The likelihood ignores both the hiding mechanism and J2's CPD, which is valid only because J2's actions do not depend on C1 once J2's own card is known and the hiding depends only on observed actions. Any change to J2's strategy, or to a rule that makes the hiding depend on C1 (for example, a player who folds only with a weak card), breaks the unbiasedness of `em` and `gibbs` silently.
- Safe modification: Keep the MAR argument in the docstring up to date, and add a test where the folding rule depends on the card.
- Test coverage: The tests do not check the MAR assumption.

**Hidden-card posterior in `candidates`:**
- Files: `kuhn_bayes/estimate.py` lines 34-35
- Why fragile: For a hidden hand, candidates are "all cards except `c2`". This is correct only because cards are dealt without replacement and C1 is uniform over the other two cards. If the deal changes, this function must change with it.
- Safe modification: Derive the candidate set from the deal model, and test it directly.
- Test coverage: Not tested directly. `EStep.test_bet_fold_posterior` covers only one hidden hand.

## Scaling Limits

**Pure-Python loops over hands:**
- Current capacity: 10,000 hands and 200 EM iterations in a few seconds; 2,000 hands and 3,000 Gibbs sweeps in about 12 s.
- Limit: Time grows linearly in `hands * iterations`. Real hand histories with 10^5 or more hands would take minutes per run.
- Scaling path: Group identical hands (see Performance Bottlenecks). Then the cost depends on the number of distinct hand types, not on the number of hands.

## Dependencies at Risk

Not applicable. The project uses only the standard library.

## Missing Critical Features

**No real-data input:**
- Problem: All data come from `simulate` in `kuhn_bayes/model.py`. There is no loader for hand histories, so the project cannot yet learn an actual opponent's strategy, which is the stated goal in `README.md`.
- Blocks: Application to real games; comparisons between simulated and real data.

**No test of the estimators against an independent reference:**
- Problem: Results are checked only against the simulator that generated them. Nothing compares `em` or `gibbs` against an exact maximum-likelihood or exact posterior computed in a different way, for example by enumerating `outcomes`.
- Blocks: Confidence that the estimators are correct beyond the Nash case (α = 1/6).

## Test Coverage Gaps

**Gibbs script and CLI arguments are untested:**
- What's not tested: `scripts/gibbs_posterior.py`, `scripts/compare_estimators.py`, `scripts/exact_probabilities.py`, including argument validation and the two crashes above.
- Files: `scripts/gibbs_posterior.py`, `scripts/compare_estimators.py`, `scripts/exact_probabilities.py`, `tests/test_kuhn.py`
- Risk: Argument combinations that crash or print invalid results go unnoticed.
- Priority: High for the validation and crash cases, since they are cheap to test.

**`phi` coverage and the Gibbs CI test:**
- What's not tested: The Gibbs test checks only `theta_V` and `theta_R` (`tests/test_kuhn.py` lines 49-54). `phi_*` and `theta_D` are never checked for coverage, even though `phi_R` is the case the README reports as not covering the truth.
- Files: `tests/test_kuhn.py`
- Risk: Coverage problems in the `phi` parameters go unnoticed.
- Priority: High.

**EM MAP prior and `summarize`:**
- What's not tested: `summarize` on small or empty inputs.
- Files: `kuhn_bayes/estimate.py` lines 79-147
- Risk: Regressions in the prior and edge-case paths.
- Priority: Medium.

**Test thresholds are tight and seed-dependent:**
- What's not tested: The tests use fixed seeds (`simulate(10_000, seed=0)`, `gibbs(..., seed=1)`) and tolerances of 0.02 to 0.03. A change to the RNG use order can break them without any real regression.
- Files: `tests/test_kuhn.py` lines 37-54
- Risk: False failures after unrelated refactors, or false passes if the seed happens to favour the estimator.
- Priority: Low.

---

*Concerns audit: 2026-12-06*
