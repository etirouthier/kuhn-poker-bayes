"""Tests of the single game tree, net payoffs, alpha validation, and J2's decision layer."""

from __future__ import annotations

import inspect
import random
import subprocess
import sys
import unittest
from fractions import Fraction
from typing import Iterator, Optional

from kuhn_bayes.decision import (
    action_values,
    bayes_table,
    best_response,
    best_response_value,
    exploitation,
    game_value,
)
from kuhn_bayes.model import (
    CARDS,
    NASH_P2,
    PROFILES,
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


SIX_SITUATIONS = [
    # (a1, c2, posterior, ev first action, ev second action, tie, best actions, margin)
    ("mise", "V", {"D": F(0), "R": F(1)}, F(-2), F(-1), False, ["couche"], F(1)),
    ("mise", "D", {"V": F(1, 4), "R": F(3, 4)}, F(-1), F(-1), True, ["suit", "couche"], F(0)),
    ("mise", "R", {"V": F(1), "D": F(0)}, F(2), F(-1), False, ["suit"], F(3)),
    ("check", "V", {"D": F(2, 3), "R": F(1, 3)}, F(-1), F(-1), True, ["check", "mise"], F(0)),
    ("check", "D", {"V": F(5, 8), "R": F(3, 8)}, F(1, 4), F(-1, 8), False, ["check"], F(3, 8)),
    ("check", "R", {"V": F(5, 11), "D": F(6, 11)}, F(1), F(14, 11), False, ["mise"], F(3, 11)),
]


class BayesTables(unittest.TestCase):
    def test_table_mise_dame(self) -> None:
        table = bayes_table(nash_p1(F(1, 6)), "D", "mise")
        assert table is not None
        self.assertEqual([r.card for r in table.rows], ["V", "R"])
        self.assertEqual([r.prior for r in table.rows], [F(1, 2), F(1, 2)])
        self.assertEqual([r.likelihood for r in table.rows], [F(1, 6), F(1, 2)])
        self.assertEqual([r.product for r in table.rows], [F(1, 12), F(1, 4)])
        self.assertEqual(table.total, F(1, 3))
        self.assertEqual([r.posterior for r in table.rows], [F(1, 4), F(3, 4)])

    def test_posteriors_of_six_situations(self) -> None:
        for a1, c2, posterior, *_ in SIX_SITUATIONS:
            table = bayes_table(nash_p1(F(1, 6)), c2, a1)
            assert table is not None
            self.assertEqual({r.card: r.posterior for r in table.rows}, posterior, (a1, c2))

    def test_impossible_observation_is_none(self) -> None:
        p1 = nash_p1(F(0))
        for c2 in CARDS:
            self.assertIsNone(bayes_table(p1, c2, "mise"), c2)
        # theta = (0, 0, 1/4) with C2 = R: both candidates (V, D) never bet
        self.assertIsNone(bayes_table(P1Strategy({"V": F(0), "D": F(0), "R": F(1, 4)}, nash_p1().call), "R", "mise"))
        # theta = (1/6, 1, 1) with C2 = V: both candidates (D, R) always bet, "check" impossible
        self.assertIsNone(bayes_table(P1Strategy({"V": F(1, 6), "D": F(1), "R": F(1)}, nash_p1().call), "V", "check"))


class ActionValues(unittest.TestCase):
    def test_six_situations(self) -> None:
        p1 = nash_p1(F(1, 6))
        for a1, c2, _, ev1, ev2, tie, best, margin in SIX_SITUATIONS:
            values = action_values(p1, c2, a1)
            assert values is not None
            self.assertEqual([v.ev for v in values], [ev1, ev2], (a1, c2))
            br = best_response(values)
            self.assertEqual(list(br.actions), best, (a1, c2))
            self.assertEqual(br.tie, tie, (a1, c2))
            self.assertEqual(br.margin, margin, (a1, c2))

    def test_action_order(self) -> None:
        p1 = nash_p1(F(1, 6))
        self.assertEqual([v.action for v in action_values(p1, "R", "mise") or []], ["suit", "couche"])
        self.assertEqual([v.action for v in action_values(p1, "R", "check") or []], ["check", "mise"])

    def test_branches_of_check_roi_mise(self) -> None:
        values = action_values(nash_p1(F(1, 6)), "R", "check")
        assert values is not None
        mise = values[1]
        terms = {t.card: t for t in mise.terms}
        d = terms["D"]
        self.assertEqual(
            [(b.path, b.prob, b.gain) for b in d.branches],
            [(("check", "mise", "suit"), F(1, 2), 2), (("check", "mise", "couche"), F(1, 2), 1)],
        )
        self.assertEqual(d.value, F(3, 2))
        v = terms["V"]
        self.assertEqual([(b.path, b.prob, b.gain) for b in v.branches], [(("check", "mise", "couche"), F(1), 1)])

    def test_impossible_is_none(self) -> None:
        p1 = nash_p1(F(0))
        for c2 in CARDS:
            self.assertIsNone(action_values(p1, c2, "mise"))
        self.assertIsNone(action_values(P1Strategy({"V": F(0), "D": F(0), "R": F(1, 4)}, nash_p1().call), "R", "mise"))
        self.assertIsNone(action_values(P1Strategy({"V": F(1, 6), "D": F(1), "R": F(1)}, nash_p1().call), "V", "check"))

    def test_ev_ignores_j2(self) -> None:
        for fn in (bayes_table, action_values):
            names = list(inspect.signature(fn).parameters)
            self.assertEqual(names, ["p1", "c2", "a1"])
            for name in names:
                self.assertNotIn("p2", name)


class BestResponses(unittest.TestCase):
    def test_ties_on_alpha_grid(self) -> None:
        for alpha in (F(1, 12), F(1, 6), F(1, 4)):
            p1 = nash_p1(alpha)
            self.assertTrue(best_response(action_values(p1, "D", "mise")).tie, alpha)  # type: ignore[arg-type]
            self.assertTrue(best_response(action_values(p1, "V", "check")).tie, alpha)  # type: ignore[arg-type]
        self.assertTrue(best_response(action_values(nash_p1(F(1, 3)), "D", "check")).tie)  # type: ignore[arg-type]

    def test_nash_is_not_exploitable_on_alpha_grid(self) -> None:
        for alpha in (F(0), F(1, 12), F(1, 6), F(1, 4), F(1, 3)):
            p1 = nash_p1(alpha)
            self.assertEqual(game_value(p1, NASH_P2), F(1, 18), alpha)
            self.assertEqual(exploitation(p1), 0, alpha)


class Profiles(unittest.TestCase):
    def test_profile_values(self) -> None:
        h = F
        expected = {
            "bluffeur": ((h(1, 2), h(0), h(1, 2)), (h(0), h(1, 2), h(1))),
            "passif": ((h(1, 12), h(0), h(1, 6)), (h(0), h(1, 2), h(1))),
            "trop_prudent": ((h(1, 6), h(0), h(1, 2)), (h(0), h(1, 6), h(1))),
            "collant": ((h(1, 6), h(0), h(1, 2)), (h(1, 3), h(1), h(1))),
        }
        self.assertEqual(set(PROFILES), set(expected))
        for name, (theta, phi) in expected.items():
            self.assertEqual(tuple(PROFILES[name].bet[c] for c in CARDS), theta, name)
            self.assertEqual(tuple(PROFILES[name].call[c] for c in CARDS), phi, name)

    def test_exploitation_gains(self) -> None:
        self.assertEqual(exploitation(PROFILES["bluffeur"]), F(1, 9))
        self.assertEqual(exploitation(PROFILES["passif"]), F(1, 36))
        self.assertEqual(exploitation(PROFILES["trop_prudent"]), F(1, 9))
        self.assertEqual(exploitation(PROFILES["collant"]), F(1, 12))

    def test_collant_values(self) -> None:
        self.assertEqual(game_value(PROFILES["collant"], NASH_P2), F(11, 108))
        self.assertEqual(best_response_value(PROFILES["collant"]), F(5, 27))


def _estimate(theta: dict, phi: dict) -> P1Strategy:
    return P1Strategy(bet=theta, call=phi)


class PreparedStrategy(unittest.TestCase):
    """prepared_strategy: exact best response to an estimated CPD, with the facts the UI must say (D-06, D-08, D-16)."""

    def test_estimate_equal_to_the_true_cpd_is_the_oracle(self) -> None:
        # Referenced through the module: the target tests fail on the missing function, not on the import.
        from kuhn_bayes import decision

        p1 = PROFILES["bluffeur"]
        prepared = decision.prepared_strategy(p1)
        self.assertEqual(game_value(p1, prepared.strategy), best_response_value(p1))
        self.assertEqual(best_response_value(p1), F(1, 6))
        self.assertEqual(prepared.strategy.bet["V"], F(1, 2))  # V / check is an exact tie: indifferent, D-08
        by_situation = {(s.c2, s.a1): s for s in prepared.situations}
        self.assertTrue(by_situation[("V", "check")].tie)
        self.assertEqual(by_situation[("V", "check")].margin, 0)
        self.assertEqual(by_situation[("V", "check")].actions, ("check", "mise"))
        self.assertFalse(any(s.impossible or s.depends_on_start for s in prepared.situations))

    def test_situations_come_in_the_ui_order(self) -> None:
        from kuhn_bayes import decision

        prepared = decision.prepared_strategy(PROFILES["bluffeur"])
        expected = [(c2, a1) for c2 in CARDS for a1 in ("mise", "check")]
        self.assertEqual(list(decision.SITUATIONS), expected)
        self.assertEqual([(s.c2, s.a1) for s in prepared.situations], expected)

    def test_impossible_situation_plays_the_fallback_and_says_so(self) -> None:
        from kuhn_bayes import decision

        estimate = _estimate(
            {"V": F(0), "D": F(0), "R": F(1)}, {c: F(1, 2) for c in CARDS}
        )  # a bet from V or D is impossible: J2 holding R facing a bet has no posterior
        prepared = decision.prepared_strategy(estimate)
        by_situation = {(s.c2, s.a1): s for s in prepared.situations}
        r_mise = by_situation[("R", "mise")]
        self.assertTrue(r_mise.impossible)
        self.assertIsNone(r_mise.margin)
        self.assertEqual(r_mise.actions, ())
        self.assertFalse(r_mise.tie)
        self.assertEqual(prepared.strategy.call["R"], NASH_P2.call["R"])  # D-16: the Nash action, never a silent value
        other = decision.prepared_strategy(estimate, fallback=P2Strategy(call={c: F(1, 5) for c in CARDS}, bet=NASH_P2.bet))
        self.assertEqual(other.strategy.call["R"], F(1, 5))  # the fallback is the one passed in
        self.assertEqual([s for s in prepared.situations if s.impossible], [r_mise])

    def test_no_data_parameters_mark_only_the_check_situations_that_depend_on_the_start(self) -> None:
        from kuhn_bayes import decision

        estimate = _estimate({"V": F(1, 2), "D": F(0), "R": F(1, 2)}, {c: F(1, 2) for c in CARDS})
        no_data = frozenset({"phi_V", "phi_D", "phi_R"})
        prepared = decision.prepared_strategy(estimate, no_data)
        flags = {(s.c2, s.a1): s.depends_on_start for s in prepared.situations}
        for c2 in CARDS:
            self.assertFalse(flags[(c2, "mise")], c2)  # a bet leaves no decision to J1: phi never enters
        self.assertTrue(any(flags[(c2, "check")] for c2 in CARDS))
        # The corner rule against a brute-force sweep of the whole box: constant on the grid <=> not flagged.
        grid = [F(k, 4) for k in range(5)]
        for c2 in CARDS:
            others = [c for c in CARDS if c != c2]
            seen = set()
            for x in grid:
                for y in grid:
                    phi = {c2: F(1, 2), others[0]: x, others[1]: y}
                    values = action_values(_estimate(estimate.bet, phi), c2, "check")
                    best = best_response(values)  # type: ignore[arg-type]
                    seen.add((best.actions, best.tie))
            self.assertEqual(len(seen) > 1, flags[(c2, "check")], c2)

    def test_a_parameter_with_data_never_marks_a_situation(self) -> None:
        from kuhn_bayes import decision

        estimate = _estimate({"V": F(1, 2), "D": F(0), "R": F(1, 2)}, {c: F(1, 2) for c in CARDS})
        prepared = decision.prepared_strategy(estimate, frozenset({"phi_V"}))
        self.assertFalse(any(s.depends_on_start for s in prepared.situations if s.c2 == "V"))  # phi_V is not in V's check
        self.assertFalse(any(s.depends_on_start for s in prepared.situations if s.a1 == "mise"))

    def test_a_corner_that_makes_the_situation_impossible_counts_as_a_difference(self) -> None:
        from kuhn_bayes import decision

        # theta_V has no data and theta_D = 0: for J2 holding R facing a bet, theta_V = 0 would leave no explanation.
        estimate = _estimate({"V": F(1, 2), "D": F(0), "R": F(1, 2)}, {c: F(1, 2) for c in CARDS})
        prepared = decision.prepared_strategy(estimate, frozenset({"theta_V"}))
        by_situation = {(s.c2, s.a1): s for s in prepared.situations}
        self.assertFalse(by_situation[("R", "mise")].impossible)
        self.assertTrue(by_situation[("R", "mise")].depends_on_start)

    def test_unknown_no_data_name_is_rejected(self) -> None:
        from kuhn_bayes import decision

        with self.assertRaisesRegex(ValueError, "theta_X"):
            decision.prepared_strategy(PROFILES["bluffeur"], frozenset({"theta_X"}))

    def test_float_estimate_is_converted_exactly(self) -> None:
        from kuhn_bayes import decision

        x = 0.3141592653589793
        estimate = _estimate({"V": x, "D": 0.1, "R": 0.7}, {"V": 0.2, "D": 0.6, "R": 0.9})  # type: ignore[dict-item]
        exact = _estimate({c: F(v) for c, v in estimate.bet.items()}, {c: F(v) for c, v in estimate.call.items()})
        self.assertNotEqual(exact.bet["V"], F("0.3141592653589793"))  # the double, not the decimal text
        prepared = decision.prepared_strategy(estimate)
        for s in prepared.situations:
            self.assertFalse(s.tie, (s.c2, s.a1))  # no exact equality for arbitrary floats
            self.assertFalse(s.impossible, (s.c2, s.a1))
            self.assertIsInstance(s.margin, F)
            self.assertGreater(s.margin, 0)
            # the margin is computed from the exact value of each float, not from a rounded one
            best = best_response(action_values(exact, s.c2, s.a1))  # type: ignore[arg-type]
            self.assertEqual((s.actions, s.margin), (best.actions, best.margin), (s.c2, s.a1))
        for value in (*prepared.strategy.call.values(), *prepared.strategy.bet.values()):
            self.assertIn(value, (F(0), F(1)))

    def test_margin_is_the_exact_gap_between_the_two_actions(self) -> None:
        from kuhn_bayes import decision

        p1 = PROFILES["collant"]
        prepared = decision.prepared_strategy(p1)
        for s in prepared.situations:
            values = action_values(p1, s.c2, s.a1)
            best = best_response(values)  # type: ignore[arg-type]
            self.assertEqual((s.actions, s.tie, s.margin), (best.actions, best.tie, best.margin))

    def test_best_response_is_worth_the_oracle_value_for_every_profile(self) -> None:
        from kuhn_bayes import decision

        for name, p1 in (*PROFILES.items(), ("nash", nash_p1())):
            prepared = decision.prepared_strategy(p1)
            self.assertEqual(game_value(p1, prepared.strategy), best_response_value(p1), name)

    def test_at_nash_the_three_values_are_equal(self) -> None:
        from kuhn_bayes import decision

        p1 = nash_p1()
        value = game_value(p1, decision.prepared_strategy(p1).strategy)
        self.assertEqual(value, game_value(p1, NASH_P2))
        self.assertEqual(value, best_response_value(p1))
        self.assertEqual(value, F(1, 18))


if __name__ == "__main__":
    unittest.main()
