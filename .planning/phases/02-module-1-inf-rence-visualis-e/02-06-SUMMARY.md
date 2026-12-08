---
phase: 02-module-1-inf-rence-visualis-e
plan: 06
subsystem: ui
tags: [svelte, reduced-motion, wcag, contrast, static-guards, vitest, playwright]

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: "PlayerControls with motion prop and ctl.reduced (02-04), frameAt and anim/ layer (02-02), Inference section"
provides:
  - "motionMode(): reactive 'full' | 'reduced' from prefers-reduced-motion"
  - "--motion-step and --motion-flow tokens and a [data-motion=reduced] rule that cuts transitions and animations"
  - "contrast.test.ts: WCAG ratios computed from tokens.css"
  - "anim-static.test.ts, motion-static.test.ts, extended i18n.test.ts: static guards that protect all later module-1 plans"
affects: [02-07, 02-08, 02-10, 02-11, 02-12, 02-13, 02-14, 02-18]

actuals:
  tokens: 5500
  tasks: 2
  commits: 3
plan_head_before: 4dcaba7e0ab555075a06001fa6e1e2ee2bd766cd
plan_head_after: fe4a57c46426d1356f18cd63b7a04e9cbaf27abb

tech-stack:
  added: []
  patterns:
    - "Thin reactive store over a svelte/motion primitive (motion.svelte.ts, like locale.svelte.ts)"
    - "Static guard with a built-in detector test; forbidden tokens built by concatenation"
    - "TypeScript compiler API (createSourceFile) to scan literals instead of regex"

key-files:
  created:
    - web/src/state/motion.svelte.ts
    - web/tests/contrast.test.ts
    - web/tests/anim-static.test.ts
    - web/tests/motion-static.test.ts
  modified:
    - web/src/styles/tokens.css
    - web/src/ui/Inference.svelte
    - web/src/ui/PlayerControls.svelte
    - web/e2e/inference.spec.ts
    - web/tests/i18n.test.ts
    - web/tests/inference-section.test.ts

key-decisions:
  - "motionMode() relies on prefersReducedMotion from svelte/motion, whose MediaQuery falls back to false without window, so no matchMedia code and no guard are needed"
  - "The numeric-literal guard allows 0 and 1 by value (Number(text)), so 1.0 and 0x1 are accepted too; everything else, bigint included, is reported with its line"
  - "The Svelte directive scan requires a leading blank and a letter after the colon, which keeps CSS declarations, class: directives and ternaries out of the matches"

patterns-established:
  - "Every static guard proves its own detector in the same file"
  - "Dictionary guard applies by key prefix, so keys added by later plans are covered with no edit"

requirements-completed: [WEB-08, INF-04]

duration: 12min
completed: 2026-12-08
status: complete

coverage:
  - id: D1
    description: "The elimination sub-section and its controls carry data-motion from the system preference; ctl.reduced shows once; all controls stay available"
    requirement: "WEB-08"
    verification:
      - kind: unit
        ref: "web/tests/inference-section.test.ts#mouvement (WEB-08), rendu serveur sans preference de reduction"
        status: pass
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#mouvement reduit (listed with e2e:list, runs in CI only)"
        status: unknown
    human_judgment: true
    rationale: "Chromium cannot run in this container (libnspr4 missing): the reducedMotion e2e specs run in CI, and the real-page check is the safety net of plan 02-18"
  - id: D2
    description: "Token colour pairs reach 4.5:1 for text and 3:1 for strokes, computed from tokens.css; a missing token fails"
    requirement: "WEB-08"
    verification:
      - kind: unit
        ref: "web/tests/contrast.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "No numeric literal other than 0 and 1 in web/src/ui/anim/ (timing.ts exempt); no Svelte animation directive, requestAnimationFrame or SMIL in web/src; no game number in module dictionary values"
    requirement: "INF-04"
    verification:
      - kind: unit
        ref: "web/tests/anim-static.test.ts, web/tests/motion-static.test.ts, web/tests/i18n.test.ts"
        status: pass
    human_judgment: false
---

# Phase 2 Plan 06: Reduced motion, contrast proof and static guards Summary

**Reduced motion read from the system preference through `motionMode()` and applied to the elimination sub-section, plus tests that compute colour contrast from tokens.css and block hand-written numbers and non-CSS animation across the whole module.**

## Performance

- **Duration:** 12 min
- **Tasks:** 2 of 2
- **Files:** 4 created, 6 modified

## Accomplishments

