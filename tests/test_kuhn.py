import unittest
from fractions import Fraction

from kuhn_bayes.estimate import em, gibbs, naive, posterior_c1, summarize
from kuhn_bayes.model import CARDS, NASH_P2, Hand, hidden_probability, nash_p1, outcomes, simulate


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


class Estimators(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.p1 = nash_p1()
        cls.hands = simulate(10_000, cls.p1, seed=0)

    def test_naive_is_biased_on_king_bet(self):
        theta, _ = naive(self.hands)
        self.assertAlmostEqual(theta["R"], 1 / 7, delta=0.02)  # true value is 0.5

    def test_em_recovers_true_parameters(self):
        theta, phi = em(self.hands, iterations=200)
        for c in CARDS:
            self.assertAlmostEqual(theta[c], float(self.p1.bet[c]), delta=0.03)
            self.assertAlmostEqual(phi[c], float(self.p1.call[c]), delta=0.03)

    def test_gibbs_intervals_cover_truth(self):
        samples = gibbs(self.hands[:2000], iterations=600, burn_in=100, seed=1)
        for c in ("V", "R"):
            _, lo, hi = summarize([s[0][c] for s in samples])
            self.assertLessEqual(lo, float(self.p1.bet[c]))
            self.assertGreaterEqual(hi, float(self.p1.bet[c]))


if __name__ == "__main__":
    unittest.main()
