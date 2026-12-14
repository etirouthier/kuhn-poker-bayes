---
phase: 03-module-2-estimation-et-match
plan: 07
subsystem: ui
tags: [svelte, estimation, settings, seed, extraction, e2e]

requires:
  - phase: 03-module-2-estimation-et-match
    provides: "estimation store, EstimateTable, Estimation section and complete est.* catalogue (plan 03-05)"
  - phase: 03-module-2-estimation-et-match
    provides: "parseSeed, SEED_MAX, HISTORY_SIZES from the engine (plan 03-02)"
provides:
  - "web/src/ui/ProfileGrid.svelte and CursorGrid.svelte: stateless grids with props, extracted from the phase 1 selector"
  - "web/src/ui/SetupPanel.svelte: #est-reglages (J1 profile and cursors, J2 cursors, Remettre Nash, five history sizes, no-data warning)"
  - "web/src/ui/SeedField.svelte: seed field validated on change, Nouveau tirage with crypto.getRandomValues in the click handler"
  - "ProfilePicker rewritten on the two grids with identical markup and data-testid"
affects: [03-08, 03-09, 03-10, 03-11, 03-12, 03-13, 03-14]

actuals:
  tokens: 12800  # chars/4 over the realized diff (git diff -U0 f902086..a3e6d11, 51294 chars)
  tasks: 3
  commits: 3
plan_head_before: f902086da54951a0bf3636d0d7c1b1f3fcd3876a
plan_head_after: a3e6d11314485cfd2116db891712bde2f681520a

tech-stack:
  added: []
  patterns:
    - "Stateless grid components (ProfileGrid, CursorGrid) fed by props: phase 1 and module 2 render the same markup on separate state"
    - "Commit-on-change text field: local text state, parseSeed at the change event, the field shows the active seed again on refusal"
    - "Message with a placeholder split around {params} so each symbol renders with its subscript"

key-files:
  created:
    - web/src/ui/ProfileGrid.svelte
    - web/src/ui/CursorGrid.svelte
    - web/src/ui/SetupPanel.svelte
    - web/src/ui/SeedField.svelte
    - web/tests/setup-panel.test.ts
  modified:
    - web/src/ui/ProfilePicker.svelte
    - web/src/ui/Estimation.svelte
    - web/tests/estimation-store.test.ts
    - web/e2e/estimation.spec.ts

key-decisions:
  - "ProfileGrid takes an optional why prop: in the phase 1 markup the profile sentence sits inside the fieldset, so keeping it identical required the grid to render it"
  - "A refused seed puts the active seed back in the field (aria-invalid stays true with the message) instead of keeping the refused text, so the active seed is always readable"
  - "The no-data warning exposes its list as data-params (phi_V,phi_D,phi_R) and renders each symbol with <sub> by splitting the message on {params}"
  - "valueText is a local copy in SetupPanel (same rule as ProfilePicker and OutsideView); no change to the other two components"

patterns-established:
  - "Normalised SSR diff before and after an extraction (hash of the scoped class removed, whitespace between tags collapsed) proves a markup-preserving refactor"

requirements-completed: [EST-01, WEB-05]

coverage:
  - id: D1
    description: "In #est-reglages the learner picks J1's profile (six pills in the contract order, too-cautious checked, Nash tagged 'nothing to exploit'), sets the six J1 cursors 0..12 step 1 and the comparison table follows"
    requirement: EST-01
    verification:
      - kind: unit
        ref: "web/tests/setup-panel.test.ts#SetupPanel : bloc J1 (EST-01) and #Estimation : la comparaison suit un reglage de J1 (EST-01)"
        status: pass
      - kind: e2e
        ref: "web/e2e/estimation.spec.ts#toucher un curseur de J1 coche « Libre » et recalcule la vraie valeur (listed, not run: Chromium unavailable here)"
        status: unknown
    human_judgment: false
  - id: D2
    description: "J2's six cursors, Remettre Nash and 'Stratégie de Nash' text, five history sizes (1 000 checked) in #est-reglages"
    requirement: EST-01
    verification:
      - kind: unit
        ref: "web/tests/setup-panel.test.ts#SetupPanel : bloc J2, nombre de donnes, graine, avertissement (EST-01, WEB-05)"
        status: pass
      - kind: e2e
        ref: "web/e2e/estimation.spec.ts#le nombre de donnes recalcule la table ; 10 000 donnes reste sous 2 s (listed, not run)"
        status: unknown
    human_judgment: false
  - id: D3
    description: "Seed field: validated on change only; refused text keeps the previous seed with aria-invalid and est.seed.invalid; 0 and 4294967295 accepted; Nouveau tirage draws in the click handler and announces; same seed replays the same history"
    requirement: WEB-05
    verification:
      - kind: unit
        ref: "web/tests/setup-panel.test.ts#le champ de graine ... and web/tests/estimation-store.test.ts#taille et graine (WEB-05)"
        status: pass
      - kind: unit
        ref: "web/tests/purity.test.ts (no crypto in web/src/core)"
        status: pass
      - kind: e2e
        ref: "web/e2e/estimation.spec.ts (graine rejouee, graine invalide, Nouveau tirage; listed, not run)"
        status: unknown
    human_judgment: false
  - id: D4
    description: "No-data warning lists the parameters without an informative hand, no alert colour, module keeps working"
    requirement: EST-01
    verification:
      - kind: unit
        ref: "web/tests/setup-panel.test.ts#affiche l'avertissement avec phi_V, phi_D, phi_R ... and #phi_V de l'EM est « aucune donnee »"
        status: pass
    human_judgment: false
  - id: D5
    description: "Phase 1 selector keeps exactly its markup and data-testid after the extraction; no module 2 data-testid starts with profile-, cursor- or p2-"
    verification:
      - kind: unit
        ref: "web/tests/setup-panel.test.ts#ProfilePicker de la phase 1 : rendu et data-testid inchanges apres l'extraction (T-03-19)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Synchronous recompute at 10 000 deals stays under 100 ms (mean 14.1 ms over five seeds)"
    verification:
      - kind: unit
        ref: "web/tests/estimation-store.test.ts#cout du recalcul synchrone a 10 000 donnes"
        status: pass
    human_judgment: false
  - id: D7
    description: "Layout of the settings at 390 px (two cursor columns for J1 and J2, size pills, seed line usable by touch, no horizontal scroll) and at 1280 px (J1 left, J2 right)"
    verification: []
    human_judgment: true
    rationale: "Appearance and touch use cannot be asserted by a server-render test and Chromium cannot run in this container (libnspr4 missing); the e2e specs run in CI and the plan's human-check covers the layout"

