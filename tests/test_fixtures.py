"""Tests of the fixture exporter: determinism, staleness detection, committed fixtures up to date."""

from __future__ import annotations

import json
import tempfile
import unittest
from unittest import mock
from pathlib import Path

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
        self.assertTrue({"payoffs.json", "outcomes.json", "calculator.json"} <= set(BUILDERS))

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


if __name__ == "__main__":
    unittest.main()
