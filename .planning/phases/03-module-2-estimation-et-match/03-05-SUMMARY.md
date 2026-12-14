---
phase: 03-module-2-estimation-et-match
plan: 05
subsystem: ui
tags: [svelte, estimation, em, store, i18n, exact-vs-float, e2e]

requires:
  - phase: 03-module-2-estimation-et-match
    provides: "engine of plan 03-02 (simulateHistory, naive, informativeCounts, em, streamRng, DEFAULT_SEED, SEED_MAX)"
  - phase: 03-module-2-estimation-et-match
    provides: "Flt, FltInterval, formatFloat, est.nodata and the static float guard (plan 03-15)"
provides:
  - "web/src/state/estimation.svelte.ts: own state of module 2 (est), validated setters, memoised estimation(), estSituationKey, estStatus and announceEst"
  - "web/src/ui/EstimateTable.svelte: true value (Frac) / naive (Flt) / EM (Flt) / informative hands / EM total weight, six rows, no-data shown as such"
  - "web/src/ui/Estimation.svelte: section #estimation after #inference with internal nav and the single status zone"
  - "nav.estimation link in the global navigation"
  - "Complete bilingual catalogue of module 2 (225 est.* and mt.* keys, nav.estimation, nav.match, addendum keys)"
  - "i18n guard extended to est. and mt. keys (no game number in a text)"
affects: [03-06, 03-07, 03-08, 03-09, 03-10, 03-11, 03-12, 03-13, 03-14]

actuals:
  tokens: 21100  # chars/4 over the realized diff (git diff -U0 39bea23..4b57223, 84573 chars)
  tasks: 3
  commits: 3
plan_head_before: 39bea235196f780ad5292a553b460a3f507ece27
plan_head_after: 4b57223aa11854138be4734c18defdc3991f68a5

tech-stack:
  added: []
  patterns:
    - "Module store with its own $state, validated setters (assertGridValue, HISTORY_SIZES, SEED_MAX) and a result memoised by a JSON situation key in a plain module variable (never a deep $state)"
    - "Exact cell = Frac inside a wrapper span carrying data-kind=exact and data-value; float cell = Flt with its own testid; no-data = Flt null"
    - "Tracer first, then the full catalogue in one pass, so later plans never touch the dictionaries"

key-files:
  created:
    - web/src/state/estimation.svelte.ts
    - web/src/ui/EstimateTable.svelte
    - web/src/ui/Estimation.svelte
    - web/tests/estimation-section.test.ts
    - web/tests/estimation-store.test.ts
    - web/e2e/estimation.spec.ts
  modified:
    - web/src/App.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/tests/i18n.test.ts

key-decisions:
  - "The store keeps the true CPD of P1 as integer twelfths; the table renders Frac(Rational.of(k, 12)) from toP1Cpd, never a float"
  - "estimation() caches the last result in a plain module variable keyed by JSON of (j1, p2, size, seed): reactivity comes from reading est in the key, and the 10 000-hand array never becomes a proxy"
  - "When em.status is not ok, the EM and weight cells show an em dash (data-kind=failed) and the table shows ImpossibleBlock (impossible) or a role=alert block (bug); a null is never invented for a failed run"
  - "The note est.nodata.long appears once under the table when at least one cell is no-data"
  - "i18n guard: P1s/P2s, '95 %' (any space) and 'module 1..3' are removed from the digit check, each with a comment saying why it is not a game number"

patterns-established:
  - "e2e specs cannot import *.svelte.ts (runes): the six parameter ids are listed locally in estimation.spec.ts"

requirements-completed: [EST-01, EST-03, WEB-05]

