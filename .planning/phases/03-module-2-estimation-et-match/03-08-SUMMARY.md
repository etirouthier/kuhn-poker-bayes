---
phase: 03-module-2-estimation-et-match
plan: 08
subsystem: ui
tags: [svelte, best-response, match, exact-vs-float, i18n, e2e]

requires:
  - phase: 03-module-2-estimation-et-match
    provides: "preparedStrategy, oracleStrategy, SITUATIONS, classifyMargin, START_VALUE (plan 03-03)"
  - phase: 03-module-2-estimation-et-match
    provides: "estimation(), estSituationKey(), est, Flt, Frac, the complete mt.* catalogue and nav.match (plan 03-05)"
provides:
  - "web/src/state/match.svelte.ts: mt state, PreparedSet, prepared() memoised by estSituationKey(), resetMatch()"
  - "web/src/ui/BestResponseTable.svelte: six situations x four J2 (EM, naive, Nash, oracle) with exact tie, near-margin text, dagger start value, double-dagger Nash fallback"
  - "web/src/ui/Match.svelte: section #match with seed recap (no duplicated field), internal nav, table"
  - "nav.match link and <Match /> after #estimation (public anchor #match, D-12)"
affects: [03-10, 03-12, 03-14]

actuals:
  tokens: 10700  # chars/4 over the realized diff (git diff -U0 f902086..48ecb5e, 42702 chars)
  tasks: 2
  commits: 2
plan_head_before: f902086da54951a0bf3636d0d7c1b1f3fcd3876a
plan_head_after: 48ecb5e19c76a7358d586f007ff53dadb4cf47fa

tech-stack:
  added: []
  patterns:
    - "Prepared strategies cached in a plain module variable keyed by the estimation situation key (never a deep $state), same pattern as estimation()"
    - "Decision cell as a Svelte snippet shared by the EM, naive and oracle columns; Nash column rendered from NASH_P2 with Frac, never through a float"
    - "SSR test with vi.doMock + vi.resetModules to feed a crafted PreparedSet (a near-zero margin the real engine does not produce) into a fresh render"

key-files:
  created:
    - web/src/state/match.svelte.ts
    - web/src/ui/BestResponseTable.svelte
    - web/src/ui/Match.svelte
    - web/tests/match-section.test.ts
    - web/e2e/match.spec.ts
  modified:
    - web/src/App.svelte

key-decisions:
  - "No decision, margin comparison or tie test lives in the component: every cell reads prepared() (exact rationals from plan 03-03); the component only renders data-action/data-tie/data-start/data-fallback and the margin by kind"
  - "A near margin (0 < margin < 1/1000) renders mt.br.near alone (no label, no number) so the sentence does not read 'marge marge sous la precision'"
  - "An impossible situation has data-action empty (no best response exists) and shows the Nash first move with its probability by Frac, so the fallback is never presented as a best response"
  - "Tie probabilities are s.p and 1 - s.p as exact Frac (both 1/2 by construction), not a literal in the component"
  - "Tie actions are joined with ' / ' inside mt.br.tie.draw: the catalogue has no conjunction key and a slash is language-neutral"

patterns-established:
  - "Mark = aria-hidden glyph + visible text (dagger + mt.br.start, double dagger + mt.br.fallback), each note shown once under the table only if some cell carries the mark"

requirements-completed: [EST-07]

coverage:
  - id: D1
    description: "Section #match after #estimation with a nav.match link and a seed recap (mt.recap, link mt.recap.change to #est-reglages, no duplicated field)"
    requirement: EST-07
    verification:
      - kind: unit
        ref: "web/tests/match-section.test.ts#section #match : structure et navigation (D-12, D-13)"
        status: pass
      - kind: e2e
        ref: "web/e2e/match.spec.ts (listed by npm --prefix web run e2e:list, 14 tests over desktop and mobile; not run, Chromium unavailable in this container)"
        status: unknown
    human_judgment: false
  - id: D2
    description: "Best-response table: six rows, four J2 columns, each decision read from preparedStrategy/oracleStrategy; exact tie shown 'indifferent' with the draw and 1/2 by Frac; near margin as text; margin Flt for prepared columns and Frac for the oracle; Nash column in Frac with 'strategie mixte'"
    requirement: EST-07
    verification:
      - kind: unit
        ref: "web/tests/match-section.test.ts#decisions lues dans prepared() (EST-07, D-07, D-08)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Dagger on a decision that depends on a parameter without data (start value 1/2, never an estimate), noted once; double dagger and Nash fallback for a situation impossible under the estimate, distinct from the dagger; no mark carried by colour alone"
    requirement: EST-07
    verification:
      - kind: unit
        ref: "web/tests/match-section.test.ts#valeur de depart (dagger) and situation impossible (double dagger)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Decisions recomputed when an estimation setting changes, memoised by situation key; the match store never reads or writes the calculator store (D-03)"
    verification:
      - kind: unit
        ref: "web/tests/match-section.test.ts#recalcul, memoisation et separation du calculateur (D-03)"
        status: pass
    human_judgment: false
  - id: D5
    description: "At 390 px the best-response table scrolls inside its region with the first column sticky; dagger, double dagger and 'indifferent' read without colour"
    verification: []
    human_judgment: true
    rationale: "Layout and legibility at 390 px, not asserted by any automated test in this container (Chromium unavailable); the plan's human-check"

duration: 38min
completed: 2026-12-14
status: complete
---

