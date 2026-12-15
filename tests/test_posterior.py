"""Tests of the exact posterior oracle (kuhn_bayes/posterior.py)."""

from __future__ import annotations

import unittest
from fractions import Fraction

from kuhn_bayes import posterior
from kuhn_bayes.model import CARDS, Hand
from kuhn_bayes.posterior import PARAM_ORDER, PRIORS, exact_posterior, mean, sufficient


def hidden_hands(n1: tuple[int, int, int], n4: tuple[int, int, int]) -> list[Hand]:
    """Hidden hands by J2's card (V, D, R): n1 on path 1 (mise, couche), n4 on path 4 (check, mise, couche)."""
    hands = []
    for c2, k1, k4 in zip(CARDS, n1, n4):
        hands += [Hand(c2, "mise", "couche", None, None)] * k1
        hands += [Hand(c2, "check", "mise", "couche", None)] * k4
    return hands


class PriorsTests(unittest.TestCase):
    def test_param_order_is_theta_then_phi_by_card(self):
        self.assertEqual(PARAM_ORDER, ("theta_V", "theta_D", "theta_R", "phi_V", "phi_D", "phi_R"))

    def test_the_three_priors_of_d17(self):
        self.assertEqual(PRIORS["spec"], ((1, 3), (2, 2), (3, 1), (1, 3), (2, 2), (3, 1)))
        self.assertEqual(PRIORS["flat"], ((1, 1),) * 6)
        self.assertEqual(PRIORS["wrong"], ((1, 19), (1, 19), (19, 1), (1, 19), (1, 19), (19, 1)))


class SufficientTests(unittest.TestCase):
    def test_hidden_hands_are_counted_by_type_without_reading_c1(self):
        counts, n_hidden = sufficient(hidden_hands((3, 2, 3), (2, 3, 2)))
        self.assertEqual(n_hidden, {("V", 1): 3, ("D", 1): 2, ("R", 1): 3, ("V", 4): 2, ("D", 4): 3, ("R", 4): 2})
        self.assertTrue(all(c == (0, 0) for c in counts.values()))

    def test_revealed_counts(self):
        hands = [
            Hand("V", "mise", "suit", None, "R"),  # theta_R yes
            Hand("D", "check", "check", None, "V"),  # theta_V no, no phi occasion
            Hand("D", "check", "mise", "suit", "R"),  # theta_R no, phi_R yes
            Hand("R", "check", "mise", "couche", "V"),  # revealed although folded: theta_V no, phi_V no
        ]
        counts, n_hidden = sufficient(hands)
        self.assertEqual(n_hidden, {})
        self.assertEqual(counts["theta_R"], (1, 1))
        self.assertEqual(counts["theta_V"], (0, 2))
        self.assertEqual(counts["phi_R"], (1, 0))
        self.assertEqual(counts["phi_V"], (0, 1))

    def test_illegal_hand_is_named_by_its_index(self):
        hands = [Hand("V", "mise", "couche", None, None), Hand("V", "mise", "check", None, None)]
        with self.assertRaisesRegex(ValueError, "hand 1"):
            sufficient(hands)

    def test_hidden_showdown_is_refused_by_index(self):
        with self.assertRaisesRegex(ValueError, "hand 0.*hidden"):
            sufficient([Hand("V", "mise", "suit", None, None)])


class ExactPosteriorTests(unittest.TestCase):
    def test_weights_sum_to_exactly_one(self):
        for name, prior in PRIORS.items():
            components, _ = exact_posterior(hidden_hands((3, 2, 3), (2, 3, 2)), prior)
            self.assertEqual(sum(components.values()), Fraction(1), name)

    def test_no_hand_gives_the_prior_alone(self):
        for name, prior in PRIORS.items():
            components, count = exact_posterior([], prior)
            self.assertEqual(components, {prior: Fraction(1)}, name)
            self.assertEqual(count, 1)

    def test_six_hidden_types_give_1728_assignments_and_720_components(self):
        components, count = exact_posterior(hidden_hands((3, 2, 3), (2, 3, 2)), PRIORS["spec"])
        self.assertEqual(count, 4 * 3 * 4 * 3 * 4 * 3)
        self.assertEqual(count, 1728)
        self.assertEqual(len(components), 720)

    def test_no_hidden_hand_is_the_conjugate_product_of_betas(self):
        hands = [
            Hand("V", "mise", "suit", None, "R"),
            Hand("D", "check", "mise", "suit", "R"),
            Hand("D", "check", "check", None, "V"),
            Hand("R", "check", "mise", "couche", "V"),
        ]
        counts, _ = sufficient(hands)
        for name, prior in PRIORS.items():
            components, count = exact_posterior(hands, prior)
            self.assertEqual((len(components), count), (1, 1), name)
            for param, (a, b) in zip(PARAM_ORDER, prior):
                yes, no = counts[param]
                self.assertEqual(mean(components, param), Fraction(a + yes, a + b + yes + no), (name, param))

    def test_impossible_prior_is_refused(self):
        with self.assertRaises(ValueError):
            exact_posterior([], ((0, 1),) + ((1, 1),) * 5)
        with self.assertRaises(ValueError):
            exact_posterior([], ((1, 1),) * 5)


if __name__ == "__main__":
    unittest.main()
