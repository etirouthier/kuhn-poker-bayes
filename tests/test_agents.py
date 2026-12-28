"""Tests of the learning agents' exact reference: moments, plug-in (P) and predictive (B) values."""

from __future__ import annotations

import inspect
import unittest
from fractions import Fraction

from kuhn_bayes import agents
from kuhn_bayes.agents import legal_actions, moments, plugin_values, predictive_values
from kuhn_bayes.model import CARDS, NASH_P2, Hand, nash_p1, simulate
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
        for fn in (agents.moments, agents.plugin_values, agents.predictive_values, agents.numerators):
            for name in inspect.signature(fn).parameters:
                self.assertNotIn(name, {"c1", "p1", "p1_true", "cpd", "true"}, f"{fn.__name__}({name})")
            self.assertNotIn(".c1", inspect.getsource(fn), fn.__name__)

    def test_a_hidden_hand_is_read_by_its_actions_only(self):
        hands = [Hand("D", "mise", "couche", None, None), Hand("V", "check", "mise", "couche", None)]
        components, _ = exact_posterior(hands, PRIORS["spec"])
        self.assertEqual(moments(components), moments(exact_posterior(list(reversed(hands)), PRIORS["spec"])[0]))


if __name__ == "__main__":
    unittest.main()
