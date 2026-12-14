---
phase: 03-module-2-estimation-et-match
plan: 15
subsystem: ui
tags: [svelte, vitest, float-rendering, i18n, exact-vs-float]

requires:
  - phase: 01-moteur-et-references
    provides: "null for 'no data' (D-15), Frac component and format.ts patterns"
provides:
  - "formatFloat and formatSci in web/src/ui/format.ts"
  - "Flt component: the only renderer of a float (plain, loglik, sci, none)"
  - "FltInterval component: '≈ [a ; b]' with data-lo and data-hi"
  - "i18n key est.nodata (fr and en)"
  - "Static guard: no .svelte outside Flt, FltInterval, Frac formats a number"
affects: [03-05, 03-06, 03-07, 03-08, 03-09, 03-10, 03-11, 03-12, 03-13, 03-14]

actuals:
  tokens: 9000
  tasks: 2
  commits: 3
plan_head_before: 113e133a543c6617c23a2d9c19655b8ce8b5766c
plan_head_after: ff9db70cb4972f43a8636402e31ff1f289c99db5

tech-stack:
  added: []
  patterns:
    - "Float rendering: '≈' prefix, italic, data-kind float or none, never follows the fraction/decimal toggle"
    - "Absent value is null, rendered as dashed-circle icon + est.nodata, never a number"
    - "Static guard over web/src/ui with a recursive readdirSync, proved alive by a self-check"

key-files:
  created:
    - web/src/ui/Flt.svelte
    - web/src/ui/FltInterval.svelte
    - web/tests/flt.test.ts
  modified:
    - web/src/ui/format.ts
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/tests/format.test.ts

key-decisions:
  - "FltInterval puts U+00A0 before the semicolon in French only; English writes '[a; b]'"
  - "Spoken text of a scientific float is 'about 3.25 × 10^−8' (no new i18n key; the plan adds only est.nodata)"
  - "Flt sup is styled with .flt :global(sup) so the markup stays a bare <sup>−8</sup>"

patterns-established:
  - "Exact vs float: Frac for exact, Flt/FltInterval for floats, enforced by flt.test.ts static guard"
  - "Signed floats: aria-label follows Frac order (approx on the absolute value, then sign wording)"

requirements-completed: [EST-03, EST-08]

coverage:
  - id: D1
    description: "Every float renders through Flt: '≈' prefix, italic, data-kind float, data-value, 'environ' aria-label, 3 decimals in the language separator, independent of the fraction/decimal toggle"
    requirement: EST-03
    verification:
      - kind: unit
        ref: "web/tests/flt.test.ts#Flt (EST-03, exact contre flottant)"
        status: pass
    human_judgment: false
  - id: D2
    description: "null renders as dashed-circle icon + 'aucune donnée' (data-kind none), NaN and Infinity throw RangeError, no render contains NaN"
    requirement: EST-03
    verification:
      - kind: unit
        ref: "web/tests/flt.test.ts#null : tiret cercle et « aucune donnée »"
        status: pass
      - kind: unit
        ref: "web/tests/flt.test.ts#NaN et ±Infinity levent une erreur"
        status: pass
    human_judgment: false
  - id: D3
    description: "formatFloat (toFixed, U+2212, no sign on a rounded zero, '+' only if signed and positive) and formatSci (trailing zeros removed, exponent U+2212)"
    requirement: EST-03
    verification:
      - kind: unit
        ref: "web/tests/format.test.ts#formatFloat"
        status: pass
      - kind: unit
        ref: "web/tests/format.test.ts#formatSci"
        status: pass
    human_judgment: false
  - id: D4
    description: "FltInterval renders a single '≈' before '[a ; b]' with data-lo, data-hi, and throws on a non-finite bound (EST-08)"
    requirement: EST-08
    verification:
      - kind: unit
        ref: "web/tests/flt.test.ts#FltInterval (EST-08)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Static guard: no .svelte under web/src/ui outside Flt, FltInterval and Frac formats a number directly"
    verification:
      - kind: unit
        ref: "web/tests/flt.test.ts#garde statique : un seul rendu de flottant"
        status: pass
    human_judgment: false
  - id: D6
    description: "Visual look of the dashed-circle icon and the italic float next to a Frac (no screen mounts Flt yet; plan 03-05 does)"
    verification: []
    human_judgment: true
    rationale: "Appearance in context cannot be asserted by a server-render test; it is reviewed with the first screen that mounts Flt"

duration: 12min
completed: 2026-12-14
status: complete
---

# Phase 3 Plan 15: Rendu des flottants (Flt, FltInterval) Summary

**Flt and FltInterval render every module-2 float as an italic "≈ x", absent data as "aucune donnée" with a dashed-circle icon, and a static test keeps Frac the only exact renderer.**

## Performance

