---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 07
subsystem: ui
tags: [svelte, typescript, bayes, expected-value, rational, vitest, playwright]

requires:
  - phase: 01-socle-v-rifi-et-calculateur-de-j2
    provides: bayesTable, Calculator.svelte, Frac.svelte, payoffs.json and calculator.json fixtures (plans 01-06, 01-16, 01-18)
provides:
  - payoff.ts (ACTION_COST, leafPaths, payoffs, gameValue) with net gains computed from each side's contribution
  - actionValues and bestResponse (exact tie detection) in calculator.ts
  - EvTable.svelte (verdict block before the per-action tables, exact EV by J1 card, phi branches)
  - ev.* i18n keys fr/en and extended e2e spec (verdict, order, EV values, exact data-testid list)
affects: [01-08 profile picker, 01-10, 01-11 mobile spec, phase 3 regret and best response]

actuals:
  tokens: 21000
  tasks: 3
  commits: 5
plan_head_before: 4ef6cdb7203c0183d4ae489d80dd064cc7999e31
plan_head_after: 24a1f585b9c88b2487d3f1ada0ed480dee846dfa

tech-stack:
  added: []
  patterns:
    - "Gain of each side = pot received - own contribution, computed separately so j1 + j2 = 0 is a real test"
    - "Best response decided with Rational.cmp only; margin = max - min"
    - "Leaf paths and branches derived from legalA2/legalA3 and the A3 CPD, never hand-listed"

key-files:
  created:
    - web/src/core/kuhn/payoff.ts
    - web/src/ui/EvTable.svelte
    - web/tests/golden.payoffs.test.ts
  modified:
    - web/src/core/kuhn/calculator.ts
    - web/src/ui/Calculator.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/tests/golden.calculator.test.ts
    - web/e2e/calculator.spec.ts

key-decisions:
  - "Product column (posterior x value) is computed in EvTable with Rational.mul, like the posterior sum in BayesTable; rendered through Frac"
  - "ev-value-{action} sits on the total cell; the exact value is on the inner Frac data-value"
  - "In a tie, data-actions lists both actions in engine order and data-margin is 0"

patterns-established:
  - "Verdict block precedes detail tables inside EvTable (data-testid best with data-actions/data-tie/data-margin)"

requirements-completed: [INF-02, WEB-03, WEB-04, WEB-07]

duration: 25min
completed: 2026-12-07
status: complete
---

# Phase 01 Plan 07: Exact expected gain and best-response verdict for J2 Summary

**Exact rational expected gain of each J2 action by J1 card, with a verdict block (check + text, or "indifferent" on an exact tie) placed before the tables, validated against payoffs.json (30 leaves) and calculator.json (66 situations).**

## Accomplishments
- `payoffs` computes both players' net gains from contributions; the 30 leaves match the fixture, j1 + j2 = 0, and `gameValue` is 1/18 for alpha = k/12 (11/108 for `collant`, all 11 profiles match `nash_j2`).
- `actionValues` / `bestResponse` match the 66 situations (terms, phi branches, zero-probability branches omitted, ties, margins); (V, mise) gives couche/1, (D, mise) a tie, (R, check) mise/3/11.
- `EvTable` renders the verdict first, then one table per action, best table framed with a check in its title; impossible observations show only the existing `impossible` block.
- e2e spec extended (not runnable here): tie wording fr/en, verdict, DOM order, EV per situation from the fixture, two phi branches on `ev-row-mise-D`, exact `data-testid` whitelist for `#calculateur` (D-14).

## Task Commits
1. Task 1 RED: bedbd0b `test(01-07): RED, gains nets ...`
2. Task 1 GREEN: d29d1cd `feat(01-07): gains nets des feuilles et valeur du jeu ...`
3. Task 2 RED: 6395ae5 `test(01-07): RED, esperances et meilleure reponse ...`
4. Task 2 GREEN: 4b6b101 `feat(01-07): esperance de chaque action de J2 ...`
5. Task 3: 24a1f58 `feat(01-07): verdict, tableaux d'esperance et indifferent ...`

## Verification
- `npm --prefix web run check`: 0 errors, 0 warnings.
- `npm --prefix web test`: 13 files, 275 tests pass.
- `npm --prefix web run build` and `check:dist`: OK.
- `npm --prefix web run e2e:list`: 62 tests listed, including the new expected-gain tests in `calculator.spec.ts`.
- A temporary SSR render of `Calculator` at (R, check) produced the expected tables without error (test file removed afterwards).
- Not done: Playwright execution and the human visual check at 390 px (Chromium cannot run here).

## Deviations from Plan
None - plan executed as written. The orchestrator-owned STATE.md and ROADMAP.md were deliberately not modified, per the dispatch instructions.

## Known Stubs
None.

## Threat Flags
None.

## Issues Encountered
None blocking. The `Calculator` still builds `net` from `nashP1(alphaK/12)`; plan 01-08 switches it to the profile store.

## Self-Check: PASSED
- Files found: payoff.ts, EvTable.svelte, golden.payoffs.test.ts, and all modified files.
- Commits found: bedbd0b, d29d1cd, 6395ae5, 4b6b101, 24a1f58 (5 commits since base 4ef6cdb).
