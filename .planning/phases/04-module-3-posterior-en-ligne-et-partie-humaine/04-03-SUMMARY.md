---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
plan: 03
subsystem: ui
tags: [svelte, i18n, posterior, method-badge, static-guard]

requires:
  - phase: 04-module-3-posterior-en-ligne-et-partie-humaine
    provides: "04-02: core/posterior/constants.ts (Method, DIGITS_EXACT, DIGITS_APPROX, CREDIBLE_LEVEL)"
provides:
  - "MethodBadge, PosteriorNumber, PosteriorInterval, TruthNumber: the only renderers of a module 3 number"
  - "formatLevel and messageParts in web/src/ui/format.ts"
  - "complete bilingual live.* catalogue (148 keys) plus nav.live and nav.liveplay"
  - "unmarkedFloats(html) test helper and the static guard for posterior floats"
affects: [04-08, 04-09, 04-10, 04-11, 04-12, 04-13, 04-14, 04-15]

actuals:
  tokens: 28000
  tasks: 3
  commits: 5
plan_head_before: 31c0542fd684d6458ab02f792153e2b17b532650
plan_head_after: b1cc123169dc515df99d57d8ca93e0e2722ba770

tech-stack:
  added: []
  patterns:
    - "A posterior number is an envelope data-source=posterior + data-method around Flt/FltInterval + compact MethodBadge; the method is a prop from the engine"
    - "null renders Flt's own 'no data' state with no envelope, no data-method and no badge"
    - "Hidden span carriers (testidLo / testidHi) give tests a data-value without a second visible number"
    - "Static guard by source scan, with a negative test on throwaway components in mkdtempSync"

key-files:
  created:
    - web/src/ui/MethodBadge.svelte
    - web/src/ui/PosteriorNumber.svelte
    - web/src/ui/PosteriorInterval.svelte
    - web/src/ui/TruthNumber.svelte
    - web/tests/live-marks.ts
    - web/tests/posterior-number.test.ts
  modified:
    - web/src/ui/format.ts
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/tests/format.test.ts
    - web/tests/i18n.test.ts

key-decisions:
  - "Compact badge carries data-compact=\"true\" and no data-testid: lv-method-badge stays unique to the full badge, so a page with many numbers has no duplicated test id"
  - "gibbs border is CSS dashed and sampled is CSS double 3 px (an exact '6 4' dash pattern needs an SVG outline that would distort a pill; the icon and the word carry the meaning)"
  - "catalogue generated from 04-UI-SPEC lines 194-385 by a script (straight apostrophes to U+2019, U+00A0 before : ; ? ! and inside guillemets in French), then spliced into fr.ts and en.ts"
  - "gameDigits learns two exceptions (step number, 'sur 100' / 'in 100') as the plan prescribes, each with its reason in the comment and a negative self-test"

patterns-established:
  - "Tests of a section call unmarkedFloats(render(Section).body) and expect []"
  - "A component that imports core/posterior or state/live* must not render <Flt or <FltInterval itself"

requirements-completed: [LIVE-04, LIVE-06]

coverage:
  - id: D1
    description: "Every posterior number and interval is rendered with its method mark (data-source=posterior, data-method, compact badge), decimals per D-23, null as 'no data' without a mark"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/posterior-number.test.ts#PosteriorNumber (D-10, D-23)"
        status: pass
      - kind: unit
        ref: "web/tests/posterior-number.test.ts#PosteriorInterval (D-10, D-23)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A drawn true value renders under its own badge (data-source=truth), never as a posterior number"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/posterior-number.test.ts#TruthNumber (D-03, D-22)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Static guard: only PosteriorNumber, PosteriorInterval and TruthNumber render a posterior float; no {@html of a catalogue text; unmarkedFloats helper for section tests"
    requirement: LIVE-04
    verification:
      - kind: unit
        ref: "web/tests/posterior-number.test.ts#garde statique"
        status: pass
      - kind: unit
        ref: "web/tests/posterior-number.test.ts#unmarkedFloats (T-04-05)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Complete bilingual live.* catalogue with identical parameters, D-20 to D-22 texts, no advice term and no 'indifferent', no hard-coded game number"
    requirement: LIVE-06
    verification:
      - kind: unit
        ref: "web/tests/i18n.test.ts#catalogue du module 3 (04-UI-SPEC)"
        status: pass
      - kind: unit
        ref: "web/tests/i18n.test.ts#dictionnaires : aucun nombre du jeu dans les textes du module (Pitfall 14)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Visual quality of the method badges (dashed and double borders, icons at 16 px) in a real page"
    verification: []
    human_judgment: true
    rationale: "No page uses the badge yet (sections arrive in plans 04-08 to 04-15); only server-rendered markup is asserted here, the look is checked in those plans' e2e and the phase UAT"

duration: 30min
completed: 2026-12-16
status: complete
---

# Phase 4 Plan 03: Posterior number rendering and module 3 catalogue Summary

**Four Svelte components make a posterior number impossible to show without its method (exact, Gibbs, by sampling), backed by a 148-key bilingual live.* catalogue and static guards against advice wording and unmarked floats.**

## Performance

- **Duration:** about 30 min
- **Completed:** 2026-12-16
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files modified:** 11 (6 created, 5 modified)

## Accomplishments

