"""Tests of the exact inference reference: masses, Z and posterior of P(C1 | C2, A1)."""

from __future__ import annotations

import unittest
from fractions import Fraction
from unittest import mock

from kuhn_bayes import inference
from kuhn_bayes.decision import bayes_table
from kuhn_bayes.inference import evidence_masses
from kuhn_bayes.model import CARDS, NASH_P2, PROFILES, P1Strategy, P2Strategy, nash_p1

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


def _slices_sum_to_one(factor, scope_size: int) -> bool:
    """True when, for every assignment of the first `scope_size` variables, the cells over the rest sum to 1."""
    canon = factor.canonical()
    n_values = 1
    for name in canon["vars"][scope_size:]:
        n_values *= len(inference.DOMAINS[name])
    cells = [Fraction(c) for c in canon["cells"]]
    return all(sum(cells[i : i + n_values]) == 1 for i in range(0, len(cells), n_values))


class ReferenceFactorTests(unittest.TestCase):
    """The independent reference: dictionary factors built from the game tree, never from `outcomes()`."""

    def test_domains_are_derived_from_the_game_tree(self):
        self.assertEqual(inference.DOMAINS["C1"], CARDS)
        self.assertEqual(inference.DOMAINS["C2"], CARDS)
        self.assertEqual(inference.DOMAINS["A1"], ("mise", "check"))
        self.assertEqual(inference.DOMAINS["A2"], ("suit", "couche", "check", "mise"))
        self.assertEqual(inference.DOMAINS["A3"], ("suit", "couche", inference.NO_ACTION))
        self.assertEqual(inference.NO_ACTION, "aucun")
        self.assertEqual(inference.VARIABLES, ("C1", "C2", "A1", "A2", "A3"))

    def test_cpd_factors_have_the_scopes_and_sizes_of_the_network(self):
        factors = inference.cpd_factors(nash_p1(Fraction(1, 6)), NASH_P2)
        self.assertEqual(
            {name: (f.names, f.size()) for name, f in factors.items()},
            {
                "C1": (("C1",), 3),
                "C2": (("C1", "C2"), 9),
                "A1": (("C1", "A1"), 6),
                "A2": (("C2", "A1", "A2"), 24),
                "A3": (("C1", "A1", "A2", "A3"), 72),
            },
        )

    def test_every_cpd_slice_sums_to_one(self):
        for p1, p2 in ((nash_p1(Fraction(1, 6)), NASH_P2), (PROFILES["collant"], UNIFORM_P2)):
            factors = inference.cpd_factors(p1, p2)
            for name, f in factors.items():
                self.assertTrue(_slices_sum_to_one(f, len(f.names) - 1), name)

    def test_no_second_move_is_a_certain_event(self):
        # J1 mise, J2 suit: the hand is over, so A3 = aucun with probability 1 (the NO_ACTION slice sums to 1 too)
        a3 = inference.cpd_factors(nash_p1(Fraction(1, 6)), NASH_P2)["A3"]
        for c1 in CARDS:
            self.assertEqual(a3.cells[(c1, "mise", "suit", "aucun")], 1)
            self.assertEqual(a3.cells[(c1, "mise", "suit", "suit")], 0)
        # J1 check, J2 mise: J1 acts, A3 follows phi (Nash alpha = 1/6: phi_D = 1/2)
        self.assertEqual(a3.cells[("D", "check", "mise", "suit")], Fraction(1, 2))
        self.assertEqual(a3.cells[("D", "check", "mise", "couche")], Fraction(1, 2))
        self.assertEqual(a3.cells[("D", "check", "mise", "aucun")], 0)

    def test_a_strategy_outside_zero_one_is_refused(self):
        outside = P1Strategy(
            bet={"V": Fraction(3, 2), "D": Fraction(0), "R": Fraction(1, 2)},
            call={"V": Fraction(0), "D": Fraction(1, 2), "R": Fraction(1)},
        )
        with self.assertRaises(ValueError):
            inference.cpd_factors(outside, NASH_P2)

    def test_canonical_form_is_row_major_in_variable_order(self):
        small = inference.MiniFactor.build(("A1", "C1"), lambda a: Fraction(1 if a["A1"] == "mise" else 2))
        canon = small.canonical()
        self.assertEqual(canon["vars"], ["C1", "A1"])  # reordered to the canonical variable order
        self.assertEqual(canon["cells"], ["1", "2", "1", "2", "1", "2"])  # last variable varies fastest

    def test_reduce_sum_out_and_times(self):
        f = inference.MiniFactor.build(("C1", "A1"), lambda a: Fraction(1, 6) if a["A1"] == "mise" else Fraction(1, 3))
        self.assertEqual(f.reduce("A1", "mise").canonical(), {"vars": ["C1"], "cells": ["1/6", "1/6", "1/6"]})
        self.assertEqual(f.sum_out("A1").canonical(), {"vars": ["C1"], "cells": ["1/2", "1/2", "1/2"]})
        g = inference.MiniFactor.build(("A1",), lambda a: Fraction(2))
        self.assertEqual(f.times(g).total(), 2 * f.total())
        self.assertEqual(g.times(f).canonical(), f.times(g).canonical())

    def test_reduce_refuses_a_value_outside_the_domain(self):
        f = inference.MiniFactor.build(("C1",), lambda a: Fraction(1, 3))
        with self.assertRaises(ValueError):
            f.reduce("C1", "X")