coverage:
  - id: D1
    description: "Section #estimation after #inference with a nav.estimation link; at opening, the table compares the six parameters for the too-cautious profile, Nash J2, 1 000 deals, default seed"
    requirement: EST-03
    verification:
      - kind: unit
        ref: "web/tests/estimation-section.test.ts#section #estimation, profil trop prudent, J2 Nash, 1 000 donnes (EST-03)"
        status: pass
      - kind: unit
        ref: "web/tests/estimation-section.test.ts#page : lien de navigation et place de la section (D-12)"
        status: pass
      - kind: e2e
        ref: "web/e2e/estimation.spec.ts (listed by npm --prefix web run e2e:list; not run, Chromium unavailable in this container)"
        status: unknown
    human_judgment: false
  - id: D2
    description: "Every float goes through Flt and every exact value through Frac; a null parameter shows 'aucune donnee' (data-kind none) for naive and EM, never a number, a zero, the start value or NaN"
    requirement: EST-03
    verification:
      - kind: unit
        ref: "web/tests/estimation-section.test.ts#chaque cellule naif et EM est un flottant ou « aucune donnee »"
        status: pass
      - kind: unit
        ref: "web/tests/estimation-section.test.ts#phi_V du naif est « aucune donnee »"
        status: pass
    human_judgment: false
  - id: D3
    description: "True CPD of P1 kept in integer twelfths and rendered as Frac(k/12)"
    requirement: EST-01
    verification:
      - kind: unit
        ref: "web/tests/estimation-section.test.ts#chaque cellule vraie valeur est un Frac exact"
        status: pass
      - kind: unit
        ref: "web/tests/estimation-store.test.ts#la vraie CPD reste en douziemes exacts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Setters refuse out-of-grid values before writing: cursor -1 and 13, size outside HISTORY_SIZES, seed non-integer, negative or above SEED_MAX; 0, 12, 1000, 0 and SEED_MAX accepted"
    requirement: WEB-05
    verification:
      - kind: unit
        ref: "web/tests/estimation-store.test.ts#profils et curseurs de J1 (EST-01) and #taille et graine (WEB-05)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Own state: module 2 and the calculator do not affect each other; the store imports neither scenario nor inference nor locale; result memoised by situation key and recomputed synchronously on any change"
    verification:
      - kind: unit
        ref: "web/tests/estimation-store.test.ts#separation d'avec le calculateur (D-03) and #resultat memoise par cle de situation"
        status: pass
    human_judgment: false
  - id: D6
    description: "Complete bilingual catalogue of module 2 with the addendum keys, same parameters in both languages, U+00A0 before : ; ? ! and inside guillemets, no game number in est./mt. texts"
    requirement: WEB-05
    verification:
      - kind: unit
        ref: "web/tests/i18n.test.ts"
        status: pass
    human_judgment: false
  - id: D7
    description: "Visual look of the comparison table (dotted versus solid badges, italic floats, sticky first column at 390 px)"
    verification: []
    human_judgment: true
    rationale: "Appearance and the sticky column cannot be asserted by a server-render test; Chromium cannot run in this container, so the e2e specs and a visual check run in CI"

duration: 14 min
completed: 2026-12-14
status: complete
---

# Phase 3 Plan 05: Estimation screen (store, comparison table, catalogue) Summary

**A module-2 store with its own state and validated setters, a #estimation section whose table compares the exact true CPD (Frac of twelfths) with the naive and EM floats (Flt, "aucune donnée" for a parameter without data), and the full bilingual est./mt. catalogue guarded against hard-coded game numbers.**

## Performance

- **Duration:** about 14 min
- **Started:** 2026-12-14 (about 10:19Z; the start time was not recorded at launch, estimated from the first test run)
- **Completed:** 2026-12-14T10:34Z
- **Tasks:** 3 of 3
- **Files:** 10 (6 created, 4 modified)

## Accomplishments

