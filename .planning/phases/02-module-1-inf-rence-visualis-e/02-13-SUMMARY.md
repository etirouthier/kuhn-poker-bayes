---
phase: 02-module-1-inf-rence-visualis-e
plan: 13
subsystem: ui
tags: [svelte, variable-elimination, elimination-order, size-table, accessibility, vitest, playwright, tdd]
status: complete

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: eliminationTrace with the order permutation guard and VeTrace factors with exact sizes (02-01), veSituationKey and the player auto-reset (02-04), FactorShelf and the veBubble state (02-11, 02-12)
provides:
  - orders.ts in the pure engine core, with namedOrders, orderCost, compareOrders, comparisonEntries and moveInOrder
  - order state in the inference store (veOrderMode, veFreeOrder, setOrderMode, moveFree, veOrderCosts) with veOrder following the mode
  - OrderPicker.svelte, three radio pills and a free list with up and down buttons
  - SizeTable.svelte, sizes of the chosen order with bars, and an order comparison whose verdict is computed
  - ve.order.* and ve.sizes.* keys in fr and en, plus ve.order.at.top, ve.order.at.bottom and ve.sizes.now
affects: [02-14, 02-17]

actuals:
  tokens: 13800
  tasks: 2
  commits: 3
plan_head_before: 90f6c7a698ab3eb5d2e22d2b164238ceff39ae27
plan_head_after: c45a115c74b37b15bec020fec5f23258334ce591

tech-stack:
  added: []
  patterns:
    - "Order cost is read from the trace of that order (gather and sum steps and trace.factors[id].size); no size is written outside tests"
    - "A verdict is a conclusion of the engine: the badge sits only on the id compareOrders returns, null renders the tie text without a badge"
    - "The situation key carries the elimination sequence, so any order change reuses the existing auto-reset and bubble-close path"

key-files:
  created:
    - web/src/core/kuhn/orders.ts
    - web/src/ui/OrderPicker.svelte
    - web/src/ui/SizeTable.svelte
    - web/tests/order.test.ts
  modified:
    - web/src/state/inference.svelte.ts
    - web/src/ui/Inference.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/e2e/inference.spec.ts
    - web/tests/inference-section.test.ts

key-decisions:
  - "Order comparison is the pair (largest table handled, total cells created), lexicographic; the single-factor f_A3|e (36 cells) counts for the inverse order, so both orders reach 36 and the total (48 against 27) decides: the badge goes to the inverse order (orchestrator resolution 1)"
  - "compareOrders returns null when two orders share the minimum, and also for fewer than two orders (nothing to compare)"
  - "veSituationKey carries the sequence (veOrder()), not the mode, so a free order equal to a named order does not reset the animation"
  - "Order state is a module-level $state object read through functions (veOrderMode, veFreeOrder) like veOrder(); a free sequence that is not a permutation of the variables to eliminate falls back to the topological order"
  - "Order announcements (moved, at top, at bottom) live in OrderPicker's own role=status region (ve-order-status), not in the player's"

patterns-established:
  - "Cost and verdict logic in core, UI components only render entries and ids that the engine returns"

requirements-completed: [INF-05, WEB-06]

coverage:
  - id: D1
    description: "The engine exposes named orders (parents first, then reverse), the cost of an order (largest table, total cells created) read from the trace, a comparison that returns an id or null on a tie, the comparison entries (free order only if it differs) and a neighbour swap that returns null at the ends"
    requirement: INF-05
    verification:
      - kind: unit
        ref: "web/tests/order.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Sizes are the same for the 66 situations of elimination.json: (36, 48) for A2 then A3 and (36, 27) for A3 then A2"
    requirement: INF-05
    verification:
      - kind: unit
        ref: "web/tests/order.test.ts#orderCost, les 66 situations de elimination.json"
        status: pass
    human_judgment: false
  - id: D3
    description: "The most-economical badge is placed only on the id compareOrders returns; equal costs show the tie text with no badge (T-02-12)"
    requirement: INF-05
    verification:
      - kind: unit
        ref: "web/tests/inference-section.test.ts#des couts egaux affichent tailles egales, sans aucune pastille"
        status: pass
      - kind: unit
        ref: "web/tests/order.test.ts#compareOrders"
        status: pass
    human_judgment: false
  - id: D4
    description: "Changing the order resets the animation to step 0, paused, with ctl.reset.auto, closes the bubble, and the figure follows the chosen order (no flow arc at the sum of A2 with the reverse order)"
    requirement: WEB-06
    verification:
      - kind: unit
        ref: "web/tests/inference-section.test.ts#changer l'ordre remet l'animation a l'etape 0 and la figure suit l'ordre"
        status: pass
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#avec l'ordre inverse, la somme de A2 (cinq appuis) n'a aucun arc en flux (listed with e2e:list, runs in CI)"
        status: unknown
    human_judgment: false
  - id: D5
    description: "The free order starts from the active named order; up at the top and down at the bottom carry aria-disabled and announce the bound; a successful move announces the new position; the list only ever holds a permutation"
    requirement: INF-05
    verification:
      - kind: unit
        ref: "web/tests/inference-section.test.ts#le mode libre liste les variables, avec monter et descendre en aria-disabled aux bornes"
        status: pass
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#l'ordre libre part de l'ordre actif; descendre A3 donne A2 puis A3 (listed with e2e:list, runs in CI)"
        status: unknown
    human_judgment: false
  - id: D6
    description: "At 390 px the order pills are one column, the size bars stay legible and the comparison fits without horizontal scrolling of the page"
    requirement: INF-05
    verification: []
    human_judgment: true
    rationale: "Wrapping and scroll containment at 390 px cannot be asserted by SSR tests; Chromium cannot run in this container (the plan's human-check)"

