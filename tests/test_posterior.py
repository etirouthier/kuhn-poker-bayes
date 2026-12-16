"""Tests of the exact posterior oracle (kuhn_bayes/posterior.py)."""

from __future__ import annotations

import itertools
import random
import unittest
from fractions import Fraction

from kuhn_bayes import posterior
from kuhn_bayes.decision import SITUATIONS, action_values
from kuhn_bayes.estimate import gibbs
from kuhn_bayes.model import CARDS, NASH_P2, Hand, P1Strategy, nash_p1, simulate, simulate_hand
from kuhn_bayes.posterior import PARAM_ORDER, PRIORS, assignments, exact_posterior, mean, sufficient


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


def per_hand_brute_force(hands: list[Hand], prior):
    """Independent check: 2^H assignments, one candidate card per hidden hand, no grouping by type."""
    hidden = [h for h in hands if h.hidden]
    revealed = [h for h in hands if not h.hidden]
    merged: dict = {}
    for choice in itertools.product(*([c for c in CARDS if c != h.c2] for h in hidden)):
        yes = {name: 0 for name in PARAM_ORDER}
        no = {name: 0 for name in PARAM_ORDER}
        for h, c in [(h, h.c1) for h in revealed] + list(zip(hidden, choice)):
            (yes if h.a1 == "mise" else no)[f"theta_{c}"] += 1
            if h.j1_faces_bet:
                (yes if h.a3 == "suit" else no)[f"phi_{c}"] += 1
        pairs = tuple((a + yes[n], b + no[n]) for n, (a, b) in zip(PARAM_ORDER, prior))
        weight = Fraction(1)
        for a, b in pairs:
            weight *= Fraction(posterior._beta_fn(a, b))
        merged[pairs] = merged.get(pairs, Fraction(0)) + weight
    total = sum(merged.values())
    return {pairs: w / total for pairs, w in merged.items()}


def simulated(n: int, seed: int) -> list[Hand]:
    return simulate(n, nash_p1(), NASH_P2, seed)


class PropertyTests(unittest.TestCase):
    def test_type_grouping_equals_hand_by_hand_enumeration(self):
        hands = hidden_hands((2, 1, 1), (1, 1, 1)) + [Hand("D", "check", "mise", "suit", "R")]
        for name, prior in PRIORS.items():
            components, _ = exact_posterior(hands, prior)
            self.assertEqual(components, per_hand_brute_force(hands, prior), name)

    def test_aggregated_equals_unaggregated_mean_and_cdf_at_one_half(self):
        hands = hidden_hands((3, 2, 3), (2, 3, 2))
        for name, prior in PRIORS.items():
            components, _ = exact_posterior(hands, prior)
            raw = assignments(hands, prior)
            total = sum(w for _, w in raw)
            unaggregated = {}
            for i, (pairs, w) in enumerate(raw):  # one entry per assignment, never merged
                unaggregated[(i, pairs)] = w / total
            for param in PARAM_ORDER:
                i = PARAM_ORDER.index(param)
                raw_mean = sum(w * Fraction(p[i][0], p[i][0] + p[i][1]) for (_, p), w in unaggregated.items())
                raw_cdf = sum(w * posterior.beta_cdf_exact(Fraction(1, 2), *p[i]) for (_, p), w in unaggregated.items())
                self.assertEqual(mean(components, param), raw_mean, (name, param))
                self.assertEqual(posterior.cdf(components, param, Fraction(1, 2)), raw_cdf, (name, param))

    def test_without_phi_occasion_phi_keeps_the_prior_pairs_exactly(self):
        hands = [h for h in simulated(60, 3)]
        hands = [Hand(h.c2, "mise", "couche", None, None) if h.j1_faces_bet else h for h in hands]
        self.assertFalse(any(h.j1_faces_bet for h in hands))
        for name, prior in PRIORS.items():
            components, _ = exact_posterior(hands, prior)
            for pairs in components:
                self.assertEqual(pairs[3:], prior[3:], name)

    def test_permuting_the_hands_changes_no_weight(self):
        hands = simulated(40, 3)
        shuffled = list(hands)
        random.Random(5).shuffle(shuffled)
        self.assertNotEqual(hands, shuffled)
        for prior in PRIORS.values():
            self.assertEqual(exact_posterior(hands, prior), exact_posterior(shuffled, prior))

    def test_mar_swapping_the_hidden_card_changes_no_weight(self):
        # Full-information deals: the true card of J1 is known to the test, hidden from the oracle when J1 folds.
        rng = random.Random(0)
        full = []
        for _ in range(40):
            peek = random.Random()
            peek.setstate(rng.getstate())
            c1, _c2 = peek.sample(CARDS, 2)  # the draw simulate_hand is about to make
            full.append((c1, simulate_hand(nash_p1(), NASH_P2, rng)))
        self.assertTrue(any(h.hidden for _, h in full))

        def observe(swap: bool) -> list[Hand]:
            """The record J2 keeps: J1's card only at showdown. `swap` gives J1 the other candidate on a fold."""
            out = []
            for c1, h in full:
                held = next(c for c in CARDS if c not in (c1, h.c2)) if swap and h.hidden else c1
                out.append(Hand(h.c2, h.a1, h.a2, h.a3, None if h.hidden else held))
            return out

        self.assertTrue(all(c1 != h.c2 for c1, h in full))
        for prior in PRIORS.values():
            self.assertEqual(exact_posterior(observe(False), prior), exact_posterior(observe(True), prior))
        _, n_hidden = sufficient(observe(True))
        self.assertEqual(sum(n_hidden.values()), sum(h.hidden for _, h in full))

    def test_agrees_with_gibbs_under_the_uniform_prior(self):
        hands = simulated(40, 0)
        components, _ = exact_posterior(hands, PRIORS["flat"])
        samples = gibbs(hands, iterations=3000, burn_in=500, a=1, b=1, seed=0)
        for param in PARAM_ORDER:
            kind, card = param.split("_")
            values = [(theta if kind == "theta" else phi)[card] for theta, phi in samples]
            self.assertAlmostEqual(sum(values) / len(values), float(mean(components, param)), delta=0.02, msg=param)


