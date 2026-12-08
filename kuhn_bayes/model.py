"""Kuhn poker as a Bayesian network: strategies (CPDs), simulation, exact enumeration.

Cards: V (valet) < D (dame) < R (roi). Each player antes 1 and gets one card.
J1 acts first: "mise" (bet 1) or "check".
  - J1 mise  -> J2 "suit" (showdown) or "couche" (J1 wins, J1's card stays hidden).
  - J1 check -> J2 "check" (showdown) or "mise";
                after a J2 mise, J1 "suit" (showdown) or "couche" (J1's card stays hidden).

We play J2: our card and every action are always observed; J1's card is observed
only at showdown.
"""

from __future__ import annotations

import random
from dataclasses import dataclass
from fractions import Fraction
from typing import Iterator, Mapping, Optional

CARDS = ("V", "D", "R")
RANK = {"V": 0, "D": 1, "R": 2}

Prob = float | Fraction


@dataclass(frozen=True)
class P1Strategy:
    """CPDs of J1, the opponent whose parameters we want to learn."""

    bet: Mapping[str, Prob]  # theta_c = P(A1 = mise | C1 = c)
    call: Mapping[str, Prob]  # phi_c   = P(A3 = suit | C1 = c, check, J2 mise)


@dataclass(frozen=True)
class P2Strategy:
    """CPDs of J2 (us): known, never learned."""

    call: Mapping[str, Prob]  # P(A2 = suit | C2 = c, J1 mise)
    bet: Mapping[str, Prob]  # P(A2 = mise | C2 = c, J1 check)


def nash_p1(alpha: Prob = Fraction(1, 6)) -> P1Strategy:
    """Kuhn (1950) equilibrium family for J1, parameterised by alpha in [0, 1/3]."""
    if alpha < 0 or alpha > Fraction(1, 3):
        raise ValueError(f"alpha must be in [0, 1/3], got {alpha}")
    return P1Strategy(
        bet={"V": alpha, "D": Fraction(0), "R": 3 * alpha},
        call={"V": Fraction(0), "D": alpha + Fraction(1, 3), "R": Fraction(1)},
    )


NASH_P2 = P2Strategy(
    call={"V": Fraction(0), "D": Fraction(1, 3), "R": Fraction(1)},
    bet={"V": Fraction(1, 3), "D": Fraction(0), "R": Fraction(1)},
)


@dataclass(frozen=True)
class Hand:
    """One observed hand, from J2's point of view."""

    c2: str
    a1: str  # "mise" | "check"
    a2: str  # after mise: "suit" | "couche"; after check: "mise" | "check"
    a3: Optional[str]  # "suit" | "couche" | None (only after check, J2 mise)
    c1: Optional[str]  # J1's card, None when hidden (someone folded)

    @property
    def j1_faces_bet(self) -> bool:
        """True when the A3 CPD (phi) is involved: J1 checked, then J2 bet."""
        return self.a1 == "check" and self.a2 == "mise"

    @property
    def hidden(self) -> bool:
        return self.c1 is None


@dataclass(frozen=True)
class Leaf:
    """End of a hand."""

    folder: Optional[int]  # 1 or 2 when that player folded (card stays hidden), None for a showdown


@dataclass(frozen=True)
class Decision:
    """A decision node of the game tree: one player draws an action from one CPD slot."""

    player: int  # 1 or 2, the player who acts
    cpd: str  # "bet1" (theta) | "call2" | "bet2" | "call1" (phi): the CPD slot read at this node
    first: str  # the action whose probability the CPD slot gives; the other branch gets 1 - p
    branches: tuple[tuple[str, "Node"], ...]  # (action, child), `first` listed first


Node = Decision | Leaf

# The game is defined once here (D-16): outcomes, simulation, hidden probability and payoffs derive from it.
TREE = Decision(1, "bet1", "mise", (
    ("mise", Decision(2, "call2", "suit", (("suit", Leaf(None)), ("couche", Leaf(2))))),
    ("check", Decision(2, "bet2", "mise", (
        ("check", Leaf(None)),
        ("mise", Decision(1, "call1", "suit", (("suit", Leaf(None)), ("couche", Leaf(1))))),
    ))),
))
ACTION_COST = {"mise": 1, "suit": 1, "check": 0, "couche": 0}  # chips added by an action; ante paid before


def leaves(node: Node = TREE, path: tuple[str, ...] = ()) -> Iterator[tuple[tuple[str, ...], Leaf]]:
    """Yield (action path, leaf) in branch order: mise (suit, couche), then check (check, mise (suit, couche))."""
    if isinstance(node, Leaf):
        yield path, node
        return
    for action, child in node.branches:
        yield from leaves(child, path + (action,))


