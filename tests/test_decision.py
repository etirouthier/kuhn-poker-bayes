"""Tests of the single game tree, net payoffs, alpha validation, and J2's decision layer."""

from __future__ import annotations

import random
import subprocess
import sys
import unittest
from fractions import Fraction
from typing import Iterator, Optional

from kuhn_bayes.model import (
    CARDS,
    NASH_P2,
    Hand,
    P1Strategy,
    P2Strategy,
    Prob,
    leaves,
    nash_p1,
    outcomes,
    payoff,
    simulate,
)

F = Fraction


# Verbatim copies of the pre-refactor code (D-16): the single tree must reproduce them exactly.
def _legacy_outcomes(p1: P1Strategy, p2: P2Strategy) -> Iterator[tuple[str, str, str, str, Optional[str], Prob]]:
    deal = Fraction(1, 6)  # P(C1) * P(C2 | C1) = 1/3 * 1/2
    for c1 in CARDS:
        for c2 in CARDS:
            if c1 == c2:
                continue
            bet, call2 = p1.bet[c1], p2.call[c2]
            yield c1, c2, "mise", "suit", None, deal * bet * call2
            yield c1, c2, "mise", "couche", None, deal * bet * (1 - call2)
            check, bet2, call1 = 1 - p1.bet[c1], p2.bet[c2], p1.call[c1]
            yield c1, c2, "check", "check", None, deal * check * (1 - bet2)
            yield c1, c2, "check", "mise", "suit", deal * check * bet2 * call1
            yield c1, c2, "check", "mise", "couche", deal * check * bet2 * (1 - call1)


def _legacy_simulate_hand(p1: P1Strategy, p2: P2Strategy, rng: random.Random) -> Hand:
    c1, c2 = rng.sample(CARDS, 2)
    if rng.random() < p1.bet[c1]:
        a2 = "suit" if rng.random() < p2.call[c2] else "couche"
        return Hand(c2, "mise", a2, None, c1 if a2 == "suit" else None)
    if rng.random() < p2.bet[c2]:
        a3 = "suit" if rng.random() < p1.call[c1] else "couche"
        return Hand(c2, "check", "mise", a3, c1 if a3 == "suit" else None)
    return Hand(c2, "check", "check", None, c1)


UNIFORM_P2 = P2Strategy(
    call={c: Fraction(1, 2) for c in CARDS},
    bet={c: Fraction(1, 2) for c in CARDS},
)


class TreeDerivation(unittest.TestCase):
    def test_outcomes_match_legacy(self) -> None:
        for alpha in (F(0), F(1, 6), F(1, 3)):
            p1 = nash_p1(alpha)
            self.assertEqual(list(outcomes(p1, NASH_P2)), list(_legacy_outcomes(p1, NASH_P2)))
            self.assertEqual(list(outcomes(p1, UNIFORM_P2)), list(_legacy_outcomes(p1, UNIFORM_P2)))

    def test_simulation_matches_legacy(self) -> None:
        p1 = nash_p1(F(1, 6))
        for seed in (0, 1, 7):
            rng = random.Random(seed)
            legacy = [_legacy_simulate_hand(p1, NASH_P2, rng) for _ in range(3000)]
            self.assertEqual(simulate(3000, p1, NASH_P2, seed=seed), legacy)

    def test_five_leaves(self) -> None:
        self.assertEqual(len(list(leaves())), 5)

    def test_leaf_order_is_historical(self) -> None:
        paths = [path for path, _ in leaves()]
        self.assertEqual(
            paths,
            [("mise", "suit"), ("mise", "couche"), ("check", "check"), ("check", "mise", "suit"), ("check", "mise", "couche")],
        )


class Payoffs(unittest.TestCase):
    def test_all_payoffs_in_range_and_zero_sum(self) -> None:
        count = 0
        for c1 in CARDS:
            for c2 in CARDS:
                if c1 == c2:
                    continue
                for path, _ in leaves():
                    j1, j2 = payoff(c1, c2, path)
                    self.assertIn(j2, (-2, -1, 1, 2))
                    self.assertIn(j1, (-2, -1, 1, 2))
                    self.assertEqual(j1 + j2, 0)
                    count += 1
        self.assertEqual(count, 30)

    def test_known_payoffs(self) -> None:
        self.assertEqual(payoff("D", "V", ("mise", "couche")), (1, -1))
        self.assertEqual(payoff("V", "R", ("check", "check")), (-1, 1))
        self.assertEqual(payoff("D", "R", ("mise", "suit")), (-2, 2))
        self.assertEqual(payoff("R", "V", ("check", "mise", "couche")), (-1, 1))

    def test_game_value_is_one_eighteenth(self) -> None:
        for alpha in (F(0), F(1, 12), F(1, 6), F(1, 4), F(1, 3)):
            p1 = nash_p1(alpha)
            value = sum(p * payoff(c1, c2, tuple(x for x in (a1, a2, a3) if x))[1]
                        for c1, c2, a1, a2, a3, p in outcomes(p1, NASH_P2))
            self.assertEqual(value, F(1, 18), alpha)


class NashValidation(unittest.TestCase):
    def test_out_of_range_refused(self) -> None:
        for bad in (0.34, F(-1, 100), F(1, 2)):
            with self.assertRaises(ValueError):
                nash_p1(bad)

    def test_bounds_accepted(self) -> None:
        nash_p1(0)
        nash_p1(F(1, 3))

    def test_cli_clean_error(self) -> None:
        proc = subprocess.run(
            [sys.executable, "-m", "scripts.exact_probabilities", "--alpha", "0.34"],
            capture_output=True, text=True,
        )
        self.assertEqual(proc.returncode, 2)
        self.assertIn("alpha", proc.stderr)
        self.assertNotIn("Traceback", proc.stderr)


if __name__ == "__main__":
    unittest.main()