- `estimation.svelte.ts`: `est` (profile `trop_prudent`, `PRESETS.trop_prudent` copy, `NASH_P2_CURSORS` copy, 1 000 deals, `DEFAULT_SEED`), `setEstProfile`, `setEstJ1Cursor` (flips to `libre`), `setEstP2Cursor`, `resetEstP2Nash`, `setEstSize`, `setEstSeed`, `resetEstimation`, `estSituationKey`, `estimation()` memoised by key, `estStatus` and `announceEst`. A recompute at 10 000 deals measured about 27 ms, so no busy state was needed.
- `EstimateTable`: six rows in `PARAM_IDS` order, solid "=" badge on the exact column and dotted "≈" badge on the three float columns, sticky first column, scrollable `role="region"`, notes `est.col.def` and `est.kind.float.note`, `est.nodata.long` once when a cell has no data. For the default (seed 2026) the naive φ_V is "aucune donnée" (no revealed V after check-bet), while the EM gives a float and a positive total weight for it.
- `Estimation` section after `Inference`, with `nav.estimation` link, internal nav (one link for now), and the single `role="status"` zone.
- Catalogue: 225 `est.*` and `mt.*` keys plus `nav.estimation`, `nav.match`, in French and English with identical parameters; addendum keys (`est.rep.notconverged`, `est.rep.naive.phi`, `mt.br.fallback`, `mt.br.fallback.note`, `mt.br.mixed`, `mt.br.nash.cell`, `mt.ci.degenerate`, `est.hist.na`).
- i18n guard: `est.` and `mt.` prefixes, `nav.estimation`, `nav.match`; `gameDigits` also drops `P1s`/`P2s`, "95 %" and "module 1..3" (each commented); a hard-coded list of 225 spec keys is checked in both languages.

## Task Commits

1. **Task 1 (tracer): store, comparison table, section and tracer keys** - `33837a1` (feat). Tracer gate in `end-of-phase` mode with an automated-only verify: tests, `svelte-check`, build, `check:dist` and `e2e:list` re-run green before expansion ("Tracer verified end-to-end, expanding").
2. **Task 2: complete bilingual catalogue and extended game-digit guard** - `08f7a2a` (feat)
3. **Task 3: module 2 store tests (TDD flagged)** - `4b57223` (test)

**Plan metadata:** committed with this SUMMARY (docs). STATE.md and ROADMAP.md are left to the orchestrator.

## TDD Notes (Task 3)

Task 3 is `tdd="true"` but tests only: the store was delivered by the tracer, and the plan says no store change is expected, so there is no RED-then-GREEN pair. The tests passed on first run. To prove they are not vacuous, `seed > SEED_MAX` was temporarily changed to `seed > SEED_MAX + 1` in the store: the SEED_MAX boundary test failed, and the store was restored from git (`git checkout -- <file>`, no diff remains). No `test(...)`/`feat(...)` gate pair exists for this plan by design (`type: execute`).

## Files Created/Modified

- `web/src/state/estimation.svelte.ts` - module 2 state, setters, memoised estimation
- `web/src/ui/EstimateTable.svelte` - comparison table
- `web/src/ui/Estimation.svelte` - section #estimation
- `web/src/App.svelte` - nav link and `<Estimation />`
- `web/src/i18n/fr.ts`, `en.ts` - catalogue
- `web/tests/estimation-section.test.ts`, `estimation-store.test.ts`, `i18n.test.ts` - tests
- `web/e2e/estimation.spec.ts` - e2e (listed, not run here)

## Decisions Made

See `key-decisions`. Downstream plans (03-07 to 03-14) can rely on the contract in the plan: `est`, `EST_PROFILE_ORDER`, `EST_NASH_ALPHA_K`, `ParamId`, `PARAM_IDS`, `EstimationResult`, `estimation()`, `estSituationKey()`, the setters, `estStatus`, `announceEst`. One extra export, `paramParts(id)`, maps a `ParamId` to `{ kind: 'bet' | 'call', card }`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `web/node_modules` absent in the worktree**
- **Found during:** start
- **Fix:** `npm --prefix web ci` from the approved lockfile; nothing added or changed.

**2. [Rule 3 - Blocking] e2e cannot import the store**
- **Found during:** Task 1 (e2e spec)
- **Issue:** the spec imported `PARAM_IDS` from `estimation.svelte.ts`; Playwright (Node) does not compile Svelte runes, unlike the plain `.ts` modules the other specs import.
- **Fix:** the six ids are listed locally in `estimation.spec.ts` with a comment.
- **Files modified:** `web/e2e/estimation.spec.ts`
- **Committed in:** `33837a1`

