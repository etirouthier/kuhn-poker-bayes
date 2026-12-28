"""Exact reference of the learning agents' values: plug-in (P) and predictive (B) action values from posterior moments.

Notation (as `decision.py` and `posterior.py`): theta_c = P(A1 = mise | C1 = c), phi_c = P(A3 = suit | C1 = c,
J1 check then J2 mise). J2 holds c2 and sees a1; the candidates for J1's card are c != c2. s_c = +1 when J2's
card beats c, else -1. The weight of candidate c is w_c = theta_c after a bet and 1 - theta_c after a check. The
gain of J2 conditional on C1 = c is, after a bet, couche = -1 and suit = 2 s_c; after a check, check = s_c and
mise = 1 + (2 s_c - 1) phi_c. Everything is computed in exact Fractions.

Only three moments of the posterior per card are needed: E[theta_c], E[phi_c] and E[theta_c phi_c]. In one joint
component of `exact_posterior` the six parameters are independent Betas, so E[theta_c phi_c] = sum_w w *
mean(theta_c) * mean(phi_c) over the components.

- Plug-in value P: `decision.action_values` at the posterior means (certainty equivalence).
- Predictive value B: the ratio of expectations E[w_c G_a] / E[w_c] summed over the candidates. B = P for every
  action except `mise` after a check, where B - P = -sum (2 s_c - 1) Cov(theta_c, phi_c) / sum (1 - E[theta_c]).
  The covariance is non-zero only when a hidden "check, mise, J1 folds" hand couples theta_c and phi_c.

- F(D): the expected gain per hand of the predictive-greedy player under a posterior D,
  F = (1/6) sum_{c2, a1} max_a sum_{c != c2} E[w_c G_a] (the numerators of B, so the situation probability is in).
- Knowledge gradient of an action a after a1: KG_a = E_o[F(D' + o)] - F(D'), with D' the posterior after the
  observation of a1 alone and o the observable result of a (the card shown, or J1's fold). Moments are linear in
  a mixture, so F(D') uses the q-weighted mixture of the moments of the hypothetical posteriors. KG >= 0
  (martingale and convexity of F) and KG(couche) = 0.
- Regret of an action: max over J2's actions of its expected gain against the TRUE J1, minus its own. This is
  the one function that reads the true CPD, and it takes it as an argument: it is called after the reveal only.
- `aggregate`: mean, standard deviation and the 5th and 95th percentiles (type 7) of the values of many J1.

A value that has no meaning because the observation has zero probability is `None`, never a substitute (D-15).
No agent-value function here reads J1's hidden card or J1's true CPD: they take the posterior (components) only.
"""

from __future__ import annotations

import statistics
from fractions import Fraction
from typing import Iterable, Mapping, Optional

from .decision import SITUATIONS, action_values
from .model import CARDS, RANK, TREE, Hand, P1Strategy
from .posterior import PARAM_ORDER, Prior, exact_posterior

# card -> (E[theta_c], E[phi_c], E[theta_c phi_c])
Moments = dict[str, tuple[Fraction, Fraction, Fraction]]


def legal_actions(a1: str) -> tuple[str, ...]:
    """J2's legal replies after J1's opening a1, in game-tree order (`suit`, `couche` | `check`, `mise`)."""
    return tuple(action for action, _ in dict(TREE.branches)[a1].branches)


def moments(components: Mapping[Prior, Fraction]) -> Moments:
    """E[theta_c], E[phi_c] and E[theta_c phi_c] of an exact posterior, per card, as exact Fractions."""
    out: Moments = {}
    for c in CARDS:
        i_theta, i_phi = PARAM_ORDER.index(f"theta_{c}"), PARAM_ORDER.index(f"phi_{c}")
        e_theta = e_phi = e_both = Fraction(0)
        for pairs, w in components.items():
            theta = Fraction(pairs[i_theta][0], pairs[i_theta][0] + pairs[i_theta][1])
            phi = Fraction(pairs[i_phi][0], pairs[i_phi][0] + pairs[i_phi][1])
            e_theta += w * theta
            e_phi += w * phi
            e_both += w * theta * phi
        out[c] = (e_theta, e_phi, e_both)
    return out


