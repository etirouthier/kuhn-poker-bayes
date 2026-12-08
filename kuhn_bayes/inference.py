"""Exact inference reference for the module 1 query: P(C1 | C2 = c2, A1 = a1).

Evidence is J2's card and J1's first action. The masses are the joint probabilities
P(C1 = c, C2 = c2, A1 = a1), summed over the unobserved A2 and A3 by plain enumeration of `outcomes`;
Z = P(C2 = c2, A1 = a1) is their total and the posterior is mass / Z. This is a third route, independent of
the factor algebra the web engine uses (reduce, product, sum out), so the golden tests compare two
computations that share nothing but the game tree.

An observation J1 cannot produce (Z = 0) has no posterior: it is None, never NaN, never a fallback law (D-15).

The second half of the module is a fourth route, written to share nothing with `outcomes` (nor with the web
engine): a mini-factor made of dictionaries, whose CPDs are read off the game tree `TREE` and whose tables
(evidence, products, sums) are the reference for every table the web engine shows. Only `evidence_masses`
enumerates; `cpd_factors` and `elimination_tables` never do.

Network structure (the same as `PARENTS` on the web side): C1; C2 | C1; A1 | C1; A2 | C2, A1; A3 | C1, A1, A2.
"""

from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction
from itertools import product
from typing import Callable, Optional

from .model import CARDS, NASH_P2, TREE, Decision, P1Strategy, P2Strategy, Prob, outcomes, slot_probability


@dataclass(frozen=True)
class EvidenceMasses:
    masses: dict[str, Prob]  # P(C1 = c, C2 = c2, A1 = a1) per card of CARDS, 0 for c2 itself
    z: Prob  # P(C2 = c2, A1 = a1), the total of the masses
    posterior: Optional[dict[str, Prob]]  # P(C1 = c | C2 = c2, A1 = a1); None when z == 0


def evidence_masses(p1: P1Strategy, p2: P2Strategy, c2: str, a1: str) -> EvidenceMasses:
    """Masses, Z and posterior of J1's card given J2's card and J1's first action, by enumeration."""
    if c2 not in CARDS:
        raise ValueError(f"c2 must be one of {CARDS}, got {c2!r}")
    first_actions = [action for action, _ in TREE.branches]
    if a1 not in first_actions:
        raise ValueError(f"a1 must be one of {first_actions}, got {a1!r}")
    masses: dict[str, Prob] = {c: Fraction(0) for c in CARDS}
    for c1, hand_c2, hand_a1, _a2, _a3, p in outcomes(p1, p2):
        if hand_c2 == c2 and hand_a1 == a1:
            masses[c1] = masses[c1] + p
    z = sum(masses.values())
    if z == 0:
        return EvidenceMasses(masses, z, None)  # D-15: no division, no substituted law
    return EvidenceMasses(masses, z, {c: masses[c] / z for c in CARDS})


# --- joint law of (C1, C2) and natural frequencies -------------------------------------------------------------
# The two views of the same posterior shown to the learner. Neither reads J2's strategy: the sum of J2's CPD over
# A2 is 1 whatever its values, so `p2` is only a parameter to let the exporter prove it.

JOINT_LEVELS = ("none", "a1", "all")  # no evidence, J1's action, J1's action and J2's card
NATURAL_BASE = 1000  # hands in "out of 1 000 hands"; a constant of the engine, not a user setting


def _check_evidence(c2: str, a1: str) -> None:
    if c2 not in CARDS:
        raise ValueError(f"c2 must be one of {CARDS}, got {c2!r}")
    first_actions = [action for action, _ in TREE.branches]
    if a1 not in first_actions:
        raise ValueError(f"a1 must be one of {first_actions}, got {a1!r}")


def _likelihood(p1: P1Strategy, p2: P2Strategy, c1: str, a1: str) -> Fraction:
    """P(A1 = a1 | C1 = c1), read off the first node of the game tree."""
    q = Fraction(slot_probability(TREE.cpd, c1, p1, p2))
    return q if a1 == TREE.first else 1 - q


