---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 08
subsystem: ui
tags: [svelte, typescript, profiles, sliders, i18n, rational, playwright]

requires:
  - phase: 01-socle-v-rifi-et-calculateur-de-j2
    provides: presets.ts, scenario store (profile, cursors, selectProfile, setAlpha, setCursor, currentP1), EvTable, BayesTable, Frac (plans 01-07, 01-18)
provides:
  - ProfilePicker.svelte (six profile pills, alpha slider for Nash only, six 1/12 sliders, per-profile hidden-card probability)
  - Calculator.svelte driven by currentP1() instead of nashP1(alpha)
  - profile.* and cursor.* i18n keys fr/en (app.hidden.sentence and alpha.label removed)
  - profiles.spec.ts and an extended i18n.spec.ts (full-state preservation on FR/EN toggle)
affects: [01-10, 01-11, module 2 estimation profiles]

actuals:
  tokens: 14000
  tasks: 2
  commits: 3
plan_head_before: c142519895fd3f78c76a101a3cf0db0b68ca7c1e
plan_head_after: bbbcea47fd6553bc9f00df74830979e4b1b5817c

tech-stack:
  added: []
  patterns:
    - "Range inputs are one-way bound (value + oninput) to validated store setters; no bind:value on cursors"
    - "Slider aria-valuetext follows the same fraction/decimal rule as Frac (display mode and language)"
    - "e2e expected values read from the Python-exported fixtures and converted to k/12; nothing copied by hand"

key-files:
  created:
    - web/src/ui/ProfilePicker.svelte
    - web/e2e/profiles.spec.ts
  modified:
    - web/src/ui/Calculator.svelte
    - web/src/App.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/e2e/i18n.spec.ts

key-decisions:
  - "data-testid=hidden-probability stays on the <strong> wrapping only the Frac (not on the whole sentence), so smoke.spec.ts and the existing i18n test, which read its data-value and its text (0,5), stay valid"
  - "Cursor cells are ordered V bet, V call, D bet, D call, R bet, R call in a 2-column grid, giving theta on the left and phi on the right, one card per row"

patterns-established:
  - "Profile pills: native radios inside 44 px labels, focus ring via :has(input:focus-visible)"

requirements-completed: [INF-01, WEB-02]

duration: 25min
completed: 2026-12-07
status: complete
---

# Phase 1 Plan 08: Profile picker and sliders Summary

**J1's CPD is now set on screen by six named profiles or six exact 1/12 sliders, and the whole calculator (Bayes table, expected gains, best action, hidden-card probability) follows it in rationals end to end.**

## Performance

- **Duration:** about 25 min
- **Completed:** 2026-12-07
- **Tasks:** 2
- **Files modified:** 7 (2 created)

## Accomplishments

- `ProfilePicker.svelte`: Nash/Bluffeur/Passif/Trop prudent/Collant/Libre pills (2 columns under 640 px, 3 above), a one-sentence qualitative justification per profile, the alpha slider rendered only for Nash, six sliders (min 0, max 12, step 1) with localized theta/phi labels (theta_V in French, theta_J in English), Frac values and `aria-valuetext`.
- The hidden-card probability line is computed by the engine for the active profile (`hiddenProbability(kuhnNetwork(RationalField, currentP1(), NASH_P2))`) and names that profile; no percentage is hard-coded.
- `Calculator.svelte` builds `net` from `currentP1()`; the picker sits in `.calc-inputs` after `PokerTable`. The tracer block (alpha slider and hidden sentence) is gone from `App.svelte`.
- e2e: `profiles.spec.ts` (four caricature profiles vs fixtures, alpha only for Nash, collant (V, check) posterior and EVs, slider touch switches to Libre, Nash to Libre moves nothing) and a new `i18n.spec.ts` test snapshotting cards, action, profile, display mode, alpha, six sliders, Bayes and EV data-values across FR/EN/FR toggles, including a free setting.

## Task Commits

1. **Task 1: profile picker and sliders, calculator wired to currentP1** - `cb87777` (feat)
2. **Task 2: e2e of profiles and full-state preservation on language toggle** - `bbbcea4` (test)

## Verification

- `npm --prefix web run check`: 0 errors, 0 warnings.
- `npm --prefix web test`: 13 files, 275 tests pass.
- `npm --prefix web run build` and `npm --prefix web run check:dist`: OK.
- `npm --prefix web run e2e:list`: `profiles.spec.ts` and the new `i18n.spec.ts` test listed for `desktop` and `mobile` (82 tests total).
- e2e specs were not executed: Playwright browsers cannot run in this container; they run in CI.

## Deviations from Plan

None - plan executed as written. One interpretation note: the plan describes the hidden-probability row as "text followed by a Frac" carrying `data-value`; the test id was kept on the element wrapping the Frac only (see key-decisions) so the existing smoke and i18n e2e tests remain valid.

## Known Stubs

None.

## Deferred / Human verification

The plan's human check (390 px layout, finger ergonomics of sliders, clarity of justifications) is not done: Chromium does not start here. To do: `npm --prefix web run preview`, open `http://localhost:4173/kuhn-poker-bayes/#calculateur`.

## Threat Flags

None. No new network surface; slider input goes through `setCursor`/`setAlpha`, which reject off-grid values (T-01-33).

## Self-Check: PASSED

- web/src/ui/ProfilePicker.svelte, web/e2e/profiles.spec.ts: found.
- Commits cb87777 and bbbcea4: found in history.