def _slot(cpd: str, c1: str, c2: str, p1: P1Strategy, p2: P2Strategy) -> Prob:
    """P(first action) at a node, reading exactly one strategy parameter (never all CPDs at once)."""
    if cpd == "bet1":
        return p1.bet[c1]
    if cpd == "call2":
        return p2.call[c2]
    if cpd == "bet2":
        return p2.bet[c2]
    return p1.call[c1]  # "call1"


def slot_probability(cpd: str, card: str, p1: P1Strategy, p2: P2Strategy) -> Prob:
    """P(first action) at a node, read with the card of the player who acts there.

    Public wrapper of `_slot`: each node reads one parameter, by the acting player's card only, so the same
    card is passed for both positions and the unused one is ignored.
    """
    return _slot(cpd, card, card, p1, p2)


def outcomes(p1: P1Strategy, p2: P2Strategy) -> Iterator[tuple[str, str, str, str, Optional[str], Prob]]:
    """Enumerate every (c1, c2, a1, a2, a3) with its exact joint probability."""
    deal = Fraction(1, 6)  # P(C1) * P(C2 | C1) = 1/3 * 1/2
    for c1 in CARDS:
        for c2 in CARDS:
            if c1 == c2:
                continue
            for path, _ in leaves():
                p: Prob = deal
                node: Node = TREE
                for action in path:
                    assert isinstance(node, Decision)
                    q = _slot(node.cpd, c1, c2, p1, p2)
                    p = p * (q if action == node.first else 1 - q)
                    node = dict(node.branches)[action]
                yield c1, c2, path[0], path[1], (path[2] if len(path) > 2 else None), p


def hidden_probability(p1: P1Strategy, p2: P2Strategy) -> Prob:
    """Exact probability that J1's card is not revealed."""
    folders = {path: leaf.folder for path, leaf in leaves()}
    return sum(p for _, _, a1, a2, a3, p in outcomes(p1, p2)
               if folders[tuple(x for x in (a1, a2, a3) if x)] is not None)


def payoff(c1: str, c2: str, path: tuple[str, ...]) -> tuple[int, int]:
    """Net gain (j1, j2) of a finished hand, ante included, each side from its own stake and the pot (D-11)."""
    leaf = dict(leaves())[path]
    stake = {1: 1, 2: 1}  # ante
    for player, action in zip((1, 2, 1), path):
        stake[player] += ACTION_COST[action]
    pot = stake[1] + stake[2]
    if leaf.folder is not None:
        winner = 3 - leaf.folder
    else:
        winner = 1 if RANK[c1] > RANK[c2] else 2
    return (
        (pot if winner == 1 else 0) - stake[1],
        (pot if winner == 2 else 0) - stake[2],
    )


def simulate_hand(p1: P1Strategy, p2: P2Strategy, rng: random.Random) -> Hand:
    c1, c2 = rng.sample(CARDS, 2)
    node: Node = TREE
    path: list[str] = []
    while isinstance(node, Decision):  # one rng.random() per decision, root to leaf
        other = next(a for a, _ in node.branches if a != node.first)
        action = node.first if rng.random() < _slot(node.cpd, c1, c2, p1, p2) else other
        path.append(action)
        node = dict(node.branches)[action]
    return Hand(c2, path[0], path[1], path[2] if len(path) > 2 else None, c1 if node.folder is None else None)


def simulate(n: int, p1: P1Strategy, p2: P2Strategy = NASH_P2, seed: int = 0) -> list[Hand]:
    rng = random.Random(seed)
    return [simulate_hand(p1, p2, rng) for _ in range(n)]


# Caricatured J1 profiles (D-08), exact fractions on the 1/12 grid. Each changes one trait of Nash alpha = 1/6.
# theta = bet by card (V, D, R); phi = call by card after check and a J2 bet.
PROFILES: dict[str, P1Strategy] = {
    # bets with V one time in two, outside the Nash family where theta_V <= 1/3
    "bluffeur": P1Strategy(
        bet={"V": Fraction(1, 2), "D": Fraction(0), "R": Fraction(1, 2)},
        call={"V": Fraction(0), "D": Fraction(1, 2), "R": Fraction(1)},
    ),
    # almost never bets, R twice as often as V
    "passif": P1Strategy(
        bet={"V": Fraction(1, 12), "D": Fraction(0), "R": Fraction(1, 6)},
        call={"V": Fraction(0), "D": Fraction(1, 2), "R": Fraction(1)},
    ),
    # folds D 5 times out of 6: phi_D = 1/6 < 1/3, the minimum of the Nash family
    "trop_prudent": P1Strategy(
        bet={"V": Fraction(1, 6), "D": Fraction(0), "R": Fraction(1, 2)},
        call={"V": Fraction(0), "D": Fraction(1, 6), "R": Fraction(1)},
    ),
    # calls a third of the time with V and always with D
    "collant": P1Strategy(
        bet={"V": Fraction(1, 6), "D": Fraction(0), "R": Fraction(1, 2)},
        call={"V": Fraction(1, 3), "D": Fraction(1), "R": Fraction(1)},
    ),
}
