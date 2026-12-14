"""Learning J1's CPDs (theta, phi) from hands where folded cards stay hidden.

- naive: count only hands where J1's card was revealed (biased).
- em:    maximum likelihood (or MAP, a and b being pseudo-counts, i.e. a Beta(a+1, b+1) prior)
         by Expectation-Maximisation, with a trace of the observed log-likelihood and log-posterior.
- gibbs: samples from the Bayesian posterior P(theta, phi | data).

Data are missing at random (MAR): whether J1's card is hidden depends only on observed
actions, so the observed-data likelihood can be maximised without modelling the hiding
mechanism.
"""

from __future__ import annotations

import math
import random
from dataclasses import dataclass, field
from typing import Callable, Optional

from .model import CARDS, Hand

Params = dict[str, float]
# Largest log-posterior decrease tolerated as floating-point noise in em(); same value as the fixture exporter's.
LOGPOST_DECREASE_TOLERANCE = 1e-9
MaybeParams = dict[str, Optional[float]]  # None: no data to estimate this parameter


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


# J2's legal replies after each J1 opening (the game tree of model.py).
_LEGAL_A2 = {"mise": ("suit", "couche"), "check": ("check", "mise")}


def check_legal(hand: Hand) -> None:
    """Raise ValueError if `hand` is not a possible hand of the game, whatever theta and phi are.

    Illegal data (a1 = "mise" then a2 = "check", an a3 outside the check-then-mise path...) is a
    caller error, distinct from a legal hand that theta and phi make impossible (posterior None).
    """
    if hand.c2 not in CARDS:
        raise ValueError(f"illegal hand {hand}: c2 {hand.c2!r} is not a card")
    if hand.c1 is not None and (hand.c1 not in CARDS or hand.c1 == hand.c2):
        raise ValueError(f"illegal hand {hand}: c1 {hand.c1!r} is not a card different from c2")
    if hand.a1 not in _LEGAL_A2:
        raise ValueError(f"illegal hand {hand}: a1 {hand.a1!r} is neither 'mise' nor 'check'")
    if hand.a2 not in _LEGAL_A2[hand.a1]:
        raise ValueError(f"illegal hand {hand}: a2 {hand.a2!r} is not a legal reply to a1 {hand.a1!r}")
    legal_a3 = ("suit", "couche") if hand.j1_faces_bet else (None,)
    if hand.a3 not in legal_a3:
        raise ValueError(f"illegal hand {hand}: a3 {hand.a3!r} is incoherent with the action path")


def posterior_c1(hand: Hand, theta: Params, phi: Params) -> Optional[dict[str, float]]:
    """E-step for one hand: q_m(c) = P(C1 = c | observations ; theta, phi).

    Returns None when the observation is impossible under (theta, phi): every candidate card has
    likelihood zero, so there is no posterior. No fallback distribution is invented.
    Raises ValueError for a hand that is illegal in the game itself (see check_legal): None is
    reserved for "impossible under theta/phi".
    """
    check_legal(hand)
    cands = candidates(hand)
    w = {c: p1_likelihood(hand, c, theta, phi) for c in cands}
    z = sum(w.values())
    if z == 0:
        return None
    return {c: v / z for c, v in w.items()}


def _impossible(index: int, hand: Hand, theta: Params, phi: Params) -> ValueError:
    return ValueError(
        f"hand {index} ({hand}) is impossible under theta={theta}, phi={phi}: "
        "every candidate card has zero likelihood"
    )


def _posterior_or_raise(index: int, hand: Hand, theta: Params, phi: Params) -> dict[str, float]:
    """posterior_c1, but an impossible hand is an error naming the hand and the parameters."""
    q = posterior_c1(hand, theta, phi)
    if q is None:
        raise _impossible(index, hand, theta, phi)
    return q


