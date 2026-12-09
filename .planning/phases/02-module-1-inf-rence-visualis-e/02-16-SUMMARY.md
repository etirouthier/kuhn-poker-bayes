---
phase: 02-module-1-inf-rence-visualis-e
plan: 16
subsystem: ui
tags: [svelte, joint-law, natural-frequencies, exact-rational, vitest, playwright, tdd]
status: complete

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: jointLevels and naturalFrequencies engines with their golden fixtures (02-07), ImpossibleBlock and the page with its #inf-concord subsection (02-15), bayesTable (phase 1)
provides:
  - JointTable.svelte, the C1 x C2 joint law at three evidence levels with margins and cell kinds (jt-stage-*, jt-table, jt-cell-*, jt-total-row-*, jt-total, jt-impossible)
  - Freq.svelte, a whole count as text or a non-whole count as a 44 px approx button with the exact fraction one click away (aria-expanded)
  - FrequencyTree.svelte, the nested c2 -> c1 -> a1 tree on 1 000 deals with an always-visible approx note and a conclusion read from the engine posterior (fq-count-*, fq-conclusion-*, fq-impossible)
  - formatCount(n, lang) in web/src/ui/format.ts
  - jtStage state in web/src/state/inference.svelte.ts
  - the #inf-joint and #inf-freq subsections of Inference.svelte with the nav links inf.nav.joint and inf.nav.freq
  - jt.*, fq.* and the two nav keys in fr and en
affects: [02-17, 02-18]

actuals:
  tokens: 14000
  tasks: 2
  commits: 4
plan_head_before: 004b6dc65cacfe3a1db9ccb5cfaa5575c5196cbc
plan_head_after: de136ec5f726707ab3c697faf68d3f4c77fc49eb

tech-stack:
  added: []
  patterns:
    - "A count shown on screen is read from the engine (exact, rounded, approx); the component never rounds or decides the approx sign"
    - "A shown conclusion is the engine posterior; the displayed proportion is never rebuilt from rounded counts (28/111 is not 1/4), and its equality with the calculator is Rational.eq"
    - "A cell at zero always says why, with a distinct text and icon per cause (same card, ruled out), never a colour alone"
    - "An impossible level keeps its zero cells and shows a shared ImpossibleBlock with no total and no renormalisation"

key-files:
  created:
    - web/src/ui/JointTable.svelte
    - web/src/ui/Freq.svelte
    - web/src/ui/FrequencyTree.svelte
    - web/tests/freq.test.ts
  modified:
    - web/src/ui/format.ts
    - web/src/state/inference.svelte.ts
    - web/src/ui/Inference.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/e2e/inference.spec.ts

key-decisions:
  - "jtStage is an object { value } and not a bare $state: Svelte refuses to export a reassigned state from a module. JointTable takes an optional onstage callback and Inference writes jtStage.value, so the component stays free of the store"
  - "An open Freq button keeps its accessible name from its content (the exact Frac plus a visually hidden fq.count.hide), while a closed one uses aria-label fq.count.show, so a screen reader hears the exact value when it is revealed"
  - "The row totals sit in the margin cell jt-total-row-{card} together with the cc.equal mark, so the plan's single testid carries both the value and the verdict"
  - "Inference computes naturalFrequencies and jointLevels and passes the data down; FrequencyTree and JointTable import types only, so neither can recompute a number"

patterns-established:
  - "RED commit carries i18n data and a prop-typed stub component so each target test fails on a missing markup assertion rather than on a missing module"

requirements-completed: [INF-08, INF-09]