class CdfQuantileTests(unittest.TestCase):
    def test_beta_cdf_exact_known_values(self):
        half = Fraction(1, 2)
        self.assertEqual(posterior.beta_cdf_exact(Fraction(1, 3), 1, 1), Fraction(1, 3))
        self.assertEqual(posterior.beta_cdf_exact(half, 2, 2), half)
        self.assertEqual(posterior.beta_cdf_exact(half, 1, 3), Fraction(7, 8))
        self.assertEqual(posterior.beta_cdf_exact(half, 3, 1), Fraction(1, 8))
        self.assertEqual(posterior.beta_cdf_exact(Fraction(0), 2, 5), 0)
        self.assertEqual(posterior.beta_cdf_exact(Fraction(1), 2, 5), 1)

    def test_quantile_of_a_uniform_is_its_level(self):
        components, _ = exact_posterior([], PRIORS["flat"])
        for q in (0.025, 0.5, 0.975):
            self.assertAlmostEqual(posterior.quantile(components, "theta_V", q), q, delta=1e-12)

    def test_cdf_is_a_probability_and_quantiles_bracket_the_mean(self):
        hands = simulated(40, 3)
        for prior in PRIORS.values():
            components, _ = exact_posterior(hands, prior)
            for param in PARAM_ORDER:
                value = posterior.cdf(components, param, Fraction(1, 2))
                self.assertTrue(0 <= value <= 1, param)
                lo = posterior.quantile(components, param, 0.025)
                hi = posterior.quantile(components, param, 0.975)
                self.assertTrue(0 <= lo < float(mean(components, param)) < hi <= 1, (param, lo, hi))

    def test_quantile_inverts_the_float_cdf(self):
        hands = simulated(40, 3)
        components, _ = exact_posterior(hands, PRIORS["spec"])
        for q in (0.025, 0.975):
            x = posterior.quantile(components, "theta_R", q)
            self.assertAlmostEqual(float(posterior.cdf(components, "theta_R", Fraction(x))), q, delta=1e-9)


# Pitfall 3: seven of the twelve action values do not depend on J1's CPD at all.
CONSTANT_VALUES = {
    ("V", "mise", "suit"): -2,
    ("V", "mise", "couche"): -1,
    ("D", "mise", "couche"): -1,
    ("R", "mise", "suit"): 2,
    ("R", "mise", "couche"): -1,
    ("V", "check", "check"): -1,
    ("R", "check", "check"): 1,
}


def twelfths(bet: tuple[int, int, int], call: tuple[int, int, int]) -> P1Strategy:
    return P1Strategy(
        bet={c: Fraction(k, 12) for c, k in zip(CARDS, bet)}, call={c: Fraction(k, 12) for c, k in zip(CARDS, call)}
    )


class ActionValueTests(unittest.TestCase):
    def test_seven_values_are_constant_whatever_the_cpd(self):
        cpds = [nash_p1(), twelfths((3, 1, 7), (1, 5, 11)), twelfths((6, 6, 6), (6, 6, 6)), twelfths((1, 11, 2), (12, 0, 5))]
        for cpd in cpds:
            for c2, a1 in SITUATIONS:
                for value in action_values(cpd, c2, a1):
                    expected = CONSTANT_VALUES.get((c2, a1, value.action))
                    if expected is not None:
                        self.assertEqual(value.ev, expected, (c2, a1, value.action))

    def test_sample_cpd_mean_matches_the_exact_mean(self):
        components, _ = exact_posterior(hidden_hands((1, 1, 1), (1, 1, 1)), PRIORS["spec"])  # 64 components
        rng = random.Random(1)
        draws = [posterior.sample_cpd(components, rng) for _ in range(50_000)]
        self.assertIsInstance(draws[0], P1Strategy)
        values = [d.bet["D"] for d in draws]
        m = sum(values) / len(values)
        sd = (sum((v - m) ** 2 for v in values) / (len(values) - 1)) ** 0.5
        self.assertAlmostEqual(m, float(mean(components, "theta_D")), delta=4 * sd / len(values) ** 0.5)

    def test_posterior_action_value_is_deterministic_for_a_seed(self):
        components, _ = exact_posterior(simulated(40, 3), PRIORS["spec"])
        first = posterior.posterior_action_value(components, "D", "mise", "suit", 2000, 7)
        again = posterior.posterior_action_value(components, "D", "mise", "suit", 2000, 7)
        other = posterior.posterior_action_value(components, "D", "mise", "suit", 2000, 8)
        self.assertEqual(first, again)
        self.assertNotEqual(first, other)
        mean_, q025, q975, stderr = first
        self.assertTrue(q025 < mean_ < q975)
        self.assertGreater(stderr, 0)
        self.assertTrue(-2 <= q025 and q975 <= 2)

    def test_posterior_action_value_of_a_constant_has_no_spread(self):
        components, _ = exact_posterior(simulated(40, 3), PRIORS["spec"])
        mean_, q025, q975, stderr = posterior.posterior_action_value(components, "V", "mise", "couche", 500, 0)
        # floats: the posterior weights of the two candidates add up to 1 within rounding
        for value in (mean_, q025, q975):
            self.assertAlmostEqual(value, -1, delta=1e-12)
        self.assertAlmostEqual(stderr, 0, delta=1e-12)


if __name__ == "__main__":
    unittest.main()
