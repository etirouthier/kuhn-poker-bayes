---
phase: 02-module-1-inf-rence-visualis-e
plan: 02
subsystem: inference-ui
tags: [svelte, variable-elimination, animation-layer, step-player, i18n, ssr-test, playwright]

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: "VeTrace and eliminationTrace (plan 02-01): the exact elimination trace the screen reads"
  - phase: 01-fondations-calculateur
    provides: "scenario store, t(), Frac-free section pattern of Calculator.svelte, PARENTS, dictionaries"
provides:
  - "web/src/ui/anim/frame.ts: frameAt(trace, step) and renderMsg(msg, tr), pure; types Msg, MsgParam, NodeState, Frame, Translate"
  - "web/src/state/player.svelte.ts: createPlayer(total) with bounded step, next, prev, reset, goto"
  - "web/src/state/inference.svelte.ts: inferenceNetwork, veOrder, veTrace, vePlayer"
  - "web/src/ui/Inference.svelte: section #inference, recap of the calculator situation, sub-section #inf-elimination stepped by reset/prev/next"
  - "navigation link nav.inference and <Inference /> after <Calculator />"
  - "FR/EN keys: nav.inference, inf.*, ctl.prev|next|reset|step|at.*, ve.title, ve.intro, ve.s.*"
affects: [02-03, 02-04, 02-05, 02-06, 02-11, 02-12, 02-13]

actuals:
  tokens: 11100
  tasks: 2
  commits: 3

plan_head_before: 05ba1cfc89486d91fcd0757d0a2bcd938ec8aed5
plan_head_after: d7b0a38e400c946a9c0abb8c35ae9df753431b0a

tech-stack:
  added: []
  patterns:
    - "Animation layer is a pure function of (trace, step); messages are {key, params} translated by an injected function"
    - "Message params keep cards and actions symbolic ({card}/{action}) so renderMsg translates them per language"
    - "Player store at module level; step clamped on read so a shrinking trace can never leave an out-of-range step"
    - "Boundary buttons use aria-disabled with no disabled attribute; the boundary press sets a status KEY, retranslated on language switch"

key-files:
  created:
    - web/src/ui/anim/frame.ts
    - web/src/state/player.svelte.ts
    - web/src/state/inference.svelte.ts
    - web/src/ui/Inference.svelte
    - web/tests/frame.test.ts
    - web/tests/inference-section.test.ts
    - web/e2e/inference.spec.ts
  modified:
    - web/src/App.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts

key-decisions:
  - "frameAt derives message parameter names from the evidence variable names (C2 -> c2) and card-versus-action from CARDS, so no variable name is written by hand in the animation layer"
  - "The module-level step count is a $derived, so the trace is computed once per situation change instead of once per player read"
  - "The status zone stores a MessageKey, not a string, so the language switch retranslates a boundary announcement"

patterns-established:
  - "frame.ts imports only types, CARDS and PARENTS from the engine: no store, DOM, clock or numeric literal beyond 0 and 1"
  - "SSR section test: render(Inference) from svelte/server, scenario snapshot compared before and after"

requirements-completed: [INF-04, WEB-06]

coverage:
  - id: D1
    description: "frameAt gives, for every step of the elimination trace, the node states, title and caption, reading only the trace and PARENTS; renderMsg translates them through an injected function"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/frame.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Section #inference steps through the elimination of the calculator situation with reset/prev/next; one factor versus several is worded differently; language switch keeps the step"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/inference-section.test.ts"
        status: pass
      - kind: e2e
        ref: "web/e2e/inference.spec.ts (listed by e2e:list; runs in CI only)"
        status: unknown
    human_judgment: true
    rationale: "Layout, focus ring and 390 px rendering of the new section are not asserted by any local test; Chromium cannot run in this container"
  - id: D3
    description: "An impossible observation ends on 'Normalisation refusee' with no posterior, no fallback law and no NaN"
    requirement: INF-04
    verification:
      - kind: unit
        ref: "web/tests/inference-section.test.ts#la derniere etape est « Normalisation refusee », sans posterior ni NaN"
        status: pass
      - kind: unit
        ref: "web/tests/frame.test.ts#frameAt, observation impossible"
        status: pass
    human_judgment: false
  - id: D4
    description: "Boundary controls: Previous and Next carry aria-disabled=true without a disabled attribute, announce ctl.at.start or ctl.at.end, keep focus"
    requirement: WEB-06
    verification:
      - kind: unit
        ref: "web/tests/inference-section.test.ts#Precedent est aria-disabled au debut, sans attribut disabled ; Suivant est actif"
        status: pass
      - kind: e2e
        ref: "web/e2e/inference.spec.ts (focus kept at the bound)"
        status: unknown
    human_judgment: false

duration: 20min
completed: 2026-12-08
status: complete
---

# Phase 2 Plan 02: Step-by-step variable elimination screen Summary

**The #inference section now walks the learner through the elimination of P(C1 | C2, A1) step by step, with titles and sentences produced by a pure `frameAt(trace, step)` that reads only the engine trace and PARENTS, a bounded module-level step player, and an impossible observation that ends on "Normalisation refusée" instead of a number.**

## Performance

