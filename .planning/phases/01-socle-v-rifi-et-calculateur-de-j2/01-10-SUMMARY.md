---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 10
subsystem: ui
tags: [svelte, svg, typescript, game-tree, bayesian-network, i18n, playwright]

requires:
  - phase: 01-socle-v-rifi-et-calculateur-de-j2
    provides: PARENTS and folder() (network.ts), leafPaths() and payoffs() (payoff.ts), Frac, scenario store and currentP1(), calculator section (plans 01-02, 01-05, 01-07, 01-08)
provides:
  - leafSummaries() and LeafSummary (tree.ts), the engine-derived summary of the 5 leaves
  - Rules.svelte (#regles) with GameTree.svelte (leaf-*, data-gains)
  - NetworkFigure.svelte (#reseau, node-*, data-edge) with the theta/phi table of the active profile
  - Anchor navigation and the reading order rules, network, calculator in App.svelte
  - fr/en keys nav.*, rules.*, tree.*, net.*
affects: [01-11 (inserts #main-jouable and nav.hand between rules and network), phase 2 animation (static figures are its base)]

requirements-completed: [WEB-04, WEB-02]

actuals:
  tokens: 21000
  tasks: 3
  commits: 4
plan_head_before: b33aa0a9515bfb25f6d2e68945b7e8a604b0ed57
plan_head_after: c00bfc8c142ad1945339c8af339da336e850d717

tech-stack:
  added: []
  patterns:
    - "Figures are derived from the engine: the game tree is rebuilt from leafSummaries() paths, network arcs from PARENTS; only node positions are hand-written layout"
    - "Gain labels inside the SVG tree are Frac components in a foreignObject, so Frac stays the only renderer of engine numbers"
    - "Edge labels use a paint-order stroke halo in the panel color so they stay legible if they touch a line"

key-files:
  created:
    - web/src/core/kuhn/tree.ts
    - web/tests/tree.test.ts
    - web/src/ui/Rules.svelte
    - web/src/ui/GameTree.svelte
    - web/src/ui/NetworkFigure.svelte
    - web/e2e/rules.spec.ts
  modified:
    - web/src/App.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts

key-decisions:
  - "GameTree rebuilds the tree (decision nodes, edges, labels) from the leaf paths, so no arc or action label is written by hand; decision-node owner alternates J1, J2, J1 by depth"
  - "SVGs carry both a <title> child and an aria-label with role=group (not role=img), so the Frac aria-labels inside the figure stay reachable by screen readers"
  - "Variable subscripts (theta_c, phi_c) in the net.theta and net.phi sentences are rendered with <sub> by splitting the dictionary text on _x, keeping one translated string per sentence"

status: complete
duration: 40min
completed: 2026-12-07
---

# Phase 1 Plan 10: Rules, game tree and Bayesian network Summary

**The page now opens on the Kuhn poker rules and a left-to-right game tree whose five leaves show J2's exact net gains from the engine, then the Bayesian network (C1 dashed, seven arcs drawn from PARENTS) with the active profile's theta/phi table, then the calculator, reachable through native anchor links, in French and English (P1 / P2 in English).**

## Performance

- Tasks: 3 (task 1 TDD: RED then GREEN)
- Files: 6 created, 3 modified
- Commits: 4 (measured from the base `b33aa0a`)

## Accomplishments

- `leafSummaries()` derives paths, folding player and J2's distinct gains from `leafPaths()`, `payoffs()` and `folder()`; the test compares each leaf with the j2 set of `payoffs.json` (D-01, WEB-04).
- `Rules.svelte`: six rule sentences, the hidden-information sentence on its own line (16/600), then `GameTree`.
- `GameTree.svelte`: viewBox 0 0 360 336, leaves 56 units apart in the right column, symmetric gain pairs shown as "±" plus the positive value and "showdown", single gains as signed `Frac` with "P2 folds" / "P1 folds"; `data-testid="leaf-{path}"` and `data-gains`.
- `NetworkFigure.svelte`: viewBox 0 0 360 272, five 128x48 nodes, C1 dashed with a legend, one arrow per (parent, child) of `PARENTS` (`data-edge`), C1 to A3 routed around A1 on the left, then the theta and phi definitions, the table of the active profile in a focusable scroll region, and the "soon" note.
- `App.svelte`: non-fixed `<nav>` of three anchor links (44 px high, wrapping), then Rules, NetworkFigure, Calculator. No router, no pushState.
- `rules.spec.ts`: reading order, leaf gains against the fixture, one edge per PARENTS pair, dashed C1, viewBox/title, bilingual hidden sentence and P1 label, anchor navigation below the banner, no horizontal overflow. Listed for `desktop` and `mobile` (18 entries).

## TDD record (task 1)

- RED (`d03d1c4`): `tree.test.ts` plus a stub `leafSummaries()` returning `[]`. Target test "a 5 elements, dans l ordre de leafPaths()" failed on `expected [] to have a length of 5`. Evidence `{command, exitCode: 1, tap-flat report from `npx vitest run tests/tree.test.ts -t "a 5 elements"`}` classified `RED_EVIDENCE_OK` by `gsd_run check tdd-red-evidence`. Semantic assessment: the target ran and failed on the planned assertion, no load or fixture fault. (The unfiltered run's multi-line assertion output is not parseable by the TAP adapter, so the classifier was fed the filtered run of the same file.)
- GREEN (`4205108`): `leafSummaries()` implemented; `npm test -- tree purity` passes.
- REFACTOR: none needed.

## Deviations from Plan

None - plan executed exactly as written.

Minor implementation choices inside the plan's latitude: tree layout is computed from the trie of leaf paths rather than a fixed coordinate list; SVG accessible name uses `<title>` plus `aria-label`.

## Authentication Gates

None.

## Known Stubs

None. (`tree.ts` was a stub only in the RED commit and was replaced in GREEN.)

## Threat Flags

None. Only internal anchors were added (T-01-25); no external links, URL parameters or new packages (`npm --prefix web ci` only).

## Verification

- `npm --prefix web run check`: 0 errors, 0 warnings.
- `npm --prefix web test`: 14 files, 279 tests pass.
- `npm --prefix web run build` and `check:dist`: OK.
- `npm --prefix web run e2e:list`: `rules.spec.ts` listed in `desktop` and `mobile` (9 tests each).
- Acceptance greps of tasks 1 to 3: all pass.
- Server-side render of `App` inspected: sections in order regles, reseau, calculateur; 5 leaf groups with `data-gains` `-2,2`, `-1`, `-1,1`, `-2,2`, `1`; 7 `data-edge` paths.

## Human verification still owed

Chromium cannot start here, so the e2e specs were not executed and the visual checks of task 2 are pending: legibility and absence of overlap of both figures at 390 px, anchor scrolling below the sticky banner, "J2 se couche" fitting the 96-unit leaf label column (it can wrap to two lines, which still fits the 56-unit spacing only if it does not wrap to three). Run `npm --prefix web run preview` and open the page in both languages.

## Self-Check: PASSED

- Files exist: `tree.ts`, `tree.test.ts`, `Rules.svelte`, `GameTree.svelte`, `NetworkFigure.svelte`, `rules.spec.ts`.
- Commits reachable from HEAD: `d03d1c4`, `4205108`, `4e87d93`, `c00bfc8`.
