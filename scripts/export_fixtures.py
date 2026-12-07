"""Export deterministic JSON fixtures from the Python reference, or check they are up to date."""

from __future__ import annotations

import argparse
import json
import os
import tempfile
from fractions import Fraction
from pathlib import Path
from typing import Callable

from kuhn_bayes.model import CARDS, NASH_P2, hidden_probability, nash_p1, outcomes

ROOT = Path(__file__).resolve().parent.parent
FIXTURE_DIR = ROOT / "web" / "tests" / "fixtures"
SCHEMA = 1
GENERATOR = "scripts/export_fixtures.py"

# Alpha grid of the Nash family (J1 bluff parameter), as (file-name suffix, value).
ALPHA_GRID = (
    ("nash_alpha_0", Fraction(0)),
    ("nash_alpha_1_12", Fraction(1, 12)),
    ("nash_alpha_1_6", Fraction(1, 6)),
    ("nash_alpha_1_4", Fraction(1, 4)),
    ("nash_alpha_1_3", Fraction(1, 3)),
)


def frac(x: Fraction | int) -> str:
    """Exact "n/d" string; no denominator when it is 1 ("0", "1", "-1/18")."""
    x = Fraction(x)
    return str(x.numerator) if x.denominator == 1 else f"{x.numerator}/{x.denominator}"


def dump(obj: object) -> bytes:
    """Canonical serialisation: sorted keys, LF endings, UTF-8, no timestamp."""
    return (json.dumps(obj, sort_keys=True, indent=1, ensure_ascii=False) + "\n").encode("utf-8")


def _cpd(params) -> dict[str, str]:
    return {c: frac(params[c]) for c in CARDS}


def build_outcomes() -> dict:
    """Exact joint probability of each of the 30 outcomes, for each alpha of the Nash grid."""
    cases = []
    for name, alpha in ALPHA_GRID:
        p1 = nash_p1(alpha)
        rows = []
        total = Fraction(0)
        for c1, c2, a1, a2, a3, p in outcomes(p1, NASH_P2):
            rows.append({"c1": c1, "c2": c2, "a1": a1, "a2": a2, "a3": a3, "p": frac(p)})
            total += p
        # Invariant checked before anything is written: a fixture must never freeze a bug.
        if total != 1:
            raise SystemExit(f"{name}: la somme des probabilites vaut {total}, pas 1")
        if len(rows) != 30:
            raise SystemExit(f"{name}: {len(rows)} issues au lieu de 30")
        cases.append(
            {
                "name": name,
                "alpha": frac(alpha),
                "p1": {"bet": _cpd(p1.bet), "call": _cpd(p1.call)},
                "p2": {"call": _cpd(NASH_P2.call), "bet": _cpd(NASH_P2.bet)},
                "outcomes": rows,
                "hidden": frac(hidden_probability(p1, NASH_P2)),
                "total": frac(total),
            }
        )
    return {"schema": SCHEMA, "generator": GENERATOR, "cases": cases}


# File name -> builder. Later plans register their own fixtures here.
BUILDERS: dict[str, Callable[[], dict]] = {
    "outcomes.json": build_outcomes,
}


def render_all() -> dict[str, bytes]:
    return {name: dump(builder()) for name, builder in BUILDERS.items()}


def write_all(out_dir: Path) -> None:
    """Write every fixture atomically (temporary file in the same folder, then os.replace)."""
    out_dir.mkdir(parents=True, exist_ok=True)
    for name, data in render_all().items():
        fd, tmp = tempfile.mkstemp(dir=out_dir, prefix=f".{name}.", suffix=".tmp")
        try:
            with os.fdopen(fd, "wb") as f:
                f.write(data)
            os.replace(tmp, out_dir / name)
        except BaseException:
            if os.path.exists(tmp):
                os.unlink(tmp)
            raise


def check(out_dir: Path) -> list[str]:
    """Compare byte for byte; one message per problem (stale, missing, extra)."""
    problems: list[str] = []
    expected = render_all()
    for name, data in expected.items():
        path = out_dir / name
        if not path.is_file():
            problems.append(f"absente : {name}")
        elif path.read_bytes() != data:
            problems.append(f"perimee : {name}")
    if out_dir.is_dir():
        for path in sorted(out_dir.glob("*.json")):
            if path.name not in BUILDERS:
                problems.append(f"en trop : {path.name}")
    return problems


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="exit 1 if a fixture is stale, missing or extra")
    parser.add_argument("--out-dir", type=Path, default=FIXTURE_DIR, help="fixture folder")
    args = parser.parse_args()

    if args.check:
        problems = check(args.out_dir)
        for problem in problems:
            print(problem)
        if problems:
            raise SystemExit(1)
        print("fixtures a jour")
        return

    write_all(args.out_dir)
    for name in BUILDERS:
        print(f"ecrit : {args.out_dir / name}")


if __name__ == "__main__":
    main()