def round_half_up(x: Fraction) -> int:
    """Nearest integer, a half going up, in exact integers: never `round()` (banker's: round(2.5) == 2)."""
    if x < 0:
        raise ValueError(f"round_half_up expects a count >= 0, got {x}")
    return (2 * x.numerator + x.denominator) // (2 * x.denominator)


def joint_levels(p1: P1Strategy, c2: str, a1: str, p2: P2Strategy = NASH_P2) -> dict[str, dict]:
    """P(C1, C2) at three levels of evidence: none, J1's action `a1`, then also J2's card `c2`.

    Each level is `{"cells": cells[c1][k], "kinds": kinds[c1][k], "impossible": bool}` with k the card of J2.
    A cell is the mass of the level divided by the total mass left at that level. A level whose total is 0 is
    impossible: its cells are None (nothing is divided, no fallback law). The kind of a cell is "same" on the
    diagonal (both players cannot hold one card), "impossible" off the diagonal of an impossible level, "out" when
    the evidence discards the cell (mass 0) and "live" otherwise.
    """
    _check_evidence(c2, a1)
    deal = Fraction(1, len(CARDS)) * Fraction(1, len(CARDS) - 1)  # P(C1) * P(C2 | C1) off the diagonal

    def mass(level: str, c1: str, k: str) -> Fraction:
        if c1 == k:
            return Fraction(0)
        if level == "none":
            return deal
        if level == "all" and k != c2:
            return Fraction(0)
        return deal * _likelihood(p1, p2, c1, a1)

    levels: dict[str, dict] = {}
    for level in JOINT_LEVELS:
        masses = {c1: {k: mass(level, c1, k) for k in CARDS} for c1 in CARDS}
        total = sum((x for row in masses.values() for x in row.values()), Fraction(0))
        impossible = total == 0
        cells = {c1: {k: None if impossible else masses[c1][k] / total for k in CARDS} for c1 in CARDS}
        kinds = {
            c1: {
                k: "same" if c1 == k else "impossible" if impossible else "out" if masses[c1][k] == 0 else "live"
                for k in CARDS
            }
            for c1 in CARDS
        }
        levels[level] = {"cells": cells, "kinds": kinds, "impossible": impossible}
    return levels


def natural_frequencies(
    p1: P1Strategy, c2: str, a1: str, p2: P2Strategy = NASH_P2, n: int = NATURAL_BASE
) -> dict:
    """Exact counts out of `n` hands, their half-up rounding and whether the rounding is approximate.

    - `c2`: hands where J2 holds `c2`; `c1[card]`: those where J1 also holds `card`; `a1[card]`: those where J1
      then plays `a1`. A count is `{"exact": Fraction, "rounded": int, "approx": bool}`, approx being true if and
      only if the exact count is not an integer.
    - `posterior`: P(C1 | C2, A1) as an exact Fraction per card, or None for an impossible observation. It is the
      exact posterior, never rebuilt from the rounded counts (28 / (28 + 83) is not 1/4).
    """
    _check_evidence(c2, a1)
    if n < 1:
        raise ValueError(f"n must be >= 1, got {n}")
    candidates = [c for c in CARDS if c != c2]
    deal = Fraction(1, len(CARDS)) * Fraction(1, len(CARDS) - 1)

    def count(probability: Fraction) -> dict:
        exact = Fraction(n) * probability
        return {"exact": exact, "rounded": round_half_up(exact), "approx": exact.denominator != 1}

    last =joint_levels(p1, c2, a1, p2)["all"]
    posterior = (
        None if last["impossible"] else {c1: sum(last["cells"][c1].values(), Fraction(0)) for c1 in CARDS}
    )
    return {
        "c2": count(Fraction(1, len(CARDS))),
        "c1": {c1: count(deal) for c1 in candidates},
        "a1": {c1: count(deal * _likelihood(p1, p2, c1, a1)) for c1 in candidates},
        "posterior": posterior,
    }


# --- independent reference: dictionary factors built from the game tree --------------------------------------

