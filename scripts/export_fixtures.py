"""Export deterministic JSON fixtures from the Python reference, or check they are up to date."""

from __future__ import annotations

import argparse
import functools
import json
import math
import os
import random
import tempfile
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path
from typing import Callable, Optional

from kuhn_bayes.agents import (
    aggregate,
    expected_greedy_value,
    knowledge_gradient,
    moments,
    plugin_values,
    predictive_values,
    regret,
)
from kuhn_bayes.decision import (
    SITUATIONS,
    PreparedStrategy,
    action_values,
    bayes_table,
    best_response,
    best_response_value,
    exploitation,
    game_value,
    prepared_strategy,
)
from kuhn_bayes.estimate import (
    Counts,
    EMResult,
    MaybeParams,
    em,
    expected_counts,
    informative_counts,
    naive,
    posterior_c1,
)
from kuhn_bayes.inference import (
    JOINT_LEVELS,
    NATURAL_BASE,
    clique_tables,
    elimination_tables,
    evidence_masses,
    joint_levels,
    natural_frequencies,
    round_half_up,
)
from kuhn_bayes.match import Z_95, Summary, draw_scripts, paired_summary, play_script, summarize
from kuhn_bayes.model import (
    CARDS,
    NASH_P2,
    PROFILES,
    Hand,
    P1Strategy,
    P2Strategy,
    hidden_probability,
    leaves,
    nash_p1,
    outcomes,
    payoff,
    simulate,
)
from kuhn_bayes.outside import outside_view
from kuhn_bayes.posterior import PARAM_ORDER, PRIORS, cdf, exact_posterior, mean, posterior_action_value, quantile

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


def _elimination_situation(profile: str, p1: P1Strategy, c2: str, a1: str) -> dict:
    """Masses, Z and posterior of one calculator situation, cross-checked against the Bayes table."""
    where = f"{profile} / {c2} / {a1}"
    ev = evidence_masses(p1, NASH_P2, c2, a1)
    table = bayes_table(p1, c2, a1)
    if ev.masses[c2] != 0:
        raise SystemExit(f"{where}: la masse de la carte de J2 vaut {ev.masses[c2]}, pas 0")
    if (table is None) != (ev.posterior is None):
        raise SystemExit(f"{where}: table de Bayes et posterior ne sont pas impossibles ensemble")
    if table is not None and ev.posterior is not None:
        for row in table.rows:
            if ev.posterior[row.card] != row.posterior:
                raise SystemExit(f"{where}: posterior de {row.card} different de la table de Bayes")
        if ev.z * len(CARDS) != table.total:
            raise SystemExit(f"{where}: z * {len(CARDS)} = {ev.z * len(CARDS)} different du total {table.total}")
    return {
        "profile": profile,
        "c2": c2,
        "a1": a1,
        "z": frac(ev.z),
        "masses": {c: frac(ev.masses[c]) for c in CARDS},
        "posterior": None if ev.posterior is None else {c: frac(ev.posterior[c]) for c in CARDS},
    }


ELIMINATION_ORDERS = (("A2", "A3"), ("A3", "A2"))
# Detailed cases (profile, J2, c2, a1): every table of the elimination is exported, for both orders. They cover a
# Nash J1 (a bet and a check), an impossible observation, a non-Nash J2, and two caricatured profiles.
ELIMINATION_CASES = (
    ("nash_alpha_1_6", "nash", "D", "mise"),
    ("nash_alpha_1_6", "nash", "R", "check"),
    ("libre_mise_impossible", "nash", "R", "mise"),
    ("nash_alpha_1_6", "uniforme", "D", "mise"),
    ("collant", "nash", "V", "check"),
    ("bluffeur", "nash", "D", "mise"),
)


def _elimination_case(profile: str, p1: P1Strategy, j2: str, p2: P2Strategy, c2: str, a1: str) -> dict:
    """Every table of the elimination of one situation, from the independent mini-factor reference.

    The reference is cross-checked against the enumeration before anything is written: its masses and Z must be
    those of `evidence_masses`, for both orders, and both orders must share the same evidence tables.
    """
    name = f"{profile}_{c2}_{a1}" + ("_j2_uniforme" if j2 == "uniforme" else "")
    ev = evidence_masses(p1, p2, c2, a1)
    evidence = None
    orders = {}
    for order in ELIMINATION_ORDERS:
        tables = elimination_tables(p1, p2, c2, a1, order)
        key = ",".join(order)
        if tables["masses"] != ev.masses:
            raise SystemExit(f"{name} / {key}: masses {tables['masses']} differentes de l'enumeration {ev.masses}")
        if tables["z"] != ev.z:
            raise SystemExit(f"{name} / {key}: z = {tables['z']} different de l'enumeration {ev.z}")
        if evidence is not None and tables["evidence"] != evidence:
            raise SystemExit(f"{name} / {key}: tables de l'evidence differentes d'un ordre a l'autre")
        evidence = tables["evidence"]
        orders[key] = {
            "steps": tables["steps"],
            "z": frac(tables["z"]),
            "masses": {c: frac(tables["masses"][c]) for c in CARDS},
        }

    # The clique tree is a second exact method: same masses and Z as the enumeration, and calibrated cliques.
    tree = clique_tables(p1, p2, c2, a1)
    if tree["masses"] != ev.masses:
        raise SystemExit(f"{name} / cliques: masses {tree['masses']} differentes de l'enumeration {ev.masses}")
    if tree["z"] != ev.z:
        raise SystemExit(f"{name} / cliques: z = {tree['z']} different de l'enumeration {ev.z}")
    if tree["sep_1"] != tree["sep_2"]:
        raise SystemExit(f"{name} / cliques: les croyances ne s'accordent pas sur le separateur")
    message_mass = sum((Fraction(x) for x in tree["tables"]["mu_1_2"]["cells"]), Fraction(0))
    if message_mass != ev.z:
        raise SystemExit(f"{name} / cliques: masse de mu_1_2 = {message_mass} differente de z = {ev.z}")
    return {
        "name": name,
        "profile": profile,
        "p2": j2,
        "c2": c2,
        "a1": a1,
        "evidence": evidence,
        "orders": orders,
        "cliques": tree["tables"],
    }


def build_elimination() -> dict:
    """Masses of the calculator query (11 profiles x 3 cards x 2 actions) and every table of six detailed cases."""
    profiles = []
    situations = []
    for name, p1 in CALCULATOR_PROFILES:
        profiles.append({"name": name, "p1": {"bet": _cpd(p1.bet), "call": _cpd(p1.call)}})
        for c2 in CARDS:
            for a1 in ("mise", "check"):
                situations.append(_elimination_situation(name, p1, c2, a1))
    if len(situations) != 66:
        raise SystemExit(f"{len(situations)} situations au lieu de 66")
    strategies = dict(CALCULATOR_PROFILES)
    j2s = {"nash": NASH_P2, "uniforme": UNIFORM_P2}
    cases = [_elimination_case(profile, strategies[profile], j2, j2s[j2], c2, a1) for profile, j2, c2, a1 in ELIMINATION_CASES]
    return {
        "schema": SCHEMA,
        "generator": GENERATOR,
        "p2": {"call": _cpd(NASH_P2.call), "bet": _cpd(NASH_P2.bet)},
        "p2_uniforme": {"call": _cpd(UNIFORM_P2.call), "bet": _cpd(UNIFORM_P2.bet)},
        "profiles": profiles,
        "situations": situations,
        "cases": cases,
    }