duration: 8min
completed: 2026-12-09
---

# Phase 02 Plan 13: Elimination order and size comparison Summary

**The learner picks the elimination order (topological, reverse, or free with up and down buttons) and sees the size of every table before and after each sum, with proportional bars, formulas, and an order comparison whose "most economical" verdict is computed by the engine; changing the order restarts the animation and the figure follows it.**

## Performance

- **Duration:** about 8 min
- **Tasks:** 2 of 2
- **Files:** 4 created, 6 modified

## Accomplishments

- `web/src/core/kuhn/orders.ts` (pure core): `namedOrders` (canonical order, then reverse), `orderCost` (one row per variable from the gather and sum steps of the trace: product or null, summed table, result; `maxSize` over summed tables and results, `createdTotal` over products and results, every size read from `trace.factors[id].size`), `compareOrders` (single lexicographic minimum of (maxSize, createdTotal), null on a tie), `comparisonEntries` (the free order only when it differs from both) and `moveInOrder` (neighbour swap, null at the ends or out of range).
- `web/src/state/inference.svelte.ts`: mode and free sequence in module state, `veOrder()` follows the mode and falls back to the topological order if a free sequence is ever not a permutation, `setOrderMode('libre')` starts from the active sequence, `moveFree` returns false outside free mode and at the ends, `veOrderCosts()` builds one trace per comparison entry, and `veSituationKey()` now includes the sequence.
- `web/src/ui/OrderPicker.svelte`: `fieldset` with three radio pills (one column under 480 px, three above, 44 px tall), hint and current sequence, the free `<ol>` with 44 px up and down buttons (`aria-disabled`, never `disabled`), bound announcements, and focus following the moved variable.
- `web/src/ui/SizeTable.svelte`: table of the chosen order (current step marked with `aria-current="step"`, accent background, 3 px left border and the text "en cours"; a single-factor step shows "aucun" then the summed factor and its size), 8 px bars normalised on the largest table of all orders shown, size formulas in `title` and hidden text, bar legend, and the comparison table with the best badge (check icon plus text) only on the id `compareOrders` returns, the tie text otherwise, and "ordre choisi" on the row matching the chosen sequence.
- `Inference.svelte` places the picker before the player controls and the size table after the bubble. Keys `ve.order.*` and `ve.sizes.*` added in fr and en (catalogue texts plus three keys of my choosing, see below).
- Tests: `order.test.ts` (98 tests, including the 66 situations), 11 new SSR tests in `inference-section.test.ts`, 6 new e2e tests in `inference.spec.ts`. Full suite: 34 files, 1189 tests pass.

## TDD (Task 1)

- **RED** (`11c3e8e`): `order.test.ts` against signature-only stubs of `orders.ts` and the store functions, so the target tests execute and fail on their assertions. 86 of 98 tests failed on the planned assertions (empty rows, 0 sizes, null verdicts, no entries, mode never changing, moves refused); the 12 that passed are the cases an inert stub already satisfies (empty or single-entry comparisons, null at bounds, the 66-situation count guard). Semantic assessment: the target tests ran and failed on the intended behavior, not on import, syntax or fixture faults. The RED evidence record was not run through `gsd_run check tdd-red-evidence` (plan type is `execute`, `tdd_mode` not enabled), as in 02-11 and 02-12.
- **GREEN** (`5821f10`): `orders.ts` and the order state; `order`, `purity`, `store` and `inference-section` pass (139 tests), `svelte-check` 0 errors 0 warnings.
- No REFACTOR commit needed. Task 2 is `type="auto"` without `tdd`; one commit (`c45a115`).

