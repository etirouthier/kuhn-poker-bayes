---
phase: 02-module-1-inf-rence-visualis-e
plan: 08
subsystem: ui
tags: [svelte, svg, network-figure, variable-elimination, accessibility, vitest]
status: complete

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: frameAt/Frame (02-02), vePlayer and StepCaption (02-04), motionMode (02-06)
provides:
  - graphLayout.ts, the extracted and tested network geometry
  - NetworkGraph.svelte, static (prefix net) or driven by a Frame (prefix ve)
  - node states on the animated figure with icon + text + HTML legend
  - phase 1 figure SVG preserved by a file snapshot written before the refactoring
affects: [02-10 (flows on arcs), 02-11, 02-12 (highlight prop)]

actuals:
  tokens: 34000
  tasks: 2
  commits: 3
plan_head_before: 3e725e77ce3efe2ac1b420df267f305b19c75097
plan_head_after: d1b880fcd6a98f677c8b383785d377954457d0b0

tech-stack:
  added: []
  patterns:
    - "Geometry as a list of points (arcPoints), written M/L (pathFrom, reversible) or M/H/V (compactPath, phase 1 notation)"
    - "Snapshot of rendered SVG with Svelte comments and scoped-CSS class hashes stripped"
    - "Node state carried by data-state + icon + text, never by colour alone"

key-files:
  created:
    - web/src/ui/graphLayout.ts
    - web/src/ui/NetworkGraph.svelte
    - web/tests/graph-layout.test.ts
    - web/tests/network-graph.test.ts
    - web/tests/__snapshots__/network-figure.svg.txt
  modified:
    - web/src/ui/NetworkFigure.svelte
    - web/src/ui/Inference.svelte
    - web/src/ui/StepCaption.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/e2e/inference.spec.ts

key-decisions:
  - "compactPath added next to pathFrom so the static figure keeps the phase 1 d attribute byte for byte (M/H/V), while pathFrom stays M/L and reversible for the flows of 02-10"
  - "Snapshot normalises the Svelte scoped-CSS class (svelte-<hash>), derived from the component file name and so changed by moving the SVG into NetworkGraph"
  - "Short in-node state words fig.node.query / fig.node.active; the long fig.state.* texts stay in the legend and node titles"

patterns-established:
  - "Two figures coexist: every id and data-testid is prefixed net or ve, checked by an SSR uniqueness test"

requirements-completed: [INF-04, WEB-08]

coverage:
  - id: D1
    description: "Network geometry extracted into graphLayout.ts, identical to phase 1 arcs, boxes inside the viewBox without overlap"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/graph-layout.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Phase 1 figure #reseau SVG unchanged after refactoring; net.soon replaced by a link to #inference"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/network-graph.test.ts#sans frame, le SVG est identique a l instantane"
        status: pass
    human_judgment: false
  - id: D3
    description: "Animated figure shows the Frame state of every node under the step caption, with ids unique next to the static figure, no number in the SVG, role img named by the step caption"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/network-graph.test.ts (NetworkGraph avec frame)"
        status: pass
      - kind: e2e
        ref: "web/e2e/inference.spec.ts (listed by e2e:list, runs in CI only)"
        status: unknown
    human_judgment: false
  - id: D4
    description: "Node states readable without colour on a phone and a desktop viewport, legend naming the present states"
    requirement: WEB-08
    verification: []
    human_judgment: true
    rationale: "Visual legibility at 390 px and 1280 px is not asserted by any test (the plan's human-check)"

duration: 55min
completed: 2026-12-09
---

# Phase 2 Plan 08: Network figure node states Summary

**The network figure is extracted into `NetworkGraph`, which shows each variable's state (rest, observed with value, query, in progress, eliminated) from the `Frame` under the elimination step caption, with the phase 1 figure SVG preserved by a snapshot.**

## Accomplishments

- `graphLayout.ts`: `W`, `H`, `ROW_GAP`, `BYPASS`, `POS`, `VIEWBOX`, `arcPoints`, `pathFrom`, `compactPath`, `nodeBox`, `arrivalPoint`; tested against a copy of the phase 1 `arcPath`.
- `NetworkGraph.svelte`: without `frame` it renders the phase 1 SVG exactly; with `frame` it renders `ve-figure` (`role="img"`, `aria-labelledby` the step caption title, fallback `ve.figure.alt`), `ve-node-*` with `data-state` and a `fig.node.aria` title, pictograms (eye, circled question mark, sigma), a status line, a `highlight` halo, `data-motion`/`data-playing`, and an HTML legend of the states present.
- `Inference.svelte`: figure and legend under the step caption; one column below 960 px, `minmax(0, 5fr) / minmax(0, 7fr)` beyond. The right column is left for the factor shelf of the next plans.
- `NetworkFigure.svelte`: delegates to `<NetworkGraph />`; `net.soon` becomes the link `net.more` to `#inference`.
- i18n fr/en: `net.more`, `ve.figure.alt`, `fig.legend.title`, `fig.node.aria`, `fig.state.*`, plus `fig.node.query`, `fig.node.active`; `net.soon` removed.