def _joint_level(level: dict) -> dict:
    """One level of the joint law as exact strings (null for the cells of an impossible level)."""
    return {
        "cells": {c1: {k: None if x is None else frac(x) for k, x in row.items()} for c1, row in level["cells"].items()},
        "kinds": level["kinds"],
        "impossible": level["impossible"],
    }


def _count(count: dict) -> dict:
    return {"exact": frac(count["exact"]), "rounded": count["rounded"], "approx": count["approx"]}


def _check_j2_independent(where: str, p1: P1Strategy, c2: str, a1: str, levels: dict, freq: dict) -> None:
    """Prove that the joint law and the frequencies do not depend on J2's strategy, or stop.

    `joint_levels` and `natural_frequencies` never enumerate J2's CPD, so comparing them with themselves under a
    second J2 proves nothing. `evidence_masses` does enumerate it (through `outcomes`, summing J2's CPD over A2 and
    A3), so it is the reference: under each of two J2 strategies, its posterior must be the posterior of the joint
    law (row totals of the last level) and of the frequencies, and the three routes must agree on impossibility.
    """
    for p2 in (NASH_P2, UNIFORM_P2):
        ev = evidence_masses(p1, p2, c2, a1)
        again_levels = joint_levels(p1, c2, a1, p2)
        again_freq = natural_frequencies(p1, c2, a1, p2)
        for source, level, posterior in (
            ("exportee", levels["all"], freq["posterior"]),
            ("recalculee", again_levels["all"], again_freq["posterior"]),
        ):
            if (ev.posterior is None) != level["impossible"] or (ev.posterior is None) != (posterior is None):
                raise SystemExit(f"{where}: la loi jointe ({source}) depend de la strategie de J2 (impossibilite)")
            if ev.posterior is None:
                continue
            for c1 in CARDS:
                total = sum(level["cells"][c1].values(), Fraction(0))
                if total != ev.posterior[c1] or posterior[c1] != ev.posterior[c1]:
                    raise SystemExit(f"{where}: la loi jointe ({source}) depend de la strategie de J2 (carte {c1})")
        if again_levels != levels or again_freq != freq:
            raise SystemExit(f"{where}: la loi jointe ou les effectifs dependent de la strategie de J2")


def _joint_situation(profile: str, p1: P1Strategy, c2: str, a1: str) -> dict:
    """Three levels of the joint law and the natural frequencies of one calculator situation, checked first."""
    where = f"{profile} / {c2} / {a1}"
    levels = joint_levels(p1, c2, a1, NASH_P2)
    freq = natural_frequencies(p1, c2, a1, NASH_P2)
    _check_j2_independent(where, p1, c2, a1, levels, freq)

    for name in JOINT_LEVELS:
        level = levels[name]
        cells = [x for row in level["cells"].values() for x in row.values()]
        if level["impossible"]:
            if any(x is not None for x in cells):
                raise SystemExit(f"{where} / {name}: un niveau impossible porte des cases")
        elif sum(cells, Fraction(0)) != 1:
            raise SystemExit(f"{where} / {name}: les cases somment a {sum(cells, Fraction(0))}, pas 1")

    table = bayes_table(p1, c2, a1)
    last = levels["all"]
    if (table is None) != last["impossible"] or (table is None) != (freq["posterior"] is None):
        raise SystemExit(f"{where}: table de Bayes et loi jointe ne sont pas impossibles ensemble")
    if table is not None and freq["posterior"] is not None:
        for row in table.rows:
            total = sum(last["cells"][row.card].values(), Fraction(0))
            if total != row.posterior or freq["posterior"][row.card] != row.posterior:
                raise SystemExit(f"{where}: total de la ligne {row.card} different du posterior de la table de Bayes")

    counts = [freq["c2"], *freq["c1"].values(), *freq["a1"].values()]
    for count in counts:
        if count["rounded"] != round_half_up(count["exact"]):
            raise SystemExit(f"{where}: effectif {count['exact']} arrondi a {count['rounded']}, pas au demi superieur")
        if count["approx"] != (count["exact"].denominator != 1):
            raise SystemExit(f"{where}: drapeau approche faux pour l'effectif {count['exact']}")

    return {
        "profile": profile,
        "c2": c2,
        "a1": a1,
        "levels": {name: _joint_level(levels[name]) for name in JOINT_LEVELS},
        "frequencies": {
            "c2": _count(freq["c2"]),
            "c1": {c: _count(x) for c, x in freq["c1"].items()},
            "a1": {c: _count(x) for c, x in freq["a1"].items()},
            "posterior": None if freq["posterior"] is None else {c: frac(freq["posterior"][c]) for c in CARDS},
        },
    }


def build_joint() -> dict:
    """Joint law of (C1, C2) at three levels and natural frequencies, for the 66 situations of the calculator."""
    profiles = []
    situations = []
    for name, p1 in CALCULATOR_PROFILES:
        profiles.append({"name": name, "p1": {"bet": _cpd(p1.bet), "call": _cpd(p1.call)}})
        for c2 in CARDS:
            for a1 in ("mise", "check"):
                situations.append(_joint_situation(name, p1, c2, a1))
    if len(situations) != 66:
        raise SystemExit(f"{len(situations)} situations au lieu de 66")
    return {
        "schema": SCHEMA,
        "generator": GENERATOR,
        "natural_base": NATURAL_BASE,
        "j2_independent": True,  # checked above against a second J2, for every situation
        "profiles": profiles,
        "situations": situations,
    }


# Three J2 strategies for the outside point of view. "toujours_suit" calls every bet, so "mise, couche" has Z = 0
# (D-15); it checks-and-bets one time in two since "toujours suit" says nothing about its bets.
ALWAYS_CALLS_P2 = P2Strategy(
    call={c: Fraction(1) for c in CARDS},
    bet={c: Fraction(1, 2) for c in CARDS},
)
OUTSIDE_P2: dict[str, P2Strategy] = {"nash": NASH_P2, "uniforme": UNIFORM_P2, "toujours_suit": ALWAYS_CALLS_P2}


def _outside_paths() -> tuple[tuple[str, ...], ...]:
    """The five complete paths of the tree, then every partial path that still has a third move (check, mise)."""
    complete = tuple(path for path, _ in leaves())
    partial: list[tuple[str, ...]] = []
    for path in complete:
        if len(path) == 3 and path[:2] not in partial:
            partial.append(path[:2])
    return (*complete, *partial)