duration: 11 min
completed: 2026-12-14
status: complete
---

# Phase 3 Plan 07: Experiment settings and seed field Summary

**An #est-reglages sub-section where the learner sets J1's true CPD (profile pills and twelfth cursors), J2's strategy, the number of deals and a visible, replayable seed, built on ProfileGrid and CursorGrid components extracted from the phase 1 selector without changing its markup.**

## Performance

- **Duration:** about 11 min
- **Started:** 2026-12-14T10:36Z (estimated from the first command)
- **Completed:** 2026-12-14T10:46Z
- **Tasks:** 3 of 3
- **Files:** 9 (5 created, 4 modified, plus this SUMMARY)

## Accomplishments

- `ProfileGrid` and `CursorGrid`: stateless, props-driven grids extracted from `ProfilePicker`. A normalised SSR diff of `ProfilePicker` before and after (default Nash profile and Bluffeur) is identical once the scoped-class hash is removed, so the phase 1 markup and `data-testid` are unchanged.
- `SetupPanel` (`#est-reglages`, first sub-section, first link of the internal nav): J1 block with six `est-profile-*` pills in the contract order (too-cautious checked, Nash carries the text "rien à exploiter") and six `est-j1-*` cursors; J2 block with six `est-p2-*` cursors, `est-p2-nash` and the "Stratégie de Nash" text; five `est-n-*` pills; `est-nodata-warn` fed by the engine's `noDataParams`. One column under 960 px, two columns from 960 px.
- `SeedField`: validated on `change` only, through `parseSeed`; a refused text keeps the previous seed, sets `aria-invalid="true"`, shows `est.seed.invalid` with an icon and announces it; `est-seed-new` draws with `crypto.getRandomValues` in the click handler, writes the value in the field and announces `est.seed.changed`. Nothing in `web/src/core` draws a seed (grep count 0, `purity.test.ts` green).
- Recompute cost at 10 000 deals measured by the unit test: mean 14.1 ms over five seeds (max 15.5 ms; 15.0, 14.9, 15.5, 11.4, 13.8). Well under 100 ms, so the synchronous recompute needs no `aria-busy` path.
- 10 new e2e tests (20 listed with the mobile project) for the seed replay, invalid seeds and bounds, Nouveau tirage, history size, the no-data warning with Remettre Nash, the Libre switch and the independence from the phase 1 selector.

## Task Commits

1. **Task 1 (tracer): J1 settings drive the comparison table** - `db32579` (feat). Tracer gate in `end-of-phase` mode with an automated-only verify: `npm --prefix web test` (1678 tests) and `npm --prefix web run check` re-run green before expansion. "Tracer verified end-to-end, expanding."
2. **Task 2: J2, history size, seed field and no-data warning** - `acde88b` (feat)
3. **Task 3: e2e of the settings, the seed and the warning** - `a3e6d11` (test)

**Plan metadata:** committed with this SUMMARY (docs). STATE.md and ROADMAP.md are left to the orchestrator (parallel worktree mode).

## Files Created/Modified

