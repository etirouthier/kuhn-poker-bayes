"""J2's exact decision layer: Bayes table on J1's card, expected gain of each action, best response.

Everything is computed in exact Fractions from J1's CPDs (theta, phi) only. J2's own strategy never enters
the expectation of an action: J2 is choosing it, so its value depends on what J1 does, not on what J2 would
do (D-10). Gains are J2's net gains, ante included (D-11, `model.payoff`).
"""

from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction
from typing import Optional

from .model import CARDS, NASH_P2, TREE, Decision, Leaf, Node, P1Strategy, P2Strategy, Prob, outcomes, payoff


@dataclass(frozen=True)
class BayesRow:
    card: str  # candidate card of J1
    prior: Prob  # P(C1 = card | C2)
    likelihood: Prob  # P(a1 | C1 = card)
    product: Prob  # prior * likelihood
    posterior: Prob  # product / total


@dataclass(frozen=True)
class BayesTable:
    rows: tuple[BayesRow, ...]  # candidates in CARDS order, c2 excluded
    total: Prob  # P(a1 | C2), the normalising constant


@dataclass(frozen=True)
class Branch:
    path: tuple[str, ...]  # full action path (a1, a2[, a3])
    prob: Prob  # probability of this leaf given J1's card and J2's action
    gain: int  # J2's net gain at the leaf


@dataclass(frozen=True)
class Term:
    card: str  # candidate card of J1
    posterior: Prob  # P(C1 = card | C2, a1)
    branches: tuple[Branch, ...]  # reachable leaves (zero-probability branches excluded)
    value: Prob  # sum of prob * gain over the branches


@dataclass(frozen=True)
class ActionValue:
    action: str  # J2's action
    terms: tuple[Term, ...]  # one per candidate card
    ev: Prob  # sum of posterior * value


@dataclass(frozen=True)
class BestResponse:
    actions: tuple[str, ...]  # every maximising action, in action order
    tie: bool  # True when at least two actions are exactly equal at the maximum
    margin: Prob  # best EV minus the other action's EV, 0 on a tie


def bayes_table(p1: P1Strategy, c2: str, a1: str) -> Optional[BayesTable]:
    """Posterior of J1's card given J2's card and J1's first action; None if the observation is impossible."""
    candidates = [c for c in CARDS if c != c2]
    deal = Fraction(1, 3) * Fraction(1, 2)  # P(C1 = c) * P(C2 | C1 = c)
    prior = deal / (deal * len(candidates))
    likelihoods = [p1.bet[c] if a1 == "mise" else 1 - p1.bet[c] for c in candidates]
    products = [prior * lk for lk in likelihoods]
    total = sum(products)
    if total == 0:
        return None  # D-05: never invent a fallback law
    rows = tuple(BayesRow(c, prior, lk, pr, pr / total) for c, lk, pr in zip(candidates, likelihoods, products))
    return BayesTable(rows, total)


def _branches(p1: P1Strategy, c1: str, c2: str, node: Node, path: tuple[str, ...], prob: Prob) -> list[Branch]:
    """Leaves under `node` once J2 has acted; only J1 decisions remain below J2's action."""
    if isinstance(node, Leaf):
        return [Branch(path, prob, payoff(c1, c2, path)[1])]
    assert node.player == 1 and node.cpd == "call1"
    q = p1.call[c1]
    out: list[Branch] = []
    for action, child in node.branches:
        p = q if action == node.first else 1 - q
        if p != 0:
            out.extend(_branches(p1, c1, c2, child, path + (action,), prob * p))
    return out


def action_values(p1: P1Strategy, c2: str, a1: str) -> Optional[list[ActionValue]]:
    """Expected net gain of each of J2's actions after a1; None if the observation is impossible."""
    table = bayes_table(p1, c2, a1)
    if table is None:
        return None
    j2_node = dict(TREE.branches)[a1]
    assert isinstance(j2_node, Decision) and j2_node.player == 2
    values: list[ActionValue] = []
    for action, subtree in j2_node.branches:
        terms = []
        for row in table.rows:
            branches = tuple(_branches(p1, row.card, c2, subtree, (a1, action), Fraction(1)))
            terms.append(Term(row.card, row.posterior, branches, sum(b.prob * b.gain for b in branches)))
        values.append(ActionValue(action, tuple(terms), sum(t.posterior * t.value for t in terms)))
    return values


def best_response(values: list[ActionValue]) -> BestResponse:
    """Maximising action(s) by exact comparison (D-13)."""
    best = max(v.ev for v in values)
    actions = tuple(v.action for v in values if v.ev == best)
    others = [v.ev for v in values if v.ev != best]
    margin = best - max(others) if others else 0
    return BestResponse(actions, len(actions) >= 2, margin)


def game_value(p1: P1Strategy, p2: P2Strategy) -> Prob:
    """J2's expected net gain per hand."""
    return sum(
        p * payoff(c1, c2, tuple(x for x in (a1, a2, a3) if x))[1] for c1, c2, a1, a2, a3, p in outcomes(p1, p2)
    )


def best_response_value(p1: P1Strategy) -> Prob:
    """J2's expected net gain per hand when it best-responds to p1 in every situation."""
    total: Prob = Fraction(0)
    for c2 in CARDS:
        for a1 in ("mise", "check"):
            weight = sum(
                Fraction(1, 6) * (p1.bet[c1] if a1 == "mise" else 1 - p1.bet[c1]) for c1 in CARDS if c1 != c2
            )
            values = action_values(p1, c2, a1)
            if values is None:
                continue  # impossible situation weighs 0
            total += weight * max(v.ev for v in values)
    return total


def exploitation(p1: P1Strategy) -> Prob:
    """Gain of best-responding to p1 over playing Nash against it."""
    return best_response_value(p1) - game_value(p1, NASH_P2)
