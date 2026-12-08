"""Exact inference reference for the module 1 query: P(C1 | C2 = c2, A1 = a1).

Evidence is J2's card and J1's first action. The masses are the joint probabilities
P(C1 = c, C2 = c2, A1 = a1), summed over the unobserved A2 and A3 by plain enumeration of `outcomes`;
Z = P(C2 = c2, A1 = a1) is their total and the posterior is mass / Z. This is a third route, independent of
the factor algebra the web engine uses (reduce, product, sum out), so the golden tests compare two
computations that share nothing but the game tree.

An observation J1 cannot produce (Z = 0) has no posterior: it is None, never NaN, never a fallback law (D-15).
"""

from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction
from typing import Optional

from .model import CARDS, TREE, P1Strategy, P2Strategy, Prob, outcomes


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
