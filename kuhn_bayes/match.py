"""The match: J2 strategies played on shared hand scripts (common random numbers), and its summary statistics.

A script fixes everything random about one deal: the two cards and three uniform draws, always drawn together
(five numbers per deal, D-09):
- u_a1:  J1's first action (a bet when u_a1 < theta[c1]), read by J1 alone, so it never depends on J2;
- u_tie: J2's action, shared by J2's two nodes (call after a bet, bet after a check): only one of them is
         reached in a deal, so two strategies with the same probability in the situation play the same move;
- u_a3:  J1's answer to a J2 bet (a call when u_a3 < phi[c1]), always drawn even when J1 never answers.
Any two J2 strategies played on the same script therefore differ only by their own decisions, and a shorter
match is the prefix of a longer one.

The gain of J2 on a deal is an integer in -2..2 (`model.payoff`, ante included). The confidence interval of a mean
gain is the normal one, mean +/- Z_95 * sd / sqrt(n), with the sample sd (Bessel's correction). Paired gaps use
the per-deal difference between two strategies played on the same scripts.
"""

from __future__ import annotations

import math
import random
from dataclasses import dataclass
from typing import Optional, Sequence

from .model import CARDS, TREE, Decision, P1Strategy, P2Strategy, payoff, slot_probability

Z_95 = 1.96  # 97.5th percentile of the standard normal, to two decimals

# The uniform each decision node reads: the two J2 nodes share u_tie.
_UNIFORM_OF_NODE = {"bet1": "u_a1", "call2": "u_tie", "bet2": "u_tie", "call1": "u_a3"}


@dataclass(frozen=True)
class HandScript:
    c1: str  # J1's card
    c2: str  # J2's card
    u_a1: float
    u_tie: float
    u_a3: float


@dataclass(frozen=True)
class PlayedDeal:
    a1: str
    a2: str
    a3: Optional[str]
    j2: int  # J2's net gain, ante included


def play_script(p1: P1Strategy, p2: P2Strategy, s: HandScript) -> PlayedDeal:
    """Play one script: at each node the first action is taken when the node's uniform is below its probability.

    The comparison is `u < float(p)`, as `simulate_hand` compares `rng.random()` with the slot value.
    """
    node = TREE
    path: list[str] = []
    while isinstance(node, Decision):
        card = s.c1 if node.player == 1 else s.c2
        p = float(slot_probability(node.cpd, card, p1, p2))
        other = next(a for a, _ in node.branches if a != node.first)
        action = node.first if getattr(s, _UNIFORM_OF_NODE[node.cpd]) < p else other
        path.append(action)
        node = dict(node.branches)[action]
    a3 = path[2] if len(path) > 2 else None
    return PlayedDeal(path[0], path[1], a3, payoff(s.c1, s.c2, tuple(path))[1])


def draw_scripts(n: int, seed: int) -> list[HandScript]:
    """`n` scripts from a seed, in order: the first k scripts of a longer draw are those of a shorter one.

    Only used to produce the listed scripts of a fixture: no stream is compared between languages.
    """
    rng = random.Random(seed)
    scripts = []
    for _ in range(n):
        c1, c2 = rng.sample(CARDS, 2)
        scripts.append(HandScript(c1, c2, rng.random(), rng.random(), rng.random()))  # all three, always
    return scripts


@dataclass(frozen=True)
class Summary:
    n: int
    mean: Optional[float]  # None for an empty sample
    sd: Optional[float]  # sample standard deviation (Bessel); None below two values
    lo: Optional[float]  # 95 % interval; None below two values and when degenerate
    hi: Optional[float]
    degenerate: bool  # every value is equal: the standard error is zero, so no interval is claimed (D-17)


def summarize(xs: Sequence[float]) -> Summary:
    """Mean, sample sd and normal 95 % interval of a list of per-deal gains (or of per-deal differences)."""
    n = len(xs)
    if n == 0:
        return Summary(0, None, None, None, None, False)
    mean = sum(xs) / n
    if n == 1:
        return Summary(1, mean, None, None, None, False)
    sd = math.sqrt(sum((x - mean) ** 2 for x in xs) / (n - 1))
    se = sd / math.sqrt(n)
    if se == 0:
        return Summary(n, mean, sd, None, None, True)
    return Summary(n, mean, sd, mean - Z_95 * se, mean + Z_95 * se, False)


def paired_summary(xs: Sequence[float], ys: Sequence[float]) -> Summary:
    """Summary of the per-deal differences x_i - y_i of two strategies played on the same scripts."""
    if len(xs) != len(ys):
        raise ValueError(f"paired samples must have the same length, got {len(xs)} and {len(ys)}")
    return summarize([x - y for x, y in zip(xs, ys)])
