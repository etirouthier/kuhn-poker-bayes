---
phase: 02-module-1-inf-rence-visualis-e
plan: 12
subsystem: ui
tags: [svelte, variable-elimination, factor-bubble, factor-table, accessibility, vitest, playwright, tdd]
status: complete

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: ShelfTrace and TraceFactor with kind, cells, size, nonZero, constant, total (02-01, 02-05), exact elimination tables validated against the Python reference (02-03), FactorShelf (02-11), NetworkGraph highlight prop (02-08)
provides:
  - bubbleAfterStep(trace, step, open) in ui/anim/bubble.ts, the pure closing rule of a factor bubble
  - FactorTable.svelte, the table of a TraceFactor in the row-major order of the engine, non-zero cells by default
  - FactorBubble.svelte, the in-flow bubble (kind badge and note, scope, size formula, table, zero count, engine constant flag)
  - FactorShelf as native buttons (aria-expanded, aria-controls, aria-label, hover and focus reporting, Escape)
  - veBubble module state and the Inference wiring (open, replace, close with focus return, auto-close with announcement, scope highlight on the figure)
  - fac.* bubble and shelf-interaction keys, val.aucun (fr and en)
affects: [02-14]

actuals:
  tokens: 14300
  tasks: 2
  commits: 3
plan_head_before: 1835b4a538922460ef7788f59f6034a4157b601e
plan_head_after: ef96d00ff840b4d8e766b32dd54297612c3de132

tech-stack:
  added: []
  patterns:
    - "A factor's type (CPD, raw, distribution) is read only from TraceFactor.kind; the constant mention only from TraceFactor.constant (computed by Rational.eq in the engine)"
    - "Closing rule as a pure function of ids (bubbleAfterStep), applied both at render time (so a consumed factor never gets a bubble) and in an effect (to announce the closure)"
    - "Text with an inline subscripted name: the dictionary string is built with a sentinel for {name}, split, and the name rendered with withSubscripts between the two halves"

key-files:
  created:
    - web/src/ui/anim/bubble.ts
    - web/src/ui/FactorTable.svelte
    - web/src/ui/FactorBubble.svelte
    - web/tests/factor-bubble.test.ts
  modified:
    - web/src/ui/FactorShelf.svelte
    - web/src/ui/Inference.svelte
    - web/src/state/inference.svelte.ts
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/e2e/inference.spec.ts
    - web/tests/factor-shelf.test.ts
    - web/tests/inference-section.test.ts

key-decisions:
  - "The total row lives in FactorTable (tfoot, data-testid {prefix}-bubble-total): label fac.bubble.mass for a raw factor, new key fac.bubble.total for the posterior, none for a CPD"
  - "FactorTable takes an optional prefix prop (default fac) for unique ids and test ids when the elimination and clique animations both open a bubble"
  - "The shelf keeps an <li> per factor and puts the button, with the data-testid, data-kind and data-role, inside it (a list of buttons stays a list for assistive technology)"
  - "The gone announcement has its own role=status region (ve-bubble-status) instead of the player's ve-status, whose content is rewritten by every player event and would erase the sentence at the very step that triggers it"

patterns-established:
  - "Interactive shelf: ontoggle and onhover are optional callbacks, the component stays usable as inert buttons without them (02-14 reuses it with prefix ct)"

requirements-completed: [INF-04]

coverage:
  - id: D1
    description: "A bubble shows, for any factor of the trace, its kind badge and note, scope, size formula, and a table in the engine's row-major order with exact Frac values; zero cells hidden by default with their count"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/factor-bubble.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A raw factor is never presented as a probability distribution; only the posterior carries the distribution badge and a computed total of 1 (T-02-10)"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/factor-bubble.test.ts#T-02-10 : un facteur raw n'est jamais presente comme une loi"
        status: pass
    human_judgment: false
  - id: D3
    description: "The constant mention appears if and only if the engine flags the factor constant (adjacency probe, T-02-32)"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/factor-bubble.test.ts#la mention constant apparait si et seulement si le moteur marque le facteur constant"
        status: pass
    human_judgment: false
  - id: D4
    description: "The bubble stays open while its factor is alive, closes and is announced when the factor is consumed, closes on situation reset, and focus returns to the factor on Escape, Close and re-activation"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/factor-bubble.test.ts#bubbleAfterStep, web/tests/inference-section.test.ts#bulle d'un facteur"
        status: pass
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#la bulle reste ouverte tant que tau_1 existe (listed with e2e:list, runs in CI)"
        status: unknown
    human_judgment: false
  - id: D5
    description: "Hovering or focusing a factor highlights its scope on the figure; keyboard-only opening works"
    requirement: INF-04
    verification:
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#survoler un facteur met sa portee en evidence, au clavier seul (listed with e2e:list, runs in CI)"
        status: unknown
    human_judgment: false
  - id: D6
    description: "At 390 px the factors wrap, the bubble stays in the flow under the shelf, and the table scrolls in its own region without scrolling the page horizontally"
    requirement: INF-04
    verification: []
    human_judgment: true
    rationale: "Visual wrapping and scroll containment at 390 px cannot be asserted by SSR tests; Chromium cannot run in this container (the plan's human-check)"

