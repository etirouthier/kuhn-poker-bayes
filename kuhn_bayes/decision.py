"""J2's exact decision layer: Bayes table on J1's card, expected gain of each action, best response.

Everything is computed in exact Fractions from J1's CPDs (theta, phi) only. J2's own strategy never enters
the expectation of an action: J2 is choosing it, so its value depends on what J1 does, not on what J2 would
do (D-10). Gains are J2's net gains, ante included (D-11, `model.payoff`).
"""

from __future__ import annotations

import itertools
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


# J2's six decision points, in the UI order: card V, D, R, each facing a bet then a check.
SITUATIONS: tuple[tuple[str, str], ...] = tuple((c2, a1) for c2 in CARDS for a1 in ("mise", "check"))
PARAMETER_NAMES = frozenset(f"{kind}_{c}" for kind in ("theta", "phi") for c in CARDS)


@dataclass(frozen=True)
class SituationDecision:
    c2: str  # J2's card
    a1: str  # J1's first action
    actions: tuple[str, ...]  # every maximising action under the estimate; () when the situation is impossible
    tie: bool  # exact equality: J2 is indifferent (D-08)
    margin: Optional[Prob]  # best EV minus the other action's EV, 0 on a tie; None when impossible
    impossible: bool  # the estimate gives zero likelihood to every card of J1: J2 plays the fallback (D-16)
    depends_on_start: bool  # the decision changes with the value of a parameter that had no data (D-06)


@dataclass(frozen=True)
class PreparedStrategy:
    strategy: P2Strategy  # P(first action) per situation: 1, 0 or 1/2 (tie), or the fallback when impossible
    situations: tuple[SituationDecision, ...]  # in SITUATIONS order


def _exact(p1: P1Strategy) -> P1Strategy:
    """The same CPDs as exact Fractions: a float is a dyadic rational, so Fraction(x) loses nothing."""
    return P1Strategy(
        bet={c: Fraction(p1.bet[c]) for c in CARDS}, call={c: Fraction(p1.call[c]) for c in CARDS}
    )


def _decision(p1: P1Strategy, c2: str, a1: str) -> Optional[BestResponse]:
    values = action_values(p1, c2, a1)
    return None if values is None else best_response(values)


def _depends_on_start(p1: P1Strategy, c2: str, a1: str, no_data: frozenset[str]) -> bool:
    """Whether the decision in (c2, a1) changes with the starting value of the parameters without data.

    EV(a) - EV(b) is multi-affine in the parameters entering the situation (theta_c of each candidate card c,
    and phi_c too after a check, since J1 then answers a J2 bet), as long as the Bayes denominator stays
    positive. A multi-affine form on the box [0, 1]^U is a convex combination of its values at the 2^|U|
    corners, so its sign (hence the decision and the tie) is constant on the box when it is constant on the
    corners. An impossible corner counts as a different decision: over-marking, never under-marking.
    """
    entering = [f"theta_{c}" for c in CARDS if c != c2]
    if a1 == "check":
        entering += [f"phi_{c}" for c in CARDS if c != c2]
    unknown = [name for name in entering if name in no_data]
    seen = set()
    for corner in itertools.product((Fraction(0), Fraction(1)), repeat=len(unknown)):
        bet, call = dict(p1.bet), dict(p1.call)
        for name, value in zip(unknown, corner):
            kind, card = name.split("_")
            (bet if kind == "theta" else call)[card] = value
        best = _decision(P1Strategy(bet, call), c2, a1)
        seen.add(None if best is None else (best.actions, best.tie))
    return len(seen) > 1


def prepared_strategy(
    estimate: P1Strategy, no_data: frozenset[str] = frozenset(), fallback: P2Strategy = NASH_P2
) -> PreparedStrategy:
    """J2's best response to an estimated CPD of J1, as a strategy plus the facts to show per situation.

    `estimate` is converted to exact Fractions (the caller puts 1/2, the EM's starting value, in the
    parameters named in `no_data`, D-06: "theta_V", "phi_D", ...). In each situation J2 plays the maximising
    action; on an exact tie it plays each with probability 1/2 (D-08). When the estimate makes the situation
    impossible, J2 plays `fallback` there and the situation says so (D-16): never a silent substitute.
    """
    unknown = sorted(no_data - PARAMETER_NAMES)
    if unknown:
        raise ValueError(f"unknown parameter name(s) in no_data: {', '.join(unknown)}")
    p1 = _exact(estimate)
    first = {a1: dict(TREE.branches)[a1].first for a1 in ("mise", "check")}  # "suit" after a bet, "mise" after a check
    call: dict[str, Prob] = {}
    bet: dict[str, Prob] = {}
    situations = []
    for c2, a1 in SITUATIONS:
        best = _decision(p1, c2, a1)
        slot = call if a1 == "mise" else bet
        if best is None:
            slot[c2] = (fallback.call if a1 == "mise" else fallback.bet)[c2]
            decision = SituationDecision(c2, a1, (), False, None, True, _depends_on_start(p1, c2, a1, no_data))
        else:
            slot[c2] = Fraction(1, 2) if best.tie else Fraction(int(best.actions == (first[a1],)))
            decision = SituationDecision(
                c2, a1, best.actions, best.tie, best.margin, False, _depends_on_start(p1, c2, a1, no_data)
            )
        situations.append(decision)
    return PreparedStrategy(P2Strategy(call=call, bet=bet), tuple(situations))
