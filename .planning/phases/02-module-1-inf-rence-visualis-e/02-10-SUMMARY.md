---
phase: 02-module-1-inf-rence-visualis-e
plan: 10
subsystem: ui
tags: [svelte, svg, variable-elimination, animation, accessibility, vitest, tdd]
status: complete

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: frameAt/Frame (02-02), static guards (02-06), NetworkGraph and graphLayout pathFrom/compactPath split (02-08)
provides:
  - Frame.arcs (idle, involved, flow) and Frame.flows (forward, backward), computed from the trace and PARENTS
  - NetworkGraph arcs with data-state / data-flow, dashed oriented flows, ve-arrow-flow head
  - fig.arc.involved and fig.arc.flow legend entries (fr and en)
affects: [02-11, 02-12]

actuals:
  tokens: 4800
  tasks: 2
  commits: 3
plan_head_before: 8c0f8849d5a2983ee475336dbaaa2d14da099ac6
plan_head_after: 3c055be14f3e11a0fc5eae070331cd1de3407fa7

tech-stack:
  added: []
  patterns:
    - "Arc state and flow direction derived in frameAt from factor scopes in the trace, never in the component"
    - "Flow path drawn from the reversed arcPoints for backward, so the head sits at the arrival"
    - "Dashes animated by CSS only, paused unless svg[data-playing='true'], cut by the data-motion=reduced rule of tokens.css"

key-files:
  created: []
  modified:
    - web/src/ui/anim/frame.ts
    - web/tests/frame.test.ts
    - web/src/ui/NetworkGraph.svelte
    - web/tests/network-graph.test.ts
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/e2e/inference.spec.ts

key-decisions:
  - "The plan rule (arcs incident to the focus whose other end is in the scope of the created or single factor) is used instead of the broader rule written in 02-UI-SPEC, as the plan's interfaces block states"
  - "The flow arrowhead is a second marker {prefix}-arrow-flow defined only when a frame is given, so the phase 1 SVG snapshot is unchanged"
  - "The legend lists the involved and flow strokes only when present in the current frame, like the node states"

patterns-established:
  - "Arc legend swatches reuse the same arc path and markers as the figure (identical pictograms)"

requirements-completed: [INF-04, WEB-08]

coverage:
  - id: D1
    description: "frameAt gives each arc idle, involved or flow and the flow direction at every step, for both orders and the 66 situations of elimination.json"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/frame.test.ts#frameAt, arcs et flux"
        status: pass
    human_judgment: false
  - id: D2
    description: "NetworkGraph draws involved arcs and dashed flows from the Frame, direction from reversed arcPoints, ve-arrow-flow head defined once, legend naming both strokes"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/network-graph.test.ts#NetworkGraph : arcs impliques et flux diriges lus dans le frame"
        status: pass
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#l'arc A2-A3 est en flux a la somme de A2 (listed only, runs in CI)"
        status: unknown
    human_judgment: false
  - id: D3
    description: "Dashes move only during playback and stay static in reduced motion; the three stroke types are distinguishable without colour"
    requirement: WEB-08
    verification:
      - kind: unit
        ref: "web/tests/network-graph.test.ts#les flux ne bougent que pendant la lecture"
        status: pass
    human_judgment: true
    rationale: "Actual animation and visual distinction at 390 px need a human look (plan human-check); Chromium cannot run in this container."

duration: 5min
completed: 2026-12-09
---

# Phase 02 Plan 10: Arc states and directed flows Summary

**`frameAt` now computes which arcs each elimination step uses and the direction of the probability flow, and `NetworkGraph` draws them as thick solid strokes and oriented animated dashes with a dedicated arrowhead, named in the legend.**

## Performance

- **Duration:** about 5 min
- **Started:** 2026-12-09T12:06Z
- **Completed:** 2026-12-09T12:12Z
- **Tasks:** 2
- **Files modified:** 7

## Accomplishments

