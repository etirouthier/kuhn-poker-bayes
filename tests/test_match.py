"""Tests of the match: hand scripts with common random numbers, per-hand gains, summaries and confidence intervals."""

from __future__ import annotations

import importlib
import math
import unittest
from fractions import Fraction

from kuhn_bayes.model import CARDS, NASH_P2, PROFILES, P2Strategy, payoff

F = Fraction
UNIFORM = P2Strategy(call={c: F(1, 2) for c in CARDS}, bet={c: F(1, 2) for c in CARDS})
ALWAYS_CALLS = P2Strategy(call={c: F(1) for c in CARDS}, bet={c: F(1, 2) for c in CARDS})


def match():
    """The module under test, imported when a test runs: a missing module fails the target test, not the load."""
    return importlib.import_module("kuhn_bayes.match")


class PlayScript(unittest.TestCase):
    """play_script: u < p decides the first action of each node, as simulate_hand does (D-09)."""

    def play(self, c1, c2, u_a1, u_tie, u_a3, p1=PROFILES["bluffeur"], p2=NASH_P2):
        m = match()
        return m.play_script(p1, p2, m.HandScript(c1, c2, u_a1, u_tie, u_a3))

    def test_bet_then_call_goes_to_showdown(self):
        # theta_V = 1/2 and u_a1 = 0.4 < 1/2: J1 bets; Nash calls with D one time in three and u_tie = 0.2 < 1/3
        played = self.play("V", "D", 0.4, 0.2, 0.9)
        self.assertEqual((played.a1, played.a2, played.a3, played.j2), ("mise", "suit", None, 2))

    def test_bet_then_fold_loses_the_ante_of_j2(self):
        played = self.play("V", "D", 0.4, 0.5, 0.9)  # u_tie = 0.5 >= 1/3: J2 folds
        self.assertEqual((played.a1, played.a2, played.a3, played.j2), ("mise", "couche", None, -1))

    def test_check_then_check_is_a_showdown_for_the_ante(self):
        played = self.play("V", "D", 0.9, 0.0, 0.0)  # u_a1 = 0.9 >= 1/2: check; Nash never bets with D (u_tie = 0 < 0 is false)
        self.assertEqual((played.a1, played.a2, played.a3, played.j2), ("check", "check", None, 1))

    def test_check_then_bet_then_j1_folds(self):
        played = self.play("V", "R", 0.9, 0.99, 0.0)  # Nash always bets with R; phi_V = 0 and u_a3 = 0 < 0 is false
        self.assertEqual((played.a1, played.a2, played.a3, played.j2), ("check", "mise", "couche", 1))

    def test_check_then_bet_then_j1_calls(self):
        called = self.play("D", "R", 0.9, 0.99, 0.3)  # phi_D = 1/2 and u_a3 = 0.3 < 1/2: J1 calls, R beats D
        self.assertEqual((called.a3, called.j2), ("suit", 2))
        folded = self.play("D", "R", 0.9, 0.99, 0.7)
        self.assertEqual((folded.a3, folded.j2), ("couche", 1))

    def test_gain_of_j2_is_the_payoff_of_the_path(self):
        m = match()
        for script in m.draw_scripts(300, 5):
            for p2 in (NASH_P2, UNIFORM, ALWAYS_CALLS):
                played = m.play_script(PROFILES["collant"], p2, script)
                path = tuple(x for x in (played.a1, played.a2, played.a3) if x)
                self.assertEqual(played.j2, payoff(script.c1, script.c2, path)[1])
                self.assertIn(played.j2, range(-2, 3))

    def test_a1_never_depends_on_j2(self):
        m = match()
        for script in m.draw_scripts(300, 6):
            a1s = {m.play_script(PROFILES["bluffeur"], p2, script).a1 for p2 in (NASH_P2, UNIFORM, ALWAYS_CALLS)}
            self.assertEqual(len(a1s), 1)

    def test_two_j2_with_the_same_probability_play_the_same_move(self):
        m = match()
        same_call = P2Strategy(call=UNIFORM.call, bet={c: F(1, 5) for c in CARDS})  # call 1/2, bet differs
        for script in m.draw_scripts(300, 7):
            a = m.play_script(PROFILES["bluffeur"], UNIFORM, script)
            b = m.play_script(PROFILES["bluffeur"], same_call, script)
            if a.a1 == "mise":  # a bet: both read the same call probability and the shared u_tie
                self.assertEqual(a.a2, b.a2)

    def test_the_uniform_u_tie_is_shared_between_the_two_nodes_of_j2(self):
        m = match()
        # a J2 that calls with probability 1/2 after a bet and bets with probability 1/2 after a check
        for u_tie in (0.1, 0.9):
            bet = m.play_script(PROFILES["bluffeur"], UNIFORM, m.HandScript("V", "D", 0.0, u_tie, 0.0))
            check = m.play_script(PROFILES["bluffeur"], UNIFORM, m.HandScript("V", "D", 0.99, u_tie, 0.0))
            self.assertEqual(bet.a2 == "suit", u_tie < 0.5)
            self.assertEqual(check.a2 == "mise", u_tie < 0.5)


