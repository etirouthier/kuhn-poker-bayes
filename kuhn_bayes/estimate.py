"""Learning J1's CPDs (theta, phi) from hands where folded cards stay hidden.

- naive: count only hands where J1's card was revealed (biased).
- em:    maximum likelihood (or MAP with a Beta(a, b) prior) by Expectation-Maximisation.
- gibbs: samples from the Bayesian posterior P(theta, phi | data).

Data are missing at random (MAR): whether J1's card is hidden depends only on observed
actions, so the observed-data likelihood can be maximised without modelling the hiding
mechanism.
"""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from typing import Callable, Optional

from .model import CARDS, Hand

Params = dict[str, float]


def p1_likelihood(hand: Hand, c: str, theta: Params, phi: Params) -> float:
    """P(J1's actions in `hand` | C1 = c): the only factor that differs between candidate cards.

    P(C1), P(C2 | C1) and J2's CPD are identical for both candidates and cancel out.
    """
    p = theta[c] if hand.a1 == "mise" else 1 - theta[c]
    if hand.j1_faces_bet:
        p *= phi[c] if hand.a3 == "suit" else 1 - phi[c]
    return p


def candidates(hand: Hand) -> list[str]:
    return [hand.c1] if hand.c1 else [c for c in CARDS if c != hand.c2]


def posterior_c1(hand: Hand, theta: Params, phi: Params) -> dict[str, float]:
    """E-step for one hand: q_m(c) = P(C1 = c | observations ; theta, phi)."""
    cands = candidates(hand)
    w = {c: p1_likelihood(hand, c, theta, phi) for c in cands}
    z = sum(w.values())
    if z == 0:  # observation impossible under current params: fall back to uniform
        return {c: 1 / len(cands) for c in cands}
    return {c: v / z for c, v in w.items()}


@dataclass
class Counts:
    """Sufficient statistics: [yes, no] per card, for theta (mise/check) and phi (suit/couche)."""

    bet: dict[str, list[float]] = field(default_factory=lambda: {c: [0.0, 0.0] for c in CARDS})
    call: dict[str, list[float]] = field(default_factory=lambda: {c: [0.0, 0.0] for c in CARDS})

    def add(self, hand: Hand, c: str, weight: float = 1.0) -> None:
        self.bet[c][0 if hand.a1 == "mise" else 1] += weight
        if hand.j1_faces_bet:
            self.call[c][0 if hand.a3 == "suit" else 1] += weight


def _ratio(yes_no: list[float], a: float, b: float, default: float) -> float:
    total = sum(yes_no) + a + b
    return (yes_no[0] + a) / total if total > 0 else default


def naive(hands: list[Hand]) -> tuple[Params, Params]:
    """Counts on revealed hands only. Biased: folds hide cards selectively."""
    counts = Counts()
    for h in hands:
        if h.c1:
            counts.add(h, h.c1)
    nan = float("nan")
    return (
        {c: _ratio(counts.bet[c], 0, 0, nan) for c in CARDS},
        {c: _ratio(counts.call[c], 0, 0, nan) for c in CARDS},
    )


def em(
    hands: list[Hand],
    iterations: int = 200,
    a: float = 0.0,
    b: float = 0.0,
    init: float = 0.5,
    on_iteration: Optional[Callable[[int, Params, Params], None]] = None,
) -> tuple[Params, Params]:
    """EM. With a = b = 0: maximum likelihood; with a Beta(a, b) prior: MAP.

    E-step: fractional counts sum_m q_m(c) * 1[action].  M-step: (N_yes + a) / (N + a + b).
    A parameter with no data at all keeps its previous value.
    """
    theta = {c: init for c in CARDS}
    phi = {c: init for c in CARDS}
    for k in range(1, iterations + 1):
        counts = Counts()
        for h in hands:
            for c, q in posterior_c1(h, theta, phi).items():
                counts.add(h, c, q)
        theta = {c: _ratio(counts.bet[c], a, b, theta[c]) for c in CARDS}
        phi = {c: _ratio(counts.call[c], a, b, phi[c]) for c in CARDS}
        if on_iteration:
            on_iteration(k, theta, phi)
    return theta, phi


def gibbs(
    hands: list[Hand],
    iterations: int = 3000,
    burn_in: int = 500,
    a: float = 1.0,
    b: float = 1.0,
    seed: int = 0,
) -> list[tuple[Params, Params]]:
    """Gibbs sampler over (hidden cards, theta, phi).

    Each sweep: (1) draw C1[m] ~ q_m for every hidden hand; (2) count on the completed data;
    (3) draw each parameter from Beta(a + N_yes, b + N_no).
    Counts are recomputed from scratch each sweep, never accumulated across sweeps:
    accumulating would count every real hand many times and fake certainty.
    """
    rng = random.Random(seed)
    theta = {c: rng.betavariate(a, b) for c in CARDS}
    phi = {c: rng.betavariate(a, b) for c in CARDS}
    samples: list[tuple[Params, Params]] = []
    for k in range(iterations):
        counts = Counts()
        for h in hands:
            if h.c1:
                c = h.c1
            else:
                q = posterior_c1(h, theta, phi)
                c = rng.choices(list(q), weights=list(q.values()))[0]
            counts.add(h, c)
        theta = {c: rng.betavariate(a + counts.bet[c][0], b + counts.bet[c][1]) for c in CARDS}
        phi = {c: rng.betavariate(a + counts.call[c][0], b + counts.call[c][1]) for c in CARDS}
        if k >= burn_in:
            samples.append((theta, phi))
    return samples


def summarize(values: list[float], level: float = 0.95) -> tuple[float, float, float]:
    """Posterior mean and equal-tailed credible interval."""
    v = sorted(values)
    n = len(v)
    lo = v[int((1 - level) / 2 * n)]
    hi = v[min(n - 1, int((1 + level) / 2 * n))]
    return sum(v) / n, lo, hi
