"""Export deterministic JSON fixtures from the Python reference, or check they are up to date."""

from __future__ import annotations

import argparse
import json
import os
import tempfile
from fractions import Fraction
from pathlib import Path
from typing import Callable, Optional

from kuhn_bayes.decision import action_values, bayes_table, best_response, best_response_value, exploitation, game_value
from kuhn_bayes.model import (
    CARDS,
    NASH_P2,
    PROFILES,
    P1Strategy,
    P2Strategy,
    hidden_probability,
    nash_p1,
    outcomes,
    payoff,
)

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


def _outcome_case(name: str, alpha: Optional[Fraction], p1: P1Strategy, p2: P2Strategy) -> dict:
    """One outcome case: the 30 exact joint probabilities of (p1, p2), after checking they sum to 1."""
    rows = []
    total = Fraction(0)
    for c1, c2, a1, a2, a3, p in outcomes(p1, p2):
        rows.append({"c1": c1, "c2": c2, "a1": a1, "a2": a2, "a3": a3, "p": frac(p)})
        total += p
    # Invariant checked before anything is written: a fixture must never freeze a bug.
    if total != 1:
        raise SystemExit(f"{name}: la somme des probabilites vaut {total}, pas 1")
    if len(rows) != 30:
        raise SystemExit(f"{name}: {len(rows)} issues au lieu de 30")
    return {
        "name": name,
        "alpha": None if alpha is None else frac(alpha),  # None outside the Nash family
        "p1": {"bet": _cpd(p1.bet), "call": _cpd(p1.call)},
        "p2": {"call": _cpd(p2.call), "bet": _cpd(p2.bet)},
        "outcomes": rows,
        "hidden": frac(hidden_probability(p1, p2)),
        "total": frac(total),
    }


# A J2 that is not Nash: indifferent everywhere, to show the joint depends on J2 only through its own CPDs.
UNIFORM_P2 = P2Strategy(
    call={c: Fraction(1, 2) for c in CARDS},
    bet={c: Fraction(1, 2) for c in CARDS},
)


def build_outcomes() -> dict:
    """Exact joint probability of each of the 30 outcomes: Nash alpha grid, the four profiles, a non-Nash J2."""
    cases = [_outcome_case(name, alpha, nash_p1(alpha), NASH_P2) for name, alpha in ALPHA_GRID]
    cases += [_outcome_case(name, None, p1, NASH_P2) for name, p1 in PROFILES.items()]  # D-08
    cases.append(_outcome_case("nash_alpha_1_6_j2_uniforme", Fraction(1, 6), nash_p1(Fraction(1, 6)), UNIFORM_P2))
    return {"schema": SCHEMA, "generator": GENERATOR, "cases": cases}


def build_payoffs() -> dict:
    """Net gain of each of the 30 leaves (ante included, D-11) and the game value over the alpha grid."""
    rows = []
    for c1, c2, a1, a2, a3, _ in outcomes(nash_p1(), NASH_P2):
        j1, j2 = payoff(c1, c2, tuple(x for x in (a1, a2, a3) if x))
        if j1 + j2 != 0:
            raise SystemExit(f"gains ({c1}, {c2}, {a1}, {a2}, {a3}) : j1 + j2 = {j1 + j2}, pas 0")
        rows.append({"c1": c1, "c2": c2, "a1": a1, "a2": a2, "a3": a3, "j1": j1, "j2": j2})
    if len(rows) != 30:
        raise SystemExit(f"{len(rows)} feuilles au lieu de 30")
    values = []
    for name, alpha in ALPHA_GRID:
        value = game_value(nash_p1(alpha), NASH_P2)
        if value != Fraction(1, 18):
            raise SystemExit(f"{name}: valeur du jeu pour J2 = {value}, pas 1/18")
        values.append({"alpha": frac(alpha), "j2": frac(value), "j1": frac(-value)})
    return {"schema": SCHEMA, "generator": GENERATOR, "leaves": rows, "values": values}