class EliminationTablesTests(unittest.TestCase):
    NASH = nash_p1(Fraction(1, 6))

    def tables(self, order, c2="D", a1="mise", p1=None, p2=NASH_P2):
        return inference.elimination_tables(p1 or self.NASH, p2, c2, a1, order)

    def test_evidence_tables_of_a_queen_facing_a_bet(self):
        t = self.tables(("A2", "A3"))
        ev = t["evidence"]
        self.assertEqual(list(ev), ["f_C1", "f_C2|e", "f_A1|e", "f_A2|e", "f_A3|e"])
        self.assertEqual(ev["f_C1"], {"vars": ["C1"], "cells": ["1/3", "1/3", "1/3"]})
        self.assertEqual(ev["f_C2|e"], {"vars": ["C1"], "cells": ["1/2", "0", "1/2"]})
        self.assertEqual(ev["f_A1|e"], {"vars": ["C1"], "cells": ["1/6", "0", "1/2"]})
        self.assertEqual(ev["f_A2|e"], {"vars": ["A2"], "cells": ["1/3", "2/3", "0", "0"]})
        self.assertEqual(ev["f_A3|e"]["vars"], ["C1", "A2", "A3"])
        self.assertEqual(len(ev["f_A3|e"]["cells"]), 36)

    def test_order_a2_then_a3(self):
        t = self.tables(("A2", "A3"))
        first, second = t["steps"]
        self.assertEqual(first["eliminate"], "A2")
        self.assertEqual(first["product"]["vars"], ["C1", "A2", "A3"])
        self.assertEqual(len(first["product"]["cells"]), 36)
        self.assertEqual(first["result"], {"vars": ["C1", "A3"], "cells": ["0", "0", "1"] * 3})
        self.assertEqual(second["eliminate"], "A3")
        self.assertIsNone(second["product"])  # a single factor holds A3: nothing to multiply
        self.assertEqual(second["result"], {"vars": ["C1"], "cells": ["1", "1", "1"]})
        self.assertEqual(t["masses"], {"V": Fraction(1, 36), "D": Fraction(0), "R": Fraction(1, 12)})
        self.assertEqual(t["z"], Fraction(1, 9))

    def test_order_a3_then_a2(self):
        t = self.tables(("A3", "A2"))
        first, second = t["steps"]
        self.assertEqual(first["eliminate"], "A3")
        self.assertIsNone(first["product"])
        self.assertEqual(first["result"], {"vars": ["C1", "A2"], "cells": ["1"] * 12})
        self.assertEqual(second["eliminate"], "A2")
        self.assertEqual(second["product"]["vars"], ["C1", "A2"])
        self.assertEqual(len(second["product"]["cells"]), 12)
        self.assertEqual(second["result"], {"vars": ["C1"], "cells": ["1", "1", "1"]})
        self.assertEqual(t["masses"], {"V": Fraction(1, 36), "D": Fraction(0), "R": Fraction(1, 12)})
        self.assertEqual(t["z"], Fraction(1, 9))

    def test_masses_and_z_equal_the_enumeration_on_every_situation(self):
        for p1, p2 in ((nash_p1(Fraction(1, 6)), NASH_P2), (PROFILES["bluffeur"], UNIFORM_P2), (IMPOSSIBLE_BET, NASH_P2)):
            for c2 in CARDS:
                for a1 in ("mise", "check"):
                    ev = evidence_masses(p1, p2, c2, a1)
                    for order in (("A2", "A3"), ("A3", "A2")):
                        t = self.tables(order, c2, a1, p1, p2)
                        where = f"c2={c2} a1={a1} order={order}"
                        self.assertEqual(t["masses"], ev.masses, where)
                        self.assertEqual(t["z"], ev.z, where)

    def test_an_impossible_observation_has_zero_masses(self):
        # The zero comes from the evidence tables (J1 never bets V or D, and J2 holds R), not from a division:
        # every tau still sums its CPD to 1, and no posterior is built here.
        t = self.tables(("A2", "A3"), "R", "mise", IMPOSSIBLE_BET)
        self.assertEqual(t["z"], 0)
        self.assertEqual(t["masses"], {c: 0 for c in CARDS})
        self.assertEqual(t["evidence"]["f_A1|e"], {"vars": ["C1"], "cells": ["0", "0", "1/4"]})
        self.assertEqual(t["steps"][-1]["result"], {"vars": ["C1"], "cells": ["1", "1", "1"]})

    def test_an_order_that_is_not_a_permutation_is_refused(self):
        for order in (("A2",), ("A2", "A2"), ("A2", "C1"), ("A3", "A3"), ("A2", "A3", "A2"), ()):
            with self.assertRaises(ValueError, msg=str(order)):
                self.tables(order)

    def test_unknown_evidence_is_refused(self):
        with self.assertRaises(ValueError):
            self.tables(("A2", "A3"), c2="X")
        with self.assertRaises(ValueError):
            self.tables(("A2", "A3"), a1="suit")

    def test_the_reference_does_not_enumerate_outcomes(self):
        """Independence (T-02-09): with every enumeration replaced by a function that raises, the tables still come."""

        def boom(*args, **kwargs):
            raise AssertionError("the reference must not call outcomes()")

        with mock.patch("kuhn_bayes.inference.outcomes", boom), mock.patch("kuhn_bayes.model.outcomes", boom):
            factors = inference.cpd_factors(self.NASH, NASH_P2)
            t = self.tables(("A2", "A3"))
            with self.assertRaises(AssertionError):
                evidence_masses(self.NASH, NASH_P2, "D", "mise")  # the patch is live: only evidence_masses enumerates
        self.assertEqual(factors["A3"].size(), 72)
        self.assertEqual(t["z"], Fraction(1, 9))


