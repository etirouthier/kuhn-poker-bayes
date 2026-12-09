---
phase: 02-module-1-inf-rence-visualis-e
plan: 15
subsystem: ui
tags: [svelte, concordance, enumeration, exact-rational, vitest, playwright, tdd]
status: complete

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: eliminationTrace and orderCost (02-01, 02-13), cliqueTrace (02-05), bayesTable (phase 1), the #inf-elimination and #inf-cliques subsections (02-13, 02-14)
provides:
  - enumerationMasses in web/src/core/kuhn/enumeration.ts, the third method (walks the 216 cells of the joint law, no reduce, no sumOut)
  - concordance, Concordance, MethodResult and ConcordRow in web/src/core/kuhn/concordance.ts (equalities by Rational.eq, agree flag, Bayes-table check)
  - ImpossibleBlock.svelte, the "Observation impossible" block shared with BayesTable (testid and body as props)
  - ConcordancePanel.svelte (concord, concord-method-*, concord-row-*, concord-equal-*, concord-bayes-*, concord-verdict, concord-impossible)
  - the #inf-concord subsection of Inference.svelte with the nav link inf.nav.concord
  - cc.* keys and inf.nav.concord in fr and en
affects: [02-16, 02-17, 02-18]

actuals:
  tokens: 26000
  tasks: 3
  commits: 5
plan_head_before: b640254e8d20841c6883512f5a7146f9236d9d97
plan_head_after: 36ee27875c3cffca926f2c45f0f47dfb5063b63b

tech-stack:
  added: []
  patterns:
    - "A verdict shown on screen is a field computed by the engine (agree, equal) with Rational.eq; the component never compares strings or decimals"
    - "A defensive error state (discrepancy between methods) is rendered like any other state and pinned by an SSR test on a forged object, because the real engine never produces it"
    - "A shared block (ImpossibleBlock) takes its testid and body as props so each subsection keeps its own selector and text"

key-files:
  created:
    - web/src/core/kuhn/enumeration.ts
    - web/src/core/kuhn/concordance.ts
    - web/src/ui/ImpossibleBlock.svelte
    - web/src/ui/ConcordancePanel.svelte
    - web/tests/concordance.test.ts
  modified:
    - web/src/ui/BayesTable.svelte
    - web/src/ui/Inference.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/tests/inference-section.test.ts
    - web/e2e/inference.spec.ts

key-decisions:
  - "Z is compared between the three methods only; the calculator is checked on posteriors (bayes[]), because Z is P(C2, A1) while the Bayes-table total is P(A1 | C2) (cc.z.note)"
  - "agree also requires the three methods to agree on whether the observation is possible and the calculator to call it possible exactly when they do; otherwise the screen shows the discrepancy alert"
  - "Card rows exclude J2's own card (zero prior) rather than rows whose posterior is zero, so a possible card with a zero posterior still appears"
  - "The subsection id is #inf-concord as the plan fixes (the UI-SPEC prose says #inf-concordance); e2e and nav link use #inf-concord"
  - "The dictionary uses \\u00A0 escapes before the colon and question mark in the new French strings, matching the U+00A0 convention of the file"

patterns-established:
  - "enumeration as an independent oracle: it shares only the CPDs and the joint-law product with the other methods, and a spy test proves it never calls reduce or sumOut"

requirements-completed: [INF-07]

coverage:
  - id: D1
    description: "Enumeration of the joint law and exact concordance of elimination, clique tree, enumeration and the calculator, for the 66 fixture situations and nine J2 strategies"
    requirement: INF-07
    verification:
      - kind: unit
        ref: "web/tests/concordance.test.ts#concordance des trois methodes et du calculateur (INF-07)"
        status: pass
      - kind: unit
        ref: "web/tests/concordance.test.ts#enumerationMasses : troisieme methode, parcours de la loi jointe"
        status: pass
    human_judgment: false
  - id: D2
    description: "ConcordancePanel renders agreement, a forged discrepancy as not-equal with role=alert, and the impossible case with no card row"
    requirement: INF-07
    verification:
      - kind: unit
        ref: "web/tests/concordance.test.ts#ConcordancePanel (INF-07)"
        status: pass
    human_judgment: false
  - id: D3
    description: "ImpossibleBlock extracted from BayesTable without changing the phase 1 rendering"
    requirement: INF-07
    verification:
      - kind: unit
        ref: "web/tests/concordance.test.ts#ImpossibleBlock extrait de BayesTable : le rendu de la phase 1 est inchange"
        status: pass
    human_judgment: false
  - id: D4
    description: "#inf-concord subsection wired into the page (nav link, derived concordance, impossible case); Playwright specs listed but only run in CI"
    requirement: INF-07
    verification:
      - kind: unit
        ref: "web/tests/inference-section.test.ts#section #inference, sous-section #inf-concord (INF-07)"
        status: pass
      - kind: command
        ref: "npm --prefix web run e2e:list"
        status: pass
    human_judgment: true
    rationale: "The Playwright specs cannot run in this container (Chromium libraries missing); the 390 px layout (table scrolls in its region, headers wrap, no page scroll) is a human check."