def _sign(c2: str, c: str) -> int:
    """s_c: +1 when J2's card beats c, -1 otherwise (a showdown, ante and bets symmetric)."""
    return 1 if RANK[c2] > RANK[c] else -1


def numerators(m: Moments, c2: str, a1: str) -> tuple[Fraction, dict[str, Fraction]]:
    """(sum_c E[w_c], {action: sum_c E[w_c G_a]}) for the situation (c2, a1), in exact Fractions.

    The predictive value of an action is its numerator over the first term; F (the expected greedy value) uses
    the numerators as they are, since the probability of the situation is already in them.
    """
    candidates = [c for c in CARDS if c != c2]
    if a1 == "mise":
        weights = {c: m[c][0] for c in candidates}  # E[theta_c]
        lam = sum(weights.values(), Fraction(0))
        return lam, {
            "suit": sum((2 * _sign(c2, c) * weights[c] for c in candidates), Fraction(0)),
            "couche": -lam,
        }
    weights = {c: 1 - m[c][0] for c in candidates}  # E[1 - theta_c]
    lam = sum(weights.values(), Fraction(0))
    return lam, {
        "check": sum((_sign(c2, c) * weights[c] for c in candidates), Fraction(0)),
        # E[(1 - theta_c)(1 + (2 s_c - 1) phi_c)] = E[1 - theta_c] + (2 s_c - 1)(E[phi_c] - E[theta_c phi_c])
        "mise": sum((weights[c] + (2 * _sign(c2, c) - 1) * (m[c][1] - m[c][2]) for c in candidates), Fraction(0)),
    }


def plugin_values(m: Moments, c2: str, a1: str) -> Optional[dict[str, Fraction]]:
    """P: expected gain of each of J2's actions at the posterior means; None if the situation is impossible."""
    p1 = P1Strategy(bet={c: m[c][0] for c in CARDS}, call={c: m[c][1] for c in CARDS})
    values = action_values(p1, c2, a1)
    return None if values is None else {v.action: Fraction(v.ev) for v in values}


def predictive_values(m: Moments, c2: str, a1: str) -> Optional[dict[str, Fraction]]:
    """B: ratio of expectations E[w_c G_a] / E[w_c] for each action; None if the situation has zero probability."""
    lam, nums = numerators(m, c2, a1)
    if lam == 0:
        return None  # D-15: no value invented for an impossible observation
    return {action: nums[action] / lam for action in legal_actions(a1)}


def expected_greedy_value(m: Moments) -> Fraction:
    """F(D): expected gain per hand of the predictive-greedy player under a posterior with moments `m`."""
    total = Fraction(0)
    for c2, a1 in SITUATIONS:
        _, nums = numerators(m, c2, a1)
        total += max(nums.values())  # an impossible situation has all-zero numerators and weighs 0
    return total / 6


def _mixture(weighted: list[tuple[Fraction, Moments]]) -> Moments:
    """Moments of the mixture of posteriors with the given weights (summing to 1): moments are linear."""
    out: Moments = {}
    for c in CARDS:
        e_theta, e_phi, e_both = (sum((w * m[c][i] for w, m in weighted), Fraction(0)) for i in range(3))
        out[c] = (e_theta, e_phi, e_both)
    return out


def _moments_after(hands: list[Hand], prior: Prior, extra: Hand) -> Moments:
    """Moments of the exact posterior after one more (hypothetical) hand."""
    return moments(exact_posterior(hands + [extra], prior)[0])


