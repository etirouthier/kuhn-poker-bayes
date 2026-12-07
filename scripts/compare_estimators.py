"""Naive counting (revealed hands only) vs EM, against the true J1 parameters."""

from __future__ import annotations

import argparse

from kuhn_bayes.estimate import em, naive
from kuhn_bayes.model import CARDS, nash_p1, simulate


def fmt(params: dict) -> str:
    return "  ".join(f"{c}=" + ("pas de donnee" if params[c] is None else f"{params[c]:.3f}") for c in CARDS)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--hands", type=int, default=10_000)
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--iterations", type=int, default=200)
    parser.add_argument("--tol", type=float, default=1e-9,
                        help="stop when the log-posterior gain falls below this (0 = run all iterations)")
    parser.add_argument("--prior", type=float, nargs=2, default=(0.0, 0.0), metavar=("A", "B"),
                        help="Beta(a, b) pseudo-counts for MAP-EM (0 0 = maximum likelihood)")
    args = parser.parse_args()

    p1 = nash_p1()
    hands = simulate(args.hands, p1, seed=args.seed)
    print(f"{len(hands)} donnes, carte J1 cachee : {sum(h.hidden for h in hands)}")
    true_theta = {c: float(p1.bet[c]) for c in CARDS}
    true_phi = {c: float(p1.call[c]) for c in CARDS}
    print(f"{'vrai':6s} theta: {fmt(true_theta)}   phi: {fmt(true_phi)}")
    th, ph = naive(hands)
    print(f"{'naif':6s} theta: {fmt(th)}   phi: {fmt(ph)}")

    shown = {1, 2, 3, 6, 21, args.iterations}

    def trace(k: int, theta: dict, phi: dict) -> None:
        if k in shown:
            print(f"EM {k:3d} theta: {fmt(theta)}   phi: {fmt(phi)}")

    try:
        result = em(hands, iterations=args.iterations, a=args.prior[0], b=args.prior[1], tol=args.tol,
                    on_iteration=trace)
    except ValueError as e:  # the library rejects the combination of values, argparse cannot
        parser.error(str(e))
    last = result.trace[-1]
    print(f"EM : {len(result.trace) - 1} iterations, converge : {'oui' if result.converged else 'non'}, "
          f"log-vraisemblance finale : {last.loglik:.3f}")


if __name__ == "__main__":
    main()
