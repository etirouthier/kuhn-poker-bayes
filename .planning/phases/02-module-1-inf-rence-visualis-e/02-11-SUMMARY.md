---
phase: 02-module-1-inf-rence-visualis-e
plan: 11
subsystem: ui
tags: [svelte, variable-elimination, factor-shelf, notation, accessibility, vitest, tdd]
status: complete

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: ShelfTrace and TraceFactor types (02-05), animated NetworkGraph and its right column (02-08, 02-10)
provides:
  - withSubscripts in ui/notation.ts, extended to multi-character and braced subscripts (tau_1, f_A3, mu_{1->2})
  - FactorShelf.svelte, typed on ShelfTrace, listing the live factors of the current step with type badge and created/used role
  - fac.shelf.title, fac.shelf.none, fac.kind.cpd|raw|dist, fac.role.created|used (fr and en)
  - data-testid contract {prefix}-shelf and {prefix}-chip-{id} with data-kind and data-role
affects: [02-12, 02-14]

actuals:
  tokens: 5300
  tasks: 2
  commits: 3
plan_head_before: b264e00cb5b2190030bc91e827963cae1e1847b9
plan_head_after: a6ff7f14d64f283e8a7ae42448035715690b0333

tech-stack:
  added: []
  patterns:
    - "Shelf items read only from trace.steps[step].alive; type is factor.kind; role comes from created then involved"
    - "Type and role carried by text first (badge label, role word), then by dashed border and accent border"
    - "Created chips animate in with a CSS keyframe over --motion-step, cut by the data-motion=reduced rule of tokens.css"

key-files:
  created:
    - web/src/ui/notation.ts
    - web/src/ui/FactorShelf.svelte
    - web/tests/notation.test.ts
    - web/tests/factor-shelf.test.ts
  modified:
    - web/src/ui/NetworkFigure.svelte
    - web/src/ui/Inference.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/e2e/inference.spec.ts

key-decisions:
  - "fac.role.created = « créé » / created and fac.role.used = « utilisé » / used (keys UI-SPEC describes without naming; Claude's choice, as the plan states)"
  - "A factor listed in both created and involved reads as created; neither list means no data-role attribute and no role word"
  - "An out-of-range step is clamped to the nearest step instead of throwing; a factor id absent from trace.factors throws (a trace bug must not render a wrong shelf)"

patterns-established:
  - "Shared notation module: any factor name goes through withSubscripts, never a local copy"
  - "SSR test helper: strip <!-- --> hydration markers before matching inline markup such as tau<sub>1</sub>"

requirements-completed: [INF-04]

coverage:
  - id: D1
    description: "withSubscripts handles single and multi-character and braced subscripts; the phase 1 theta_c and phi_c labels split exactly as before"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/notation.test.ts"
        status: pass
      - kind: unit
        ref: "web/tests/network-graph.test.ts#network-figure.svg.txt snapshot unchanged"
        status: pass
    human_judgment: false
  - id: D2
    description: "At every step the shelf lists exactly the live factors of the trace, in order, with kind-driven badge and created/used role as text"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/factor-shelf.test.ts"
        status: pass
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#l'etagere des facteurs suit la trace (listed with e2e:list, runs in CI)"
        status: unknown
    human_judgment: false
  - id: D3
    description: "At 390 px the shelf items wrap, long names fold, and the created/used word reads without color"
    requirement: INF-04
    verification: []
    human_judgment: true
    rationale: "Visual wrapping and legibility at 390 px cannot be asserted by SSR tests; Chromium cannot run in this container"

duration: 12min
completed: 2026-12-09
---

# Phase 02 Plan 11: Factor shelf Summary

**A shelf under the animated figure lists, at each elimination step, the live factors read from the trace, with subscripted names, a type badge (CPD, unnormalized, distribution) and the created/used role written as text; the subscript notation is now one shared module.**

## Performance

- **Duration:** about 12 min
- **Tasks:** 2 of 2
- **Files:** 4 created, 5 modified

## Accomplishments