**3. [Rule 2 - Additive] Two error keys placed in the tracer subset**
- **Found during:** Task 1
- **Issue:** the table must not invent values when `em.status !== 'ok'` (03-02 summary). It renders `est.em.error` (through `ImpossibleBlock`) or `est.em.bug` (`role="alert"`), so those two keys had to exist at tracer time. They belong to the Task 2 catalogue anyway; nothing is duplicated.
- **Files modified:** `web/src/i18n/fr.ts`, `en.ts`, `web/src/ui/EstimateTable.svelte`
- **Committed in:** `33837a1`

**4. [Rule 2 - Additive] Extra test ids**
- `est-cmp-{param}-n`, `est-cmp-{param}-w`, `est-cmp-row-{param}`, `est-cmp-float-note`, `est-cmp-nodata-note`, `est-cmp-em-failed` beyond the listed `est-cmp-{param}-{true|naive|em}`; all keep the `est-` prefix, so no global selector of phases 1 and 2 collides.

---

**Total deviations:** 4 (2 Rule 3, 2 Rule 2). **Impact:** none on the contract or on any planned field.

## Issues Encountered

- Svelte warned `a11y_no_noninteractive_tabindex` on the scrollable region; handled with the same `svelte-ignore` comment the other table components use.
- Playwright and Chromium cannot run in this container (libnspr4 missing): `estimation.spec.ts` was validated by `e2e:list` (6 tests, desktop and mobile), `svelte-check` and `tsc`, and by reading the real markup (`Flt` puts `data-testid`, `data-kind`, `data-value` on its own span; the exact cell is a wrapper span with the same three attributes).

## Known Stubs

None. The failed-EM branch (`em.status` `impossible` or `bug`) of `EstimateTable` is defensive and has no rendering test: the EM log-likelihood is non-decreasing so that status is not reachable from the grid of settings; it is guarded by types and by the engine tests of plan 03-02.

## Threat Flags

None. No network endpoint, auth path or file access added. T-03-12 mitigated (Frac for exact, Flt for floats, `data-kind` checked cell by cell); T-03-13 mitigated (separate store, source-level import check and cross test); T-03-14 mitigated (texts rendered by Svelte interpolation, no `{@html}`); T-03-SC: no package added.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Plans 03-07 (settings, seed field), 03-08 (history browser) and the following can mount their sections in `Estimation.svelte` and read `est`, `estimation()`, `announceEst` without touching the dictionaries. The internal nav of `Estimation.svelte` currently has the single `#est-comparaison` link; each later plan adds its own anchor (keys `est.nav.*` already exist).

## Self-Check: PASSED

- Files exist: `estimation.svelte.ts`, `EstimateTable.svelte`, `Estimation.svelte`, `estimation-section.test.ts`, `estimation-store.test.ts`, `estimation.spec.ts` (found); `App.svelte`, `fr.ts`, `en.ts`, `i18n.test.ts` modified.
- Commits `33837a1`, `08f7a2a`, `4b57223` are ancestors of HEAD (`git rev-list --count 39bea23..HEAD` = 3 before this SUMMARY commit).
- Acceptance greps: `href="#estimation"` x1 in App; `'nav.estimation'` x1 in fr.ts; `from './scenario` x0 in the store; `est-cmp-table` in EstimateTable x1 and in the e2e spec x1; `est.rep.notconverged` x1 in fr.ts; `mt.ci.degenerate` x1 in en.ts; `mt.br.fallback` x1 in fr.ts; `'est.'` in i18n.test.ts; 225 lines `^  '(est|mt)\.` in fr.ts (>= 200); `4294967296` and `resetScenario` in the store test.
- Plan verification: `npm --prefix web test` 50 files, 1635 tests pass; `npm --prefix web run check` 0 errors, 0 warnings; `build` and `check:dist` OK; `e2e:list` lists `estimation.spec.ts` (6 tests).