duration: 20min
completed: 2026-12-09
---

# Phase 02 Plan 12: Factor bubble Summary

**Each factor of the elimination shelf is now a button that opens, in the flow under the shelf, a bubble with its scope, size, kind (CPD, raw mass, distribution) and its exact table in the engine's row-major order; the bubble closes by itself, announced, when its factor is consumed, and hovering a factor highlights its scope on the figure.**

## Performance

- **Duration:** about 20 min
- **Tasks:** 2 of 2
- **Files:** 4 created, 8 modified

## Accomplishments

- `web/src/ui/anim/bubble.ts` : `bubbleAfterStep(trace, step, open)` returns `{ open, gone }`. It reads only the ids of `steps[step].alive` (the step is clamped like the shelf does) and holds no number, so `anim-static` stays green.
- `web/src/ui/FactorTable.svelte` : one row per cell in the order of `factor.cells` (last variable fastest, derived from the domain sizes of `vars`), values through `Frac`, cards as `card.X.short`, actions as `action.*`, `aucun` as `val.aucun`. Non-zero cells only unless `showZeros`. A scroll region (`role="region" tabindex="0" aria-labelledby` the caption), 320 px max height, sticky header and sticky total, dashed border and panel background for `raw`. A total row for `raw` (label `fac.bubble.mass`) and `posterior` (label `fac.bubble.total`, value `factor.total`, 1), none for a CPD.
- `web/src/ui/FactorBubble.svelte` : title with the subscripted name, Close button, kind badge with sigma glyph for raw, the kind note always visible, `fac.bubble.scope`, `fac.bubble.size` (formula built from the trace domains, joined by "×"), the table, the hidden-zero count with an `aria-expanded` toggle, and `fac.bubble.constant` only when `factor.constant`. Escape inside the bubble calls `onclose`. Dashed border for raw, solid for CPD and posterior, a triangular notch towards the shelf.
- `web/src/ui/FactorShelf.svelte` : buttons with `aria-expanded`, `aria-controls="{prefix}-bubble"`, `aria-label` from `fac.chip.aria`, `onclick` to `ontoggle`, Escape on the open factor, `onhover(vars | null)` on mouse enter/leave and focus/blur, and the `fac.shelf.hint` line. The `data-testid`, `data-kind` and `data-role` contract is unchanged (now on the button).
- `web/src/ui/Inference.svelte` and `web/src/state/inference.svelte.ts` : `veBubble` is module state. The bubble shown is judged by `bubbleAfterStep` at render time, and an effect applies it at each step or trace change (write in `untrack`), announcing `fac.bubble.gone`. The situation auto-reset closes the bubble. Closing by button, Escape or re-activation returns focus to the factor button. The hovered scope is passed to `NetworkGraph` as `highlight`.
- Tests: `factor-bubble.test.ts` (21 SSR tests, rule and components in one file), `factor-shelf.test.ts` (14, 3 new for the button semantics), `inference-section.test.ts` (3 new). e2e: 8 new tests in `inference.spec.ts`. Full suite: 33 files, 1078 tests pass.

## TDD (Task 1)

- **RED** (`6caab5c`): the dictionary keys, a stub `bubbleAfterStep` (never closes) and empty `FactorTable` and `FactorBubble` stubs, so the target tests execute and fail on assertions. 17 of 21 tests failed on the planned assertions (missing raw badge and note, no mass 3, no rows, no constant flag, no posterior total, closing rule returning `gone: false`); the 4 that passed are the cases where an inert stub is already right (no bubble open, factor alive, non-constant factor shows no mention, purity). Semantic assessment: the target tests ran and failed on the intended behavior, not on import, syntax or fixture faults. The RED evidence record was not run through `gsd_run check tdd-red-evidence` (plan type is `execute`, `tdd_mode` not enabled), as in 02-11.
- **GREEN** (`b78097a`): the three implementations; the 38 tests of `factor-bubble`, `anim-static` and `i18n` pass, `svelte-check` 0 errors 0 warnings.
- No REFACTOR commit needed.
- Task 2 is `type="auto"` without `tdd`; one commit (`ef96d00`).

## Task Commits

1. Task 1 RED: `6caab5c` `test(02-12): add failing test for the factor bubble and its closing rule`
2. Task 1 GREEN: `b78097a` `feat(02-12): factor bubble with table, type badge and pure closing rule`
3. Task 2: `ef96d00` `feat(02-12): factors as buttons opening their bubble, scope highlight and e2e`

