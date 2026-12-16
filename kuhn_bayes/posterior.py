"""Exact Bayesian posterior of J1's six parameters, by brute force over the hidden cards (reference oracle).

Notation: theta_c = P(A1 = mise | C1 = c), phi_c = P(A3 = suit | C1 = c, J1 check then J2 mise), for the
three cards c, in the order theta_V, theta_D, theta_R, phi_V, phi_D, phi_R (`PARAM_ORDER`). Each parameter
has an independent Beta(a, b) prior with integer a, b >= 1.

A revealed hand gives complete data: one "yes" or "no" to theta_c, and to phi_c when J1 faced a bet. A hidden
hand (J1 folded, so C1 stays unknown) exists on exactly two action paths:
  - path 1: J1 mise, J2 couche. With candidate card c it is one "yes" of theta_c.
  - path 4: J1 check, J2 mise, J1 couche. With candidate card c it is one "no" of theta_c and one "no" of phi_c.
The two candidates are the two cards different from J2's, equiprobable a priori, so that factor cancels.

Data are missing at random (MAR): the hiding depends only on observed actions, so a hidden hand enters the
posterior by its action sequence alone, and `sufficient` never reads `c1` of a hidden hand (D-11).

Why a mixture: the posterior is a sum over every assignment of a candidate card to each hidden hand. Given an
assignment the six parameters are independent Betas Beta(a + yes, b + no); the weight of that assignment is
proportional to the product of the six Beta functions B(a + yes, b + no) / B(a, b) (marginal likelihood of the
completed data). Hands of the same type (J2's card, path) are exchangeable, so an assignment is summarised by
k_t, the number of hands of type t given to the first candidate, with multiplicity C(n_t, k_t): this is the
prod(n_t + 1) "unaggregated" assignments. Assignments that give the same six pairs (a', b') merge into one
"aggregated" component. Weights are exact Fractions and sum to exactly 1.

This module is the independent oracle (dict and brute force) of the TypeScript engine, which convolves two
tables instead. It uses only the standard library and the exact arithmetic of Fraction.
"""

from __future__ import annotations

import itertools
import math
import random
from bisect import bisect_left
from fractions import Fraction
from functools import lru_cache
from typing import Iterable, Mapping, Sequence

from .decision import PARAMETER_NAMES, action_values
from .estimate import check_legal, summarize
from .model import CARDS, Hand, P1Strategy

PARAM_ORDER: tuple[str, ...] = tuple(f"{kind}_{c}" for kind in ("theta", "phi") for c in CARDS)
assert frozenset(PARAM_ORDER) == PARAMETER_NAMES  # one name list, one order

Pair = tuple[int, int]  # Beta(a, b), integer parameters
Prior = tuple[Pair, ...]  # six pairs, in PARAM_ORDER
Components = dict[Prior, Fraction]  # six posterior pairs -> exact normalised weight

# The three priors of D-17, the single source on the Python side (web copies them from the fixture).
PRIORS: dict[str, Prior] = {
    # the spec's prior: V bets rarely, R often (Beta(1, 3), Beta(2, 2), Beta(3, 1)), same for phi
    "spec": ((1, 3), (2, 2), (3, 1), (1, 3), (2, 2), (3, 1)),
    # uniform on every parameter
    "flat": ((1, 1),) * 6,
    # confidently wrong: V and D almost never bet or call, R almost always
    "wrong": ((1, 19), (1, 19), (19, 1), (1, 19), (1, 19), (19, 1)),
}

# A hidden hand type is (J2's card, path); path 1 = J1 mise then J2 couche, path 4 = check, mise, couche.
HiddenType = tuple[str, int]


def _check_prior(prior: Sequence[Pair]) -> Prior:
    if len(prior) != len(PARAM_ORDER):
        raise ValueError(f"prior must have {len(PARAM_ORDER)} pairs, got {len(prior)}")
    for name, (a, b) in zip(PARAM_ORDER, prior):
        if not (isinstance(a, int) and isinstance(b, int)) or a < 1 or b < 1:
            raise ValueError(f"prior of {name} must be integers a, b >= 1, got ({a}, {b})")
    return tuple((a, b) for a, b in prior)


def _hidden_type(index: int, hand: Hand) -> HiddenType:
    """Path of a hidden hand; a hidden showdown is not a possible hand of the game."""
    if hand.a1 == "mise" and hand.a2 == "couche":
        return hand.c2, 1
    if hand.a1 == "check" and hand.a2 == "mise" and hand.a3 == "couche":
        return hand.c2, 4
    raise ValueError(f"illegal hand {index} ({hand}): J1's card is hidden but nobody folded")


