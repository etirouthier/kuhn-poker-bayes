"""Outside point of view: P(J2 wins | observed actions), for an observer who never sees a card.

An observer sees the actions, not the cards. To say how likely it is that J2 wins, they need the CPD of J1
and the CPD of J2: each pair of different cards is weighted by how likely it makes the observed actions.
J2's own card is never an input here: it is summed out like J1's (the observer does not have it).
"""

from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction
from typing import Optional

from .model import P1Strategy, P2Strategy, Prob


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


def outside_view(p1: P1Strategy, p2: P2Strategy, a1: str, a2: str, a3: Optional[str] = None) -> OutsideView:
    return OutsideView(rows=(), win_mass=Fraction(0), z=Fraction(0), p_win=None)