def _outside_case(profile: str, p1: P1Strategy, j2: str, path: tuple[str, ...]) -> dict:
    view = outside_view(p1, OUTSIDE_P2[j2], *path)
    where = f"{profile} / {j2} / {'-'.join(path)}"
    if sum((r.mass for r in view.rows), Fraction(0)) != view.z:
        raise SystemExit(f"{where}: les masses des lignes ne somment pas a z")
    if (view.p_win is None) != (view.z == 0):
        raise SystemExit(f"{where}: p_win None si et seulement si z == 0 : p_win = {view.p_win}, z = {view.z}")
    if view.p_win is not None and not 0 <= view.p_win <= 1:
        raise SystemExit(f"{where}: p_win = {view.p_win} hors de [0, 1]")
    return {
        "profile": profile,
        "p2": j2,
        "a1": path[0],
        "a2": path[1],
        "a3": path[2] if len(path) > 2 else None,
        "rows": [{"c1": r.c1, "c2": r.c2, "a3": r.a3, "mass": frac(r.mass), "winner": r.winner} for r in view.rows],
        "win_mass": frac(view.win_mass),
        "z": frac(view.z),
        "p_win": None if view.p_win is None else frac(view.p_win),
    }


def build_outside() -> dict:
    """P(J2 wins | observed actions) for 11 profiles x 6 paths x 3 J2 strategies, with its rows, Z and masses."""
    paths = _outside_paths()
    cases = []
    for name, p1 in CALCULATOR_PROFILES:
        for j2, p2 in OUTSIDE_P2.items():
            where = f"{name} / {j2}"
            batch = [_outside_case(name, p1, j2, path) for path in paths]
            complete = [c for c in batch if c["a3"] is not None or (c["a1"], c["a2"]) != ("check", "mise")]
            if len(complete) != 5:
                raise SystemExit(f"{where}: {len(complete)} chemins complets au lieu de 5")
            if sum(Fraction(c["z"]) for c in complete) != 1:
                raise SystemExit(f"{where}: les z des chemins complets ne somment pas a 1")
            partial = next(c for c in batch if c["a3"] is None and (c["a1"], c["a2"]) == ("check", "mise"))
            branches = [c for c in batch if (c["a1"], c["a2"]) == ("check", "mise") and c["a3"] is not None]
            if Fraction(partial["z"]) != sum(Fraction(c["z"]) for c in branches):
                raise SystemExit(f"{where}: z de check-mise different de la somme de ses deux branches")
            cases.extend(batch)
    if len(cases) != 198:
        raise SystemExit(f"{len(cases)} cas au lieu de 198")
    nash_cases = [c for c in cases if c["profile"] == "nash_alpha_1_6" and c["p2"] == "nash"]
    prior = sum(
        (Fraction(c["win_mass"]) for c in nash_cases if c["a3"] is not None or (c["a1"], c["a2"]) != ("check", "mise")),
        Fraction(0),
    )
    if prior != Fraction(55, 108):
        raise SystemExit(f"probabilite a priori que J2 gagne : {prior}, 55/108 attendu")
    return {
        "schema": SCHEMA,
        "generator": GENERATOR,
        "profiles": [{"name": name, "p1": {"bet": _cpd(p1.bet), "call": _cpd(p1.call)}} for name, p1 in CALCULATOR_PROFILES],
        "p2": {name: {"call": _cpd(p2.call), "bet": _cpd(p2.bet)} for name, p2 in OUTSIDE_P2.items()},
        "prior_nash": frac(prior),
        "cases": cases,
    }


def _floats(params) -> dict[str, float]:
    """Float CPD by card. json.dumps writes the shortest round-trip repr, stable under Python 3.11 (Pitfall 8)."""
    return {c: float(params[c]) for c in CARDS}


def _maybe_floats(params) -> dict[str, Optional[float]]:
    """Float CPD by card; None (JSON null) means "no data" (D-18)."""
    return {c: None if params[c] is None else float(params[c]) for c in CARDS}


def _check_finite(where: str, *values: float) -> None:
    """json.dumps would write NaN or Infinity, which is not JSON: refuse before writing."""
    for v in values:
        if not math.isfinite(v):
            raise SystemExit(f"{where}: valeur non finie {v}")


# Four float parameter sets for the E-step; "bord" has zeros so that one observation is impossible.
ESTEP_PARAMS: tuple[tuple[str, dict[str, float], dict[str, float]], ...] = (
    ("nash_1_6", _floats(nash_p1().bet), _floats(nash_p1().call)),
    ("collant", _floats(PROFILES["collant"].bet), _floats(PROFILES["collant"].call)),
    ("quelconque", {"V": 0.3, "D": 0.1, "R": 0.7}, {"V": 0.2, "D": 0.6, "R": 0.9}),
    ("bord", {"V": 0.0, "D": 0.0, "R": 0.5}, {"V": 0.5, "D": 0.5, "R": 0.5}),
)
# Observable action sequences that hide J1's card: J2 folds after a bet, J1 folds after check then J2 bet.
HIDDEN_SEQUENCES: tuple[tuple[str, str, Optional[str]], ...] = (("mise", "couche", None), ("check", "mise", "couche"))


def build_estep() -> dict:
    """E-step in floats: P(C1 | hand) for the six hidden-card hands under four parameter sets; None if impossible."""
    cases = []
    impossible = 0
    for name, theta, phi in ESTEP_PARAMS:
        hands = []
        for c2 in CARDS:
            for a1, a2, a3 in HIDDEN_SEQUENCES:
                q = posterior_c1(Hand(c2, a1, a2, a3, None), theta, phi)
                if q is not None:
                    if abs(sum(q.values()) - 1) > 1e-12:
                        raise SystemExit(f"{name} / {c2} {a1}: le posterior somme a {sum(q.values())}, pas 1")
                    _check_finite(f"{name} / {c2} {a1}", *q.values())
                else:
                    impossible += 1
                hands.append({"c2": c2, "a1": a1, "a2": a2, "a3": a3, "posterior": None if q is None else dict(q)})
        cases.append({"name": name, "theta": theta, "phi": phi, "hands": hands})
    if impossible == 0:
        raise SystemExit("aucune main impossible : le cas 'bord' ne couvre plus le posterior null")
    return {"schema": SCHEMA, "generator": GENERATOR, "cases": cases}


# Simulated histories: (name, J1 profile, seed, number of hands). J2 is Nash.
DATASETS: tuple[tuple[str, P1Strategy, int, int], ...] = (
    ("nash_1_6_s0_n200", nash_p1(), 0, 200),
    ("bluffeur_s1_n200", PROFILES["bluffeur"], 1, 200),
    ("collant_s7_n50", PROFILES["collant"], 7, 50),
)
EM_ITERATIONS = 50
LOGPOST_TOLERANCE = 1e-9