---

# Phase 2 Plan 15: Concordance of the three methods Summary

**Exact concordance of variable elimination, clique tree and joint-law enumeration, computed by `Rational.eq` in the engine and shown in a table whose verdict, "=" column and discrepancy alert come from that computation.**

## Performance

- **Tasks:** 3 (two TDD tasks with a committed failing test first, one wiring task)
- **Files:** 5 created, 6 modified
- **Commits:** 5 task commits

## Accomplishments

- `enumerationMasses` walks the 216 cells of `joint(net)`, sums the cells that match the evidence into one mass per card of J1, and returns `posterior: null` on a zero total (no division). A spy on `Factor.prototype` proves it never calls `reduce` or `sumOut`.
- `concordance(net, c2, a1, order)` builds the three `MethodResult`s (largest table read from each method's own trace: 36 for elimination via `orderCost`, 72 for the cliques, 216 for the enumeration), the rows (Z, then each card other than J2's), the per-row `equal`, the `agree` flag and the check of the Bayes table. Tested on the 66 fixture situations x 9 J2 strategies (594 comparisons): every row equal, J2 changes neither Z nor the masses.
- `ConcordancePanel` shows the table, the computed "=" column, the verdict, one line per possible card checked against the calculator, and the notes. A forged discrepancy renders "≠", `cc.equal.no`, `data-equal="false"` and a `role="alert"` block with `cc.verdict.no`. The impossible case shows the Z row only plus `ImpossibleBlock`.
- `ImpossibleBlock` was extracted from `BayesTable` with its markup and styles unchanged; a regression test pins the phase 1 block (role, title, body, fr and en) before and after.
- `#inf-concord` sits after `#inf-cliques`, with its nav link; e2e covers the link, the verdict, the exact values of the V row against `elimination.json`, no `data-equal="false"` and no alert on real situations, and the impossible case (the calculator block keeps its text).

## TDD Gate Compliance

Plan type is `execute` with `tdd="true"` tasks; each followed RED then GREEN.

- Task 1: RED `2ade831` (stubs that throw, 8 tests failing on "not written" while the tests are discovered and run), GREEN `d9561c0`.
- Task 2: RED `736795d` (7 of 8 new tests fail on assertions against stub components; the BayesTable regression test passes on purpose as a pre-extraction pin), GREEN `8525a7a`.
- Task 3 is not TDD: `36ee277`.
- RED semantic assessment: the failing tests exercise the planned behaviour (missing implementation or markup), not import or syntax faults. `gsd_run check tdd-red-evidence` was not run (plan type is not `tdd`).

## Deviations from Plan

None - plan executed exactly as written. Two small additions inside scope: `agree` also covers the three-way possibility verdict and the calculator's verdict (defensive, same contract), and `inference-section.test.ts` got a `#inf-concord` describe so the plan's verify command `concordance inference-section` has a section test to run.

## Authentication Gates

None.

## Verification

- `npm --prefix web test`: 37 files, 1258 tests pass.
- `npm --prefix web run check`: 0 errors, 0 warnings.
- `npm --prefix web run build` and `check:dist`: OK.
- `npm --prefix web run e2e:list`: inference.spec.ts listed (Playwright runs in CI only).
- `node web/scripts/audit-lockfile.mjs`, `python3 -m unittest` (146 tests), `python3 -m scripts.export_fixtures --check`: OK.
- Acceptance criteria of tasks 1 to 3 (grep counts): all pass.

## Known Stubs

None.

## Threat Flags

None. No new endpoint, auth path or trust boundary; no package added.

## Issues Encountered

None. Open for the human check at the end of the phase: at 390 px the concordance table scrolls inside its region, the method headers wrap and the page does not scroll horizontally.

## Self-Check: PASSED

- Created files exist: enumeration.ts, concordance.ts, ImpossibleBlock.svelte, ConcordancePanel.svelte, concordance.test.ts.
- Commits present: 2ade831, d9561c0, 736795d, 8525a7a, 36ee277.