coverage:
  - id: D1
    description: "Joint law C1 x C2 at three evidence levels: nine cells always visible, kinds with distinct text and icon, row totals checked against the Bayes table, impossible level flagged without totals"
    requirement: INF-08
    verification:
      - kind: unit
        ref: "web/tests/freq.test.ts#JointTable (INF-08)"
        status: pass
      - kind: unit
        ref: "web/tests/freq.test.ts#sous-section #inf-joint dans la page Inference"
        status: pass
      - kind: command
        ref: "npm --prefix web run e2e:list"
        status: pass
    human_judgment: true
    rationale: "The Playwright specs cannot run in this container (Chromium libraries missing); the 390 px layout and the distinction of same card versus ruled out without colour are a human check."
  - id: D2
    description: "Natural frequencies on 1 000 deals: approx sign iff the count is not whole, exact fraction one click away, conclusion equal to the engine posterior and never recomputed from rounded counts, impossible case stops at the zero count"
    requirement: INF-09
    verification:
      - kind: unit
        ref: "web/tests/freq.test.ts#Freq (INF-09)"
        status: pass
      - kind: unit
        ref: "web/tests/freq.test.ts#FrequencyTree (INF-09)"
        status: pass
      - kind: unit
        ref: "web/tests/freq.test.ts#formatCount"
        status: pass
      - kind: command
        ref: "npm --prefix web run e2e:list"
        status: pass
    human_judgment: true
    rationale: "The Playwright specs cannot run in this container; the 390 px readability of the tree and the 44 px touch target of the approx buttons are a human check."
---

# Phase 2 Plan 16: Joint law and natural frequencies Summary

**The joint law C1 x C2 at three evidence levels and the posterior counted on 1 000 deals, both read from the 02-07 engine: every zero cell says why, every non-whole count carries the approx sign with its exact fraction one click away, and the conclusion is the exact posterior, never a ratio of rounded counts.**

## Performance

- **Tasks:** 2 (both TDD, a committed failing test first)
- **Files:** 4 created, 6 modified
- **Commits:** 4 task commits (2 RED, 2 GREEN)

## Accomplishments