- **Duration:** 12 min
- **Started:** 2026-12-11T16:44:39Z
- **Completed:** 2026-12-14
- **Tasks:** 2
- **Files modified:** 7 (3 created, 4 modified)

## Accomplishments

- `formatFloat` and `formatSci` in `web/src/ui/format.ts`, both raising `RangeError` on a non-finite value.
- `Flt` (plain, loglik, sci, and the `null` "no data" state) and `FltInterval`, with `data-kind`, `data-value`, `data-lo`, `data-hi` and an "environ" `aria-label`.
- `est.nodata` added in French and English.
- A static guard in `web/tests/flt.test.ts` proving that no other `.svelte` under `web/src/ui` formats a number, with a self-check that the scanner sees `Flt.svelte` and descends into sub-folders.

## Task Commits

1. **Task 1 (tracer): formatFloat to Flt, absent value included** - `e04d129` (feat). Tracer verify re-run end to end (flt, format, i18n tests and `svelte-check`) before expansion: passed, expansion continued.
2. **Task 2 (TDD): formatSci, Flt sci, FltInterval, static guard**
   - RED - `ee2b58a` (test)
   - GREEN - `ff9db70` (feat)
   - REFACTOR: none needed.

**Plan metadata:** committed with this SUMMARY (docs).

## TDD Notes (Task 2)

- **RED:** 8 tests failed on the intended behaviour. `formatSci` (4): export absent. `Flt kind="sci"` (1): rendered a plain "≈ 0,000" instead of "≈ 3,25 × 10 −8", an assertion failure. `FltInterval` (3): component absent, loaded by a lazy `import()` inside the tests so only those tests fail, not the whole file. The static guard and `loglik` tests already passed at RED, as the plan anticipates (nothing violates the guard at creation).
- **Semantic assessment:** the failures are the planned ones (missing function, missing component, missing prop handling), not syntax, fixture or unrelated faults. The plan runs with `type: execute` and `workflow.tdd_mode` unset, so the `tdd-red-evidence` classifier was not run.
- **GREEN:** full suite 1347 tests pass, `svelte-check` 0 errors. The lazy import was replaced by a static import in the GREEN commit.

## Files Created/Modified

- `web/src/ui/format.ts` - `formatFloat`, `formatSci`
- `web/src/ui/Flt.svelte` - single renderer of a float and of "no data"
- `web/src/ui/FltInterval.svelte` - "≈ [a ; b]" renderer
- `web/src/i18n/fr.ts`, `web/src/i18n/en.ts` - `est.nodata`
- `web/tests/flt.test.ts` - server render tests and static guard
- `web/tests/format.test.ts` - `formatFloat` and `formatSci` tests

## Decisions Made

- French writes a no-break space before the semicolon of an interval, English does not (`[0.100; 0.300]`). The plan only specified the French rule.
- The spoken text of a scientific float reads "environ 3,25 × 10^−8": the plan adds no key beyond `est.nodata`, so no dedicated "puissance" wording exists.
- `.flt :global(sup)` styles the exponent so the markup is a bare `<sup>−8</sup>`, as the plan states, rather than a Svelte-scoped `<sup class="svelte-…">`.

## Deviations from Plan

None - plan executed exactly as written. Small precisions within the plan's scope: the `formatFloat` tests were committed with Task 1 (they cover the Task 1 function), and the "sub-folders" check of the guard uses a temporary directory tree because `web/src/ui` has no `.svelte` sub-folder yet (`charts/` arrives with plan 03-09).

## Issues Encountered

None.

## Known Stubs

None. `Flt` and `FltInterval` are not mounted in any screen yet; plan 03-05 mounts them, as stated in the objective.

## Threat Flags

None. No network, auth or file-access surface added. T-03-40 mitigated (single float renderer, static guard, NaN and Infinity throw). T-03-SC: no package added, `npm --prefix web ci` only.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plans 03-05 to 03-14 can import `Flt`, `FltInterval`, `formatFloat`, `formatSci` and use the `est.nodata` key; the contract (props and signatures) matches the plan's `<interfaces>` block.
- Note for merges: other plans of the wave also add keys to `web/src/i18n/fr.ts` and `en.ts`; `est.nodata` sits right after `frac.approx`.

## Self-Check: PASSED

- Files exist: `web/src/ui/Flt.svelte`, `web/src/ui/FltInterval.svelte`, `web/tests/flt.test.ts` (found).
- Commits `e04d129`, `ee2b58a`, `ff9db70` are ancestors of HEAD.
- Acceptance greps: `export function formatFloat` 1, `data-kind` in Flt 4, `'est.nodata'` in fr.ts 1, `export function formatSci` 1, `data-lo` in FltInterval 1, `readdirSync` in flt.test.ts 2.
- `npm --prefix web test`: 40 files, 1347 tests pass. `npm --prefix web run check`: 0 errors, 0 warnings.

---
*Phase: 03-module-2-estimation-et-match*
*Completed: 2026-12-14*