# Phase 03 Plan 08: Best-response table in the #match section Summary

**Section #match with a best-response table of the four J2 (prepared EM, prepared naive, Nash, oracle): exact ties as "indifferent" with a 1/2 draw, near-zero margins as text, a dagger for the EM start value and a double dagger for the Nash fallback, all read from the exact engine of plan 03-03.**

## Performance

- **Duration:** 38 min
- **Tasks:** 2 (tracer + e2e)
- **Files modified:** 6 (5 created, 1 modified)

## Accomplishments

- `prepared()` turns the module's estimate into the three prepared strategies (EM, naive, oracle), memoised by `estSituationKey()`; the match store imports nothing from the scenario store and writes nothing into the estimation store.
- `BestResponseTable` renders the 6 x 4 grid. Every cell carries `data-action` (actions joined by `|`, empty when impossible), `data-tie`, `data-start`, `data-fallback`. Margins: `Flt` for EM and naive, `Frac` for the oracle, `mt.br.near` text for a non-zero margin under 1/1000, nothing on a tie. The Nash column shows the first move and its Nash probability by `Frac`, and `mt.br.mixed` where the margin would be.
- `Match` and the `nav.match` link complete the public anchor `#match` after `#estimation`; the seed recap is text plus a link to `#est-reglages`, with no field.
- 20 SSR tests and 7 e2e specs (14 listed over the desktop and mobile projects).

## Task Commits

1. **Task 1 (tracer): estimate to best-response table in #match** - `82155ea` (feat)
2. **Task 2: e2e of the best response** - `48ecb5e` (test)

Tracer gate (`end-of-phase`, automated-only verify): the verify chain was re-run end to end (full vitest, svelte-check, tsc) after the tracer commit and passed, so expansion went ahead. Plan-level verification also passed: `npm test` (53 files, 1687 tests), `check`, `build`, `check:dist`, `e2e:list`.

## Files Created/Modified

- `web/src/state/match.svelte.ts` - `mt`, `PreparedSet`, `prepared()`, `resetMatch()`
- `web/src/ui/BestResponseTable.svelte` - the table, its marks and its three notes
- `web/src/ui/Match.svelte` - section shell, recap, internal nav
- `web/src/App.svelte` - `nav.match` link and `<Match />`
- `web/tests/match-section.test.ts` - SSR tests
- `web/e2e/match.spec.ts` - e2e spec

## Decisions Made

See `key-decisions` above. The plan's acceptance greps all pass (`href="#match"` 1, `preparedStrategy` 3, `from './scenario` 0, `mt.br.fallback` 2, `mt.br.mixed` 1).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] EM column guard when the EM run failed**
- **Found during:** Task 1
- **Issue:** When `estimation().em.status` is `impossible` or `bug`, `em.theta`/`em.phi` hold the last iterate, not an estimate; `prepared().em` would then show decisions derived from a failed run as if they were a best response to an estimate (against the core value: no silent approximation).
- **Fix:** In that case the EM cells show an em dash (`data-failed="true"`, `data-action=""`) and a note reuses the existing `est.em.error` / `est.em.bug` text. Unreachable with the default settings; no new catalogue key.
- **Files modified:** `web/src/ui/BestResponseTable.svelte`
- **Committed in:** `82155ea`

**2. [Rule 1 - Bug] Duplicated word in the near-margin cell**
- **Found during:** Task 1 (SSR test)
- **Issue:** the margin label `mt.br.margin` ("marge") came before `mt.br.near` ("marge sous la precision d'affichage"), so the cell read "marge marge sous...".
- **Fix:** the label is omitted when the near text is shown.
- **Committed in:** `82155ea`

---

**Total deviations:** 2 auto-fixed (1 missing critical, 1 bug). **Impact on plan:** none on scope; both are rendering correctness.

## Issues Encountered

- Plan 03-07 (parallel worktree) owns `#est-reglages` and the `est-profile-*` / `est-p2-bet-*` controls. They are absent from this branch, so the recap link target and e2e specs 2, 3, 5 and 6 depend on that merge; the SSR tests do not. The e2e specs could not be executed here (Chromium cannot run in this container); they were written against the actual markup and type-checked, and are listed by `e2e:list`.
- The near-margin case cannot be produced by the real engine with the shipped presets, so its test feeds a crafted `PreparedSet` through `vi.doMock` + `vi.resetModules` (with `svelte/server` and the locale store re-imported alongside the component).

## Known Stubs

None.

## Threat Flags

None. The new surface is a read-only table over exact engine output; T-03-20 (marks and notes) and T-03-21 (`#match` and `#est-reglages` links) are mitigated by tests (SSR and e2e).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- `mt` (`size`, `deal`, `open`, `page`), `PreparedSet` and `prepared()` are in place for plans 03-10 and 03-12.
- Section `#match` has a single internal nav link (`#match-reponse`); the later plans add `#match-partie`, `#match-courbe`, `#match-donnes` to that nav.
- Human check outstanding: at 390 px the table scrolls inside its region with the first column sticky, and the marks read without colour.

## Self-Check: PASSED

- Files exist: `web/src/state/match.svelte.ts`, `web/src/ui/BestResponseTable.svelte`, `web/src/ui/Match.svelte`, `web/tests/match-section.test.ts`, `web/e2e/match.spec.ts`.
- Commits `82155ea` and `48ecb5e` are ancestors of HEAD.

---
*Phase: 03-module-2-estimation-et-match*
*Completed: 2026-12-14*
