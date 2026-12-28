"""Tests of the fixture exporter: determinism, staleness detection, committed fixtures up to date."""

from __future__ import annotations

import json
import tempfile
import unittest
from fractions import Fraction
from unittest import mock
from pathlib import Path

from kuhn_bayes.model import nash_p1
from scripts.export_fixtures import BUILDERS, FIXTURE_DIR, check, render_all, write_all

FORBIDDEN_KEYS = {"timestamp", "date", "commit", "python"}


def _keys(node: object):
    """Every dict key found anywhere in a JSON value."""
    if isinstance(node, dict):
        for key, value in node.items():
            yield key
            yield from _keys(value)
    elif isinstance(node, list):
        for item in node:
            yield from _keys(item)


class FixtureTests(unittest.TestCase):
    def test_render_all_is_deterministic(self):
        self.assertEqual(render_all(), render_all())

    def test_every_builder_is_rendered(self):
        self.assertEqual(set(render_all()), set(BUILDERS))
        self.assertTrue(
            {
                "payoffs.json",
                "outcomes.json",
                "calculator.json",
                "elimination.json",
                "joint.json",
                "outside.json",
                "em_stop.json",
                "best_response.json",
                "match.json",
                "posterior.json",
                "agents.json",
            }
            <= set(BUILDERS)
        )

    def test_posterior_builder_is_deterministic_without_its_cache(self):
        from scripts import export_fixtures

        # one run through the cache (shared with render_all) against one fresh run, seeded Monte-Carlo included
        cached = export_fixtures.dump(export_fixtures.build_posterior())
        self.assertEqual(cached, export_fixtures.dump(export_fixtures.build_posterior.__wrapped__()))

    def test_posterior_action_values(self):
        fixture = json.loads(render_all()["posterior.json"])["action_values"]
        constants = {("V", "mise", "suit"): "-2", ("V", "mise", "couche"): "-1", ("D", "mise", "couche"): "-1",
                     ("R", "mise", "suit"): "2", ("R", "mise", "couche"): "-1", ("V", "check", "check"): "-1",
                     ("R", "check", "check"): "1"}
        self.assertGreaterEqual(len(fixture["fixed"]), 2)
        for case in fixture["fixed"]:
            self.assertEqual(len(case["values"]), 12)
            for row in case["values"]:
                key = (row["c2"], row["a1"], row["a2"])
                if key in constants:
                    self.assertEqual(row["value"], constants[key], key)
        self.assertGreaterEqual(len(fixture["posterior"]), 2)
        for record in fixture["posterior"]:
            self.assertGreaterEqual(record["n"], 100_000)
            self.assertGreater(record["stderr"], 0)
            self.assertLess(record["q025"], record["mean"])
            self.assertLess(record["mean"], record["q975"])

    def test_posterior_shape_and_invariants(self):
        fixture = json.loads(render_all()["posterior.json"])
        self.assertEqual(fixture["params"], ["theta_V", "theta_D", "theta_R", "phi_V", "phi_D", "phi_R"])
        self.assertEqual(sorted(fixture["priors"]), ["flat", "spec", "wrong"])
        self.assertGreaterEqual(len(fixture["datasets"]), 6)
        for dataset in fixture["datasets"]:
            self.assertEqual(sorted(dataset["records"]), ["flat", "spec", "wrong"], dataset["name"])
            for record in dataset["records"].values():
                self.assertLessEqual(record["components"]["unaggregated"], 2000)
                self.assertLessEqual(record["components"]["aggregated"], record["components"]["unaggregated"])
                for param in fixture["params"]:
                    self.assertLess(record["q025"][param], Fraction(record["mean"][param]))
                    self.assertGreater(record["q975"][param], Fraction(record["mean"][param]))
                    self.assertTrue(0 <= Fraction(record["cdf_half"][param]) <= 1)

    def test_agents_shape_and_invariants(self):
        fixture = json.loads(render_all()["agents.json"])
        self.assertEqual(fixture["params"], ["theta_V", "theta_D", "theta_R", "phi_V", "phi_D", "phi_R"])
        self.assertEqual(sorted(fixture["priors"]), ["flat", "spec", "wrong"])
        self.assertEqual(fixture["tolerance"], 1e-12)
        self.assertEqual([d["name"] for d in fixture["datasets"]], ["aucune_main", "nash_s5_n30"])
        gap = 0.0
        for dataset in fixture["datasets"]:
            self.assertEqual(sorted(dataset["records"]), ["flat", "spec", "wrong"], dataset["name"])
            for prior, record in dataset["records"].items():
                where = (dataset["name"], prior)
                self.assertEqual(sorted(record["moments"]), ["D", "R", "V"], where)
                self.assertGreater(record["f"], 0, where)
                self.assertEqual(len(record["contexts"]), 6, where)
                for ctx in record["contexts"]:
                    actions = ("suit", "couche") if ctx["a1"] == "mise" else ("check", "mise")
                    self.assertEqual(sorted(ctx["plugin"]), sorted(actions), where)
                    self.assertEqual(sorted(ctx["bayes"]), sorted(actions), where)
                    self.assertEqual(sorted(ctx["kg"]), sorted(actions), where)
                    for action in actions:
                        self.assertGreaterEqual(ctx["kg"][action], 0, (where, ctx["c2"], ctx["a1"], action))
                        if (ctx["a1"], action) != ("check", "mise"):
                            self.assertEqual(ctx["plugin"][action], ctx["bayes"][action], where)
                        else:
                            gap = max(gap, abs(ctx["plugin"][action] - ctx["bayes"][action]))
                    if ctx["a1"] == "mise":
                        self.assertEqual(ctx["kg"]["couche"], 0, where)
        self.assertGreater(gap, 1e-6)
        self.assertEqual(len(fixture["regret"]), 12)
        for case in fixture["regret"]:
            self.assertEqual(len(case["rows"]), 6, case["name"])
            for row in case["rows"]:
                self.assertGreaterEqual(min(row["regret"].values()), 0, case["name"])
                self.assertEqual(min(row["regret"].values()), 0, case["name"])
                self.assertEqual(sorted(row["values"]), sorted(row["regret"]), case["name"])
        aggregates = {a["name"]: a for a in fixture["aggregate"]}
        self.assertGreaterEqual(len(aggregates), 4)
        one = aggregates["un_seul"]
        self.assertEqual(one["values"], [3.5])
        self.assertEqual(one["mean"], 3.5)
        for key in ("stdev", "p05", "p95"):
            self.assertIsNone(one[key], key)
        for name, a in aggregates.items():
            if name != "un_seul":
                self.assertLess(a["p05"], a["p95"], name)

    def test_match_shape_and_invariants(self):
        fixture = json.loads(render_all()["match.json"])
        self.assertEqual(fixture["z_95"], 1.96)
        self.assertEqual(len(fixture["cases"]), 2)
        self.assertEqual([c["true_profile"] for c in fixture["cases"]], ["trop_prudent", "bluffeur"])
        for case in fixture["cases"]:
            ids = ["em", "naive", "nash", "oracle"]
            self.assertEqual(sorted(case["strategies"]), sorted(ids))
            self.assertEqual(len(case["scripts"]), 200)
            self.assertEqual(len(case["plays"]), 200)
            gains = {i: [p[i]["j2"] for p in case["plays"]] for i in ids}
            for i in ids:
                self.assertTrue(all(g in range(-2, 3) for g in gains[i]), i)
                self.assertEqual(case["summaries"][i]["n"], 200)
                self.assertAlmostEqual(case["summaries"][i]["mean"], sum(gains[i]) / 200, delta=1e-12)
            for play in case["plays"]:
                self.assertEqual(len({play[i]["a1"] for i in ids}), 1)  # J1 opens the same way against every J2
            self.assertEqual(sorted(case["gaps"]), ["em", "naive", "oracle"])
            for i in ("em", "naive", "oracle"):
                paired = [a - b for a, b in zip(gains[i], gains["nash"])]
                self.assertAlmostEqual(case["gaps"][i]["mean"], sum(paired) / 200, delta=1e-12)
            for s in case["scripts"]:
                self.assertTrue(all(0 <= s[u] < 1 for u in ("u_a1", "u_tie", "u_a3")))
                self.assertNotEqual(s["c1"], s["c2"])
        # the oracle of each case is the exact best response to the true J1 (calculator.json)
        calc = {v["profile"]: v for v in json.loads(render_all()["calculator.json"])["values"]}
        for case in fixture["cases"]:
            self.assertEqual(case["exact"]["oracle"], calc[case["true_profile"]]["best_response_j2"])
            self.assertEqual(case["exact"]["nash"], calc[case["true_profile"]]["nash_j2"])
        first = fixture["cases"][0]  # J2 never bets after a check: every phi starts from 1/2
        self.assertEqual(first["history"], "trop_prudent_j2_jamais_mise_s3_n200")

    def test_match_export_stops_when_j1_opens_differently_against_two_j2(self):
        from scripts import export_fixtures

        real = export_fixtures.play_script

        def leaky(p1, p2, script):
            played = real(p1, p2, script)
            if p2 is export_fixtures.NASH_P2:  # a J2-dependent a1: the common random numbers are broken
                return type(played)("check" if played.a1 == "mise" else "mise", played.a2, played.a3, played.j2)
            return played

        with mock.patch.object(export_fixtures, "play_script", leaky):
            with self.assertRaises(SystemExit) as raised:
                export_fixtures.build_match()
        self.assertIn("premiere action", str(raised.exception))

    def test_best_response_shape_and_coverage(self):
        fixture = json.loads(render_all()["best_response.json"])
        self.assertEqual([p["name"] for p in fixture["true_profiles"]], ["bluffeur", "passif", "trop_prudent", "collant", "nash_alpha_1_6"])
        situations = [s for case in fixture["cases"] for s in case["situations"]]
        self.assertTrue(any(s["impossible"] for s in situations))
        self.assertTrue(any(s["depends_on_start"] for s in situations))
        self.assertTrue(any(s["tie"] for s in situations))
        # best_response_value of each true J1 (calculator.json): Nash value 1/18 plus the exploitation
        oracle_value = {"bluffeur": "1/6", "passif": "1/12", "trop_prudent": "1/6", "collant": "5/27", "nash_alpha_1_6": "1/18"}
        for case in fixture["cases"]:
            self.assertEqual([(s["c2"], s["a1"]) for s in case["situations"]], [(c, a) for c in "VDR" for a in ("mise", "check")])
            self.assertEqual(sorted(case["values"]), sorted(p["name"] for p in fixture["true_profiles"]))
            for s in case["situations"]:
                # impossible <=> no margin and no action; a tie has margin 0 and two actions (D-08, D-16)
                self.assertEqual(s["impossible"], s["margin"] is None)
                self.assertEqual(s["impossible"], s["actions"] == [])
                self.assertEqual(s["tie"], len(s["actions"]) == 2)
            if case["name"].startswith("oracle_"):  # the best response to the true CPD earns the oracle value
                profile = case["name"][len("oracle_"):]
                self.assertEqual(case["values"][profile], oracle_value[profile], case["name"])
        no_data = {c["name"]: c["no_data"] for c in fixture["cases"]}
        self.assertEqual(no_data["bord_phi_sans_donnee"]["phi"], ["V", "D", "R"])
        self.assertEqual(no_data["em_trop_prudent_j2_jamais_mise_s3_n200"]["phi"], ["V", "D", "R"])
        self.assertTrue(all(c["exact"] == c["name"].startswith("oracle_") for c in fixture["cases"]))

    def test_em_stop_shape_and_no_data(self):
        cases = json.loads(render_all()["em_stop.json"])["cases"]
        self.assertEqual(len(cases), 5)
        self.assertEqual([c["converged"] for c in cases], [True, True, True, True, False])
        for case in cases:
            self.assertEqual(case["stop_k"], len(case["trace"]) - 1, case["name"])
            self.assertLessEqual(case["stop_k"], case["iterations"], case["name"])
            for kind in ("theta", "phi"):
                for c in ("V", "D", "R"):
                    # null exactly when the total EM weight of the parameter is 0 (D-06), never a substituted value
                    weight = case["weights"]["bet" if kind == "theta" else "call"][c]
                    self.assertEqual(case[kind][c] is None, c in case["no_data"][kind], case["name"])
                    self.assertEqual(sum(weight) == 0, c in case["no_data"][kind], case["name"])
        capped = cases[-1]
        self.assertEqual((capped["iterations"], capped["stop_k"]), (20, 20))
        never_bets = next(c for c in cases if c["name"] == "trop_prudent_j2_jamais_mise_s3_n200")
        self.assertEqual(never_bets["no_data"]["phi"], ["V", "D", "R"])
        self.assertEqual(never_bets["phi"], {"V": None, "D": None, "R": None})
        self.assertEqual(never_bets["no_data"]["theta"], [])  # a1 is always observed
        self.assertEqual(never_bets["informative"]["call"], {"V": 0, "D": 0, "R": 0})

    def test_em_stop_refuses_a_knife_edge_stop(self):
        from scripts import export_fixtures

        real = export_fixtures.EM_STOP_TOL
        # tol just above a recorded gain: that stop iteration now sits within 1e-3 tol of the tolerance
        with mock.patch.object(export_fixtures, "EM_STOP_TOL", 1.0000005 * 9.812595180846984e-10):
            with self.assertRaises(SystemExit) as raised:
                export_fixtures.build_em_stop()
        self.assertIn("arete de couteau", str(raised.exception))
        self.assertEqual(real, export_fixtures.EM_STOP_TOL)

    def test_outside_shape_and_impossible_cases(self):
        outside = json.loads(render_all()["outside.json"])
        self.assertEqual(len(outside["profiles"]), 11)
        self.assertEqual(sorted(outside["p2"]), ["nash", "toujours_suit", "uniforme"])
        self.assertEqual(outside["prior_nash"], "55/108")
        self.assertEqual(len(outside["cases"]), 198)
        for case in outside["cases"]:
            # p_win is null exactly when the observed path has no mass (D-15)
            self.assertEqual(case["p_win"] is None, case["z"] == "0", case["profile"])
        impossible = [c for c in outside["cases"] if c["p_win"] is None]
        self.assertTrue(any(c["p2"] == "toujours_suit" and (c["a1"], c["a2"]) == ("mise", "couche") for c in impossible))

    def test_estimation_fixtures_are_rendered(self):
        rendered = render_all()
        for name in ("estep.json", "datasets.json", "estimators.json"):
            self.assertIn(name, rendered)

    def test_write_then_check_is_clean(self):
        with tempfile.TemporaryDirectory() as tmp:
            write_all(Path(tmp))
            self.assertEqual(check(Path(tmp)), [])

    def test_modified_byte_is_stale(self):
        with tempfile.TemporaryDirectory() as tmp:
            write_all(Path(tmp))
            path = Path(tmp) / "payoffs.json"
            path.write_bytes(path.read_bytes() + b" ")
            problems = check(Path(tmp))
            self.assertEqual(len(problems), 1)
            self.assertIn("perimee", problems[0])

    def test_deleted_file_is_missing(self):
        with tempfile.TemporaryDirectory() as tmp:
            write_all(Path(tmp))
            (Path(tmp) / "calculator.json").unlink()
            problems = check(Path(tmp))
            self.assertEqual(len(problems), 1)
            self.assertIn("absente", problems[0])

    def test_extra_file_is_reported(self):
        with tempfile.TemporaryDirectory() as tmp:
            write_all(Path(tmp))
            (Path(tmp) / "extra.json").write_text("{}")
            problems = check(Path(tmp))
            self.assertEqual(len(problems), 1)
            self.assertIn("en trop", problems[0])

    def test_failed_invariant_writes_nothing(self):
        def broken() -> dict:
            raise SystemExit("invariant casse")

        with tempfile.TemporaryDirectory() as tmp:
            with mock.patch.dict(BUILDERS, {"payoffs.json": broken}):
                with self.assertRaises(SystemExit):
                    write_all(Path(tmp))
            self.assertEqual(list(Path(tmp).iterdir()), [])

    def test_committed_fixtures_are_up_to_date(self):
        self.assertEqual(check(FIXTURE_DIR), [])

    def test_no_meta_variable_in_any_fixture(self):
        for name, data in render_all().items():
            found = FORBIDDEN_KEYS & set(_keys(json.loads(data)))
            self.assertEqual(found, set(), f"{name} contient {found}")

    def test_calculator_shape_and_impossible_cases(self):
        calc = json.loads(render_all()["calculator.json"])
        self.assertEqual(len(calc["profiles"]), 11)
        self.assertEqual(len(calc["cases"]), 66)
        self.assertEqual(len(calc["values"]), 11)
        for case in calc["cases"]:
            # impossible <=> no table, and then no actions and no best response either (D-05)
            self.assertEqual(case["impossible"], case["table"] is None)
            self.assertEqual(case["impossible"], case["actions"] is None)
            self.assertEqual(case["impossible"], case["best"] is None)
        impossible = {(c["profile"], c["c2"], c["a1"]) for c in calc["cases"] if c["impossible"]}
        self.assertIn(("libre_mise_impossible", "R", "mise"), impossible)
        self.assertIn(("libre_check_impossible", "V", "check"), impossible)
        self.assertEqual({p for p, _, a1 in impossible if p.startswith("nash")}, {"nash_alpha_0"})

    def test_elimination_has_six_detailed_cases_with_both_orders(self):
        elim = json.loads(render_all()["elimination.json"])
        self.assertEqual(len(elim["cases"]), 6)
        self.assertEqual({c["p2"] for c in elim["cases"]}, {"nash", "uniforme"})
        self.assertEqual(elim["p2_uniforme"]["call"], {"V": "1/2", "D": "1/2", "R": "1/2"})
        for case in elim["cases"]:
            # JSON keys are sorted by the exporter: the set is what matters, the cells keep their order
            self.assertEqual(
                sorted(case["evidence"]), sorted(["f_C1", "f_C2|e", "f_A1|e", "f_A2|e", "f_A3|e"]), case["name"]
            )
            self.assertEqual(sorted(case["orders"]), ["A2,A3", "A3,A2"], case["name"])
            for order in case["orders"].values():
                self.assertEqual(len(order["steps"]), 2)
                for step in order["steps"]:
                    for table in (step["product"], step["result"]):
                        if table is not None:  # row-major: one cell per assignment of the listed variables
                            self.assertGreater(len(table["cells"]), 0)
        self.assertTrue(any("impossible" in c["name"] for c in elim["cases"]))

    def test_elimination_export_stops_when_the_reference_disagrees_with_the_enumeration(self):
        from fractions import Fraction

        from scripts import export_fixtures

        real = export_fixtures.elimination_tables

        def wrong_masses(p1, p2, c2, a1, order):
            tables = real(p1, p2, c2, a1, order)
            tables["masses"] = {c: x + Fraction(1, 1000) for c, x in tables["masses"].items()}
            return tables

        with tempfile.TemporaryDirectory() as tmp:
            with mock.patch.object(export_fixtures, "elimination_tables", wrong_masses):
                with self.assertRaises(SystemExit):
                    write_all(Path(tmp))
            self.assertEqual(list(Path(tmp).iterdir()), [])  # nothing is written

    def test_elimination_cases_carry_the_six_clique_tables(self):
        elim = json.loads(render_all()["elimination.json"])
        sizes = {"psi_1": 72, "psi_2": 72, "mu_1_2": 24, "mu_2_1": 24, "beta_1": 72, "beta_2": 72}
        for case in elim["cases"]:
            self.assertEqual(sorted(case["cliques"]), sorted(sizes), case["name"])
            for key, size in sizes.items():
                self.assertEqual(len(case["cliques"][key]["cells"]), size, f"{case['name']} / {key}")

    def test_elimination_export_stops_when_the_clique_tree_disagrees_with_the_enumeration(self):
        from fractions import Fraction

        from scripts import export_fixtures

        real = export_fixtures.clique_tables

        def wrong_z(p1, p2, c2, a1):
            tables = real(p1, p2, c2, a1)
            tables["z"] = tables["z"] + Fraction(1, 1000)
            return tables

        with tempfile.TemporaryDirectory() as tmp:
            with mock.patch.object(export_fixtures, "clique_tables", wrong_z):
                with self.assertRaises(SystemExit):
                    write_all(Path(tmp))
            self.assertEqual(list(Path(tmp).iterdir()), [])  # nothing is written

    def test_elimination_export_stops_when_the_beliefs_disagree_on_the_separator(self):
        from scripts import export_fixtures

        real = export_fixtures.clique_tables

        def incoherent(p1, p2, c2, a1):
            tables = real(p1, p2, c2, a1)
            tables["sep_2"] = {"vars": tables["sep_2"]["vars"], "cells": ["0"] * len(tables["sep_2"]["cells"])}
            return tables

        with tempfile.TemporaryDirectory() as tmp:
            with mock.patch.object(export_fixtures, "clique_tables", incoherent):
                with self.assertRaises(SystemExit):
                    write_all(Path(tmp))
            self.assertEqual(list(Path(tmp).iterdir()), [])

    def test_joint_shape_and_invariants(self):
        rendered = render_all()
        joint = json.loads(rendered["joint.json"])
        calc = json.loads(rendered["calculator.json"])
        self.assertEqual(joint["natural_base"], 1000)
        self.assertEqual(len(joint["profiles"]), 11)
        self.assertEqual(len(joint["situations"]), 66)
        self.assertEqual(
            [(s["profile"], s["c2"], s["a1"]) for s in joint["situations"]],
            [(c["profile"], c["c2"], c["a1"]) for c in calc["cases"]],
        )  # same situations, same order as calculator.json
        impossible = 0
        for s in joint["situations"]:
            where = (s["profile"], s["c2"], s["a1"])
            self.assertEqual(sorted(s["levels"]), ["a1", "all", "none"], where)
            for name, level in s["levels"].items():
                self.assertEqual(level["impossible"], level["cells"]["V"]["V"] is None, (*where, name))
                impossible += level["impossible"]
            self.assertEqual(s["levels"]["all"]["impossible"], s["frequencies"]["posterior"] is None, where)
        self.assertGreaterEqual(impossible, 5)
        self.assertTrue(joint["j2_independent"])

    def test_joint_export_stops_when_the_rounding_is_wrong(self):
        from scripts import export_fixtures

        real = export_fixtures.natural_frequencies

        def banker(*args, **kwargs):
            out = real(*args, **kwargs)
            out["a1"] = {c: {**x, "rounded": x["rounded"] + 1} for c, x in out["a1"].items()}  # not half-up
            return out

        with tempfile.TemporaryDirectory() as tmp:
            with mock.patch.object(export_fixtures, "natural_frequencies", banker):
                with self.assertRaises(SystemExit):
                    write_all(Path(tmp))
            self.assertEqual(list(Path(tmp).iterdir()), [])

    def test_joint_export_stops_when_the_joint_law_depends_on_j2(self):
        from scripts import export_fixtures

        real = export_fixtures.joint_levels

        def leaky(p1, c2, a1, p2=export_fixtures.NASH_P2):
            if p2 is export_fixtures.UNIFORM_P2:  # a J2-dependent quantity leaks in: another J1 under this J2
                p1 = export_fixtures.P1Strategy(
                    bet={c: Fraction(1, 2) for c in export_fixtures.CARDS},
                    call={c: Fraction(1, 2) for c in export_fixtures.CARDS},
                )
            return real(p1, c2, a1, p2)

        with tempfile.TemporaryDirectory() as tmp:
            with mock.patch.object(export_fixtures, "joint_levels", leaky):
                with self.assertRaises(SystemExit) as raised:
                    write_all(Path(tmp))
            self.assertIn("strategie de J2", str(raised.exception))
            self.assertEqual(list(Path(tmp).iterdir()), [])

    def test_j2_independence_check_compares_against_the_enumeration_not_itself(self):
        from scripts import export_fixtures

        p1 = nash_p1(Fraction(1, 6))
        levels = export_fixtures.joint_levels(p1, "D", "mise", export_fixtures.NASH_P2)
        freq = export_fixtures.natural_frequencies(p1, "D", "mise", export_fixtures.NASH_P2)
        export_fixtures._check_j2_independent("test", p1, "D", "mise", levels, freq)  # a real J1 passes

        real = export_fixtures.evidence_masses

        def leaky(p1, p2, c2, a1):
            out = real(p1, p2, c2, a1)
            if p2 is export_fixtures.UNIFORM_P2 and out.posterior is not None:  # the enumeration sees J2
                posterior = dict(out.posterior)
                posterior["V"], posterior["R"] = posterior["R"], posterior["V"]
                return type(out)(out.masses, out.z, posterior)
            return out

        with mock.patch.object(export_fixtures, "evidence_masses", leaky):
            with self.assertRaises(SystemExit) as raised:
                export_fixtures._check_j2_independent("test", p1, "D", "mise", levels, freq)
        self.assertIn("strategie de J2", str(raised.exception))

    def test_outcomes_cover_ten_cases(self):
        cases = json.loads(render_all()["outcomes.json"])["cases"]
        self.assertEqual(len(cases), 10)
        for case in cases:
            self.assertEqual(case["total"], "1")
            self.assertEqual(len(case["outcomes"]), 30)

    def test_payoffs_are_zero_sum_and_game_value_is_one_eighteenth(self):
        payoffs = json.loads(render_all()["payoffs.json"])
        self.assertEqual(len(payoffs["leaves"]), 30)
        for leaf in payoffs["leaves"]:
            self.assertEqual(leaf["j1"] + leaf["j2"], 0)
        self.assertEqual({v["j2"] for v in payoffs["values"]}, {"1/18"})

    def test_estep_has_four_cases_and_an_impossible_hand(self):
        cases = json.loads(render_all()["estep.json"])["cases"]
        self.assertEqual([c["name"] for c in cases], ["nash_1_6", "collant", "quelconque", "bord"])
        for case in cases:
            self.assertEqual(len(case["hands"]), 6)
            for hand in case["hands"]:
                if hand["posterior"] is not None:
                    self.assertAlmostEqual(sum(hand["posterior"].values()), 1, delta=1e-12)
        bord = {(h["c2"], h["a1"]): h["posterior"] for h in cases[3]["hands"]}
        self.assertIsNone(bord[("R", "mise")])  # theta_V = theta_D = 0: a bet from V or D is impossible

    def test_datasets_are_seeded_histories(self):
        datasets = json.loads(render_all()["datasets.json"])["datasets"]
        self.assertEqual(
            [(d["name"], d["seed"], d["n"]) for d in datasets],
            [("nash_1_6_s0_n200", 0, 200), ("bluffeur_s1_n200", 1, 200), ("collant_s7_n50", 7, 50)],
        )
        for d in datasets:
            self.assertEqual(len(d["hands"]), d["n"])
            self.assertTrue(any(h["c1"] is None for h in d["hands"]))

    def test_naive_null_means_no_revealed_observation(self):
        results = {r["dataset"]: r for r in json.loads(render_all()["estimators.json"])["results"]}
        nash = results["nash_1_6_s0_n200"]
        self.assertIsNone(nash["naive"]["phi"]["V"])  # Nash J1 never calls with V: no revealed phi_V
        datasets = {d["name"]: d for d in json.loads(render_all()["datasets.json"])["datasets"]}
        revealed_v_calls = [
            h for h in datasets["nash_1_6_s0_n200"]["hands"]
            if h["c1"] == "V" and h["a1"] == "check" and h["a2"] == "mise"
        ]
        self.assertEqual(revealed_v_calls, [])
        for other in ("bluffeur_s1_n200", "collant_s7_n50"):
            self.assertTrue(all(v is None or 0 <= v <= 1 for p in ("theta", "phi") for v in results[other]["naive"][p].values()))

    def test_em_traces_are_fixed_length_and_log_posterior_is_monotone(self):
        results = json.loads(render_all()["estimators.json"])["results"]
        self.assertEqual(len(results), 3)
        for r in results:
            for key in ("em_ml", "em_map"):
                trace = r[key]["trace"]
                self.assertEqual(len(trace), 51, f"{r['dataset']} / {key}")
                self.assertEqual([s["k"] for s in trace], list(range(51)))
                for prev, step in zip(trace, trace[1:]):
                    self.assertGreaterEqual(step["log_posterior"], prev["log_posterior"] - 1e-9)
                self.assertEqual(trace[-1]["theta"], r[key]["theta"])
                self.assertEqual(trace[-1]["phi"], r[key]["phi"])

    def test_fixtures_carry_schema_and_generator_and_reduced_fractions(self):
        from fractions import Fraction
        import re

        def strings(node):
            if isinstance(node, str):
                yield node
            elif isinstance(node, dict):
                for v in node.values():
                    yield from strings(v)
            elif isinstance(node, list):
                for v in node:
                    yield from strings(v)

        for name, data in render_all().items():
            fixture = json.loads(data)
            self.assertEqual(fixture["schema"], 1, name)
            self.assertEqual(fixture["generator"], "scripts/export_fixtures.py", name)
            for s in strings(fixture):
                if re.fullmatch(r"-?\d+(/\d+)?", s):
                    f = Fraction(s)
                    expected = str(f.numerator) if f.denominator == 1 else f"{f.numerator}/{f.denominator}"
                    self.assertEqual(s, expected, f"{name}: fraction non reduite {s}")


if __name__ == "__main__":
    unittest.main()