class CliqueTablesTests(unittest.TestCase):
    """Clique tree {C1, C2, A1, A2} - {C1, A1, A2} - {C1, A1, A2, A3}, Shafer-Shenoy, evidence by indicator."""

    NASH = nash_p1(Fraction(1, 6))
    TABLE_IDS = ("psi_1", "psi_2", "mu_1_2", "mu_2_1", "beta_1", "beta_2")

    def tables(self, c2="D", a1="mise", p1=None, p2=NASH_P2):
        return inference.clique_tables(p1 or self.NASH, p2, c2, a1)

    def test_sizes_and_messages_of_a_queen_facing_a_bet(self):
        t = self.tables()
        sizes = {key: len(t["tables"][key]["cells"]) for key in self.TABLE_IDS}
        self.assertEqual(sizes, {"psi_1": 72, "psi_2": 72, "mu_1_2": 24, "mu_2_1": 24, "beta_1": 72, "beta_2": 72})
        self.assertEqual(t["tables"]["psi_1"]["vars"], ["C1", "C2", "A1", "A2"])
        self.assertEqual(t["tables"]["psi_2"]["vars"], ["C1", "A1", "A2", "A3"])
        self.assertEqual(t["tables"]["mu_1_2"]["vars"], ["C1", "A1", "A2"])
        self.assertEqual(t["tables"]["mu_2_1"]["cells"], ["1"] * 24)  # J1's last move is a CPD: it sums to 1
        self.assertEqual(sum(Fraction(x) for x in t["tables"]["mu_1_2"]["cells"]), Fraction(1, 9))
        self.assertEqual(t["z"], Fraction(1, 9))
        self.assertEqual(t["masses"], {"V": Fraction(1, 36), "D": Fraction(0), "R": Fraction(1, 12)})

    def test_evidence_multiplies_by_an_indicator_it_does_not_shrink_the_cliques(self):
        psi_1 = self.tables()["tables"]["psi_1"]
        cells = [Fraction(x) for x in psi_1["cells"]]
        self.assertEqual(len(cells), 72)
        self.assertEqual(sum(1 for x in cells if x != 0) > 0, True)
        # a cell whose C2 or A1 contradicts the evidence is zero: (C1, C2, A1, A2) row-major, C2 = D, A1 = mise
        index = {c: i for i, c in enumerate(CARDS)}
        a1_domain = inference.DOMAINS["A1"]
        a2_domain = inference.DOMAINS["A2"]
        for c1 in CARDS:
            for c2 in CARDS:
                for a1 in a1_domain:
                    for a2 in a2_domain:
                        at = ((index[c1] * 3 + index[c2]) * len(a1_domain) + a1_domain.index(a1)) * len(a2_domain)
                        x = cells[at + a2_domain.index(a2)]
                        if c2 != "D" or a1 != "mise":
                            self.assertEqual(x, 0, (c1, c2, a1, a2))

    def test_beliefs_agree_on_the_separator_and_give_the_masses(self):
        t = self.tables()
        self.assertEqual(t["sep_1"], t["sep_2"])  # sum of beta_1 over C2 equals sum of beta_2 over A3, cell by cell
        self.assertEqual(t["sep_1"]["vars"], ["C1", "A1", "A2"])
        self.assertEqual(t["sep_1"], t["tables"]["mu_1_2"])  # mu_{2->1} is 1: the beliefs there are mu_{1->2}

    def test_impossible_observation_has_z_zero_and_no_division(self):
        t = self.tables("R", "mise", IMPOSSIBLE_BET)
        self.assertEqual(t["z"], 0)
        self.assertEqual(t["masses"], {c: 0 for c in CARDS})
        self.assertEqual(set(t["tables"]["mu_1_2"]["cells"]), {"0"})
        self.assertEqual(set(t["tables"]["beta_2"]["cells"]), {"0"})

    def test_masses_and_z_equal_the_enumeration_and_the_elimination_on_every_situation(self):
        for p1, p2 in ((self.NASH, NASH_P2), (PROFILES["bluffeur"], UNIFORM_P2), (IMPOSSIBLE_BET, NASH_P2)):
            for c2 in CARDS:
                for a1 in ("mise", "check"):
                    where = f"c2={c2} a1={a1}"
                    ev = evidence_masses(p1, p2, c2, a1)
                    t = self.tables(c2, a1, p1, p2)
                    self.assertEqual(t["masses"], ev.masses, where)
                    self.assertEqual(t["z"], ev.z, where)
                    self.assertEqual(sum(Fraction(x) for x in t["tables"]["mu_1_2"]["cells"]), ev.z, where)
                    self.assertEqual(t["sep_1"], t["sep_2"], where)
                    self.assertEqual(t["z"], inference.elimination_tables(p1, p2, c2, a1, ("A2", "A3"))["z"], where)

    def test_the_clique_tables_do_not_enumerate_outcomes(self):
        def boom(*args, **kwargs):
            raise AssertionError("the reference must not call outcomes()")

        with mock.patch("kuhn_bayes.inference.outcomes", boom), mock.patch("kuhn_bayes.model.outcomes", boom):
            t = self.tables()
        self.assertEqual(t["z"], Fraction(1, 9))

    def test_unknown_evidence_is_refused(self):
        with self.assertRaises(ValueError):
            self.tables(c2="X")
        with self.assertRaises(ValueError):
            self.tables(a1="suit")


if __name__ == "__main__":
    unittest.main()
