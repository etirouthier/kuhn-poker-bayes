"""Tests of the outside point of view: P(J2 wins | observed actions) for an observer who sees no card."""

from __future__ import annotations

import inspect
import unittest
from fractions import Fraction

from kuhn_bayes.model import CARDS, NASH_P2, P2Strategy, leaves, nash_p1
from kuhn_bayes.outside import OutsideRow, OutsideView, outside_view

ALWAYS_CALLS = P2Strategy(
    call={c: Fraction(1) for c in CARDS},
    bet={c: Fraction(1, 2) for c in CARDS},
)
UNIFORM = P2Strategy(call={c: Fraction(1, 2) for c in CARDS}, bet={c: Fraction(1, 2) for c in CARDS})
COMPLETE_PATHS = [path for path, _ in leaves()]


def _view(path, p1=None, p2=NASH_P2):
    return outside_view(p1 or nash_p1(), p2, *path)


class NashValuesTests(unittest.TestCase):
    def test_probability_of_winning_at_nash(self):
        expected = {
            ("mise", "suit"): Fraction(4, 7),
            ("mise", "couche"): Fraction(0),
            ("check", "check"): Fraction(5, 14),
            ("check", "mise"): Fraction(6, 7),  # A3 not played yet
            ("check", "mise", "suit"): Fraction(3, 5),
            ("check", "mise", "couche"): Fraction(1),
        }
        for path, p_win in expected.items():
            self.assertEqual(_view(path).p_win, p_win, path)

    def test_masses_of_the_complete_paths_sum_to_one(self):
        views = [_view(path) for path in COMPLETE_PATHS]
        self.assertEqual(len(views), 5)
        self.assertEqual(sum(v.z for v in views), 1)

    def test_prior_probability_of_winning(self):
        self.assertEqual(sum(_view(path).win_mass for path in COMPLETE_PATHS), Fraction(55, 108))

    def test_partial_path_is_the_sum_of_its_two_branches(self):
        partial = _view(("check", "mise"))
        suit, couche = _view(("check", "mise", "suit")), _view(("check", "mise", "couche"))
        self.assertEqual(partial.z, suit.z + couche.z)
        self.assertEqual(partial.win_mass, suit.win_mass + couche.win_mass)

    def test_partial_path_has_two_rows_per_pair_of_cards(self):
        rows = _view(("check", "mise")).rows
        self.assertEqual(len(rows), 12)
        self.assertEqual({r.a3 for r in rows}, {"suit", "couche"})
        self.assertEqual(len(_view(("check", "check")).rows), 6)

    def test_rows_carry_winner_and_sum_to_the_masses(self):
        view = _view(("check", "mise", "suit"))
        self.assertIsInstance(view, OutsideView)
        self.assertTrue(all(isinstance(r, OutsideRow) for r in view.rows))
        self.assertEqual(sum(r.mass for r in view.rows), view.z)
        self.assertEqual(sum(r.mass for r in view.rows if r.winner == 2), view.win_mass)
        self.assertEqual({r.winner for r in view.rows}, {1, 2})


class ImpossibleTests(unittest.TestCase):
    def test_zero_mass_gives_none_never_a_substitute(self):
        view = _view(("mise", "couche"), p2=ALWAYS_CALLS)
        self.assertEqual(view.z, 0)
        self.assertIsNone(view.p_win)

    def test_none_if_and_only_if_zero_mass(self):
        for p2 in (NASH_P2, UNIFORM, ALWAYS_CALLS):
            for path in (*COMPLETE_PATHS, ("check", "mise")):
                view = _view(path, p2=p2)
                self.assertEqual(view.p_win is None, view.z == 0, (path, p2))

    def test_zero_mass_rows_are_kept(self):
        view = _view(("mise", "couche"))  # at Nash, J2 never folds R after a bet
        self.assertEqual(len(view.rows), 6)
        self.assertTrue(any(r.mass == 0 for r in view.rows))


class P2EntersTests(unittest.TestCase):
    def test_j2_cpd_changes_the_probability(self):
        different = [path for path in COMPLETE_PATHS if _view(path).p_win != _view(path, p2=UNIFORM).p_win]
        self.assertTrue(different)

    def test_function_does_not_receive_the_card_of_j2(self):
        self.assertEqual(list(inspect.signature(outside_view).parameters), ["p1", "p2", "a1", "a2", "a3"])


class IllegalPathTests(unittest.TestCase):
    def test_illegal_second_action_is_refused(self):
        with self.assertRaises(ValueError):
            outside_view(nash_p1(), NASH_P2, "mise", "check")

    def test_third_action_after_check_check_is_refused(self):
        with self.assertRaises(ValueError):
            outside_view(nash_p1(), NASH_P2, "check", "check", "suit")

    def test_third_action_must_be_a_branch(self):
        with self.assertRaises(ValueError):
            outside_view(nash_p1(), NASH_P2, "check", "mise", "mise")


if __name__ == "__main__":
    unittest.main()
