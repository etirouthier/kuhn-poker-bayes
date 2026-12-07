"""Bayesian posterior of J1's parameters by Gibbs sampling: means and 95% credible intervals."""

from __future__ import annotations

import argparse

from kuhn_bayes.estimate import gibbs, summarize
from kuhn_bayes.model import CARDS, nash_p1, simulate


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--hands", type=int, default=2_000)
    parser.add_argument("--seed", type=int, default=0, help="simulation seed")
    parser.add_argument("--gibbs-seed", type=int, default=1)
    parser.add_argument("--iterations", type=int, default=3_000)
    parser.add_argument("--burn-in", type=int, default=500)
    parser.add_argument("--prior", type=float, nargs=2, default=(1.0, 1.0), metavar=("A", "B"))
    args = parser.parse_args()

    p1 = nash_p1()
    hands = simulate(args.hands, p1, seed=args.seed)
    try:
        samples = gibbs(hands, args.iterations, args.burn_in, *args.prior, seed=args.gibbs_seed)
    except ValueError as e:  # the library rejects the combination of values, argparse cannot
        parser.error(str(e))
    print(f"{len(hands)} donnes, prior Beta{tuple(args.prior)}, "
          f"{args.iterations} iterations, burn-in {args.burn_in}")
    print(f"{'param':8s} {'vrai':>6s} {'moyenne':>8s}   IC 95%")
    for name, idx, truth in (("theta", 0, p1.bet), ("phi", 1, p1.call)):
        for c in CARDS:
            mean, lo, hi = summarize([s[idx][c] for s in samples])
            print(f"{name + '_' + c:8s} {float(truth[c]):6.3f} {mean:8.3f}   [{lo:.3f} ; {hi:.3f}]")


if __name__ == "__main__":
    main()