def build_datasets() -> dict:
    """Three seeded simulated histories, in simulation order; c1 is null when the card is hidden."""
    datasets = []
    for name, p1, seed, n in DATASETS:
        hands = simulate(n, p1, NASH_P2, seed)
        if len(hands) != n:
            raise SystemExit(f"{name}: {len(hands)} mains au lieu de {n}")
        datasets.append(
            {
                "name": name,
                "seed": seed,
                "n": n,
                "p1": {"bet": _cpd(p1.bet), "call": _cpd(p1.call)},
                "hands": [{"c1": h.c1, "c2": h.c2, "a1": h.a1, "a2": h.a2, "a3": h.a3} for h in hands],
            }
        )
    return {"schema": SCHEMA, "generator": GENERATOR, "datasets": datasets}


def _em_record(name: str, label: str, hands: list[Hand], a: float, b: float) -> dict:
    """EM with a fixed number of iterations (tol = 0), its full trace, checked before being returned."""
    where = f"{name} / {label}"
    try:
        result = em(hands, iterations=EM_ITERATIONS, a=a, b=b, init=0.5, tol=0)
    except ValueError as err:
        raise SystemExit(f"{where}: {err} (changer la graine du jeu {name})") from err
    trace = result.trace
    if len(trace) != EM_ITERATIONS + 1:
        raise SystemExit(f"{where}: trace de {len(trace)} pas au lieu de {EM_ITERATIONS + 1}")
    for step in trace:
        _check_finite(where, step.loglik, step.log_posterior)
    for prev, step in zip(trace, trace[1:]):
        # D-17: EM increases the log-posterior monotonically; a drop means a bug, which a fixture must not freeze.
        if step.log_posterior < prev.log_posterior - LOGPOST_TOLERANCE:
            raise SystemExit(
                f"{where}: log_posterior baisse a l'iteration {step.k} ({prev.log_posterior} -> {step.log_posterior})"
            )
    return {
        "a": a,
        "b": b,
        "iterations": EM_ITERATIONS,
        "theta": _floats(result.theta),
        "phi": _floats(result.phi),
        "trace": [
            {
                "k": s.k,
                "loglik": s.loglik,
                "log_posterior": s.log_posterior,
                "theta": _floats(s.theta),
                "phi": _floats(s.phi),
            }
            for s in trace
        ],
    }


def build_estimators() -> dict:
    """Naive (null = no data), EM by maximum likelihood and EM with a pseudo-count prior, with their traces."""
    results = []
    for name, p1, seed, n in DATASETS:
        hands = simulate(n, p1, NASH_P2, seed)
        theta, phi = naive(hands)
        results.append(
            {
                "dataset": name,
                "naive": {"theta": _maybe_floats(theta), "phi": _maybe_floats(phi)},
                "em_ml": _em_record(name, "em_ml", hands, 0.0, 0.0),
                "em_map": _em_record(name, "em_map", hands, 1.0, 1.0),
            }
        )
    return {"schema": SCHEMA, "generator": GENERATOR, "results": results}


# EM with its stopping rule (module 2): 200 iterations at most, stop when the log-posterior gain falls below tol.
EM_STOP_ITERATIONS = 200
EM_STOP_TOL = 1e-9
EM_CAP_ITERATIONS = 20  # the cap case: too few iterations to stop, so converged = false
# The stop iteration is only reproducible across two implementations if no gain sits on the tolerance (RESEARCH Q1).
KNIFE_EDGE = 1e-3

# A J2 that never bets after a check: no phi is observable, whatever J1 does (the "no data" case of D-06).
NEVER_BETS_P2 = P2Strategy(call=NASH_P2.call, bet={c: Fraction(0) for c in CARDS})
NEVER_BETS_HISTORY = ("trop_prudent_j2_jamais_mise_s3_n200", PROFILES["trop_prudent"], NEVER_BETS_P2, 3, 200)


@dataclass(frozen=True)
class EMStopRun:
    """One history, its EM at EM_STOP_ITERATIONS and tol EM_STOP_TOL, and the parameters that have no data."""

    name: str
    hands: list[Hand]
    iterations: int  # the cap passed to em()
    result: EMResult
    em_no_data: dict[str, tuple[str, ...]]  # {"theta": cards, "phi": cards}: zero total EM weight at the final point


def _em_stop_histories() -> list[tuple[str, list[Hand]]]:
    """The three histories of datasets.json, then the one where J2 never bets after a check."""
    histories = [(name, simulate(n, p1, NASH_P2, seed)) for name, p1, seed, n in DATASETS]
    name, p1, p2, seed, n = NEVER_BETS_HISTORY
    histories.append((name, simulate(n, p1, p2, seed)))
    return histories


def _hand_dict(h: Hand) -> dict:
    return {"c1": h.c1, "c2": h.c2, "a1": h.a1, "a2": h.a2, "a3": h.a3}


def _counts_dict(counts: Counts) -> dict:
    return {
        "bet": {c: [counts.bet[c][0], counts.bet[c][1]] for c in CARDS},
        "call": {c: [counts.call[c][0], counts.call[c][1]] for c in CARDS},
    }


def _check_knife_edge(where: str, result: EMResult, tol: float) -> None:
    """Refuse a stop iteration that another implementation could reproduce one iteration off (T-03-01)."""
    trace = result.trace
    gains = [s.log_posterior - p.log_posterior for p, s in zip(trace, trace[1:])]
    earlier = gains[:-1] if result.converged else gains
    if result.converged:
        stop_gain = gains[-1]
        if abs(stop_gain - tol) < KNIFE_EDGE * tol:
            raise SystemExit(f"{where}: arete de couteau, le gain d'arret {stop_gain} est collé a tol = {tol}")
        if stop_gain < KNIFE_EDGE * tol:
            raise SystemExit(f"{where}: arete de couteau, le gain d'arret {stop_gain} est du bruit (< {KNIFE_EDGE} tol)")
    for k, gain in enumerate(earlier, start=1):
        if gain < tol * (1 + KNIFE_EDGE):
            raise SystemExit(f"{where}: arete de couteau, le gain {gain} de l'iteration {k} est collé a tol = {tol}")


def _em_stop_run(name: str, hands: list[Hand], iterations: int) -> EMStopRun:
    """EM with the stopping rule, its knife-edge guard, and the parameters with exactly zero EM weight."""
    where = f"{name} / em_stop ({iterations} iterations)"
    try:
        result = em(hands, iterations=iterations, a=0.0, b=0.0, init=0.5, tol=EM_STOP_TOL)
        weights = expected_counts(hands, result.theta, result.phi)
    except ValueError as err:
        raise SystemExit(f"{where}: {err} (changer la graine du jeu {name})") from err
    for step in result.trace:
        _check_finite(where, step.loglik, step.log_posterior, *step.theta.values(), *step.phi.values())
    for prev, step in zip(result.trace, result.trace[1:]):
        if step.log_posterior < prev.log_posterior - LOGPOST_TOLERANCE:  # D-17: a drop is a bug, not data
            raise SystemExit(f"{where}: log_posterior baisse a l'iteration {step.k}")
    _check_knife_edge(where, result, EM_STOP_TOL)
    em_no_data = {
        "theta": tuple(c for c in CARDS if sum(weights.bet[c]) == 0),
        "phi": tuple(c for c in CARDS if sum(weights.call[c]) == 0),
    }
    # em() keeps the previous value of such a parameter; from init = 1/2 it can only be the initial value.
    for kind, params in (("theta", result.theta), ("phi", result.phi)):
        for c in em_no_data[kind]:
            if params[c] != 0.5:
                raise SystemExit(f"{where}: {kind}_{c} sans donnee vaut {params[c]}, pas la valeur de depart 1/2")
    return EMStopRun(name, hands, iterations, result, em_no_data)


