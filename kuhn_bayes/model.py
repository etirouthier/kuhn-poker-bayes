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


def _is_showdown(a1: str, a2: str, a3: Optional[str]) -> bool:
    if a1 == "mise":
        return a2 == "suit"
    if a2 == "check":
        return True
    return a3 == "suit"


def outcomes(p1: P1Strategy, p2: P2Strategy) -> Iterator[tuple[str, str, str, str, Optional[str], Prob]]:
    """Enumerate every (c1, c2, a1, a2, a3) with its exact joint probability."""
    deal = Fraction(1, 6)  # P(C1) * P(C2 | C1) = 1/3 * 1/2
    for c1 in CARDS:
        for c2 in CARDS:
            if c1 == c2:
                continue
            bet, call2 = p1.bet[c1], p2.call[c2]
            yield c1, c2, "mise", "suit", None, deal * bet * call2
            yield c1, c2, "mise", "couche", None, deal * bet * (1 - call2)
            check, bet2, call1 = 1 - p1.bet[c1], p2.bet[c2], p1.call[c1]
            yield c1, c2, "check", "check", None, deal * check * (1 - bet2)
            yield c1, c2, "check", "mise", "suit", deal * check * bet2 * call1
            yield c1, c2, "check", "mise", "couche", deal * check * bet2 * (1 - call1)


def hidden_probability(p1: P1Strategy, p2: P2Strategy) -> Prob:
    """Exact probability that J1's card is not revealed."""
    return sum(p for _, _, a1, a2, a3, p in outcomes(p1, p2) if not _is_showdown(a1, a2, a3))


def simulate_hand(p1: P1Strategy, p2: P2Strategy, rng: random.Random) -> Hand:
    c1, c2 = rng.sample(CARDS, 2)
    if rng.random() < p1.bet[c1]:
        a2 = "suit" if rng.random() < p2.call[c2] else "couche"
        return Hand(c2, "mise", a2, None, c1 if a2 == "suit" else None)
    if rng.random() < p2.bet[c2]:
        a3 = "suit" if rng.random() < p1.call[c1] else "couche"
        return Hand(c2, "check", "mise", a3, c1 if a3 == "suit" else None)
    return Hand(c2, "check", "check", None, c1)


def simulate(n: int, p1: P1Strategy, p2: P2Strategy = NASH_P2, seed: int = 0) -> list[Hand]:
    rng = random.Random(seed)
    return [simulate_hand(p1, p2, rng) for _ in range(n)]