def knowledge_gradient(hands: Iterable[Hand], prior: Prior, c2: str, a1: str) -> Optional[dict[str, Fraction]]:
    """KG_a = E_o[F(D' + o)] - F(D') for each legal action of J2 in (c2, a1), by exact reconstruction.

    D' is the posterior after the observation of a1 alone: the mixture, with weights q_c = E[w_c] / sum E[w], of
    the posteriors where J1 held c. The observable result of each action is enumerated with its predictive
    probability and added as one hypothetical hand; a result of probability zero is skipped, never divided.
      - after a bet: `couche` shows nothing (KG = 0); `suit` shows the card c (probability q_c);
      - after a check: `check` shows the card c (probability q_c); `mise` is either answered by a call, showing
        c (probability E[(1 - theta_c) phi_c] / sum E[1 - theta_c]), or by a fold, a hidden hand.
    Returns None when the observation a1 has zero probability. Raises ValueError if some KG < 0 (impossible in
    exact arithmetic: a consistency guard).
    """
    hands = list(hands)
    m = moments(exact_posterior(hands, prior)[0])
    lam, _ = numerators(m, c2, a1)
    if lam == 0:
        return None
    candidates = [c for c in CARDS if c != c2]
    weight = {c: (m[c][0] if a1 == "mise" else 1 - m[c][0]) for c in candidates}  # E[w_c]
    q = {c: weight[c] / lam for c in candidates}
    shown = {  # the hand where a1 is followed by a showdown that reveals c
        c: Hand(c2, "mise", "suit", None, c) if a1 == "mise" else Hand(c2, "check", "check", None, c)
        for c in candidates
    }
    after_a1 = {c: _moments_after(hands, prior, shown[c]) for c in candidates if q[c] != 0}
    f_prime = expected_greedy_value(_mixture([(q[c], after_a1[c]) for c in after_a1]))
    reveal = sum((q[c] * expected_greedy_value(after_a1[c]) for c in after_a1), Fraction(0)) - f_prime
    if a1 == "mise":
        kg = {"suit": reveal, "couche": Fraction(0)}
    else:
        outcomes: list[tuple[Fraction, Moments]] = []  # (probability, moments) after J2's `mise`
        for c in candidates:
            p_call = (m[c][1] - m[c][2]) / lam  # E[(1 - theta_c) phi_c] / sum E[1 - theta_c]
            if p_call != 0:
                outcomes.append((p_call, _moments_after(hands, prior, Hand(c2, "check", "mise", "suit", c))))
        p_fold = 1 - sum((p for p, _ in outcomes), Fraction(0))
        if p_fold != 0:
            outcomes.append((p_fold, _moments_after(hands, prior, Hand(c2, "check", "mise", "couche", None))))
        kg = {"check": reveal, "mise": sum((p * expected_greedy_value(o) for p, o in outcomes), Fraction(0)) - f_prime}
    if min(kg.values()) < 0:
        raise ValueError(f"negative knowledge gradient in ({c2}, {a1}): {kg}")
    return {action: kg[action] for action in legal_actions(a1)}


def regret(p1_true: P1Strategy, c2: str, a1: str) -> Optional[dict[str, Fraction]]:
    """Regret of each of J2's actions in (c2, a1) against the true J1: best expected gain minus its own, >= 0.

    The CPDs are converted to exact Fractions (a float is a dyadic rational, so nothing is lost). An action that
    is a best response has regret 0. None if the situation is impossible under `p1_true`.
    """
    exact = P1Strategy(
        bet={c: Fraction(p1_true.bet[c]) for c in CARDS}, call={c: Fraction(p1_true.call[c]) for c in CARDS}
    )
    values = action_values(exact, c2, a1)
    if values is None:
        return None
    best = max(v.ev for v in values)
    return {v.action: Fraction(best - v.ev) for v in values}


def aggregate(values: list[float]) -> dict[str, Optional[float]]:
    """Mean, standard deviation and 5th and 95th percentiles (type 7, linear interpolation) over many J1.

    One value has no dispersion: `stdev`, `p05` and `p95` are None ("no data", D-15), never 0 or NaN. An empty
    list is an invalid input (the mean aggregates only after at least one J1 has finished).
    """
    if not values:
        raise ValueError("aggregate needs at least one value")
    if len(values) == 1:
        return {"mean": float(values[0]), "stdev": None, "p05": None, "p95": None}
    cuts = statistics.quantiles(values, n=20, method="inclusive")
    return {"mean": statistics.mean(values), "stdev": statistics.stdev(values), "p05": cuts[0], "p95": cuts[18]}
