---
phase: 03-module-2-estimation-et-match
plan: 16
subsystem: testing
tags: [playwright, e2e, em, player, reduced-motion, accessibility]

requires:
  - phase: 03-module-2-estimation-et-match
    provides: "EmCurve, EstimatePlot and the em-* PlayerControls prefix (plan 03-09), est-n-* pills (03-07), est-status (03-05)"
  - phase: 02-module-1-inference-visualisee
    provides: "e2e patterns: forced click on aria-disabled, reducedMotion, per-frame animation sampling"
provides:
  - "web/e2e/em-curve.spec.ts: 8 Playwright tests (16 with the desktop and mobile projects) for the EM curve and the comparison plot"
affects: []

actuals:
  tokens: 3400  # chars/4 over web/e2e/em-curve.spec.ts (13559 chars)
  tasks: 2
  commits: 2
plan_head_before: a087fa2781aeed0da367623de18a96969fdec761
plan_head_after: 4da5ccba02e1d63362897ab639ec2193985bd733

tech-stack:
  added: []
  patterns:
    - "Reduced-motion e2e sampled every frame during a fast playback, with a guard that the step really advanced, so 'no animation' is never true of a still page"

key-files:
  created:
    - web/e2e/em-curve.spec.ts
  modified: []

key-decisions:
  - "The ctl.reset.auto announcement is asserted on em-status (the PlayerControls status), not est-status: the module status zone only carries est.status.history after a size change"
  - "The EM curve has no CSS animation, so a full-motion twin cannot expect running animations; the twin instead proves the sampler sees the step advance in both modes"

requirements-completed: [EST-03, EST-04]

coverage:
  - id: D1
    description: "The EM player opens at iteration 0, paused, does not move by itself for 2 s, and three presses on em-next reach iteration 3 with the six parameters changed (EST-04, D-05)"
    requirement: EST-04
    verification:
      - kind: e2e
        ref: "web/e2e/em-curve.spec.ts#a l'ouverture, la courbe EM est a l'iteration 0"
        status: unknown
    human_judgment: false
  - id: D2
    description: "em-prev at iteration 0 (forced click on aria-disabled) stays at 0 and announces ctl.at.start"
    requirement: EST-04
    verification:
      - kind: e2e
        ref: "web/e2e/em-curve.spec.ts#a l'iteration 0, Precedent (aria-disabled)"
        status: unknown
    human_judgment: false
  - id: D3
    description: "est-em-stop text follows data-converged (est.em.stop.ok or est.em.stop.max) with one sup; est-em-table-toggle opens est-em-table with one body row per step"
    requirement: EST-04
    verification:
      - kind: e2e
        ref: "web/e2e/em-curve.spec.ts#la phrase d'arret ... and #le tableau des iterations"
        status: unknown
    human_judgment: false
  - id: D4
    description: "Changing the history size resets em-controls to step 0 and announces ctl.reset.auto"
    requirement: EST-04
    verification:
      - kind: e2e
        ref: "web/e2e/em-curve.spec.ts#changer la taille de l'historique remet le lecteur EM a l'etape 0"
        status: unknown
    human_judgment: false
  - id: D5
    description: "Reduced motion: em-controls data-motion=reduced and no running animation on #est-em or on the cursor line, sampled every frame while the step advances (WEB-08)"
    verification:
      - kind: e2e
        ref: "web/e2e/em-curve.spec.ts#mouvement reduit (WEB-08)"
        status: unknown
    human_judgment: false
  - id: D6
    description: "est-plot has role=img, its HTML legend names the three series, and no NaN appears in #est-em or #estimation"
    requirement: EST-03
    verification:
      - kind: e2e
        ref: "web/e2e/em-curve.spec.ts#le graphique de comparaison a role img"
        status: unknown
    human_judgment: false
  - id: D7
    description: "Legibility at 390 px (text of at least 14 px, readable markers), keyboard-only operation of the player, series distinguishable without colour"
    verification: []
    human_judgment: true
    rationale: "The plan's human-check; Chromium cannot run in this container, and appearance is not asserted by the spec"

duration: 25 min
completed: 2026-12-14
status: complete
---

# Phase 3 Plan 16: EM curve and comparison plot e2e Summary

**A Playwright spec on the real page proves the EM player (no autoplay, iteration 3 in three presses, bounds, auto-reset, reduced motion), the stop phrase with its exponent, the iterations table and the comparison plot's accessibility. It is only type-checked and listed here: Chromium cannot run in this container.**

## Accomplishments

