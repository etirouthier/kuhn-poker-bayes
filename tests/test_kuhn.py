import json
import subprocess
import sys
import unittest
from fractions import Fraction
from pathlib import Path
from unittest import mock

from kuhn_bayes.estimate import (
    Counts,
    check_legal,
    em,
    expected_counts,
    gibbs,
    informative_counts,
    naive,
    posterior_c1,
    summarize,
)
from kuhn_bayes.model import CARDS, NASH_P2, PROFILES, Hand, hidden_probability, nash_p1, outcomes, simulate

FIXTURE_DIR = Path(__file__).resolve().parent.parent / "web" / "tests" / "fixtures"


class ExactProbabilities(unittest.TestCase):
    def test_outcomes_sum_to_one(self):
        self.assertEqual(sum(p for *_, p in outcomes(nash_p1(), NASH_P2)), 1)

    def test_hidden_card_probability(self):
        # 17/108 (J1 mise, J2 couche) + 27/108 (check, J2 mise, J1 couche) = 11/27
        self.assertEqual(hidden_probability(nash_p1(), NASH_P2), Fraction(11, 27))

    def test_bet_then_fold(self):
        p = sum(p for _, _, a1, a2, _, p in outcomes(nash_p1(), NASH_P2) if (a1, a2) == ("mise", "couche"))
        self.assertEqual(p, Fraction(17, 108))


class EStep(unittest.TestCase):
    def test_bet_fold_posterior(self):
        theta = {"V": 0.2, "D": 0.05, "R": 0.5}
        phi = {c: 0.5 for c in CARDS}
        q = posterior_c1(Hand("V", "mise", "couche", None, None), theta, phi)
        self.assertAlmostEqual(q["R"], 0.5 / 0.55)

    def test_revealed_hand_is_certain(self):
        q = posterior_c1(Hand("D", "check", "check", None, "V"), {c: 0.3 for c in CARDS}, {c: 0.3 for c in CARDS})
        self.assertEqual(q, {"V": 1.0})


