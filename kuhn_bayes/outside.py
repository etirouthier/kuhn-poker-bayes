"""Outside point of view: P(J2 wins | observed actions), for an observer who never sees a card.

An observer sees the actions, not the cards. To say how likely it is that J2 wins, they need the CPD of J1
and the CPD of J2: each pair of different cards is weighted by how likely it makes the observed actions.
J2's own card is never an input here: it is summed out like J1's (the observer does not have it).
"""

from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction
from typing import Optional

from .model import TREE, Decision, Node, P1Strategy, P2Strategy, Prob, outcomes, payoff


@dataclass(frozen=True)
class OutsideRow:
    c1: str
    c2: str
    a3: Optional[str]
    mass: Prob
    winner: int


@dataclass(frozen=True)
class OutsideView:
    rows: tuple[OutsideRow, ...]
    win_mass: Prob
    z: Prob
    p_win: Optional[Prob]


def _check_path(a1: str, a2: str, a3: Optional[str]) -> None:
    """Refuse a path that is not a branch of the game tree; a3 None is allowed on a node that still has a move."""
    node: Node = TREE
    for step, action in (("a1", a1), ("a2", a2)):
        if not isinstance(node, Decision):
            raise ValueError(f"illegal path: no {step} after the end of the hand")
        branches = dict(node.branches)
        if action not in branches:
            raise ValueError(f"illegal {step} {action!r}, expected one of {sorted(branches)}")
        node = branches[action]
    if a3 is None:
        return
    if not isinstance(node, Decision):
        raise ValueError(f"illegal a3 {a3!r}: the hand is over after {a1}, {a2}")
    if a3 not in dict(node.branches):
        raise ValueError(f"illegal a3 {a3!r}, expected one of {sorted(dict(node.branches))}")


def outside_view(p1: P1Strategy, p2: P2Strategy, a1: str, a2: str, a3: Optional[str] = None) -> OutsideView:
    """P(J2 wins | observed actions), summed over every pair of different cards.

    Each row is P(C1, C2, a1, a2[, a3]) under both CPDs; Z is their total and the winning mass is the part
    where J2 wins. `a3` None on a path that still has a third move (check, mise) means "not played yet": both
    branches are summed. Z = 0 gives `p_win` None (D-15), never a substituted value. Rows of zero mass stay.
    """
    _check_path(a1, a2, a3)
    rows: list[OutsideRow] = []
    for c1, c2, b1, b2, b3, p in outcomes(p1, p2):
        if (b1, b2) != (a1, a2) or (a3 is not None and b3 != a3):
            continue
        path = tuple(x for x in (b1, b2, b3) if x)
        winner = 2 if payoff(c1, c2, path)[1] > 0 else 1
        rows.append(OutsideRow(c1, c2, b3, p, winner))
    z: Prob = sum((r.mass for r in rows), Fraction(0))
    win_mass: Prob = sum((r.mass for r in rows if r.winner == 2), Fraction(0))
    return OutsideView(tuple(rows), win_mass, z, None if z == 0 else win_mass / z)