- `web/src/ui/ProfileGrid.svelte`, `CursorGrid.svelte` - extracted grids (props: profiles, selected, name, legend, testid, label, tag, why, onSelect / legend, cells, max, onInput, valueText)
- `web/src/ui/SetupPanel.svelte`, `SeedField.svelte` - the settings sub-section and the seed field
- `web/src/ui/ProfilePicker.svelte` - rewritten on the two grids
- `web/src/ui/Estimation.svelte` - mounts `SetupPanel`, adds the `#est-reglages` link first
- `web/tests/setup-panel.test.ts` (new), `web/tests/estimation-store.test.ts` (10 000-deal timing), `web/e2e/estimation.spec.ts` (settings and seed specs)

## Decisions Made

See `key-decisions`. The i18n catalogue was complete; `fr.ts` and `en.ts` were not touched.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `web/node_modules` absent in the worktree**
- **Found during:** start
- **Fix:** `npm --prefix web ci` from the approved lockfile; nothing added or changed.

**2. [Rule 2 - Additive] `why` prop on `ProfileGrid` and extra test ids**
- **Found during:** Task 1
- **Issue:** the plan's prop list for `ProfileGrid` has no way to render the profile sentence, but in the phase 1 markup it sits inside the fieldset (`<p class="why" aria-live="polite">`); keeping the markup identical required it.
- **Fix:** optional `why` prop, rendered after the pills when given. Extra ids `est-j1-block`, `est-j2-block`, `est-seed-error`, `est-nodata-{param}` and a `data-params` attribute on `est-nodata-warn`; all keep the `est-` prefix.
- **Files modified:** `web/src/ui/ProfileGrid.svelte`, `SetupPanel.svelte`, `SeedField.svelte`
- **Committed in:** `db32579`, `acde88b`

**3. [Plan wording vs. reality] Hidden radios**
- The plan text says the phase 1 pills use hidden radios with `inset: -2px`. The actual `ProfilePicker` pills show a visible radio inside a bordered label (the `inset: -2px` rule lives on the banner `.segment` pills). I kept the real phase 1 CSS and markup unchanged, as the plan's "reprise telle quelle" requires, and used the same pills for the size choice. No behaviour difference for e2e (`check()` works on a visible radio).

---

**Total deviations:** 3 (1 Rule 3, 1 Rule 2, 1 wording mismatch). **Impact:** none on the contract; every planned field, id and behaviour exists.

## Issues Encountered

- Playwright and Chromium cannot run in this container (libnspr4 missing). The new e2e tests were validated by `e2e:list` (294 tests in 9 files, 20 for `estimation.spec.ts`), by `svelte-check` and `tsc` (the node tsconfig has no DOM types, so cursors are read with `inputValue()` rather than `HTMLInputElement`), and by reading the real markup: the radio carries the `data-testid` (the `rien à exploiter` text is asserted on its parent label), `est-nodata-warn` carries `data-params`, and the exact cell wrapper carries `data-kind`/`data-value`.
- A refused seed does not leave the refused text in the field: the field goes back to the active seed. `est.seed.invalid` says "La valeur précédente est conservée", and this keeps the active seed readable (UI-SPEC).

## Known Stubs

None.

## Threat Flags

None. No network endpoint, auth path or file access added. T-03-17 mitigated (`parseSeed`, validation on `change`, previous seed kept, `aria-invalid`, bounds in e2e); T-03-18 mitigated (`crypto.getRandomValues` only in the `SeedField` click handler, grep on `web/src/core` returns 0, `purity.test.ts` green); T-03-19 mitigated (SSR test of the phase 1 `data-testid`, normalised markup diff, `profiles.spec.ts` untouched); T-03-SC: no package added.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

The settings are complete: later plans read `est` and `estimation()` and only add their own sub-sections after `#est-reglages`. The match module (plan 03-08) can link to `#est-reglages` for the seed recap. Pending human checks: the 390 px and 1280 px layout of `#est-reglages` (plan's `<human-check>`), and the first CI run of the new e2e specs.

## Self-Check: PASSED

- Files exist: `ProfileGrid.svelte`, `CursorGrid.svelte`, `SetupPanel.svelte`, `SeedField.svelte`, `setup-panel.test.ts`; `ProfilePicker.svelte`, `Estimation.svelte`, `estimation-store.test.ts`, `estimation.spec.ts` modified.
- Commits `db32579`, `acde88b`, `a3e6d11` are ancestors of HEAD; `git rev-list --count f902086..HEAD` = 3 before this SUMMARY commit.
- Acceptance greps: `ProfileGrid` in `ProfilePicker.svelte` = 2; `est-profile-` in `SetupPanel.svelte` = 1; `SetupPanel` in `Estimation.svelte` = 2; `getRandomValues` in `SeedField.svelte` = 2 and 0 files in `web/src/core`; `parseSeed` in `SeedField.svelte` = 3; `est-nodata-warn` in `SetupPanel.svelte` = 1 and in the e2e spec >= 1; `est-seed-new` in the e2e spec >= 1; `4294967296` in the e2e spec >= 1.
- Plan verification: `npm --prefix web test` 53 files, 1689 tests pass; `npm --prefix web run check` 0 errors, 0 warnings; `build` and `check:dist` OK; `e2e:list` lists the new `estimation.spec.ts` tests.