def _em_stop_case(run: EMStopRun, label: str) -> dict:
    result = run.result
    trace = result.trace
    weights = expected_counts(run.hands, result.theta, result.phi)
    informative = informative_counts(run.hands)
    naive_theta, naive_phi = naive(run.hands)
    _check_finite(
        label,
        *(x for pair in (*weights.bet.values(), *weights.call.values()) for x in pair),
    )
    return {
        "name": label,
        "hands": [_hand_dict(h) for h in run.hands],
        "iterations": run.iterations,
        "stop_k": len(trace) - 1,
        "converged": result.converged,
        "theta": {c: None if c in run.em_no_data["theta"] else result.theta[c] for c in CARDS},
        "phi": {c: None if c in run.em_no_data["phi"] else result.phi[c] for c in CARDS},
        "no_data": {"theta": list(run.em_no_data["theta"]), "phi": list(run.em_no_data["phi"])},
        "trace": [{"k": s.k, "loglik": s.loglik, "theta": _floats(s.theta), "phi": _floats(s.phi)} for s in trace],
        "informative": {
            "bet": {c: int(sum(informative.bet[c])) for c in CARDS},
            "call": {c: int(sum(informative.call[c])) for c in CARDS},
        },
        "naive": {"theta": _maybe_floats(naive_theta), "phi": _maybe_floats(naive_phi)},
        "weights": _counts_dict(weights),
    }


def build_em_stop() -> dict:
    """EM with a stopping rule on four histories (200 iterations, tol 1e-9) and one capped case (converged = false)."""
    runs = [_em_stop_run(name, hands, EM_STOP_ITERATIONS) for name, hands in _em_stop_histories()]
    cases = []
    for run in runs:
        if not run.result.converged:
            raise SystemExit(f"{run.name}: l'EM n'a pas converge en {EM_STOP_ITERATIONS} iterations")
        cases.append(_em_stop_case(run, run.name))
    latest = max(runs, key=lambda r: len(r.result.trace))  # the history that stops last
    capped = _em_stop_run(latest.name, latest.hands, EM_CAP_ITERATIONS)
    if capped.result.converged:
        raise SystemExit(f"{latest.name}: l'EM converge en {EM_CAP_ITERATIONS} iterations, pas de cas a plafond")
    cases.append(_em_stop_case(capped, f"{latest.name}_plafond_{EM_CAP_ITERATIONS}"))
    return {"schema": SCHEMA, "generator": GENERATOR, "tol": EM_STOP_TOL, "cases": cases}


def _em_stop_runs() -> list[EMStopRun]:
    """The EM of each em_stop history at EM_STOP_ITERATIONS, shared by the fixtures that estimate from them."""
    return [_em_stop_run(name, hands, EM_STOP_ITERATIONS) for name, hands in _em_stop_histories()]


def _em_estimate(run: EMStopRun) -> tuple[MaybeParams, MaybeParams]:
    """EM estimate with None (no data) where the total EM weight is zero, as the web exposes it (D-06)."""
    return (
        {c: None if c in run.em_no_data["theta"] else run.result.theta[c] for c in CARDS},
        {c: None if c in run.em_no_data["phi"] else run.result.phi[c] for c in CARDS},
    )


def _prepare(theta: MaybeParams, phi: MaybeParams) -> tuple[PreparedStrategy, dict[str, list[str]]]:
    """Best response to an estimate. A parameter without data enters at 1/2, the EM's starting value (D-06)."""
    start = Fraction(1, 2)
    no_data = {
        "theta": [c for c in CARDS if theta[c] is None],
        "phi": [c for c in CARDS if phi[c] is None],
    }
    estimate = P1Strategy(
        bet={c: start if theta[c] is None else Fraction(theta[c]) for c in CARDS},
        call={c: start if phi[c] is None else Fraction(phi[c]) for c in CARDS},
    )
    names = frozenset(f"{kind}_{c}" for kind, cards in no_data.items() for c in cards)
    return prepared_strategy(estimate, names), no_data


# True CPDs of J1 that a prepared strategy is played against: the four profiles and Nash at alpha = 1/6.
TRUE_PROFILES: tuple[tuple[str, P1Strategy], ...] = (*PROFILES.items(), ("nash_alpha_1_6", nash_p1()))
FALLBACK_PROBABILITIES = (Fraction(0), Fraction(1, 2), Fraction(1))


def _check_prepared(where: str, prepared: PreparedStrategy) -> None:
    """Every probability of a prepared strategy is 0, 1/2 or 1, except the Nash fallback of an impossible situation."""
    for s in prepared.situations:
        p = (prepared.strategy.call if s.a1 == "mise" else prepared.strategy.bet)[s.c2]
        if s.impossible:
            fallback = (NASH_P2.call if s.a1 == "mise" else NASH_P2.bet)[s.c2]
            if p != fallback or s.margin is not None or s.actions or s.tie:
                raise SystemExit(f"{where} / {s.c2} {s.a1}: une situation impossible ne joue pas Nash : {p}")
        elif p not in FALLBACK_PROBABILITIES:
            raise SystemExit(f"{where} / {s.c2} {s.a1}: probabilite preparee {p} hors de 0, 1/2, 1")
        elif s.margin is None or (s.margin == 0) != s.tie or (p == Fraction(1, 2)) != s.tie:
            raise SystemExit(f"{where} / {s.c2} {s.a1}: marge {s.margin}, egalite {s.tie} et probabilite {p} incoherentes")


def _best_response_case(name: str, theta: MaybeParams, phi: MaybeParams, exact: bool) -> dict:
    """One estimate: the decision of each situation, the prepared strategy, and its exact value against each true J1.

    `exact` marks an estimate that is a true CPD itself (strings "n/d", not floats): a float is not 1/12.
    """
    prepared, no_data = _prepare(theta, phi)
    _check_prepared(name, prepared)
    values = {}
    for profile, p1 in TRUE_PROFILES:
        value = game_value(p1, prepared.strategy)
        if value > best_response_value(p1):
            raise SystemExit(f"{name} / {profile}: valeur {value} au-dessus de l'oracle {best_response_value(p1)}")
        values[profile] = frac(value)
    return {
        "name": name,
        "exact": exact,
        "theta": {c: None if theta[c] is None else (frac(theta[c]) if exact else float(theta[c])) for c in CARDS},
        "phi": {c: None if phi[c] is None else (frac(phi[c]) if exact else float(phi[c])) for c in CARDS},
        "no_data": no_data,
        "situations": [
            {
                "c2": s.c2,
                "a1": s.a1,
                "actions": list(s.actions),
                "tie": s.tie,
                "margin": None if s.margin is None else frac(s.margin),
                "impossible": s.impossible,
                "depends_on_start": s.depends_on_start,
            }
            for s in prepared.situations
        ],
        "strategy": {"call": _cpd(prepared.strategy.call), "bet": _cpd(prepared.strategy.bet)},
        "values": values,
    }


