---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 17
subsystem: web-core-num, web-ui
tags: [rational, bigint, decimal, intl, tdd]
requires:
  - phase: 01-02
    provides: Rational (web/src/core/num/rational.ts)
provides:
  - Rational.toDecimal(digits) in BigInt, half away from zero
  - web/src/ui/format.ts (DECIMAL_DIGITS, decimalSeparator, formatFraction, formatDecimal)
affects: [01-05 Frac component, 01-06]
tech-stack:
  added: []
  patterns: [core stays Intl-free; localisation only in ui/format.ts]
key-files:
  created: [web/src/ui/format.ts, web/tests/rational.test.ts, web/tests/format.test.ts]
  modified: [web/src/core/num/rational.ts]
key-decisions:
  - "approx = (n * 10^digits) mod d != 0, so a half rounded up (1/8 at 2 digits) is flagged approximate"
  - "A value rounded to zero shows '0' without minus sign but still approx = true"
requirements-completed: [WEB-07]
status: complete
duration: 10min
completed: 2026-12-07
actuals:
  tokens: 6000
  tasks: 2
  commits: 4
plan_head_before: 76aca1ad90e29550fb1aef31ab8500d28bfe6806
plan_head_after: 96472534e5fcb3c1952a432470078302f501ec57
---

# Phase 1 Plan 17: Exact decimals and localised formatting Summary

BigInt decimal rounding (`Rational.toDecimal`) plus a localised `format.ts` that flags every rounded decimal as approximate, with the U+2212 minus and an Intl-derived separator.

## Tasks

| Task | Commits |
|---|---|
| 1. toDecimal in Rational (TDD) | 22736d0 (RED), 2a817dd (GREEN) |
| 2. format.ts (TDD) | 85f92e1 (RED), 9647253 (GREEN) |

## Verification

- `npm --prefix web test -- rational format` : 19 tests pass; full suite passes (golden tests unaffected).
- `npm --prefix web run check` : 0 errors, 0 warnings.
- Acceptance greps: formatToParts=1, "approx: true" in format test=5, "state/" in format.ts=0, "0.4074" in rational test=1.
- `purity.test.ts` (plan 01-14) is not in this base, so it could not be run; the core change adds no `window`, `document`, `navigator`, Intl or UI imports.

## Deviations from Plan

None - plan executed exactly as written. Extra tests added beyond the behaviour list: big values (10^30) to prove no Number rounding, and 1/8 flagged approx.

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED

Files present: rational.ts, format.ts, both test files. Commits 22736d0, 2a817dd, 85f92e1, 9647253 are in HEAD history.
