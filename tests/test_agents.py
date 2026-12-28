"""Tests of the learning agents' exact reference: moments, plug-in (P) and predictive (B) values."""

from __future__ import annotations

import inspect
import random
import statistics
import unittest
from fractions import Fraction

from kuhn_bayes import agents
from kuhn_bayes.agents import legal_actions, moments, plugin_values, predictive_values
from kuhn_bayes.decision import action_values, best_response, best_response_value
from kuhn_bayes.model import CARDS, NASH_P2, Hand, P1Strategy, nash_p1, simulate
from kuhn_bayes.posterior import PRIORS, exact_posterior

F = Fraction
SITUATIONS = tuple((c2, a1) for c2 in CARDS for a1 in ("mise", "check"))


def _start(prior: str = "spec"):
    """Moments of the posterior before any hand."""
    components, _ = exact_posterior([], PRIORS[prior])
    return moments(components)


def _nash_hands():
    return simulate(30, nash_p1(), NASH_P2, 5)


class MomentsTests(unittest.TestCase):
    def test_no_hand_gives_the_prior_moments(self):
        # spec prior: theta = Beta(1,3), Beta(2,2), Beta(3,1), so means 1/4, 1/2, 3/4, and theta, phi independent
        m = _start()
        self.assertEqual(m["V"], (F(1, 4), F(1, 4), F(1, 16)))
        self.assertEqual(m["D"], (F(1, 2), F(1, 2), F(1, 4)))
        self.assertEqual(m["R"], (F(3, 4), F(3, 4), F(9, 16)))

    def test_moments_are_exact_fractions(self):
        components, _ = exact_posterior(_nash_hands(), PRIORS["spec"])
        for c, values in moments(components).items():
            self.assertIn(c, CARDS)
            self.assertEqual(len(values), 3)
            for v in values:
                self.assertIsInstance(v, Fraction)
                self.assertTrue(0 <= v <= 1)

    def test_a_product_moment_is_at_most_each_mean(self):
        components, _ = exact_posterior(_nash_hands(), PRIORS["flat"])
        for e_theta, e_phi, e_both in moments(components).values():
            self.assertLessEqual(e_both, min(e_theta, e_phi))


class WorkedExampleTests(unittest.TestCase):
    """05-RESEARCH worked example: prior `spec`, no hand, exact Fractions."""

    def test_plugin_and_predictive_at_the_start(self):
        m = _start()
        expected = {
            ("D", "mise"): {"suit": F(-1), "couche": F(-1)},  # an exact tie
            ("D", "check"): {"check": F(1, 2), "mise": F(5, 8)},
            ("V", "check"): {"check": F(-1), "mise": F(-3, 4)},
            ("V", "mise"): {"suit": F(-2), "couche": F(-1)},
        }
        for (c2, a1), values in expected.items():
            self.assertEqual(plugin_values(m, c2, a1), values, (c2, a1))
            self.assertEqual(predictive_values(m, c2, a1), values, (c2, a1))

    def test_legal_actions_follow_the_game_tree(self):
        self.assertEqual(legal_actions("mise"), ("suit", "couche"))
        self.assertEqual(legal_actions("check"), ("check", "mise"))


class PredictiveVersusPluginTests(unittest.TestCase):
    def test_they_agree_everywhere_except_mise_after_a_check(self):
        for prior in PRIORS:
            components, _ = exact_posterior(_nash_hands(), PRIORS[prior])
            m = moments(components)
            for c2, a1 in SITUATIONS:
                p, b = plugin_values(m, c2, a1), predictive_values(m, c2, a1)
                self.assertEqual(set(p), set(b))
                for action in p:
                    if (a1, action) != ("check", "mise"):
                        self.assertEqual(p[action], b[action], (prior, c2, a1, action))

    def test_the_gap_is_minus_the_covariance_term_exactly(self):
        # B - P = -sum (2 s_c - 1) Cov(theta_c, phi_c) / sum (1 - E[theta_c]) after a check, for `mise`
        rank = {"V": 0, "D": 1, "R": 2}
        seen_gap = False
        for prior in PRIORS:
            components, _ = exact_posterior(_nash_hands(), PRIORS[prior])
            m = moments(components)
            for c2 in CARDS:
                candidates = [c for c in CARDS if c != c2]
                cov = lambda c: m[c][2] - m[c][0] * m[c][1]
                sign = lambda c: 1 if rank[c2] > rank[c] else -1
                expected = -sum((2 * sign(c) - 1) * cov(c) for c in candidates) / sum(1 - m[c][0] for c in candidates)
                p, b = plugin_values(m, c2, "check")["mise"], predictive_values(m, c2, "check")["mise"]
                self.assertEqual(b - p, expected, (prior, c2))
                seen_gap = seen_gap or b != p
        self.assertTrue(seen_gap, "the dataset must exhibit a context where B differs from P")

    def test_without_a_hidden_check_mise_fold_hand_they_coincide(self):
        # theta_c and phi_c are independent unless a hidden "check, mise, J1 folds" hand couples them
        hands = [h for h in _nash_hands() if not (h.a1 == "check" and h.a2 == "mise" and h.hidden)]
        self.assertGreater(len(hands), 10)  # still a real history, with revealed hands and path 1 hidden ones
        components, _ = exact_posterior(hands, PRIORS["spec"])
        m = moments(components)
        for c in CARDS:
            self.assertEqual(m[c][2], m[c][0] * m[c][1], c)
        for c2, a1 in SITUATIONS:
            self.assertEqual(plugin_values(m, c2, a1), predictive_values(m, c2, a1), (c2, a1))