# Estimates built by hand: all at 1/2, one that makes a situation impossible, one whose phi have no data.
EDGE_ESTIMATES: tuple[tuple[str, MaybeParams, MaybeParams], ...] = (
    ("bord_tout_a_1_2", {c: 0.5 for c in CARDS}, {c: 0.5 for c in CARDS}),
    ("bord_theta_V_D_nuls", {"V": 0.0, "D": 0.0, "R": 0.5}, {c: 0.5 for c in CARDS}),
    ("bord_phi_sans_donnee", {"V": 0.5, "D": 0.0, "R": 0.5}, {c: None for c in CARDS}),
)


def build_best_response() -> dict:
    """Best response of J2 to estimated CPDs of J1: decisions, prepared strategy, exact value against five true J1."""
    for profile, p1 in TRUE_PROFILES:  # the oracle: playing the best response to the true CPD earns best_response_value
        oracle = prepared_strategy(p1)
        _check_prepared(f"oracle {profile}", oracle)
        if game_value(p1, oracle.strategy) != best_response_value(p1):
            raise SystemExit(f"{profile}: la strategie preparee sur la vraie CPD ne vaut pas la meilleure reponse")
    nash = dict(TRUE_PROFILES)["nash_alpha_1_6"]
    value = game_value(nash, prepared_strategy(nash).strategy)
    if not value == game_value(nash, NASH_P2) == best_response_value(nash):
        raise SystemExit(f"nash: les trois valeurs (Nash, oracle, prepare) different : {value}")

    cases = []
    for run in _em_stop_runs():
        naive_theta, naive_phi = naive(run.hands)
        cases.append(_best_response_case(f"naif_{run.name}", naive_theta, naive_phi, False))
        em_theta, em_phi = _em_estimate(run)
        cases.append(_best_response_case(f"em_{run.name}", em_theta, em_phi, False))
    cases += [_best_response_case(name, theta, phi, False) for name, theta, phi in EDGE_ESTIMATES]
    cases += [_best_response_case(f"oracle_{profile}", p1.bet, p1.call, True) for profile, p1 in TRUE_PROFILES]

    situations = [s for case in cases for s in case["situations"]]
    for key in ("impossible", "depends_on_start", "tie"):
        if not any(s[key] for s in situations):
            raise SystemExit(f"aucune situation '{key}' : un cas de bord ne la couvre plus")
    return {
        "schema": SCHEMA,
        "generator": GENERATOR,
        "true_profiles": [{"name": name, "p1": {"bet": _cpd(p1.bet), "call": _cpd(p1.call)}} for name, p1 in TRUE_PROFILES],
        "cases": cases,
    }


MATCH_SCRIPTS = 200
MATCH_SEED = 11
# (true J1, history whose naive and EM estimates J2 prepares against). The first history makes J2's bets
# unobservable: every phi has no data, so the prepared strategies start from 1/2 (D-01, D-06).
MATCH_CASES: tuple[tuple[str, str], ...] = (
    ("trop_prudent", NEVER_BETS_HISTORY[0]),
    ("bluffeur", "bluffeur_s1_n200"),
)


def _summary_dict(s: Summary) -> dict:
    values = [x for x in (s.mean, s.sd, s.lo, s.hi) if x is not None]
    _check_finite("resume du match", *values)
    return {"n": s.n, "mean": s.mean, "sd": s.sd, "lo": s.lo, "hi": s.hi, "degenerate": s.degenerate}


def _match_case(profile: str, run: EMStopRun) -> dict:
    """Four J2 strategies played on 200 listed scripts against one true J1; gains, summaries and paired gaps."""
    p1 = PROFILES[profile]
    where = f"match {profile}"
    em_strategy, _ = _prepare(*_em_estimate(run))
    naive_strategy, _ = _prepare(*naive(run.hands))
    strategies: dict[str, P2Strategy] = {
        "em": em_strategy.strategy,
        "naive": naive_strategy.strategy,
        "nash": NASH_P2,
        "oracle": prepared_strategy(p1).strategy,
    }
    exact = {name: game_value(p1, s) for name, s in strategies.items()}
    if exact["oracle"] != best_response_value(p1):
        raise SystemExit(f"{where}: l'oracle vaut {exact['oracle']}, pas la meilleure reponse {best_response_value(p1)}")
    scripts = draw_scripts(MATCH_SCRIPTS, MATCH_SEED)
    plays = []
    gains: dict[str, list[int]] = {name: [] for name in strategies}
    for i, script in enumerate(scripts):
        played = {name: play_script(p1, s, script) for name, s in strategies.items()}
        if len({p.a1 for p in played.values()}) != 1:
            raise SystemExit(f"{where} / script {i}: J1 ne joue pas la meme premiere action contre les quatre J2")
        for name, p in played.items():
            if p.j2 not in range(-2, 3):
                raise SystemExit(f"{where} / script {i} / {name}: gain {p.j2} hors de -2..2")
            gains[name].append(p.j2)
        plays.append({name: {"a1": p.a1, "a2": p.a2, "a3": p.a3, "j2": p.j2} for name, p in played.items()})
    return {
        "name": f"{profile}_{run.name}",
        "true_profile": profile,
        "history": run.name,
        "true_p1": {"bet": _cpd(p1.bet), "call": _cpd(p1.call)},
        "strategies": {name: {"call": _cpd(s.call), "bet": _cpd(s.bet)} for name, s in strategies.items()},
        "exact": {name: frac(v) for name, v in exact.items()},
        "scripts": [{"c1": s.c1, "c2": s.c2, "u_a1": s.u_a1, "u_tie": s.u_tie, "u_a3": s.u_a3} for s in scripts],
        "plays": plays,
        "summaries": {name: _summary_dict(summarize(g)) for name, g in gains.items()},
        "gaps": {name: _summary_dict(paired_summary(gains[name], gains["nash"])) for name in ("em", "naive", "oracle")},
    }


def build_match() -> dict:
    """Match of four J2 strategies (EM, naive, Nash, oracle) on 200 listed scripts, for two true J1."""
    runs = {run.name: run for run in _em_stop_runs()}
    cases = [_match_case(profile, runs[history]) for profile, history in MATCH_CASES]
    return {"schema": SCHEMA, "generator": GENERATOR, "z_95": Z_95, "cases": cases}


# Exact posterior of J1's six parameters (module 3): the oracle of the web engine, one record per dataset and prior.
MAX_COMPONENTS = 2000  # unaggregated assignments per dataset, so that --check stays fast (04-RESEARCH measure)


