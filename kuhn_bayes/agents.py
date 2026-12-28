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

A value that has no meaning because the observation has zero probability is `None`, never a substitute (D-15).
No function here reads J1's hidden card or J1's true CPD: they take the posterior (components) only.
"""

from __future__ import annotations

from fractions import Fraction
from typing import Mapping, Optional

from .decision import action_values
from .model import CARDS, RANK, TREE, P1Strategy
from .posterior import PARAM_ORDER, Prior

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