class Validation(unittest.TestCase):
    """D-15: no silent fallback. Impossible or invalid input raises or returns None, never NaN."""

    @classmethod
    def setUpClass(cls):
        cls.hands = simulate(2000, nash_p1(), seed=0)

    def test_impossible_observation_has_no_posterior(self):
        # J2 holds R, so J1 is V or D; both never bet (theta = 0): the observed bet is impossible.
        theta = {"V": 0.0, "D": 0.0, "R": 0.5}
        phi = {c: 0.5 for c in CARDS}
        self.assertIsNone(posterior_c1(Hand("R", "mise", "couche", None, None), theta, phi))

    def test_illegal_hand_raises_instead_of_returning_none(self):
        theta = {c: 0.3 for c in CARDS}
        phi = {c: 0.5 for c in CARDS}
        illegal = [
            Hand("V", "mise", "check", None, None),  # J2 cannot check after a bet
            Hand("V", "check", "suit", None, None),  # J2 cannot call after a check
            Hand("V", "check", "check", "suit", None),  # no third action after check-check
            Hand("V", "mise", "couche", "suit", None),  # no third action after a fold
            Hand("V", "check", "mise", None, None),  # J1 must answer J2's bet
            Hand("V", "check", "mise", "check", None),  # J1 answers with suit or couche
            Hand("V", "relance", "suit", None, None),  # unknown action
            Hand("X", "mise", "couche", None, None),  # unknown card
            Hand("V", "mise", "suit", None, "V"),  # J1's revealed card equals J2's
        ]
        for hand in illegal:
            with self.subTest(hand=hand):
                with self.assertRaisesRegex(ValueError, "illegal hand"):
                    posterior_c1(hand, theta, phi)
                with self.assertRaisesRegex(ValueError, "illegal hand"):
                    check_legal(hand)

    def test_every_simulated_hand_is_legal(self):
        for hand in self.hands:
            check_legal(hand)

    def test_possible_observation_posterior_sums_to_one(self):
        q = posterior_c1(Hand("V", "mise", "couche", None, None), {c: 0.3 for c in CARDS}, {c: 0.5 for c in CARDS})
        self.assertAlmostEqual(sum(q.values()), 1.0)

    def test_naive_returns_none_for_parameter_without_data(self):
        theta, phi = naive(self.hands)
        self.assertIsNone(phi["V"])  # a V that folds to a bet is always hidden
        for c in CARDS:
            self.assertIsInstance(theta[c], float)

    def test_gibbs_rejects_burn_in_not_below_iterations(self):
        with self.assertRaisesRegex(ValueError, "burn_in"):
            gibbs(self.hands, iterations=100, burn_in=100)

    def test_gibbs_rejects_negative_burn_in(self):
        with self.assertRaises(ValueError):
            gibbs(self.hands, iterations=100, burn_in=-1)

    def test_gibbs_rejects_zero_iterations(self):
        with self.assertRaises(ValueError):
            gibbs(self.hands, iterations=0)

    def test_gibbs_rejects_non_positive_prior(self):
        with self.assertRaises(ValueError):
            gibbs(self.hands, iterations=100, burn_in=10, a=0.0)
        with self.assertRaises(ValueError):
            gibbs(self.hands, iterations=100, burn_in=10, b=-1.0)

    def test_em_rejects_zero_iterations(self):
        with self.assertRaises(ValueError):
            em(self.hands, iterations=0)

    def test_em_rejects_negative_prior(self):
        with self.assertRaises(ValueError):
            em(self.hands, a=-1.0)
        with self.assertRaises(ValueError):
            em(self.hands, b=-1.0)

    def test_em_rejects_impossible_hand(self):
        with self.assertRaisesRegex(ValueError, "impossible"):
            em([Hand("V", "mise", "couche", None, None)], init=0.0)

    def test_gibbs_script_reports_error_cleanly(self):
        r = subprocess.run(
            [sys.executable, "-m", "scripts.gibbs_posterior", "--iterations", "100", "--burn-in", "100"],
            capture_output=True, text=True,
        )
        self.assertEqual(r.returncode, 2)
        self.assertIn("burn_in", r.stderr)
        self.assertNotIn("Traceback", r.stderr)


