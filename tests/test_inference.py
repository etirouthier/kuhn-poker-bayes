"""Tests of the exact inference reference: masses, Z and posterior of P(C1 | C2, A1)."""

from __future__ import annotations

import unittest
from fractions import Fraction

from kuhn_bayes.decision import bayes_table
from kuhn_bayes.inference import evidence_masses
from kuhn_bayes.model import CARDS, NASH_P2, P1Strategy, P2Strategy, nash_p1

ALPHAS = (Fraction(0), Fraction(1, 12), Fraction(1, 6), Fraction(1, 4), Fraction(1, 3))
UNIFORM_P2 = P2Strategy(call={c: Fraction(1, 2) for c in CARDS}, bet={c: Fraction(1, 2) for c in CARDS})
# J1 never bets with V or D: a bet seen by a J2 holding R cannot happen (same profile as the calculator fixture).
IMPOSSIBLE_BET = P1Strategy(
    bet={"V": Fraction(0), "D": Fraction(0), "R": Fraction(1, 4)},
    call={"V": Fraction(0), "D": Fraction(1, 2), "R": Fraction(1)},
)


class EvidenceMassesTests(unittest.TestCase):
    def test_nash_queen_sees_a_bet(self):
        ev = evidence_masses(nash_p1(Fraction(1, 6)), NASH_P2, "D", "mise")
        self.assertEqual(ev.masses, {"V": Fraction(1, 36), "D": Fraction(0), "R": Fraction(1, 12)})
        self.assertEqual(ev.z, Fraction(1, 9))
        self.assertEqual(ev.posterior, {"V": Fraction(1, 4), "D": Fraction(0), "R": Fraction(3, 4)})

    def test_nash_king_sees_a_check(self):
        ev = evidence_masses(nash_p1(Fraction(1, 6)), NASH_P2, "R", "check")
        self.assertEqual(ev.masses, {"V": Fraction(5, 36), "D": Fraction(1, 6), "R": Fraction(0)})
        self.assertEqual(ev.z, Fraction(11, 36))

    def test_impossible_observation_has_no_posterior(self):
        ev = evidence_masses(IMPOSSIBLE_BET, NASH_P2, "R", "mise")
        self.assertEqual(ev.z, 0)
        self.assertIsNone(ev.posterior)  # D-15: None, never NaN, never a uniform fallback
        self.assertEqual(ev.masses, {c: 0 for c in CARDS})

    def test_posterior_equals_bayes_table_on_the_alpha_grid(self):
        for alpha in ALPHAS:
            p1 = nash_p1(alpha)
            for c2 in CARDS:
                for a1 in ("mise", "check"):
                    where = f"alpha={alpha} c2={c2} a1={a1}"
                    ev = evidence_masses(p1, NASH_P2, c2, a1)
                    table = bayes_table(p1, c2, a1)
                    self.assertEqual(ev.posterior is None, table is None, where)
                    self.assertEqual(ev.masses[c2], 0, where)
                    if table is None or ev.posterior is None:
                        continue
                    self.assertEqual(sum(ev.masses.values()), ev.z, where)
                    self.assertEqual(ev.z * len(CARDS), table.total, where)
                    for row in table.rows:
                        self.assertEqual(ev.posterior[row.card], row.posterior, where)

    def test_masses_do_not_depend_on_j2(self):
        p1 = nash_p1(Fraction(1, 6))
        for c2 in CARDS:
            for a1 in ("mise", "check"):
                nash = evidence_masses(p1, NASH_P2, c2, a1)
                uniform = evidence_masses(p1, UNIFORM_P2, c2, a1)
                self.assertEqual(nash, uniform, f"c2={c2} a1={a1}")

    def test_unknown_card_is_refused(self):
        with self.assertRaises(ValueError):
            evidence_masses(nash_p1(), NASH_P2, "X", "mise")

    def test_second_player_action_is_not_a_first_action(self):
        with self.assertRaises(ValueError):
            evidence_masses(nash_p1(), NASH_P2, "D", "suit")


if __name__ == "__main__":
    unittest.main()