NO_ACTION = "aucun"  # A3 when J1 has no second move: the hand is over after A2
VARIABLES = ("C1", "C2", "A1", "A2", "A3")  # canonical order of the network, also the order of every table
QUERY = "C1"
EVIDENCE_VARIABLES = ("C2", "A1")
# Scope of each CPD, child last: P(C1), P(C2 | C1), P(A1 | C1), P(A2 | C2, A1), P(A3 | C1, A1, A2).
SCOPES: dict[str, tuple[str, ...]] = {
    "C1": ("C1",),
    "C2": ("C1", "C2"),
    "A1": ("C1", "A1"),
    "A2": ("C2", "A1", "A2"),
    "A3": ("C1", "A1", "A2", "A3"),
}
ACTION_VARIABLES = ("A1", "A2", "A3")  # the k-th one is the action drawn at depth k of TREE


def _action_domain(depth: int) -> tuple[str, ...]:
    """Actions available at `depth` of TREE, in traversal order, without duplicates."""
    level: list = [TREE]
    for _ in range(depth):
        level = [child for node in level if isinstance(node, Decision) for _, child in node.branches]
    actions: list[str] = []
    for node in level:
        if isinstance(node, Decision):
            actions += [a for a, _ in node.branches if a not in actions]
    return tuple(actions)


DOMAINS: dict[str, tuple[str, ...]] = {
    "C1": CARDS,
    "C2": CARDS,
    "A1": _action_domain(0),
    "A2": _action_domain(1),
    "A3": _action_domain(2) + (NO_ACTION,),
}


def _text(x: Fraction) -> str:
    """Exact "n/d" string; no denominator when it is 1 (same format as the fixtures)."""
    return str(x.numerator) if x.denominator == 1 else f"{x.numerator}/{x.denominator}"


@dataclass(frozen=True)
class MiniFactor:
    """Table over discrete variables, as a dictionary from value tuples (in `names` order) to exact Fractions."""

    names: tuple[str, ...]
    cells: dict[tuple[str, ...], Fraction]

    @classmethod
    def build(cls, names: tuple[str, ...], fn: Callable[[dict[str, str]], Prob]) -> "MiniFactor":
        """Factor over `names` whose cell at an assignment is `fn(assignment)`."""
        cells = {values: Fraction(fn(dict(zip(names, values)))) for values in product(*(DOMAINS[n] for n in names))}
        return cls(tuple(names), cells)

    def reduce(self, name: str, value: str) -> "MiniFactor":
        """Fix `name` to `value` and drop it."""
        if name not in self.names:
            raise ValueError(f"unknown variable {name}")
        if value not in DOMAINS[name]:
            raise ValueError(f"{value!r} is not a value of {name}")
        i = self.names.index(name)
        cells = {key[:i] + key[i + 1 :]: x for key, x in self.cells.items() if key[i] == value}
        return MiniFactor(self.names[:i] + self.names[i + 1 :], cells)

    def sum_out(self, name: str) -> "MiniFactor":
        """Sum `name` away."""
        if name not in self.names:
            raise ValueError(f"unknown variable {name}")
        i = self.names.index(name)
        cells: dict[tuple[str, ...], Fraction] = {}
        for key, x in self.cells.items():
            rest = key[:i] + key[i + 1 :]
            cells[rest] = cells.get(rest, Fraction(0)) + x
        return MiniFactor(self.names[:i] + self.names[i + 1 :], cells)

    def times(self, other: "MiniFactor") -> "MiniFactor":
        """Pointwise product over the union of the variables (those of `self` first)."""
        names = self.names + tuple(n for n in other.names if n not in self.names)
        cells: dict[tuple[str, ...], Fraction] = {}
        for values in product(*(DOMAINS[n] for n in names)):
            a = dict(zip(names, values))
            cells[values] = self.cells[tuple(a[n] for n in self.names)] * other.cells[tuple(a[n] for n in other.names)]
        return MiniFactor(names, cells)

    def total(self) -> Fraction:
        return sum(self.cells.values(), Fraction(0))

    def size(self) -> int:
        return len(self.cells)

    def canonical(self) -> dict:
        """Variables in canonical order, cells as exact strings in row-major order (last variable fastest)."""
        order = sorted(self.names, key=VARIABLES.index)
        cells = []
        for values in product(*(DOMAINS[n] for n in order)):
            a = dict(zip(order, values))
            cells.append(_text(self.cells[tuple(a[n] for n in self.names)]))
        return {"vars": order, "cells": cells}