class EMTrace(unittest.TestCase):
    """D-17: the EM trace carries the observed log-likelihood and the log-posterior."""

    @classmethod
    def setUpClass(cls):
        cls.hands = simulate(2000, nash_p1(), seed=0)

    def test_maximum_likelihood_log_posterior_is_monotone(self):
        trace = em(self.hands, iterations=100, tol=0).trace
        for prev, cur in zip(trace, trace[1:]):
            self.assertGreaterEqual(cur.log_posterior - prev.log_posterior, -1e-9)
        for step in trace:
            self.assertAlmostEqual(step.loglik, step.log_posterior, delta=1e-9)  # a = b = 0

    def test_map_log_posterior_is_monotone(self):
        # With a prior, the log-likelihood alone may drop (Pitfall 1): only the log-posterior is monotone.
        trace = em(simulate(50, nash_p1(), seed=0), iterations=50, a=20, b=2, tol=0).trace
        for prev, cur in zip(trace, trace[1:]):
            self.assertGreaterEqual(cur.log_posterior - prev.log_posterior, -1e-9)

    def test_zero_tolerance_runs_all_iterations(self):
        result = em(self.hands, iterations=50, tol=0)
        self.assertEqual(len(result.trace), 51)  # step 0 included
        self.assertEqual([s.k for s in result.trace], list(range(51)))
        self.assertFalse(result.converged)

    def test_positive_tolerance_converges_early(self):
        result = em(self.hands, iterations=500, tol=1e-6)
        self.assertTrue(result.converged)
        self.assertLess(len(result.trace), 501)

    def test_negative_tolerance_is_rejected(self):
        with self.assertRaises(ValueError):
            em(self.hands, tol=-1e-3)

    def _em_with_loglik_sequence(self, values, iterations):
        """em() whose observed log-likelihood is scripted (a = b = 0, so log-posterior == log-likelihood)."""
        with mock.patch("kuhn_bayes.estimate.observed_loglik", side_effect=values):
            return em(self.hands[:20], iterations=iterations, tol=1e-6)

    def test_log_posterior_decrease_is_an_error_not_convergence(self):
        # A real drop satisfies "gain < tol" but must never be reported as converged.
        with self.assertRaisesRegex(ArithmeticError, "decreased at iteration 1"):
            self._em_with_loglik_sequence([-100.0, -100.5], iterations=5)

    def test_decrease_within_float_noise_is_not_convergence(self):
        result = self._em_with_loglik_sequence([-100.0, -100.0 - 1e-12], iterations=1)
        self.assertFalse(result.converged)

    def test_small_non_negative_gain_converges(self):
        # noise drop (not converged), then a gain of 1e-12 >= 0 and < tol: converged at iteration 2.
        result = self._em_with_loglik_sequence([-100.0, -100.0 - 1e-12, -100.0], iterations=5)
        self.assertTrue(result.converged)
        self.assertEqual(len(result.trace), 3)

    def test_zero_gain_converges(self):
        result = self._em_with_loglik_sequence([-100.0, -100.0], iterations=5)
        self.assertTrue(result.converged)

    def test_on_iteration_called_once_per_iteration(self):
        calls = []
        em(self.hands, iterations=7, tol=0, on_iteration=lambda k, theta, phi: calls.append(k))
        self.assertEqual(calls, list(range(1, 8)))

    def test_result_params_are_the_last_trace_step(self):
        result = em(self.hands, iterations=20, tol=0)
        self.assertEqual(result.theta, result.trace[-1].theta)
        self.assertEqual(result.phi, result.trace[-1].phi)