class DrawScripts(unittest.TestCase):
    def test_scripts_are_deterministic_and_well_formed(self):
        m = match()
        scripts = m.draw_scripts(200, 11)
        self.assertEqual(scripts, m.draw_scripts(200, 11))
        self.assertNotEqual(scripts, m.draw_scripts(200, 12))
        for s in scripts:
            self.assertIn(s.c1, CARDS)
            self.assertIn(s.c2, CARDS)
            self.assertNotEqual(s.c1, s.c2)
            for u in (s.u_a1, s.u_tie, s.u_a3):
                self.assertTrue(0 <= u < 1)

    def test_a_shorter_match_is_the_prefix_of_a_longer_one(self):
        m = match()
        self.assertEqual(m.draw_scripts(100, 3), m.draw_scripts(1000, 3)[:100])

    def test_every_script_draws_all_five_numbers(self):
        # u_a3 is drawn even when J1 never answers a bet: a J2 that diverges cannot misalign the next hands
        m = match()
        import random

        rng = random.Random(9)
        expected = []
        for _ in range(50):
            c1, c2 = rng.sample(CARDS, 2)
            expected.append((c1, c2, rng.random(), rng.random(), rng.random()))
        got = [(s.c1, s.c2, s.u_a1, s.u_tie, s.u_a3) for s in m.draw_scripts(50, 9)]
        self.assertEqual(got, expected)


class Summaries(unittest.TestCase):
    def test_z_95_is_a_named_constant(self):
        self.assertEqual(match().Z_95, 1.96)

    def test_empty(self):
        s = match().summarize([])
        self.assertEqual(s.n, 0)
        self.assertIsNone(s.mean)
        self.assertIsNone(s.sd)
        self.assertIsNone(s.lo)
        self.assertFalse(s.degenerate)

    def test_one_value_has_a_mean_but_no_spread(self):
        s = match().summarize([1])
        self.assertEqual((s.n, s.mean), (1, 1))
        self.assertIsNone(s.sd)
        self.assertIsNone(s.lo)
        self.assertIsNone(s.hi)
        self.assertFalse(s.degenerate)  # one value says nothing about the spread: not "certain"

    def test_equal_values_are_degenerate_not_certain(self):
        s = match().summarize([1, 1, 1])
        self.assertEqual((s.n, s.mean, s.sd), (3, 1, 0))
        self.assertIsNone(s.lo)
        self.assertIsNone(s.hi)
        self.assertTrue(s.degenerate)  # D-17: never an interval [x ; x] presented as certain

    def test_two_values(self):
        s = match().summarize([1, -1])
        self.assertEqual((s.n, s.mean), (2, 0))
        self.assertAlmostEqual(s.sd, math.sqrt(2), delta=1e-15)  # Bessel: sum of squares 2 over n - 1 = 1
        self.assertAlmostEqual(s.lo, -1.96, delta=1e-12)  # se = sd / sqrt(2) = 1
        self.assertAlmostEqual(s.hi, 1.96, delta=1e-12)
        self.assertFalse(s.degenerate)

    def test_matches_the_textbook_formula(self):
        xs = [2, -1, 0, 1, 1, -2, 0, 0, 1, 2]
        s = match().summarize(xs)
        mean = sum(xs) / len(xs)
        sd = math.sqrt(sum((x - mean) ** 2 for x in xs) / (len(xs) - 1))
        self.assertAlmostEqual(s.mean, mean, delta=1e-15)
        self.assertAlmostEqual(s.sd, sd, delta=1e-15)
        self.assertAlmostEqual(s.hi - s.lo, 2 * 1.96 * sd / math.sqrt(len(xs)), delta=1e-12)

    def test_paired_summary_is_the_summary_of_the_differences(self):
        m = match()
        xs, ys = [2, 1, 1, -1, 0], [1, 1, 0, -1, 0]
        self.assertEqual(m.paired_summary(xs, ys), m.summarize([1, 0, 1, 0, 0]))

    def test_paired_summary_of_identical_columns_is_degenerate(self):
        s = match().paired_summary([1, 2, -1], [1, 2, -1])
        self.assertEqual((s.mean, s.sd), (0, 0))
        self.assertTrue(s.degenerate)

    def test_paired_summary_rejects_different_lengths(self):
        with self.assertRaises(ValueError):
            match().paired_summary([1, 2], [1])


if __name__ == "__main__":
    unittest.main()