def _action_probability(var: str, a: dict[str, str], p1: P1Strategy, p2: P2Strategy) -> Fraction:
    """P(var = a[var] | its parents) by walking TREE along the earlier actions of `a`."""
    node = TREE
    for earlier in ACTION_VARIABLES[: ACTION_VARIABLES.index(var)]:
        if not isinstance(node, Decision):
            break
        node = dict(node.branches).get(a[earlier])  # None when that action is not legal here
    action = a[var]
    if not isinstance(node, Decision):  # the hand is over (or the parent assignment cannot happen): no action
        return Fraction(1) if action == NO_ACTION else Fraction(0)
    legal = dict(node.branches)
    if action not in legal:  # NO_ACTION, or an action of another node
        return Fraction(0)
    q = Fraction(slot_probability(node.cpd, a["C1"] if node.player == 1 else a["C2"], p1, p2))
    return q if action == node.first else 1 - q


def _check_cpd(var: str, factor: MiniFactor) -> None:
    """Every cell is a probability and every slice, parents fixed, sums to 1 (NO_ACTION included)."""
    slices: dict[tuple[str, ...], Fraction] = {}
    for key, x in factor.cells.items():
        if not 0 <= x <= 1:
            raise ValueError(f"CPD of {var}: cell {key} = {x} is not a probability")
        slices[key[:-1]] = slices.get(key[:-1], Fraction(0)) + x
    for parents, total in slices.items():
        if total != 1:
            raise ValueError(f"CPD of {var}: the slice {parents} sums to {total}, not 1")


def cpd_factors(p1: P1Strategy, p2: P2Strategy) -> dict[str, MiniFactor]:
    """The five CPDs of the network as mini-factors, read off the game tree and checked slice by slice."""

    def cell(var: str) -> Callable[[dict[str, str]], Prob]:
        if var == "C1":
            return lambda a: Fraction(1, len(CARDS))  # P(C1) = 1 / |CARDS|
        if var == "C2":
            return lambda a: Fraction(0) if a["C2"] == a["C1"] else Fraction(1, len(CARDS) - 1)
        return lambda a: _action_probability(var, a, p1, p2)

    factors = {var: MiniFactor.build(SCOPES[var], cell(var)) for var in VARIABLES}
    for var, factor in factors.items():
        _check_cpd(var, factor)
    return factors


def elimination_tables(p1: P1Strategy, p2: P2Strategy, c2: str, a1: str, order: tuple[str, ...]) -> dict:
    """Every table of the variable elimination of P(C1, C2 = c2, A1 = a1), step by step, for one order.

    Same steps and same factors as the web trace: evidence restricts only the factors that hold an observed
    variable (`f_X|e`), each elimination multiplies the factors that hold the variable (a product exists only for
    two factors or more) then sums it out (`tau_k`), and what is left is multiplied into the masses over C1.
    Tables are the strings of `MiniFactor.canonical`; `z` and `masses` are exact Fractions.
    """
    if c2 not in CARDS:
        raise ValueError(f"c2 must be one of {CARDS}, got {c2!r}")
    first_actions = DOMAINS["A1"]
    if a1 not in first_actions:
        raise ValueError(f"a1 must be one of {first_actions}, got {a1!r}")
    eliminable = [v for v in VARIABLES if v not in EVIDENCE_VARIABLES and v != QUERY]
    if sorted(order) != sorted(eliminable):
        raise ValueError(f"order {tuple(order)} is not a permutation of {tuple(eliminable)}")

    evidence = {"C2": c2, "A1": a1}
    cpds = cpd_factors(p1, p2)
    live: list[tuple[str, MiniFactor]] = []
    for var in VARIABLES:
        factor = cpds[var]
        observed = [name for name in evidence if name in factor.names]
        for name in observed:
            factor = factor.reduce(name, evidence[name])
        live.append((f"f_{var}|e" if observed else f"f_{var}", factor))
    tables = {fid: factor.canonical() for fid, factor in live}

    steps = []
    for k, var in enumerate(order, 1):
        hit = [factor for _, factor in live if var in factor.names]
        rest = [(fid, factor) for fid, factor in live if var not in factor.names]
        product_factor = hit[0]
        for factor in hit[1:]:
            product_factor = product_factor.times(factor)
        tau = product_factor.sum_out(var)
        steps.append(
            {
                "eliminate": var,
                "product": product_factor.canonical() if len(hit) > 1 else None,
                "result": tau.canonical(),
            }
        )
        live = rest + [(f"tau_{k}", tau)]

    mass = live[0][1]
    for _, factor in live[1:]:
        mass = mass.times(factor)
    if mass.names != (QUERY,):
        raise ValueError(f"the masses are over {mass.names}, not over {QUERY}")
    return {
        "evidence": tables,
        "steps": steps,
        "z": mass.total(),
        "masses": {c: mass.cells[(c,)] for c in CARDS},
    }