def sufficient(hands: Iterable[Hand]) -> tuple[dict[str, tuple[int, int]], dict[HiddenType, int]]:
    """Revealed counts per parameter and number of hidden hands per type, without reading a hidden card.

    Returns (counts, n_hidden). counts maps each name of PARAM_ORDER to (yes, no): the "yes" of theta_c is
    a1 = mise, the "yes" of phi_c is a3 = suit. n_hidden maps (c2, path) to a number of hands, absent when 0.
    `c1` is read only when `not hand.hidden`. Raises ValueError naming the index of an illegal hand.
    """
    yes = {name: 0 for name in PARAM_ORDER}
    no = {name: 0 for name in PARAM_ORDER}
    n_hidden: dict[HiddenType, int] = {}
    for index, hand in enumerate(hands):
        try:
            check_legal(hand)
        except ValueError as err:
            raise ValueError(f"hand {index}: {err}") from err
        if hand.hidden:
            t = _hidden_type(index, hand)
            n_hidden[t] = n_hidden.get(t, 0) + 1
            continue
        c = hand.c1
        (yes if hand.a1 == "mise" else no)[f"theta_{c}"] += 1
        if hand.j1_faces_bet:
            (yes if hand.a3 == "suit" else no)[f"phi_{c}"] += 1
    return {name: (yes[name], no[name]) for name in PARAM_ORDER}, n_hidden


@lru_cache(maxsize=None)
def _beta_fn(a: int, b: int) -> Fraction:
    """B(a, b) = (a-1)! (b-1)! / (a+b-1)!, exact for integers a, b >= 1."""
    return Fraction(math.factorial(a - 1) * math.factorial(b - 1), math.factorial(a + b - 1))


def assignments(hands: Iterable[Hand], prior: Sequence[Pair]) -> list[tuple[Prior, Fraction]]:
    """Every unaggregated assignment as (six posterior pairs, unnormalised exact weight), prod(n_t + 1) of them.

    The weight is the multiplicity prod C(n_t, k_t) times prod B(a', b') / B(a, b) over the six parameters.
    No hidden hand: a single assignment, the conjugate update of the revealed counts.
    """
    prior = _check_prior(prior)
    counts, n_hidden = sufficient(hands)
    types = sorted(n_hidden)
    base = {name: (a + counts[name][0], b + counts[name][1]) for name, (a, b) in zip(PARAM_ORDER, prior)}
    norm = math.prod(_beta_fn(a, b) for a, b in prior)
    out: list[tuple[Prior, Fraction]] = []
    for ks in itertools.product(*(range(n_hidden[t] + 1) for t in types)):
        a_ = {name: base[name][0] for name in PARAM_ORDER}
        b_ = {name: base[name][1] for name in PARAM_ORDER}
        multiplicity = 1
        for (c2, path), k in zip(types, ks):
            n = n_hidden[(c2, path)]
            multiplicity *= math.comb(n, k)
            first, second = [c for c in CARDS if c != c2]
            for c, how_many in ((first, k), (second, n - k)):
                if path == 1:  # one "yes" of theta_c
                    a_[f"theta_{c}"] += how_many
                else:  # path 4: one "no" of theta_c and one "no" of phi_c
                    b_[f"theta_{c}"] += how_many
                    b_[f"phi_{c}"] += how_many
        pairs = tuple((a_[name], b_[name]) for name in PARAM_ORDER)
        weight = Fraction(multiplicity) * math.prod(_beta_fn(a, b) for a, b in pairs) / norm
        out.append((pairs, weight))
    return out


def exact_posterior(hands: Iterable[Hand], prior: Sequence[Pair]) -> tuple[Components, int]:
    """Exact posterior as (aggregated components, unaggregated count).

    Components maps the six Beta pairs to a normalised Fraction weight (sum exactly 1); identical pairs are
    merged. The count is the number of assignments before merging. A zero total weight raises ValueError: a
    model that cannot explain the data never falls back on a uniform posterior.
    """
    raw = assignments(hands, prior)
    total = sum((w for _, w in raw), Fraction(0))
    if total == 0:
        raise ValueError("every assignment of the hidden cards has zero weight: no posterior")
    merged: dict[Prior, Fraction] = {}
    for pairs, w in raw:
        merged[pairs] = merged.get(pairs, Fraction(0)) + w
    return {pairs: w / total for pairs, w in merged.items()}, len(raw)


def _index(param: str) -> int:
    if param not in PARAM_ORDER:
        raise ValueError(f"unknown parameter {param!r}, expected one of {', '.join(PARAM_ORDER)}")
    return PARAM_ORDER.index(param)


def mean(components: Mapping[Prior, Fraction], param: str) -> Fraction:
    """Exact posterior mean of one parameter: the weighted mean of a' / (a' + b')."""
    i = _index(param)
    return sum((w * Fraction(pairs[i][0], pairs[i][0] + pairs[i][1]) for pairs, w in components.items()), Fraction(0))


def _marginal(components: Mapping[Prior, Fraction], param: str) -> dict[Pair, Fraction]:
    """Weight of each distinct Beta pair of one parameter: the marginal of a mixture of products is a mixture."""
    i = _index(param)
    out: dict[Pair, Fraction] = {}
    for pairs, w in components.items():
        out[pairs[i]] = out.get(pairs[i], Fraction(0)) + w
    return out