- `PosteriorNumber` and `PosteriorInterval` wrap `Flt` / `FltInterval` in `data-source="posterior"` with a mandatory `data-method` and a compact `MethodBadge` (icon 16 px + visually-hidden word). Decimals follow D-23: 3 for `exact`, 2 for `gibbs` and `sampled`, overridable by `digits`. `null` gives `data-kind="none"` and `est.nodata`, no method, no badge.
- `PosteriorInterval` can add two empty hidden spans (`testidLo`, `testidHi`) carrying `data-value`, `data-method` and `data-kind="float"`, so tests read a bound without a duplicated visible number.
- `TruthNumber` renders the drawn value (`data-source="truth"`, 3 decimals, `live.truth.kind` text badge), never through `PosteriorNumber` or `Frac`.
- `formatLevel(0.95, lang)` ("95 %" with U+00A0 in French, "95%" in English) and `messageParts(text, slots)` for putting a component inside a translated sentence.
- Catalogue: all `live.*` keys of 04-UI-SPEC lines 194-385, `nav.live`, `nav.liveplay`, plus `live.learn.counts` (D-21) and `live.ev.const` (D-20); `live.reveal.expect.spec` says coverage holds on average over the P1s drawn from the generating law, not for each P1 (D-22).
- Guards: forbidden advice terms and "indifférent" on every `live.*` text (FR and EN), the game-digit guard extended to `live.*`, `nav.live`, `nav.liveplay`, and a static scan of `web/src/ui/` (with negative tests on temp components) that refuses `<Flt` / `<FltInterval` in any component importing `core/posterior` or `state/live*` except the three marked ones, and any `{@html` of a catalogue text.
- `web/tests/live-marks.ts`: `unmarkedFloats(html)` walks open and close tags with a stack and lists every `data-kind="float"` element with no posterior-with-method or truth mark on itself or an ancestor.

## Task Commits

1. **Task 1 (tracer): rendering with method mark, formatLevel, messageParts, unmarkedFloats** - `868f1c9` (feat)
2. **Task 2: bilingual catalogue and copy guards** - RED `ffec031` (test), GREEN `62d2e75` (feat)
3. **Task 3: static guard** - RED `a29da6e` (test), GREEN `b1cc123` (feat)

**Plan metadata:** committed with this SUMMARY (docs).

## TDD notes

- Task 2 RED: five new catalogue tests failed on the planned assertions (missing keys, nav texts, D-20/D-21 texts, D-22 phrase); the guard tests (forbidden terms, U+00A0) passed already because no `live.*` text existed yet. GREEN: all 47 tests of `i18n` and `posterior-number` pass.
- Task 3 RED: the guards were stubs returning `[]`, so the two negative tests (fake components, fake `{@html`) failed on the expected lists; the scan of the real tree passed trivially. GREEN: real guards, 39 tests of `posterior-number` and `flt` pass.
- The plan is `type: execute`, not `type: tdd`, so `check tdd-red-evidence` was not run; the RED state is recorded here and in the commit history.

## Decisions Made

- Compact badge has no `data-testid` (only the full badge is `lv-method-badge`); it exposes `data-method` and `data-compact="true"`.
- Borders: `solid` (exact), `dashed` (Gibbs), `double` 3 px (sampled), all `--text`; the exact "6 4" dash of the UI-SPEC is approximated by the CSS `dashed` style because an SVG outline on a variable-width pill would distort its radius.
- The catalogue was produced from the UI-SPEC tables by a script run once (scratchpad, not committed), which also applied the French typography; the 148 keys are listed by hand in `i18n.test.ts` so a later removal is caught.

## Deviations from Plan

None - plan executed exactly as written. The plan's "146 keys plus c1.shown and c1.hidden" is 146 `live.*` keys of the catalogue tables including those two; with `live.learn.counts` and `live.ev.const` the dictionaries hold 148 `live.*` keys and the test lists 150 keys with the two `nav.*` links.

**Total deviations:** 0.

## Issues Encountered

- First draft of one `PosteriorInterval` test asserted `not.toContain('hidden')`, which also matches `aria-hidden`; the assertion was narrowed to `<span hidden` before the first commit.
- The first catalogue splice put a blank line between every entry; the files were restored (`git checkout` of those two files) and the script fixed before the GREEN commit.

## Known Stubs

None.

## Threat Flags

None. No new endpoint, auth path or file access; the new components only render engine values passed as props.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plans 04-08 to 04-15 can render every number through the four components, use `messageParts` to embed them in sentences, assert `unmarkedFloats(html)` equals `[]` in their section tests, and rely on the catalogue without touching the dictionaries. Open point for them: the badge look (dashed and double borders) is only asserted on markup here; check it in a real page.

Verification run at HEAD `b1cc123`: `npm --prefix web test` (67 files, 1996 tests pass), `npm --prefix web run check` (0 errors, 0 warnings), `npm --prefix web run build` (ok). All acceptance criteria of the three tasks pass.

## Self-Check: PASSED

- Files exist: MethodBadge, PosteriorNumber, PosteriorInterval, TruthNumber, live-marks.ts, posterior-number.test.ts (verified below with `[ -f ]`).
- Commits `868f1c9`, `ffec031`, `62d2e75`, `a29da6e`, `b1cc123` are ancestors of HEAD.

---
*Phase: 04-module-3-posterior-en-ligne-et-partie-humaine*
*Completed: 2026-12-16*