class SufficientCounts(unittest.TestCase):
    """informative_counts and expected_counts: the counts naive and the E-step of em divide."""

    def test_informative_counts_ignore_hidden_hands(self):
        hands = [
            Hand("D", "mise", "couche", None, None),  # hidden: ignored
            Hand("D", "mise", "suit", None, "V"),  # revealed bet with V
            Hand("D", "check", "check", None, "R"),  # revealed check with R
        ]
        counts = informative_counts(hands)
        self.assertEqual(counts.bet["V"], [1.0, 0.0])
        self.assertEqual(counts.bet["R"], [0.0, 1.0])
        self.assertEqual(counts.bet["D"], [0.0, 0.0])
        self.assertEqual(counts.call, Counts().call)  # nobody faced a bet

    def test_informative_counts_count_phi_only_when_j1_faces_a_bet(self):
        hands = [
            Hand("V", "check", "mise", "suit", "D"),  # J1 faces a bet and calls: revealed
            Hand("V", "check", "mise", "couche", None),  # J1 folds: hidden, ignored
            Hand("V", "check", "check", None, "R"),  # no bet to face
        ]
        counts = informative_counts(hands)
        self.assertEqual(counts.call["D"], [1.0, 0.0])
        self.assertEqual(counts.call["R"], [0.0, 0.0])
        self.assertEqual(counts.call["V"], [0.0, 0.0])

    def test_naive_divides_informative_counts(self):
        hands = simulate(300, PROFILES["bluffeur"], seed=1)
        counts = informative_counts(hands)
        theta, phi = naive(hands)
        for c in CARDS:
            total = sum(counts.bet[c])
            self.assertEqual(theta[c], counts.bet[c][0] / total if total else None)
            total = sum(counts.call[c])
            self.assertEqual(phi[c], counts.call[c][0] / total if total else None)

    def test_expected_counts_of_a_hidden_hand_sum_to_one(self):
        theta = {"V": 0.2, "D": 0.05, "R": 0.5}
        phi = {c: 0.5 for c in CARDS}
        counts = expected_counts([Hand("V", "mise", "couche", None, None)], theta, phi)
        self.assertAlmostEqual(sum(sum(v) for v in counts.bet.values()), 1.0)
        self.assertAlmostEqual(counts.bet["R"][0], 0.5 / 0.55)  # same posterior as test_bet_fold_posterior
        self.assertEqual(counts.call, Counts().call)

    def test_expected_counts_match_a_hand_rebuilt_count(self):
        theta = {"V": 0.3, "D": 0.1, "R": 0.7}
        phi = {"V": 0.2, "D": 0.6, "R": 0.9}
        hands = [
            Hand("D", "check", "mise", "couche", None),  # hidden, phi involved: J1 is V or R
            Hand("R", "mise", "suit", None, "D"),  # revealed
            Hand("V", "mise", "couche", None, None),  # hidden: J1 is D or R
        ]
        counts = expected_counts(hands, theta, phi)
        # hand 1: weights proportional to (1 - theta_c) * (1 - phi_c) for c in {V, R}
        w_v, w_r = 0.7 * 0.8, 0.3 * 0.1
        q_v, q_r = w_v / (w_v + w_r), w_r / (w_v + w_r)
        # hand 3: weights proportional to theta_c for c in {D, R}
        q_d, q_r3 = 0.1 / 0.8, 0.7 / 0.8
        self.assertAlmostEqual(counts.bet["V"][1], q_v)
        self.assertAlmostEqual(counts.call["V"][1], q_v)
        self.assertAlmostEqual(counts.bet["R"][1], q_r)
        self.assertAlmostEqual(counts.bet["R"][0], q_r3)
        self.assertAlmostEqual(counts.bet["D"][0], 1.0 + q_d)  # the revealed bet of hand 2 counts for D
        self.assertAlmostEqual(counts.call["R"][1], q_r)
        self.assertEqual(counts.call["D"], [0.0, 0.0])

    def test_expected_counts_reject_an_impossible_hand(self):
        with self.assertRaisesRegex(ValueError, "impossible"):
            expected_counts([Hand("V", "mise", "couche", None, None)], {c: 0.0 for c in CARDS}, {c: 0.5 for c in CARDS})

    def test_em_trace_is_unchanged_by_the_extraction(self):
        # estimators.json was exported before expected_counts existed: em() must still reproduce it bit for bit.
        fixtures = json.loads((FIXTURE_DIR / "estimators.json").read_text(encoding="utf-8"))
        result = next(r for r in fixtures["results"] if r["dataset"] == "bluffeur_s1_n200")
        hands = simulate(200, PROFILES["bluffeur"], NASH_P2, 1)
        trace = em(hands, iterations=50, tol=0).trace
        self.assertEqual(len(trace), len(result["em_ml"]["trace"]))
        for step, expected in zip(trace, result["em_ml"]["trace"]):
            self.assertEqual(step.loglik, expected["loglik"])
            self.assertEqual(step.theta, expected["theta"])
            self.assertEqual(step.phi, expected["phi"])


class Estimators(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.p1 = nash_p1()
        cls.hands = simulate(10_000, cls.p1, seed=0)

    def test_naive_is_biased_on_king_bet(self):
        theta, _ = naive(self.hands)
        self.assertAlmostEqual(theta["R"], 1 / 7, delta=0.02)  # true value is 0.5

    def test_em_recovers_true_parameters(self):
        result = em(self.hands, iterations=200)
        for c in CARDS:
            self.assertAlmostEqual(result.theta[c], float(self.p1.bet[c]), delta=0.03)
            self.assertAlmostEqual(result.phi[c], float(self.p1.call[c]), delta=0.03)

    def test_gibbs_intervals_cover_truth(self):
        samples = gibbs(self.hands[:2000], iterations=600, burn_in=100, seed=1)
        for c in ("V", "R"):
            _, lo, hi = summarize([s[0][c] for s in samples])
            self.assertLessEqual(lo, float(self.p1.bet[c]))
            self.assertGreaterEqual(hi, float(self.p1.bet[c]))


if __name__ == "__main__":
    unittest.main()