class ImpossibleSituationTests(unittest.TestCase):
    def test_a_zero_probability_observation_has_no_value(self):
        # J1 never bets (theta = 0 everywhere): a bet is impossible, so there is no value, never a substitute
        never = {c: (F(0), F(1, 2), F(0)) for c in CARDS}
        for c2 in CARDS:
            self.assertIsNone(plugin_values(never, c2, "mise"))
            self.assertIsNone(predictive_values(never, c2, "mise"))
            self.assertIsNotNone(predictive_values(never, c2, "check"))


class NoLeakTests(unittest.TestCase):
    """The agents' values come from the posterior only: no hidden card, no true CPD (D-06)."""

    def test_value_functions_take_no_card_of_j1_and_no_true_cpd(self):
        for fn in (
            agents.moments,
            agents.plugin_values,
            agents.predictive_values,
            agents.numerators,
            agents.expected_greedy_value,
            agents.knowledge_gradient,
        ):
            for name in inspect.signature(fn).parameters:
                self.assertNotIn(name, {"c1", "p1", "p1_true", "cpd", "true"}, f"{fn.__name__}({name})")
            self.assertNotIn(".c1", inspect.getsource(fn), fn.__name__)

    def test_a_hidden_hand_is_read_by_its_actions_only(self):
        hands = [Hand("D", "mise", "couche", None, None), Hand("V", "check", "mise", "couche", None)]
        components, _ = exact_posterior(hands, PRIORS["spec"])
        self.assertEqual(moments(components), moments(exact_posterior(list(reversed(hands)), PRIORS["spec"])[0]))


class ExpectedGreedyValueTests(unittest.TestCase):
    """F(D): expected gain per hand of the predictive-greedy player (the value that the knowledge gradient moves)."""

    def test_without_covariance_it_is_the_best_response_value_at_the_means(self):
        # no hand: theta and phi independent, B = P, and F = (1/6) sum max_a numerator = best_response_value(means)
        m = _start()
        p1 = P1Strategy(bet={c: m[c][0] for c in CARDS}, call={c: m[c][1] for c in CARDS})
        self.assertEqual(agents.expected_greedy_value(m), best_response_value(p1))

    def test_it_is_positive_and_exact(self):
        value = agents.expected_greedy_value(_start())
        self.assertIsInstance(value, Fraction)
        self.assertGreater(value, 0)


class KnowledgeGradientTests(unittest.TestCase):
    def test_worked_example_at_the_start(self):
        # 05-RESEARCH: prior spec, no hand
        kg = agents.knowledge_gradient([], PRIORS["spec"], "D", "check")
        self.assertEqual(kg, {"check": F(1, 160), "mise": F(3, 640)})

    def test_folding_teaches_nothing(self):
        kg = agents.knowledge_gradient([], PRIORS["spec"], "D", "mise")
        self.assertEqual(kg["couche"], 0)
        self.assertEqual(kg["suit"], F(1, 160))
        self.assertEqual(set(kg), set(legal_actions("mise")))

    def test_it_is_never_negative_and_zero_for_couche(self):
        hands = _nash_hands()
        for prior in PRIORS:
            for c2, a1 in SITUATIONS:
                kg = agents.knowledge_gradient(hands, PRIORS[prior], c2, a1)
                self.assertEqual(set(kg), set(legal_actions(a1)), (prior, c2, a1))
                for action, value in kg.items():
                    self.assertIsInstance(value, Fraction)
                    self.assertGreaterEqual(value, 0, (prior, c2, a1, action))
                if a1 == "mise":
                    self.assertEqual(kg["couche"], 0, (prior, c2))


class RegretTests(unittest.TestCase):
    def test_the_best_response_has_zero_regret(self):
        rng = random.Random(3)
        for _ in range(20):
            p1 = P1Strategy(bet={c: rng.random() for c in CARDS}, call={c: rng.random() for c in CARDS})
            for c2, a1 in SITUATIONS:
                r = agents.regret(p1, c2, a1)
                self.assertEqual(set(r), set(legal_actions(a1)))
                self.assertGreaterEqual(min(r.values()), 0)
                self.assertEqual(min(r.values()), 0)  # at least one maximising action
                exact = P1Strategy(bet={c: Fraction(p1.bet[c]) for c in CARDS}, call={c: Fraction(p1.call[c]) for c in CARDS})
                best = best_response(action_values(exact, c2, a1))
                for action in best.actions:
                    self.assertEqual(r[action], 0)

    def test_equal_actions_have_equal_regret_zero(self):
        r = agents.regret(nash_p1(), "D", "mise")
        self.assertEqual(r, {"suit": F(0), "couche": F(0)})

    def test_the_regret_of_the_worse_action_is_the_margin(self):
        r = agents.regret(nash_p1(), "R", "mise")  # suit 2 against couche -1 for a king
        self.assertEqual(r["suit"], 0)
        self.assertEqual(r["couche"], 3)


class AggregateTests(unittest.TestCase):
    def test_mean_and_centiles_of_four_values(self):
        values = [1.0, 2.0, 3.0, 4.0]
        out = agents.aggregate(values)
        q = statistics.quantiles(values, n=20, method="inclusive")
        self.assertEqual(out["mean"], 2.5)
        self.assertEqual(out["p05"], q[0])
        self.assertEqual(out["p95"], q[18])
        self.assertEqual(out["stdev"], statistics.stdev(values))

    def test_one_value_has_no_dispersion_not_zero(self):
        out = agents.aggregate([3.5])
        self.assertEqual(out["mean"], 3.5)
        for key in ("stdev", "p05", "p95"):
            self.assertIsNone(out[key], key)

    def test_an_empty_list_is_an_invalid_input(self):
        with self.assertRaises(ValueError):
            agents.aggregate([])


if __name__ == "__main__":
    unittest.main()