def clique_tables(p1: P1Strategy, p2: P2Strategy, c2: str, a1: str) -> dict:
    """Every table of the clique tree {C1, C2, A1, A2} - {C1, A1, A2} - {C1, A1, A2, A3} for one observation.

    Shafer-Shenoy message passing, no division anywhere: a message is computed from the potential of its sender
    alone, and a belief is a potential times the message it receives. The evidence is an indicator factor
    multiplied into the first clique that holds the variable (it does not reduce, so the cliques keep their size).

    - Psi_1 = P(C1) P(C2 | C1) P(A1 | C1) P(A2 | C2, A1) 1[C2 = c2] 1[A1 = a1]
    - Psi_2 = P(A3 | C1, A1, A2)
    - mu_{1->2} = sum of Psi_1 over C2 ; mu_{2->1} = sum of Psi_2 over A3
    - beta_1 = Psi_1 mu_{2->1} ; beta_2 = Psi_2 mu_{1->2}

    `sep_1` and `sep_2` are the two marginals of the beliefs on the separator (sum of beta_1 over C2, sum of beta_2
    over A3): the cliques are calibrated when they are equal. `masses` (over C1) and `z` come from beta_1 alone.
    Tables are the strings of `MiniFactor.canonical`; `z` and `masses` are exact Fractions.
    """
    if c2 not in CARDS:
        raise ValueError(f"c2 must be one of {CARDS}, got {c2!r}")
    first_actions = DOMAINS["A1"]
    if a1 not in first_actions:
        raise ValueError(f"a1 must be one of {first_actions}, got {a1!r}")

    cpds = cpd_factors(p1, p2)
    evidence_c2 = MiniFactor.build(("C2",), lambda a: Fraction(1) if a["C2"] == c2 else Fraction(0))
    evidence_a1 = MiniFactor.build(("A1",), lambda a: Fraction(1) if a["A1"] == a1 else Fraction(0))

    psi_1 = cpds["C1"].times(cpds["C2"]).times(cpds["A1"]).times(cpds["A2"]).times(evidence_c2).times(evidence_a1)
    psi_2 = cpds["A3"]
    mu_1_2 = psi_1.sum_out("C2")
    mu_2_1 = psi_2.sum_out("A3")
    beta_1 = psi_1.times(mu_2_1)
    beta_2 = psi_2.times(mu_1_2)

    sep_1 = beta_1.sum_out("C2")
    sep_2 = beta_2.sum_out("A3")
    mass = beta_1.sum_out("C2").sum_out("A1").sum_out("A2")
    if mass.names != (QUERY,):
        raise ValueError(f"the masses are over {mass.names}, not over {QUERY}")
    return {
        "tables": {
            "psi_1": psi_1.canonical(),
            "psi_2": psi_2.canonical(),
            "mu_1_2": mu_1_2.canonical(),
            "mu_2_1": mu_2_1.canonical(),
            "beta_1": beta_1.canonical(),
            "beta_2": beta_2.canonical(),
        },
        "sep_1": sep_1.canonical(),
        "sep_2": sep_2.canonical(),
        "z": mass.total(),
        "masses": {c: mass.cells[(c,)] for c in CARDS},
    }