## Task Commits

1. Task 1 RED: `11c3e8e` `test(02-13): add failing test for elimination orders, their cost and comparison`
2. Task 1 GREEN: `5821f10` `feat(02-13): elimination orders, cost and comparison in the engine, order state in the store`
3. Task 2: `c45a115` `feat(02-13): order picker and size table with a computed comparison verdict`

## Deviations from Plan

**1. [Rule 3 - Blocking] Order announcements use their own status region, not the player's**
- **Found during:** Task 2
- **Issue:** the plan routes `ve.order.moved`, `ve.order.at.top` and `ve.order.at.bottom` through the player's status zone. Every order change triggers the player's auto-reset, which rewrites that zone with `ctl.reset.auto`, so the order announcement would be overwritten at the very moment it is made (same cause as the bubble announcement in 02-12). The e2e also needs both sentences (`ctl.reset.auto` on a mode change, `ve.order.moved` after a move).
- **Fix:** `OrderPicker` owns a `role="status"` region (`ve-order-status`). The player's `ve-status` still announces `ctl.reset.auto`; the e2e checks `ve-order-status` for the order sentences.
- **Files modified:** `web/src/ui/OrderPicker.svelte`, `web/e2e/inference.spec.ts`

**2. Adjustments to the plan's text, not behavior changes**
- Store state is exposed as `veOrderMode()` and `veFreeOrder()` functions (like `veOrder()`) over a module-level `$state` object, because a reassignable `$state` binding cannot be exported from a Svelte module.
- `veOrderCosts()` entries are `{ id, order, cost }`; `SizeTable` marks the chosen row by comparing sequences, so a free order equal to a named order still marks the right row.
- `compareOrders` returns null for fewer than two entries (nothing to compare), a case the plan does not state.
- `StepCost`, `OrderCost`, `NamedOrders` and `ComparisonEntry` types are exported from `orders.ts`.
- `OrderPicker` carries the `ve-order-libre` test id through a template (`ve-order-{m}`); the string is also named in the component doc comment so the plan's `grep` acceptance criterion finds it.
- The three keys the UI-SPEC does not name, as the plan prescribes: `ve.order.at.top`, `ve.order.at.bottom`, `ve.sizes.now`. `ve.order.current` uses a no-break space before the colon, as the other French keys do.

**Total deviations:** 1 auto-fixed (blocking), 6 minor adjustments. **Impact:** none on scope; all must-haves met.

## Verification

- `npm --prefix web test -- order purity store inference-section i18n`: pass. Full `npm --prefix web test`: 34 files, 1189 tests pass.
- `npm --prefix web run check`: 0 errors, 0 warnings. `npm --prefix web run build` and `check:dist`: OK.
- `npm --prefix web run e2e:list`: `inference.spec.ts` listed (184 tests over 8 files and two projects); e2e not run (Chromium unavailable here, runs in CI).
- Plan-level: `node web/scripts/audit-lockfile.mjs` OK, `python3 -m unittest` 146 tests OK, `python3 -m scripts.export_fixtures --check` up to date.
- Acceptance criteria of both tasks: all grep counts at or above their thresholds (`ve-order-libre` 1, `compareOrders` 3, `aria-current` 1, `'ve.sizes.tie'` 1, `ve-order-inverse` 5, `compareOrders` export 1, `namedOrders` export 1, `createdTotal` 4, `veOrderCosts` 1).

## Issues Encountered

None. `npm --prefix web ci` was needed once in the fresh worktree (lockfile only, no package added).

## Known Stubs

None.

## Threat Flags

None. No new network surface, auth path or schema. T-02-12 is mitigated (badge only on the id from `compareOrders`, tie text otherwise, covered by `order.test.ts` and an SSR test with equal costs). T-02-13 is mitigated (the free order changes only through `moveInOrder`, `veOrder()` falls back to the topological order for a non-permutation, every reachable order is accepted by `eliminationTrace` in a test). T-02-SC: no package added.

## Next Phase Readiness

Plan 02-14 (clique tree) is unaffected by the order state: the clique trace does not depend on the elimination order, and `veSituationKey` only gained the sequence. A free order needs no further work for a larger network: `namedOrders`, `comparisonEntries` and `moveInOrder` take any list of variables, and the free list and comparison grow with it (the three-variable case is covered synthetically in `order.test.ts`).

## Self-Check: PASSED

- Files present: `web/src/core/kuhn/orders.ts`, `web/src/ui/OrderPicker.svelte`, `web/src/ui/SizeTable.svelte`, `web/tests/order.test.ts`.
- Commits present on HEAD: `11c3e8e`, `5821f10`, `c45a115`.