def beta_cdf_exact(x: Fraction, a: int, b: int) -> Fraction:
    """P(Beta(a, b) <= x), exact for integers a, b >= 1 and rational x in [0, 1].

    Uses I_x(a, b) = sum_{j=a}^{a+b-1} C(a+b-1, j) x^j (1-x)^(a+b-1-j), the probability that at least a of
    a+b-1 independent trials of probability x succeed.
    """
    if a < 1 or b < 1:
        raise ValueError(f"beta_cdf_exact needs integers a, b >= 1, got ({a}, {b})")
    if not 0 <= x <= 1:
        raise ValueError(f"x must be in [0, 1], got {x}")
    n = a + b - 1
    return sum((math.comb(n, j) * x**j * (1 - x) ** (n - j) for j in range(a, n + 1)), Fraction(0))


def cdf(components: Mapping[Prior, Fraction], param: str, x: Fraction) -> Fraction:
    """Exact posterior CDF of one parameter at a rational x: the weighted mean of the Beta CDFs."""
    return sum((w * beta_cdf_exact(x, a, b) for (a, b), w in _marginal(components, param).items()), Fraction(0))


def quantile(components: Mapping[Prior, Fraction], param: str, q: float) -> float:
    """Posterior quantile of one parameter, by 60 bisection steps on [0, 1] over the float CDF.

    The CDF is computed in floats from the exact weights. A quantile in Fractions would be exact but costs
    more than 100 s for the fixture (04-RESEARCH), so only the means and the CDF at 1/2 stay rational.
    Per pair (a, b), the binomial coefficients C(a+b-1, j), j >= a, are converted to floats once; the powers
    of x and 1 - x are shared by every pair at one x.
    """
    if not 0 < q < 1:
        raise ValueError(f"q must be in (0, 1), got {q}")
    terms = []  # (weight, n, a, binomial coefficients from j = a to n)
    for (a, b), w in _marginal(components, param).items():
        n = a + b - 1
        terms.append((float(w), n, a, [float(math.comb(n, j)) for j in range(a, n + 1)]))
    n_max = max(n for _, n, _, _ in terms)

    def cdf_float(x: float) -> float:
        xp, yp = [1.0], [1.0]  # x^k and (1 - x)^k
        for _ in range(n_max):
            xp.append(xp[-1] * x)
            yp.append(yp[-1] * (1 - x))
        return sum(
            w * sum(c * xp[j] * yp[n - j] for j, c in enumerate(coefs, a)) for w, n, a, coefs in terms
        )

    lo, hi = 0.0, 1.0
    for _ in range(60):
        mid = (lo + hi) / 2
        if cdf_float(mid) < q:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def _prepare(components: Mapping[Prior, Fraction]) -> tuple[list[Prior], list[float]]:
    """Component keys and their cumulative float weights, built once for many draws."""
    keys = list(components)
    return keys, list(itertools.accumulate(float(components[k]) for k in keys))


def _draw(prepared: tuple[list[Prior], list[float]], rng: random.Random) -> P1Strategy:
    keys, cum = prepared
    i = min(bisect_left(cum, rng.random() * cum[-1]), len(keys) - 1)
    pairs = keys[i]
    values = [rng.betavariate(a, b) for a, b in pairs]
    return P1Strategy(bet=dict(zip(CARDS, values[:3])), call=dict(zip(CARDS, values[3:])))


def sample_cpd(components: Mapping[Prior, Fraction], rng: random.Random) -> P1Strategy:
    """One draw of J1's CPD (float): a component by its weight, then the six independent Betas.

    `rng` is always passed in (never the global random module), so draws are reproducible by seed.
    """
    return _draw(_prepare(components), rng)


def posterior_action_value(
    components: Mapping[Prior, Fraction], c2: str, a1: str, a2: str, n: int, seed: int
) -> tuple[float, float, float, float]:
    """Mean, 2.5 % and 97.5 % quantiles and standard error of the value of J2's action a2 under the posterior.

    The value of an action is `decision.action_values` at a CPD drawn from the posterior; n draws from
    random.Random(seed). The three statistics come from the same draws (D-18); the standard error is the
    standard deviation over sqrt(n), the error of the mean by Monte-Carlo.
    """
    if n < 2:
        raise ValueError(f"n must be >= 2, got {n}")
    prepared = _prepare(components)
    rng = random.Random(seed)
    values = []
    for _ in range(n):
        table = action_values(_draw(prepared, rng), c2, a1)
        if table is None:  # the draw makes the observation impossible: a probability-zero event for Betas
            raise ValueError(f"situation ({c2}, {a1}) is impossible under a drawn CPD")
        values.append(next(v.ev for v in table if v.action == a2))
    m, lo, hi = summarize(values, 0.95)
    sd = math.sqrt(sum((v - m) ** 2 for v in values) / (n - 1))
    return m, lo, hi, sd / math.sqrt(n)