def _hand_dict(h: Hand) -> dict:
    return {"c1": h.c1, "c2": h.c2, "a1": h.a1, "a2": h.a2, "a3": h.a3}


def _six_types_hands() -> list[Hand]:
    """Hand-built dataset: n1 = (3, 2, 3) hidden hands on path 1 and n4 = (2, 3, 2) on path 4, by J2's card V, D, R.

    That is the six hidden types: 1 728 assignments, 720 aggregated components. A few revealed hands add counts.
    """
    hands: list[Hand] = []
    for c2, k1, k4 in zip(CARDS, (3, 2, 3), (2, 3, 2)):
        hands += [Hand(c2, "mise", "couche", None, None)] * k1
        hands += [Hand(c2, "check", "mise", "couche", None)] * k4
    hands += [
        Hand("V", "mise", "suit", None, "R"),
        Hand("D", "check", "mise", "suit", "R"),
        Hand("R", "check", "check", None, "D"),
    ]
    return hands


def _posterior_datasets() -> list[tuple[str, list[Hand]]]:
    """Named histories of the posterior fixture, each at most MAX_COMPONENTS unaggregated assignments."""
    nash = nash_p1()
    revealed = [h for h in simulate(40, nash, NASH_P2, 0) if not h.hidden]
    never_bets = simulate(30, nash, NEVER_BETS_P2, 0)  # J2 never bets after a check: no occasion for phi
    if any(h.j1_faces_bet for h in never_bets):
        raise SystemExit("posterior / j2_ne_mise_jamais: une main donne une occasion a phi")
    return [
        ("nash_s5_n30", simulate(30, nash, NASH_P2, 5)),
        ("nash_s3_n40", simulate(40, nash, NASH_P2, 3)),
        ("nash_s0_n60", simulate(60, nash, NASH_P2, 0)),
        ("six_types_n1_332_n4_232", _six_types_hands()),
        ("sans_main_cachee", revealed),
        ("j2_ne_mise_jamais_s0_n30", never_bets),
        ("bord_trop_prudent_s3_n40", simulate(40, PROFILES["trop_prudent"], NASH_P2, 3)),  # theta_D = phi_V = 0
        ("aucune_main", []),
    ]


def _posterior_record(name: str, hands: list[Hand], prior_name: str) -> dict:
    """Exact posterior of one dataset under one prior: counts, exact means and CDF at 1/2, float quantiles."""
    where = f"posterior / {name} / {prior_name}"
    components, unaggregated = exact_posterior(hands, PRIORS[prior_name])
    if unaggregated > MAX_COMPONENTS:
        raise ValueError(f"{where}: {unaggregated} composantes non agregees, plafond {MAX_COMPONENTS}")
    if sum(components.values()) != 1:
        raise SystemExit(f"{where}: les poids somment a {sum(components.values())}, pas 1")
    half = Fraction(1, 2)
    q025 = {param: quantile(components, param, 0.025) for param in PARAM_ORDER}
    q975 = {param: quantile(components, param, 0.975) for param in PARAM_ORDER}
    _check_finite(where, *q025.values(), *q975.values())
    return {
        "components": {"unaggregated": unaggregated, "aggregated": len(components)},
        "mean": {param: frac(mean(components, param)) for param in PARAM_ORDER},
        "cdf_half": {param: frac(cdf(components, param, half)) for param in PARAM_ORDER},
        "q025": q025,
        "q975": q975,
    }


# Action values (D-18). Two fixed rational CPDs give the twelve exact values of decision.action_values; the
# posterior records draw CPDs from the exact mixture. 100 000 draws is the floor allowed by the plan: each draw
# evaluates action_values (about 0.1 ms), so 400 000 draws would cost over a minute per --check.
EV_DRAWS = 100_000
FIXED_CPDS: tuple[tuple[str, P1Strategy], ...] = (
    ("nash_1_6", nash_p1()),
    (
        "douziemes",
        P1Strategy(
            bet={"V": Fraction(3, 12), "D": Fraction(1, 12), "R": Fraction(7, 12)},
            call={"V": Fraction(1, 12), "D": Fraction(5, 12), "R": Fraction(11, 12)},
        ),
    ),
)
# (dataset, prior, J2's card, J1's first action, J2's action, seed): two situations whose value is not constant.
EV_POSTERIOR_CASES: tuple[tuple[str, str, str, str, str, int], ...] = (
    ("nash_s3_n40", "spec", "D", "mise", "suit", 11),
    ("nash_s3_n40", "spec", "V", "check", "mise", 12),
)


def _action_value_rows(p1: P1Strategy) -> list[dict]:
    """The twelve exact values of J2's actions, in SITUATIONS order, for one rational CPD."""
    rows = []
    for c2, a1 in SITUATIONS:
        values = action_values(p1, c2, a1)
        if values is None:
            raise SystemExit(f"valeurs d'action: situation ({c2}, {a1}) impossible pour une CPD fixe")
        rows += [{"c2": c2, "a1": a1, "a2": v.action, "value": frac(v.ev)} for v in values]
    if len(rows) != 12:
        raise SystemExit(f"valeurs d'action: {len(rows)} valeurs au lieu de 12")
    return rows


def _posterior_action_value_record(case: tuple[str, str, str, str, str, int]) -> dict:
    dataset, prior, c2, a1, a2, seed = case
    hands = dict(_posterior_datasets())[dataset]
    components, _ = exact_posterior(hands, PRIORS[prior])
    m, lo, hi, stderr = posterior_action_value(components, c2, a1, a2, EV_DRAWS, seed)
    where = f"posterior / valeur d'action / {dataset} {c2} {a1} {a2}"
    _check_finite(where, m, lo, hi, stderr)
    if stderr <= 0:
        raise SystemExit(f"{where}: erreur type nulle, la valeur est constante et n'a rien a faire ici")
    return {
        "dataset": dataset, "prior": prior, "c2": c2, "a1": a1, "a2": a2,
        "n": EV_DRAWS, "seed": seed, "mean": m, "q025": lo, "q975": hi, "stderr": stderr,
    }


@functools.cache  # pure and slow (seconds): tests/test_fixtures.py renders every fixture dozens of times
def build_posterior() -> dict:
    """Exact posterior (brute force over the hidden cards) of the datasets, and the value of J2's actions."""
    datasets = [
        {
            "name": name,
            "hands": [_hand_dict(h) for h in hands],
            "records": {prior: _posterior_record(name, hands, prior) for prior in PRIORS},
        }
        for name, hands in _posterior_datasets()
    ]
    return {
        "schema": SCHEMA,
        "generator": GENERATOR,
        "params": list(PARAM_ORDER),
        "priors": {name: [list(pair) for pair in prior] for name, prior in PRIORS.items()},
        "datasets": datasets,
        "action_values": {
            "fixed": [
                {"name": name, "cpd": {"bet": _cpd(p1.bet), "call": _cpd(p1.call)}, "values": _action_value_rows(p1)}
                for name, p1 in FIXED_CPDS
            ],
            "posterior": [_posterior_action_value_record(case) for case in EV_POSTERIOR_CASES],
        },
    }