- `web/src/ui/notation.ts` : `withSubscripts` recognises `_` followed by letters and digits, or a braced group. `NetworkFigure.svelte` imports it; the `net.theta` and `net.phi` splits are identical to phase 1 in both languages (test against the copied phase 1 function) and the SVG snapshot is unchanged.
- `web/src/ui/FactorShelf.svelte` : props `trace: ShelfTrace`, `step`, `prefix`. One `<li data-testid="{prefix}-chip-{id}" data-kind data-role>` per id of `steps[step].alive`. Raw factors get a dashed border, a panel background and a sigma glyph in the badge; created or used chips get a 2 px accent border plus the role word. Empty `alive` shows `fac.shelf.none`.
- `Inference.svelte` : the shelf sits in a new `.ve-side` column (below the figure under 960 px, right column from 960 px).
- Tests: `factor-shelf.test.ts` (11 SSR tests) and `notation.test.ts` (10), plus one e2e test following `tau_1` from created (3 presses) to consumed (2 more). Full suite 32 files, 1051 tests pass.

## TDD (Task 1)

- **RED** (`e96aa41`): `notation.ts` created with the phase 1 function moved verbatim (behavior-preserving), plus `notation.test.ts`. Target tests failed on assertion: `τ_1`, `μ_{1→2}`, `f_A3`, `f_A3|e` (received `A` instead of `A3`, `3|e` outside the subscript). The two non-regression groups passed. Semantic assessment: the target tests executed and failed on the planned assertion for the intended reason (the single-letter subscript regex), not on load or syntax. The RED evidence record was not run through `gsd_run check tdd-red-evidence` (plan type is `execute`, `tdd_mode` not enabled).
- **GREEN** (`9928a7b`): regex extended, `NetworkFigure.svelte` switched to the import; 31 tests pass across notation and network-graph.
- No REFACTOR commit needed.
- Task 2 is `type="auto"` without `tdd`; it was built then tested, one commit.

## Task Commits

1. Task 1 RED: `e96aa41` `test(02-11): add failing test for subscript notation of factor names`
2. Task 1 GREEN: `9928a7b` `feat(02-11): extend withSubscripts to multi-character and braced subscripts`
3. Task 2: `a6ff7f1` `feat(02-11): factor shelf listing the live factors of each elimination step`

## Deviations from Plan

None - plan executed exactly as written.

One adjustment worth noting, not a deviation: the SSR test strips Svelte's `<!--[-->` hydration markers before matching `τ<sub>1</sub>`, since those markers sit between the text segments.

## Verification

- `npm --prefix web test -- notation network-graph` and `-- factor-shelf notation i18n` : pass.
- `npm --prefix web run check` : 0 errors, 0 warnings.
- `npm --prefix web run build` and `check:dist` : OK.
- `npm --prefix web run e2e:list` : `inference.spec.ts` listed (40 matches); e2e not run (Chromium unavailable here, runs in CI).
- Plan-level: `node web/scripts/audit-lockfile.mjs` OK, `python3 -m unittest` 146 tests OK, `python3 -m scripts.export_fixtures --check` up to date, full `npm --prefix web test` 1051 pass.
- Acceptance criteria of both tasks: all grep counts at or above their thresholds.

## Issues Encountered

None. `npm --prefix web ci` was needed once in the fresh worktree (lockfile only, no package added).

## Known Stubs

None.

## Threat Flags

None. No new network surface, auth path or schema; threats T-02-30 and T-02-31 are mitigated by `factor-shelf.test.ts` (rendered chips equal `alive` at every step, `data-kind` equals the trace `kind`) and by the phase 1 regression test plus the unchanged SVG snapshot.

## Next Phase Readiness

Plan 02-12 can turn each `<li>` into a button (bubble, hover, focus) keeping the `data-testid`s; plan 02-14 can render the clique-tree shelf with `prefix="ct"` since the component only needs a `ShelfTrace`. The `fac.shelf.hint` and `fac.chip.aria` keys are not added here; they belong to 02-12 with the interaction.

## Self-Check: PASSED

- Files present: `web/src/ui/notation.ts`, `web/src/ui/FactorShelf.svelte`, `web/tests/notation.test.ts`, `web/tests/factor-shelf.test.ts`.
- Commits present on HEAD: `e96aa41`, `9928a7b`, `a6ff7f1`.