## Deviations from Plan

**1. [Rule 3 - Blocking] The e2e fixture case is `nash_alpha_1_6_D_mise`, not `nash_alpha_1_6`**
- **Found during:** Task 2
- **Issue:** `elimination.json` has no case named `nash_alpha_1_6`; the cases are named `{profile}_{card}_{action}`. The mass of tau_1 is read from `orders['A2,A3'].steps[eliminate A2].result.cells`, summed with `Rational`.
- **Files modified:** `web/e2e/inference.spec.ts`

**2. [Rule 1 - Bug in plan] Two presses, not three, consume tau_1 from the sum-of-A2 step**
- **Found during:** Task 2
- **Issue:** the plan asks for three presses of `ve-next` after reopening the bubble to consume tau_1. From the sum step of A2 (step 3), tau_1 is still alive at the gather step of A3 (step 4) and consumed at the sum step of A3 (step 5), as the existing shelf e2e already states. The e2e uses two presses and also asserts the bubble is still open after the first.
- **Files modified:** `web/e2e/inference.spec.ts`

**3. [Rule 2 - Missing critical functionality] The bubble is judged by the closing rule at render time too**
- **Found during:** Task 2
- **Issue:** with only an effect closing the bubble, one render would show a table for a factor that does not exist at the current step (T-02-32).
- **Fix:** `Inference.svelte` derives the displayed factor through `bubbleAfterStep`; the effect remains for the announcement and for clearing `veBubble.open`. Covered by `inference-section.test.ts`.
- **Files modified:** `web/src/ui/Inference.svelte`, `web/tests/inference-section.test.ts`

**4. Adjustments to the plan's text, not behavior changes**
- `fac.bubble.total` is a new key (label of the posterior total row); the UI-SPEC catalogue has no label for it. Added in fr and en.
- The announcement of `fac.bubble.gone` is in its own `role="status"` region (`ve-bubble-status`), not in the player's `ve-status`, which is rewritten on every player event (including the very press that closes the bubble). The e2e checks `ve-bubble-status`.
- The shelf keeps `<li>` and puts the button inside; `factor-shelf.test.ts` helpers now match `<button ... data-testid="ve-chip-...">`.
- `FactorTable` has an optional `prefix` prop (default `fac`) beyond the plan's `factor, showZeros` contract.
- The zero-count line and toggle are shown only when at least one cell is zero; the count line is hidden while the zeros are shown.

**Total deviations:** 3 auto-fixed (1 blocking, 1 plan bug, 1 missing critical), 4 minor adjustments. **Impact:** none on scope; all must-haves met.

## Verification

- `npm --prefix web test -- factor-bubble anim-static i18n` : 3 files, 38 tests pass. `npm --prefix web test -- factor-bubble factor-shelf inference-section` pass.
- `npm --prefix web run check` : 0 errors, 0 warnings. `npm --prefix web run build` and `check:dist` : OK.
- `npm --prefix web run e2e:list` : `inference.spec.ts` listed (28 matches over the two projects); e2e not run (Chromium unavailable here, runs in CI).
- Plan-level: `node web/scripts/audit-lockfile.mjs` OK, `python3 -m unittest` 146 tests OK, `python3 -m scripts.export_fixtures --check` up to date, full `npm --prefix web test` 33 files and 1078 tests pass.
- Acceptance criteria of both tasks: all grep counts at or above their thresholds.

## Issues Encountered

None. `npm --prefix web ci` was needed once in the fresh worktree (lockfile only, no package added).

## Known Stubs

None.

## Threat Flags

None. No new network surface, auth path or schema. T-02-10 is mitigated (badge, note, border and total label come from `kind`; test over every factor of the trace: no distribution badge on a raw factor, total 1 only on the posterior). T-02-32 is mitigated (`constant` read from the engine flag and tested for every factor; `bubbleAfterStep` pure and tested; the render-time application plus the e2e auto-close). T-02-SC: no package added.

## Next Phase Readiness

Plan 02-14 can render the clique-tree shelf with `prefix="ct"` and open the same `FactorBubble` (its `{prefix}-bubble` id and test ids are prefix-driven); it needs its own `ctBubble` state if it wants the same behavior. A small known edge: if a factor button is removed from the shelf while the pointer stays over it, the scope highlight stays until the pointer next enters and leaves a factor (the removal fires no `mouseleave`).

## Self-Check: PASSED

- Files present: `web/src/ui/anim/bubble.ts`, `web/src/ui/FactorTable.svelte`, `web/src/ui/FactorBubble.svelte`, `web/tests/factor-bubble.test.ts`.
- Commits present on HEAD: `6caab5c`, `b78097a`, `ef96d00`.