- `JointTable` shows the 3 x 3 joint law with margins and a radio group for the level (none, J1's action, J1's action and J2's card). Cells come from `jointLevels` with their kinds: `live` shows the fraction, `same` (the diagonal) and `out` (ruled out by the evidence) show zero, a distinct icon and `jt.cell.same.short` or `jt.cell.out.short`, each with a `title`. At the last level the column of J2's card is outlined by a 2 px border and the word J2, and each possible row total is shown with `cc.equal.yes` or `cc.equal.no` computed by `Rational.eq` against the Bayes table (`jt-total-row-V` is 1/4 for the default situation).
- An impossible level (`JointLevel.impossible`) renders the nine zero cells, no total row or column, no distribution badge, and the shared `ImpossibleBlock` (`jt-impossible`, body `fq.impossible`). Nothing is renormalised.
- `formatCount` formats whole counts with `Intl.NumberFormat` (no dependency): a narrow no-break space in French, a comma in English.
- `Freq` reads `count.approx` from the engine: a whole count is plain text; a non-whole count is a 44 px button "≈ 28" with `aria-expanded`, `data-value` set to the exact string (250/9), and an exact `Frac` on click. The rounding and the sign are never computed in the component.
- `FrequencyTree` shows the nested tree (J2's card, then each compatible J1 card, then J1's observed action), the approx note (`fq.approx.note`) always visible, and per possible card a conclusion `fq-conclusion-{card}` whose value is the engine `posterior` (1/4 for the Valet, not the 28/111 of the rounded counts), with `fq.same` checked by `Rational.eq` against the Bayes table. An impossible observation stops the tree at the zero counts and shows `fq-impossible` with no conclusion.
- `#inf-joint` and `#inf-freq` follow `#inf-concord` with nav links; the table follows the calculator situation and the language, and writes nothing to the scenario.

## TDD Gate Compliance

Plan type is `execute` with `tdd="true"` tasks; each task followed RED then GREEN.

- Task 1: RED `23ad11b` (11 tests, all failing on the empty stub: the planned markup is absent), GREEN `a9100cb`.
- Task 2: RED `2ab02bc` (14 of 15 new tests failing on the stubs; the `formatCount` bigint case passes on purpose against the stub), GREEN `de136ec`.
- RED semantic assessment: the failing tests exercise the planned behaviour (missing markup, missing localised separator), not import or syntax faults; the stubs carry the final prop types so the modules load. `gsd_run check tdd-red-evidence` was not run (plan type is not `tdd`).
- One GREEN-stage test fix, not a behaviour change: my `visibleText` test helper collapsed U+202F with `\s`, so the French thousands separator test failed on the helper; the helper now collapses ASCII whitespace only.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `jtStage` is an object, not a bare state**
- **Found during:** Task 1
- **Issue:** the contract says `jtStage = $state<'none' | 'a1' | 'all'>('all')`, but Svelte 5 refuses to export a state that is reassigned from a module.
- **Fix:** `export const jtStage = $state({ value: 'all' as JointLevelName })`, written through an `onstage` callback prop added to `JointTable` (the other props are the contract's).
- **Files modified:** web/src/state/inference.svelte.ts, web/src/ui/JointTable.svelte, web/src/ui/Inference.svelte
- **Commit:** a9100cb

**2. [Rule 2 - Missing critical] `jt.col.mark` key added**
- **Found during:** Task 1
- **Issue:** the UI-SPEC asks for the word "J2" in the header of the outlined column, but the catalogue has no key for it, and a hard-coded "J2" would be wrong in English ("P2").
- **Fix:** added `jt.col.mark` ("J2" / "P2") in fr and en.
- **Files modified:** web/src/i18n/fr.ts, web/src/i18n/en.ts
- **Commit:** 23ad11b

**3. Small additions inside scope**
- Extra selectors: `jt` (root), `jt-total` (table total), `jt-total-col-{card}`, `jt-badge`, `fq`, `fq-tree`, `fq-approx-note`. The plan's own testids are all present.
- `FrequencyTree` receives `naturalFrequencies(...)` already computed by `Inference.svelte` (plan task 2 step 4), so the file only imports types; the `naturalFrequencies` acceptance grep matches its doc comment, and the call lives in `Inference.svelte`.

**Total deviations:** 2 auto-fixed (1 blocking, 1 missing key). **Impact:** none on behaviour or on the plan's truths.

## Authentication Gates

None.

## Verification

- `npm --prefix web test`: 38 files, 1284 tests pass (`freq` file: 26 tests).
- `npm --prefix web run check`: 0 errors, 0 warnings. `npm --prefix web run build` and `check:dist`: OK.
- `npm --prefix web run e2e:list`: inference.spec.ts listed, 236 tests in 8 files (Playwright runs in CI only; Chromium libraries missing in this container).
- `node web/scripts/audit-lockfile.mjs`: OK, no package added. `python3 -m unittest`: 146 tests OK. `python3 -m scripts.export_fixtures --check`: fixtures a jour.
- Acceptance criteria of tasks 1 and 2 (grep counts): all >= 1.

## Known Stubs

None. The RED-stage stubs of `JointTable`, `Freq`, `FrequencyTree` and `formatCount` were replaced in the GREEN commits.

## Threat Flags

None. No new endpoint, auth path or trust boundary; no package added (T-02-SC). T-02-21 is mitigated by the SSR tests (conclusion 1/4 while the rounded ratio is 28/111, the approx sign iff non-whole on the six Nash situations, conclusions equal to `posterior`). T-02-34 is mitigated by the SSR tests of the three cell kinds and of the impossible level (no total, no renormalisation).

## Issues Encountered

None. Open for the human check at the end of the phase: at 390 px the joint table and its margins fit in their scroll region, "même carte" and "écartée" are told apart without colour, the frequency tree stays readable, and the "≈" buttons are 44 px and open by touch.

## Self-Check: PASSED

- Created files exist: JointTable.svelte, Freq.svelte, FrequencyTree.svelte, freq.test.ts.
- Commits present: 23ad11b, a9100cb, 2ab02bc, de136ec.