# Two free profiles that make an observation impossible (D-05): after "mise" with C2 = R, and after "check" with C2 = V.
CALCULATOR_PROFILES: tuple[tuple[str, P1Strategy], ...] = (
    *((name, nash_p1(alpha)) for name, alpha in ALPHA_GRID),
    *PROFILES.items(),
    (
        "libre_mise_impossible",
        P1Strategy(
            bet={"V": Fraction(0), "D": Fraction(0), "R": Fraction(1, 4)},
            call={"V": Fraction(0), "D": Fraction(1, 2), "R": Fraction(1)},
        ),
    ),
    (
        "libre_check_impossible",
        P1Strategy(
            bet={"V": Fraction(1, 6), "D": Fraction(1), "R": Fraction(1)},
            call={"V": Fraction(0), "D": Fraction(1, 2), "R": Fraction(1)},
        ),
    ),
)
NASH_NAMES = {name for name, _ in ALPHA_GRID}


def _calculator_case(profile: str, p1: P1Strategy, c2: str, a1: str) -> dict:
    table = bayes_table(p1, c2, a1)
    values = action_values(p1, c2, a1)
    where = f"{profile} / {c2} / {a1}"
    if (table is None) != (values is None):
        raise SystemExit(f"{where}: table et actions ne sont pas impossibles ensemble")
    if table is None or values is None:
        return {"profile": profile, "c2": c2, "a1": a1, "impossible": True, "table": None, "actions": None, "best": None}
    if sum(r.posterior for r in table.rows) != 1:
        raise SystemExit(f"{where}: les posteriors ne somment pas a 1")
    best = best_response(values)
    return {
        "profile": profile,
        "c2": c2,
        "a1": a1,
        "impossible": False,
        "table": {
            "rows": [
                {
                    "card": r.card,
                    "prior": frac(r.prior),
                    "likelihood": frac(r.likelihood),
                    "product": frac(r.product),
                    "posterior": frac(r.posterior),
                }
                for r in table.rows
            ],
            "total": frac(table.total),
        },
        "actions": [
            {
                "action": v.action,
                "ev": frac(v.ev),
                "terms": [
                    {
                        "card": t.card,
                        "posterior": frac(t.posterior),
                        "value": frac(t.value),
                        "branches": [
                            {"path": list(b.path), "prob": frac(b.prob), "gain": b.gain} for b in t.branches
                        ],
                    }
                    for t in v.terms
                ],
            }
            for v in values
        ],
        "best": {"actions": list(best.actions), "tie": best.tie, "margin": frac(best.margin)},
    }


def build_calculator() -> dict:
    """J2's decision layer for 11 profiles x 3 cards x 2 first actions: Bayes table, expected gains, best response."""
    profiles = []
    cases = []
    values = []
    for name, p1 in CALCULATOR_PROFILES:
        profiles.append({"name": name, "p1": {"bet": _cpd(p1.bet), "call": _cpd(p1.call)}})
        for c2 in CARDS:
            for a1 in ("mise", "check"):
                cases.append(_calculator_case(name, p1, c2, a1))
        exploit = exploitation(p1)
        if name in NASH_NAMES and exploit != 0:
            raise SystemExit(f"{name}: exploitation {exploit}, 0 attendu pour Nash")
        if name in PROFILES and exploit <= 0:
            raise SystemExit(f"{name}: exploitation {exploit}, > 0 attendu")
        values.append(
            {
                "profile": name,
                "nash_j2": frac(game_value(p1, NASH_P2)),
                "best_response_j2": frac(best_response_value(p1)),
                "exploitation": frac(exploit),
            }
        )
    if len(cases) != 66:
        raise SystemExit(f"{len(cases)} situations au lieu de 66")
    return {"schema": SCHEMA, "generator": GENERATOR, "profiles": profiles, "cases": cases, "values": values}


# File name -> builder. Later plans register their own fixtures here.
BUILDERS: dict[str, Callable[[], dict]] = {
    "calculator.json": build_calculator,
    "outcomes.json": build_outcomes,
    "payoffs.json": build_payoffs,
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
