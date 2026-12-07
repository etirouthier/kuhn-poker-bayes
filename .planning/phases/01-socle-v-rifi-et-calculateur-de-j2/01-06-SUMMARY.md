---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 06
subsystem: ui
tags: [svelte, bayes-table, poker-table, i18n, playwright]

requires:
  - phase: 01-socle-v-rifi-et-calculateur-de-j2
    provides: "Frac, scenario and locale stores, fr/en dictionaries, tokens.css (plan 01-05); bayesTable validated against calculator.json (plan 01-16)"
provides:
  - "Calculator.svelte: section #calculateur with .calc-inputs and .calc-results, two columns from 960 px"
  - "PokerTable.svelte: stadium felt, J2 card and J1 action buttons, J1 card always face down"
  - "BayesTable.svelte: prior, likelihood, product, posterior in Frac, total Z and computed posterior sum, explicit impossible-observation block"
  - "FR/EN keys table.*, calc.*, bayes.*"
  - "e2e calculator.spec.ts against calculator.json"
affects: [01-07, 01-08, 01-11]

actuals:
  tokens: 16000
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Every engine number rendered through Frac; the posterior sum is computed with Rational.add, never written"
    - "Impossible observation: no posterior column, explicit role=status block, no fallback law"
    - "Selection shown by 3 px border, tick and bold label in addition to aria-pressed"

key-files:
  created:
    - web/src/ui/Calculator.svelte
    - web/src/ui/PokerTable.svelte
    - web/src/ui/BayesTable.svelte
    - web/e2e/calculator.spec.ts
  modified:
    - web/src/App.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts

key-decisions:
  - "DOM and tab order follow the stacked reading order (J1 seat, action chips, J2 cards), not the 'J2 cards then chips' wording of the UI-SPEC keyboard line, because the plan asks tab order to follow reading order"
  - "In the impossible case the total row stays (Z = 0) without a posterior cell, which states why there is no posterior"
  - "Card back drawn with a CSS repeating gradient rather than an SVG pattern, to avoid a global SVG id shared with the future PlayableHand"
  - "e2e reads the card glyph through the scoped .glyph class, so no new data-testid is added to the #calculateur whitelist of plan 01-07"

patterns-established:
  - "BayesTable takes a BayesTableResult plus the observed action; Calculator derives net and table with $derived"
  - "Table scroll container: role=region, tabindex=0, aria-labelledby the caption"

requirements-completed: [INF-01, WEB-07]

duration: 25min
completed: 2026-12-07
status: complete
---

# Phase 1 Plan 06: Poker table and Bayes table Summary

**Calculator section with a stylised poker table (J2 card, J1 action, J1 card face down) and an exact Bayes table in fractions with total Z, posterior sum 1 and an explicit "impossible observation" block**

## Accomplishments
- PokerTable: stadium-shaped felt, J1 card face down (`data-face="hidden"`), named groups for chips and cards, selection by 3 px border + tick + bold + `aria-pressed`, situation sentence and decision reminder.
- BayesTable: header sub-notation, one row per possible J1 card, total row with Z and the posterior sum computed by `Rational.add`, scrollable keyboard-reachable region, warning block with title and action-specific text when the likelihood total is 0.
- Calculator section `#calculateur` wired to `bayesTable(net, scenario.c2, scenario.a1)` with Nash alpha = k/12; added to App.svelte after the tracer block. `scenario.svelte.ts` is not modified.
- 25 FR/EN keys added with identical parameters (parity test and `satisfies` pass).
- e2e spec: opening state, six situations at alpha = 1/6 compared cell by cell with the fixture, impossible observation at alpha = 0, FR/EN card labels (R/K, J1/P1) with selection kept. Listed for desktop and mobile (20 tests).

## Task Commits
1. **Task 1: poker table, Bayes table, calculator section** - `b48891a` (feat)
2. **Task 2: e2e against the fixture** - `6339b37` (test)

## Verification
- `npm --prefix web run check`: 0 errors, 0 warnings.
- `npm --prefix web test`: 173 passed.
- `npm --prefix web run build` and `check:dist`: OK.
- `npm --prefix web run e2e:list`: calculator.spec.ts listed in desktop and mobile. Specs are NOT executed here (Chromium cannot start: libnspr4 missing); they run in CI.
- A temporary SSR render (deleted, not committed) confirmed the default markup, the Bayes values for (D, mise) and the impossible block with no "NaN" at alpha = 0.

## Deviations from Plan
None - plan executed exactly as written. (The tab-order wording difference is recorded under key-decisions.)

## Known Stubs
None.

## Issues Encountered
- The per-plan commit ledger under `.git/worktrees` could not be written (sandbox refuses it); commit count measured against the base SHA 9bf94444 instead: 2.

## Human check pending
Visual quality of the stadium table, selection legibility and absence of horizontal overflow at 390 px, and two-column layout at 960 px, to be checked with `npm --prefix web run build && npm --prefix web run preview` (Chromium unavailable in this container).

## Threat Flags
None.

## Self-Check: PASSED
- Files exist: PokerTable.svelte, BayesTable.svelte, Calculator.svelte, calculator.spec.ts.
- Commits b48891a and 6339b37 are ancestors of HEAD.