def observed_loglik(hands: list[Hand], theta: Params, phi: Params) -> float:
    """Sum_m log Z_m, Z_m = sum over candidate cards c of P(J1's actions in hand m | C1 = c).

    This is the part of log P(data) that depends on (theta, phi): P(C2), J2's CPD and the 1/2
    deal factors are constant. Raises ValueError if a hand is impossible (Z_m = 0).
    """
    total = 0.0
    for m, h in enumerate(hands):
        z = sum(p1_likelihood(h, c, theta, phi) for c in candidates(h))
        if z == 0:
            raise _impossible(m, h, theta, phi)
        total += math.log(z)
    return total


def _xlogy(x: float, y: float) -> float:
    """x * log(y) with the conventions 0 * log(.) = 0 and x * log(0) = -inf for x > 0."""
    if x == 0:
        return 0.0
    return x * math.log(y) if y > 0 else float("-inf")


def log_prior(theta: Params, phi: Params, a: float, b: float) -> float:
    """Sum over the six parameters of a*log(p) + b*log(1 - p), up to a constant.

    a and b are pseudo-counts, consistent with the M-step (N_yes + a) / (N + a + b): this is the
    log of a Beta(a+1, b+1) prior, whose mode is the MAP estimate.
    """
    return sum(_xlogy(a, p) + _xlogy(b, 1 - p) for params in (theta, phi) for p in params.values())


@dataclass
class Counts:
    """Sufficient statistics: [yes, no] per card, for theta (mise/check) and phi (suit/couche)."""

    bet: dict[str, list[float]] = field(default_factory=lambda: {c: [0.0, 0.0] for c in CARDS})
    call: dict[str, list[float]] = field(default_factory=lambda: {c: [0.0, 0.0] for c in CARDS})

    def add(self, hand: Hand, c: str, weight: float = 1.0) -> None:
        self.bet[c][0 if hand.a1 == "mise" else 1] += weight
        if hand.j1_faces_bet:
            self.call[c][0 if hand.a3 == "suit" else 1] += weight


def _ratio(yes_no: list[float], a: float, b: float, default: Optional[float]) -> Optional[float]:
    total = sum(yes_no) + a + b
    return (yes_no[0] + a) / total if total > 0 else default


def informative_counts(hands: list[Hand]) -> Counts:
    """Whole-number counts on revealed hands only: exactly the counts `naive` divides.

    A hand counts for phi only when J1 faced a bet (`Counts.add`). Hidden hands are ignored.
    """
    counts = Counts()
    for h in hands:
        if h.c1:
            counts.add(h, h.c1)
    return counts


def expected_counts(hands: list[Hand], theta: Params, phi: Params) -> Counts:
    """E-step of `em`: fractional counts sum_m q_m(c) * 1[action] under (theta, phi), hidden hands included.

    Raises ValueError if a hand is impossible under (theta, phi) (see `posterior_c1`).
    """
    counts = Counts()
    for m, h in enumerate(hands):
        for c, q in _posterior_or_raise(m, h, theta, phi).items():
            counts.add(h, c, q)
    return counts


def naive(hands: list[Hand]) -> tuple[MaybeParams, MaybeParams]:
    """Counts on revealed hands only. Biased: folds hide cards selectively.

    A parameter with no revealed observation is None (no data), never NaN or zero.
    """
    counts = informative_counts(hands)
    return (
        {c: _ratio(counts.bet[c], 0, 0, None) for c in CARDS},
        {c: _ratio(counts.call[c], 0, 0, None) for c in CARDS},
    )


@dataclass(frozen=True)
class EMStep:
    """State of the EM after iteration k (k = 0: initial parameters)."""

    k: int
    theta: Params
    phi: Params
    loglik: float  # observed-data log-likelihood, sum_m log Z_m
    log_posterior: float  # loglik + log_prior: the objective EM increases monotonically


@dataclass(frozen=True)
class EMResult:
    theta: Params
    phi: Params
    trace: list[EMStep]  # step 0 (initial parameters) then one step per iteration
    converged: bool  # True if stopped because the log-posterior gain fell below tol (and was >= 0)


