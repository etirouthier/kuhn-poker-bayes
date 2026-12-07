"""Exact probabilities (fractions) of each observable situation under the Nash strategies."""

from __future__ import annotations

import argparse
from collections import defaultdict
from fractions import Fraction

from kuhn_bayes.model import NASH_P2, hidden_probability, nash_p1, outcomes


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--alpha", type=Fraction, default=Fraction(1, 6), help="J1 bluff parameter in [0, 1/3]")
    args = parser.parse_args()

    try:
        p1 = nash_p1(args.alpha)
    except ValueError as e:
        parser.error(str(e))
    by_situation: dict[str, Fraction] = defaultdict(Fraction)
    for _, _, a1, a2, a3, p in outcomes(p1, NASH_P2):
        by_situation[" -> ".join(x for x in (a1, a2, a3) if x)] += p

    print(f"alpha = {args.alpha}")
    for situation, p in sorted(by_situation.items()):
        print(f"  P({situation:22s}) = {str(p):>7s}  = {float(p):.4f}")
    hidden = hidden_probability(p1, NASH_P2)
    print(f"  P(carte J1 cachee)          = {str(hidden):>7s}  = {float(hidden):.4f}")
    print(f"  total                       = {sum(by_situation.values())}")


if __name__ == "__main__":
    main()