# Learning agents (phase 5, LIVE-07): posterior moments, plug-in (P) and predictive (B) values, per dataset and prior.
# The oracle of the web engine's agents, in exact Fractions; floats only at write time (05-RESEARCH, pitfall 12).
AGENT_TOLERANCE = 1e-12
AGENT_DATASETS = ("aucune_main", "nash_s5_n30")  # no history, then 30 hands under Nash (about 300 components)
PLUGIN_GAP_DATASETS = frozenset({"nash_s5_n30"})  # datasets that must exhibit a context where B differs from P
PLUGIN_GAP_MIN = Fraction(1, 10**6)  # |B - P| above this, for `mise` after a check, in at least one record


def _agent_floats(values: Optional[dict[str, Fraction]]) -> Optional[dict[str, float]]:
    """Float values by action; None (JSON null) is an impossible situation, never a substitute (D-15)."""
    return None if values is None else {action: float(v) for action, v in values.items()}


def _agents_record(name: str, hands: list[Hand], prior_name: str) -> tuple[dict, Fraction]:
    """One dataset under one prior: moments, F, and P, B and KG in each of the six situations; also the largest |B - P|."""
    where = f"agents / {name} / {prior_name}"
    components, unaggregated = exact_posterior(hands, PRIORS[prior_name])
    if unaggregated > MAX_COMPONENTS:
        raise ValueError(f"{where}: {unaggregated} composantes non agregees, plafond {MAX_COMPONENTS}")
    m = moments(components)
    contexts = []
    gap = Fraction(0)
    for c2, a1 in SITUATIONS:
        plugin, bayes = plugin_values(m, c2, a1), predictive_values(m, c2, a1)
        if plugin is not None and bayes is not None:
            gap = max(gap, *(abs(bayes[a] - plugin[a]) for a in plugin))
        kg = knowledge_gradient(hands, PRIORS[prior_name], c2, a1)
        contexts.append(
            {
                "c2": c2,
                "a1": a1,
                "plugin": _agent_floats(plugin),
                "bayes": _agent_floats(bayes),
                "kg": _agent_floats(kg),
            }
        )
    record = {
        "moments": {c: [float(x) for x in m[c]] for c in CARDS},
        "f": float(expected_greedy_value(m)),
        "contexts": contexts,
    }
    _check_finite(where, record["f"], *(x for c in CARDS for x in record["moments"][c]))
    _check_finite(
        where, *(v for ctx in contexts for key in ("plugin", "bayes", "kg") if ctx[key] for v in ctx[key].values())
    )
    return record, gap


# Regret against a true J1 (LIVE-09, D-07): twelve CPDs drawn uniformly, in exact Fractions (a float is dyadic).
AGENT_REGRET_J1 = 12


def _regret_case(j: int) -> dict:
    rng = random.Random(j)
    p1 = P1Strategy(bet={c: rng.random() for c in CARDS}, call={c: rng.random() for c in CARDS})
    exact = P1Strategy(bet={c: Fraction(p1.bet[c]) for c in CARDS}, call={c: Fraction(p1.call[c]) for c in CARDS})
    where = f"agents / regret / j1_{j}"
    rows = []
    for c2, a1 in SITUATIONS:
        values = action_values(exact, c2, a1)
        losses = regret(p1, c2, a1)
        if values is None or losses is None:
            raise SystemExit(f"{where}: situation ({c2}, {a1}) impossible")
        if min(losses.values()) != 0:
            raise SystemExit(f"{where}: aucune action de regret nul dans ({c2}, {a1})")
        rows.append(
            {
                "c2": c2,
                "a1": a1,
                "values": {v.action: float(v.ev) for v in values},
                "regret": {action: float(r) for action, r in losses.items()},
            }
        )
        _check_finite(where, *rows[-1]["values"].values(), *rows[-1]["regret"].values())
    return {
        "name": f"j1_{j}",
        "cpd": {"bet": {c: float(p1.bet[c]) for c in CARDS}, "call": {c: float(p1.call[c]) for c in CARDS}},
        "rows": rows,
    }


def _aggregate_vectors() -> list[tuple[str, list[float]]]:
    """Fixed value lists of the aggregate: three of several values, and one single value (no dispersion)."""
    rng = random.Random(7)
    return [
        ("croissant_4", [1.0, 2.0, 3.0, 4.0]),
        ("inegaux_5", [0.0, 0.5, 0.5, 2.0, 10.0]),
        ("tirages_30", [rng.uniform(-20, 40) for _ in range(30)]),
        ("un_seul", [3.5]),
    ]


def _aggregate_case(name: str, values: list[float]) -> dict:
    """Aggregate of one vector; None (JSON null) is "no data" for a single value, never 0 (D-15)."""
    out = aggregate(values)
    _check_finite(f"agents / aggregate / {name}", *values, *(v for v in out.values() if v is not None))
    return {"name": name, **out, "values": values}


@functools.cache  # pure and slow (seconds): tests/test_fixtures.py renders every fixture dozens of times
def build_agents() -> dict:
    """Moments, plug-in and predictive values of the learning agents: the oracle of the web engine (LIVE-07)."""
    available = dict(_posterior_datasets())
    datasets = []
    for name in AGENT_DATASETS:
        hands = available[name]
        records, gaps = {}, []
        for prior in PRIORS:
            records[prior], gap = _agents_record(name, hands, prior)
            gaps.append(gap)
        if name in PLUGIN_GAP_DATASETS and max(gaps) <= PLUGIN_GAP_MIN:
            raise SystemExit(f"agents / {name}: aucun contexte ou la valeur predictive B differe du plug-in P (> 1e-6)")
        datasets.append({"name": name, "hands": [_hand_dict(h) for h in hands], "records": records})
    return {
        "schema": SCHEMA,
        "generator": GENERATOR,
        "params": list(PARAM_ORDER),
        "priors": {name: [list(pair) for pair in prior] for name, prior in PRIORS.items()},
        "tolerance": AGENT_TOLERANCE,
        "datasets": datasets,
        "regret": [_regret_case(j) for j in range(AGENT_REGRET_J1)],
        "aggregate": [_aggregate_case(name, values) for name, values in _aggregate_vectors()],
    }


# File name -> builder. Later plans register their own fixtures here.
BUILDERS: dict[str, Callable[[], dict]] = {
    "agents.json": build_agents,
    "best_response.json": build_best_response,
    "calculator.json": build_calculator,
    "datasets.json": build_datasets,
    "elimination.json": build_elimination,
    "em_stop.json": build_em_stop,
    "estep.json": build_estep,
    "estimators.json": build_estimators,
    "joint.json": build_joint,
    "match.json": build_match,
    "outcomes.json": build_outcomes,
    "outside.json": build_outside,
    "payoffs.json": build_payoffs,
    "posterior.json": build_posterior,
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