def em(
    hands: list[Hand],
    iterations: int = 200,
    a: float = 0.0,
    b: float = 0.0,
    init: float = 0.5,
    tol: float = 1e-9,
    on_iteration: Optional[Callable[[int, Params, Params], None]] = None,
) -> EMResult:
    """EM. With a = b = 0: maximum likelihood; with pseudo-counts a, b: MAP (Beta(a+1, b+1) prior).

    E-step: fractional counts sum_m q_m(c) * 1[action].  M-step: (N_yes + a) / (N + a + b).
    A parameter with no data at all keeps its previous value.
    The trace records, at every step, the observed log-likelihood and the log-posterior. EM
    increases the log-posterior monotonically; with a prior the log-likelihood alone may drop.
    Stops when the log-posterior gain is non-negative and below tol (converged=True) or after
    `iterations` iterations; tol = 0 never stops early, so exactly `iterations` iterations run.
    A decrease is never convergence: one larger than LOGPOST_DECREASE_TOLERANCE raises
    ArithmeticError (a bug signal), a smaller one (float noise) just lets the iteration go on.
    Raises ValueError if iterations < 1, a < 0, b < 0 or tol < 0, or if a hand is impossible
    under the current parameters (no posterior, see posterior_c1).
    """
    if iterations < 1:
        raise ValueError(f"iterations must be >= 1, got {iterations}")
    if a < 0:
        raise ValueError(f"a must be >= 0, got {a}")
    if b < 0:
        raise ValueError(f"b must be >= 0, got {b}")
    if tol < 0:
        raise ValueError(f"tol must be >= 0, got {tol}")
    theta = {c: init for c in CARDS}
    phi = {c: init for c in CARDS}
    loglik = observed_loglik(hands, theta, phi)
    trace = [EMStep(0, theta, phi, loglik, loglik + log_prior(theta, phi, a, b))]
    converged = False
    for k in range(1, iterations + 1):
        counts = expected_counts(hands, theta, phi)
        theta = {c: _ratio(counts.bet[c], a, b, theta[c]) for c in CARDS}
        phi = {c: _ratio(counts.call[c], a, b, phi[c]) for c in CARDS}
        loglik = observed_loglik(hands, theta, phi)
        trace.append(EMStep(k, theta, phi, loglik, loglik + log_prior(theta, phi, a, b)))
        if on_iteration:
            on_iteration(k, theta, phi)
        gain = trace[-1].log_posterior - trace[-2].log_posterior
        if gain < -LOGPOST_DECREASE_TOLERANCE:
            # EM never decreases the log-posterior: a real drop is a bug, not convergence.
            raise ArithmeticError(f"log-posterior decreased at iteration {k}: {gain}")
        if tol > 0 and 0 <= gain < tol:  # a drop within float noise (< 0) is not convergence either
            converged = True
            break
    return EMResult(theta, phi, trace, converged)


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
    Raises ValueError before any draw if iterations < 1, burn_in < 0, burn_in >= iterations,
    a <= 0 or b <= 0, and during sampling if a hand is impossible under the current parameters.
    """
    if iterations < 1:
        raise ValueError(f"iterations must be >= 1, got {iterations}")
    if burn_in < 0:
        raise ValueError(f"burn_in must be >= 0, got {burn_in}")
    if burn_in >= iterations:
        raise ValueError(f"burn_in must be < iterations, got burn_in={burn_in}, iterations={iterations}")
    if a <= 0:
        raise ValueError(f"a must be > 0, got {a}")
    if b <= 0:
        raise ValueError(f"b must be > 0, got {b}")
    rng = random.Random(seed)
    theta = {c: rng.betavariate(a, b) for c in CARDS}
    phi = {c: rng.betavariate(a, b) for c in CARDS}
    samples: list[tuple[Params, Params]] = []
    for k in range(iterations):
        counts = Counts()
        for m, h in enumerate(hands):
            if h.c1:
                c = h.c1
            else:
                q = _posterior_or_raise(m, h, theta, phi)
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