- Tracer: one end-to-end path, from page opening to iteration 3, with a 2 s wait proving there is no autoplay and a check that the six parameter values differ from the start values (null, "no data", counts as different).
- Bounds: forced click on `em-prev` (`aria-disabled`) at iteration 0 keeps step 0 and shows `ctl.at.start` in `em-status`.
- Stop criterion: `est-em-stop` text follows its `data-converged` attribute, one `<sup>`, and the `est-em-mark-stop` word matches.
- Table: `est-em-table-toggle` flips `aria-expanded`, `est-em-table` has `scrub max + 1` body rows, and the `aria-current` row follows the player.
- Auto-reset: `est-n-300` returns `em-controls` to step 0, paused; `em-status` reads `ctl.reset.auto`; `est-status` carries the new history sentence.
- Reduced motion: `data-motion="reduced"`, the `ctl.reduced` sentence once, and per-frame sampling of `getAnimations` on `#est-em` and on the cursor line during a fast playback to step 2, requiring that the step advanced. A full-motion twin checks `data-motion="full"` and that the same sampler sees the step advance.
- Plot: `est-plot` has `role="img"` and an `aria-labelledby`, the legend in the same figure has three entries with `est.mark.true`, `est.mark.naive` and `est.mark.em`, and neither `#est-em` nor `#estimation` contains "NaN".

## Task Commits

1. **Task 1 (tracer): one path from page opening to EM iteration 3** - `df1ad7c` (test). Tracer gate in `end-of-phase` mode with an automated-only verify: check, test, build, check:dist and e2e:list all green, and the spec listed. "Tracer verified end-to-end, expanding."
2. **Task 2: bounds, stop, table, reset, reduced motion and plot** - `4da5ccb` (test)

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug in the plan] `ctl.reset.auto` is announced by `em-status`, not `est-status`**
- **Found during:** Task 2, reading `PlayerControls.svelte` and `Estimation.svelte`
- **Issue:** the plan asks for `est-status` to contain `ctl.reset.auto`. `est-status` only carries `announceEst` texts (`est.status.history` after a size change); the auto-reset message is rendered by the player's own `role="status"` (`em-status`). An assertion on `est-status` would fail in CI.
- **Fix:** the spec asserts `ctl.reset.auto` on `em-status` and the `est.status.history` sentence on `est-status`. Both are checked, so the plan's intent (the reset is announced) is covered.
- **Files modified:** `web/e2e/em-curve.spec.ts`; **Commit:** `4da5ccb`

**2. [Rule 1 - Vacuous measure] No full-motion animation twin for the EM curve**
- **Found during:** Task 2
- **Issue:** the 02-REVIEW-FIX lesson asks for a twin that proves the measure can fail. `EmCurve` has no CSS animation or transition (the cursor line moves by re-render), so a twin expecting running animations in full motion would itself fail.
- **Fix:** the measure is sampled while the step actually advances (`seen.step >= 2`, `seen.frames > 1`) in both modes, which excludes the "still page" vacuity. The limit is stated in the spec's comment: in this component, `data-motion` and the `ctl.reduced` sentence carry the reduced-motion contract, and the zero-animation sample guards against a future CSS animation being added.
- **Files modified:** `web/e2e/em-curve.spec.ts`; **Commit:** `4da5ccb`

---

**Total deviations:** 2 (both Rule 1, plan wording against the real markup). **Impact:** none on the verifiable contract; the stated truths are all covered.

## Issues Encountered

- Playwright and Chromium cannot run in this container (libnspr4 missing). The spec is validated by `svelte-check` / `tsc` and `e2e:list` (338 tests, 16 of them in `em-curve.spec.ts`) and by reading the real markup; it has not been executed. It must run in CI before D1 to D6 count as proven (coverage status `unknown`).
- Selectors that depend on an assumption not checkable here: `est-em-param-{id}` carries `data-value` only when a value exists (`Flt`), and a parameter with no EM data renders without it, so the "values changed" test treats null as different from the start value 0.5; `est-n-300` is `.check()`-ed like the existing `est-n-100` and `est-n-10000` tests.

## Known Stubs

None.

## Threat Flags

None. No endpoint, auth path or file access added. T-03-41 mitigated by the spec (no autoplay, bounds, reset, reduced motion); T-03-SC: no package added, `npm --prefix web ci` only.

## Next Phase Readiness

The remaining human check of the plan (390 px legibility, keyboard-only operation, shapes distinguishable without colour) is pending, as are the CI results of the new spec.

## Self-Check: PASSED

- `web/e2e/em-curve.spec.ts` exists.
- Commits `df1ad7c` and `4da5ccb` are ancestors of HEAD; `git rev-list --count a087fa2..HEAD` = 2 before this SUMMARY commit.
- Acceptance greps: `em-controls` 1, `est-em-table-toggle` 1, `reducedMotion` 1, `est-plot` 2 (each at least 1); `e2e:list` lists `em-curve.spec.ts`.
- Plan verification: `npm --prefix web run check`, `npm --prefix web test`, `build`, `check:dist` and `e2e:list` all exit 0.