- `motionMode()` (`web/src/state/motion.svelte.ts`) returns `'reduced'` or `'full'` from `prefersReducedMotion`. In node (Vitest, SSR) it returns `'full'`.
- `Inference.svelte` sets `data-motion` on `#inf-elimination` and passes `motion={motionMode()}` to `PlayerControls`, which already shows `ctl.reduced` once and keeps every control.
- `tokens.css` gets `--motion-step: 300ms`, `--motion-flow: 1200ms` and a `[data-motion="reduced"]` rule (element, descendants, `::before`, `::after`) that sets `transition: none` and `animation: none` with `!important`.
- `contrast.test.ts` computes WCAG 2.x ratios from the `:root` block for the eight text pairs (4.5) and the two stroke pairs (3). A token missing from `:root` throws.
- `anim-static.test.ts` walks `web/src/ui/anim/` (timing.ts excepted) with the TypeScript compiler API and reports any numeric literal other than 0 and 1, any bigint, and any string that has the shape of a number or fraction.
- `motion-static.test.ts` refuses Svelte transition, in, out and animate directives in markup (style blocks removed), `requestAnimationFrame`, and the three SMIL elements, across every `.ts` and `.svelte` file in `web/src`.
- `i18n.test.ts` checks, for the keys `inf.`, `ctl.`, `fig.`, `fac.`, `ve.`, `ct.`, `cc.`, `jt.`, `fq.`, `out.`, `val.` and `nav.inference`, that no digit survives once parameters, variable names (C1, C2, A1, A2, A3), players (J1, J2, P1, P2) and isolated 0 and 1 are removed. It rejects "36 cases" and accepts "somme à 1".
- e2e: with `reducedMotion: 'reduce'`, `ve-controls` carries `data-motion="reduced"`, `ctl.reduced` appears once and fast playback reaches the last step; without it, `data-motion="full"` and no mention.

## Task Commits

1. **Task 1, RED:** `5e927ef` test(02-06): failing tests for motion tokens, reduced-motion rule and data-motion
2. **Task 1, GREEN:** `2ac73ca` feat(02-06): reduced motion in the elimination sub-section, motion tokens
3. **Task 2:** `fe4a57c` test(02-06): static guards for the animation layer, motion and dictionaries

## TDD Notes

- **RED (task 1):** `contrast.test.ts` (motion tokens, `[data-motion="reduced"]` rule) and `inference-section.test.ts` (`data-motion` on the sub-section) failed on their planned assertions: 3 failures, 34 passes. The contrast pair tests passed at once. They characterise tokens that already existed, so there was nothing to make fail. The RED evidence was read by hand from the vitest output, not run through `gsd_run check tdd-red-evidence`, because the plan is `type: execute`.
- **Task 2 has no failing RED by nature.** The guards run over code that is already clean, so they pass on first run (the first run failed once, on a bug in my own detector self-test, fixed before commit). To compensate, I checked them by mutation: an injected `const MUTATION = 2` in `frame.ts` was reported as `ligne 34 : nombre 2`, and an injected transition directive in `StepCaption.svelte` was reported. Both mutations were reverted with `git checkout -- <file>`, and the tree was clean afterwards. The dictionary guard is covered by its detector self-test only (no live mutation).

## Deviations from Plan

### Auto-fixed Issues

None for the plan itself. One test-only addition:

**1. [Rule 2 - Missing critical functionality] Server-render test of the motion attributes**
- **Found during:** Task 1
- **Issue:** The plan's automated verify runs `contrast` and `inference-section`, but nothing in `inference-section.test.ts` asserted `data-motion` on the sub-section, so the wiring in Inference.svelte had no unit-level guard.
- **Fix:** Added one `describe` block to `web/tests/inference-section.test.ts` (not in the plan's `files_modified`).
- **Commit:** `5e927ef`

**Total deviations:** 1 (a test-only addition). **Impact:** none on scope.

## Issues Encountered

- `web/node_modules` was absent in the worktree; installed with `npm --prefix web ci` from the approved lockfile. No package added, upgraded or removed; `audit-lockfile.mjs` reports "lockfile conforme".
- Playwright cannot run here. `npm --prefix web run e2e:list` lists 30 entries for `inference.spec.ts`, including the 3 new ones; they run in CI.

## Verification

| Check | Result |
|---|---|
| `npm --prefix web test` | 25 files, 658 tests passed |
| `npm --prefix web run check` | 0 errors, 0 warnings |
| `npm --prefix web run build` and `check:dist` | OK |
| `npm --prefix web run e2e:list` | inference.spec.ts listed |
| `node web/scripts/audit-lockfile.mjs` | OK |
| `python3 -m unittest` | 108 tests OK |
| `python3 -m scripts.export_fixtures --check` | fixtures up to date |

Acceptance criteria: all grep counts at or above their minimum (`prefersReducedMotion` 3, `data-motion="reduced"` in tokens.css 4, `--motion-flow` 1, `motionMode` in Inference.svelte 3, `reducedMotion` in the spec 1, `createSourceFile` 1, `timing.ts` 4, `animateMotion` 1, `nav.inference` 2).

## Known Stubs

None.

## Threat Flags

None. The plan adds no endpoint, no auth path and no file access.

## Pending human check

With "reduce motion" on in the system, at 390 px: the mention appears once, playback runs with no movement and every control stays usable. This stays open until CI runs the e2e specs and plan 02-18 checks the real page.

## Next Phase Readiness

The guards apply by themselves to files that plans 02-08 to 02-14 add to `web/src/ui/anim/`, to new `.svelte` files, and to new dictionary keys under the covered prefixes. `motionMode()` is ready for the figure components to use.

## Self-Check: PASSED

- Created files exist: motion.svelte.ts, contrast.test.ts, anim-static.test.ts, motion-static.test.ts
- Commits `5e927ef`, `2ac73ca`, `fe4a57c` are ancestors of HEAD
- `commits: 3` measured with `git rev-list --count 4dcaba7..HEAD` before this SUMMARY commit