## RED / GREEN / REFACTOR

- RED (`4d2ce95`): `graph-layout.test.ts` against a skeleton `graphLayout.ts` whose functions return empty values, so the tests fail on assertions (28 of the layout tests failed), not on import. The phase 1 snapshot was written from the unmodified `NetworkFigure` in the same commit. Semantic assessment: the failing assertions are the planned ones (geometry, `compactPath` byte equality, reversal, box edges). The two vacuous passes (no overlap, viewBox containment) became meaningful once GREEN gave real boxes. The `tdd-red-evidence` classifier was not run (plan type is `execute`, not `tdd`).
- GREEN (`6775b14`): real `graphLayout.ts`, static `NetworkGraph`, `NetworkFigure` delegating; snapshot test still green.
- No REFACTOR commit.

## Task commits

1. Task 1 RED: `4d2ce95` (test), GREEN: `6775b14` (feat)
2. Task 2: `d1b880f` (feat)

## Deviations from Plan

**1. [Rule 3 - Blocking] `compactPath` added to `graphLayout.ts`**
- **Found during:** Task 1
- **Issue:** the plan wants `pathFrom` to write M then L, yet the static SVG must keep the phase 1 `d` (`M100,72 V112`) byte for byte.
- **Fix:** `compactPath(points)` writes M then H/V/L; the figure uses it for arcs, `pathFrom` stays for reversible flow paths. Both are tested.
- **Commit:** `6775b14`

**2. [Rule 3 - Blocking] Snapshot ignores the scoped-CSS class hash**
- **Found during:** Task 1
- **Issue:** Svelte derives `svelte-<hash>` from the component file name, so moving the SVG into `NetworkGraph.svelte` changes it although the figure is identical.
- **Fix:** the test strips the hash class (and Svelte render comments) before comparing; the snapshot was written from the phase 1 code with the same normalisation.
- **Commit:** `4d2ce95`

**3. [Rule 1 - Bug] Short in-node state words**
- **Found during:** Task 2
- **Issue:** `fig.state.query` and `fig.state.active` (22 to 27 characters) overflow a 128-unit node at 14 px.
- **Fix:** in-node lines use new short keys `fig.node.query` / `fig.node.active`; the long `fig.state.*` texts remain in the legend and in the node `<title>`. The eliminated line reuses `fig.state.eliminated`.
- **Commit:** `d1b880f`

**4. [Rule 3 - Blocking] `id` on the step caption title and extra props**
- **Issue:** `aria-labelledby` needs an id on the caption title; the fallback name needs the step, total and title.
- **Fix:** `StepCaption` title gets `id="{prefix}-caption-title"`; `NetworkGraph` accepts optional `step`, `total`, `title`.
- **Commit:** `d1b880f`

**Plan wording note:** the plan speaks of "cinq arcs" of PARENTS; the network has seven (the figure alt text already says seven). The tests derive the edges from `PARENTS`.

**Total deviations:** 4 auto-fixed (3 blocking, 1 bug). **Impact:** none on scope; no package added.

## Verification

- `npm --prefix web test`: 29 files, 792 tests passed.
- `npm --prefix web run check`: 0 errors, 0 warnings. `build` and `check:dist`: OK.
- `node web/scripts/audit-lockfile.mjs`: OK. `python3 -m unittest`: 131 tests OK. `export_fixtures --check`: up to date.
- `npm --prefix web run e2e:list`: `inference.spec.ts` listed; e2e not run (Chromium unavailable here), CI only.
- Client compile of `NetworkGraph.svelte` checked: the icon snippets are created in the SVG namespace, no warnings.
- Human check (390 px and 1280 px legibility, states readable without colour) not done in this environment: left for end-of-phase verification.

## Known Stubs

None. The right column of the two-column layout is intentionally empty until the factor shelf plans.

## Threat Flags

None. T-02-08 and T-02-29 mitigated (snapshot test; prefix and uniqueness tests).

## Self-Check: PASSED

Created files found on disk; commits `4d2ce95`, `6775b14`, `d1b880f` are ancestors of HEAD.