- **Duration:** about 20 min
- **Tasks:** 2 (task 1 TDD: RED then GREEN; task 2 auto)
- **Files:** 7 created, 3 modified
- **Commits before this summary:** 3

## Accomplishments

- `frameAt` returns node states (`query`, `observed`, `active`, `eliminated`, `idle`), title and caption per step. Gather says "a single factor" (`ve.s.gather.one`) or "the {count} factors" (`ve.s.gather.c`) as the trace says; sum names the created factor and its scope; the evidence caption names the card and the action.
- `renderMsg` translates `{card}` through `card.X.name`, `{action}` through `action.X`, strings as they are, with the translation injected so the module stays pure.
- `createPlayer(total)`: step clamped to `[0, total - 1]` on read, `next`, `prev`, `reset`, `goto`; created once at module level in `inference.svelte.ts`.
- `Inference.svelte`: recap of the situation (card, action, profile, link back to `#calculateur`), `#inf-elimination` with reset, previous and next buttons (44 px), a caption block (`ve-caption`, `data-step`, `data-kind`) and a visually hidden `role="status"` zone (`ve-status`).
- Navigation link `nav.inference` and the section placed after the calculator; 17 plan keys plus the 15 `ve.s.*` keys in French and English.

## Task Commits

1. **Task 1 RED:** `bc00424` (test) - failing `frame.test.ts` plus an inert `frame.ts` skeleton
2. **Task 1 GREEN:** `042cfe5` (feat) - `frameAt`, `renderMsg`, `ve.s.*` keys
3. **Task 2:** `d7b0a38` (feat) - player, store, section, navigation, keys, SSR test, e2e spec

## TDD record (Task 1)

- **RED:** `npx vitest run frame` gave 14 failed of 14. Thirteen failed on the planned assertions (wrong node states, wrong keys, no `RangeError`, no parameter translation); the fourteenth (translation through the store) failed with a `TypeError` because the `ve.s.*` dictionary keys did not exist yet, which is the planned absence. The skeleton returned inert values on purpose, so the target tests ran and failed on behavior, not on an import error. The machine classifier `gsd_run check tdd-red-evidence` was not run: the plan is `type: execute` and `workflow.tdd_mode` is off, so the gate is advisory here; the semantic assessment is the paragraph above.
- **GREEN:** `042cfe5`; `frame` and `i18n` suites pass (24 tests), `svelte-check` 0 errors.
- **REFACTOR:** none needed.

## Deviations from Plan

None - plan executed exactly as written.

Notes that are not deviations:

- Phase 1 French values have no U+00A0 before « : » despite the header of `fr.ts`; the plan asks for it, so the new keys carry it as the ` ` escape. The old keys were left alone (out of scope).
- Playwright treats `aria-disabled="true"` as not enabled, so the e2e presses at the bounds use `click({ force: true })`. Without it the click would time out instead of testing the announcement.
- The automatic reset of the player when the situation changes (`ctl.reset.auto` in 02-UI-SPEC) is not in this plan's task or key list. The step is clamped on read, so it can never be out of range; the explicit reset-and-announce belongs with the full player of plan 02-04.
- `web/e2e/mobile.spec.ts` `ANCHORS` was not extended with `inference` (the file is not in this plan's `files_modified`).

**Total deviations:** 0 auto-fixed, 0 process deviations.

## Verification

- `npm --prefix web test`: 19 files, 479 tests pass (frame: 14, inference-section: 10)
- `npm --prefix web run check`: 0 errors, 0 warnings
- `npm --prefix web run build` and `check:dist`: OK
- `npm --prefix web run e2e:list`: 128 tests in 8 files, the 6 tests of `inference.spec.ts` listed for desktop and mobile; **not run** (Chromium unavailable in this container, CI only)
- `node web/scripts/audit-lockfile.mjs`: OK; `python3 -m unittest`: 80 tests OK; `python3 -m scripts.export_fixtures --check`: fixtures a jour
- Acceptance greps of both tasks all return at least 1

## Known Stubs

None. The section is intentionally partial (cliques, concordance, joint law, frequencies, outside view, auto-play, figure, factor shelf, order picker come in plans 02-03 to 02-15); none of that is a placeholder in the shipped markup.

## Threat Flags

None. No network endpoint, auth path or file access added; no npm package added (`npm ci` from the approved lockfile only). T-02-02 mitigated by `frame.test.ts` plus the static guard planned in 02-06; T-02-27 mitigated by the scenario-identical-before-and-after test.

## Issues Encountered

None.

## Next Phase Readiness

Plans that extend this one can add the figure, factor shelf, order picker and full player on top of `frameAt`, `vePlayer` and `Inference.svelte` without changing the trace contract. The `data-testid` values `ve-reset`, `ve-prev`, `ve-next`, `ve-status`, `ve-caption` (with `data-step`, `data-kind`) are in place for plan 02-04 to keep.

## Self-Check: PASSED

- All created files exist on disk.
- Commits `bc00424`, `042cfe5` and `d7b0a38` are ancestors of HEAD.
- Acceptance criteria of both tasks re-run and pass; `commits: 3` measured from the ledger base `05ba1cf`.