- `Frame` gains `arcs` (one entry per `PARENTS` edge) and `flows` (flow edges only). At a `gather` of v, arcs between v and the scope of the product (or of the single factor) are `involved`; at the `sum` of v, arcs between v and the scope of the created factor are `flow`, `forward` when v is the parent, `backward` when v is the child. All other steps are idle.
- For order A3 then A2 the sum of A2 has no flow (no arc joins A2 to C1): the figure draws nothing the computation does not have.
- `NetworkGraph`: `data-state` and `data-flow` on each arc; involved = 3 px accent solid; flow = 3 px accent dashed `8 6`, path drawn in flow direction (reversed `arcPoints` for backward, C1-A3 bypass kept), head `{prefix}-arrow-flow` at arrival; `animation-play-state: paused` unless `data-playing="true"`; reduced motion handled by the existing `data-motion="reduced"` rule.
- Legend adds `fig.arc.involved` / `fig.arc.flow` with swatches that reuse the figure's own path and markers. Phase 1 SVG snapshot is unchanged.

## Task Commits

1. **Task 1 (TDD): arc states and flow directions in frameAt**
   - RED: `64406c7` (test) - 10 new tests fail because `Frame.arcs` is undefined
   - GREEN: `eb28b82` (feat)
2. **Task 2: involved arcs and directed dashed flows on the animated figure** - `3c055be` (feat)

No refactor commit (nothing to clean up).

## TDD Gate Compliance

- RED: `tests/frame.test.ts` (arcs et flux, 10 tests). Evidence `RED_EVIDENCE_OK` (`target_test_failed`, tap-flat report, 10 failing of 25). Semantic assessment: the target test "gather de A2 : A2-A3 impliques..." ran and failed with a `TypeError` raised from `Object.entries(frame.arcs)` because `Frame` had no `arcs` field, which is exactly the planned missing behavior; the 15 pre-existing tests passed.
- GREEN: `eb28b82`, all 25 frame tests and anim-static pass.
- REFACTOR: none.

## Files Created/Modified

- `web/src/ui/anim/frame.ts` - `ArcState`, `FlowDir`, `arcs`, `flows`, `arcsAt` (no variable name or number written by hand)
- `web/tests/frame.test.ts` - step-by-step expectations for both orders, invariants over 66 situations x 2 orders
- `web/src/ui/NetworkGraph.svelte` - arc states, flow paths, `-arrow-flow` marker, CSS, legend entries
- `web/tests/network-graph.test.ts` - SSR tests: states and directions equal the frame, path start points, single marker, motion attributes, legend, CSS rules
- `web/src/i18n/fr.ts`, `web/src/i18n/en.ts` - `fig.arc.involved`, `fig.arc.flow`
- `web/e2e/inference.spec.ts` - A2-A3 flow after three presses, back to idle one step later, single `#ve-arrow-flow`

## Decisions Made

See frontmatter `key-decisions`. The 02-UI-SPEC text describes a broader arc rule (evidence-step flows, observed variables); the plan's `<interfaces>` rule is narrower and was followed, which matches the plan's behavior bullets and avoids drawing flow on arcs whose other end is an observed variable.

## Deviations from Plan

None - plan executed exactly as written.

(Housekeeping only: a first test run launched from the worktree root created an untracked `node_modules/.vite` cache, removed before committing. `web/node_modules` was installed with `npm --prefix web ci` from the approved lockfile.)

## Issues Encountered

None.

## Verification

- `npm --prefix web test -- frame anim-static`: 2 files pass; `npm --prefix web test -- network-graph frame i18n`: 3 files pass (59 tests).
- Plan-level: `audit-lockfile.mjs` OK, `python3 -m unittest` 146 OK, `export_fixtures --check` up to date, `npm --prefix web run check` 0 errors, `npm --prefix web test` 30 files / 1030 tests pass, `build` and `check:dist` OK, `e2e:list` 154 tests (specs run in CI only, Chromium unavailable here).
- Acceptance greps: `ArcState` 4, `flows` 5, `backward` in frame test 5, `arrow-flow` 2, `animation-play-state` 2, `'fig.arc.flow'` in fr.ts 1, `data-state="flow"` in the e2e spec 1.

## Known Stubs

None.

## Threat Flags

None. T-02-07 mitigated: arcs and directions read only from `frame.arcs` / `frame.flows`, tests fix them for both orders and 66 situations, SSR test checks path direction.

## Human check (not automated)

At 390 px: flows move while playing, stay still when paused and in reduced motion, and the three strokes (rest thin solid, involved thick solid, flow thick dashed) are distinguishable without colour.

## Self-Check: PASSED

- All modified files exist; commits `64406c7`, `eb28b82`, `3c055be` are ancestors of HEAD.
