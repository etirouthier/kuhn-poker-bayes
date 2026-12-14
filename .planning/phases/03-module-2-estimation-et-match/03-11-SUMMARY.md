---
phase: 03-module-2-estimation-et-match
plan: 11
subsystem: ui
tags: [svelte, history, pagination, e-step, em, accessibility, playwright]

requires:
  - phase: 03-module-2-estimation-et-match
    provides: "HistoryHand, observedHand, eStepDetail (plan 03-02); estimation store, Estimation section, est.hist.* / est.e.* catalogue (plans 03-05, 03-07); emPlayer and EmCurve (plan 03-09)"
  - phase: 03-module-2-estimation-et-match
    provides: "Flt, the only float renderer (plan 03-15)"
  - phase: 02-module-1-inference-visualisee
    provides: "ImpossibleBlock, PlayerControls (em- prefix), aria-disabled bounds lesson"
provides:
  - "estimation.svelte.ts: HIST_PAGE_SIZE, HIST_FILTERS, estView, filteredHands, hiddenHands, histPage, histPageCount, histRows, setHistFilter, setHistPage, setReveal, selectHand, selectedHand"
  - "HistoryBrowser (#est-historique): 25 rows per page, filter, reveal switch, E-step link, aria-disabled pager"
  - "EStepPanel (#est-etape-e): completions of a hidden hand, weights at the parameters of the EM iteration shown"
  - "web/tests/history-browser.test.ts, web/tests/estep-panel.test.ts, 7 new tests in web/e2e/estimation.spec.ts"
affects: [03-13, 03-14, 03-16, 03-17]

actuals:
  tokens: 17000  # chars/4 over the realized web/ diff (git diff -U0 a087fa2..9ae9a9d, 67867 chars)
  tasks: 3
  commits: 4
plan_head_before: a087fa2781aeed0da367623de18a96969fdec761
plan_head_after: 9ae9a9dbd03c47cef9827c8605257bdd5cc42ebd

tech-stack:
  added: []
  patterns:
    - "Lazy per-situation reset: view state (page, selected deal) carries the situation key it was written under and falls back to its defaults when the key differs, instead of writing a $state from inside estimation() (forbidden in a $derived or template)"
    - "Placeholder sentinel U+2063 in t(), split afterwards, to put a subscripted symbol (theta_V) or a coloured card inside a translated sentence"
    - "Hidden card = icon + text + --panel background; the true card is absent from the DOM unless the switch is on"

key-files:
  created:
    - web/src/ui/HistoryBrowser.svelte
    - web/src/ui/EStepPanel.svelte
    - web/tests/history-browser.test.ts
    - web/tests/estep-panel.test.ts
  modified:
    - web/src/state/estimation.svelte.ts
    - web/src/ui/Estimation.svelte
    - web/e2e/estimation.spec.ts

key-decisions:
  - "The history reset on situation change is lazy (estView.key), not a write inside estimation(): Svelte forbids mutating state during a derived or template evaluation, and estimation() is called from both"
  - "Announcements (filter range, page, pager bounds) live in the components, not in the store: the store stays free of the language module, as its header promises"
  - "The E-step button is an anchor (href=#est-etape-e + selectHand on click): it navigates, so a link is the right element; no scrollIntoView, no smooth scroll"
  - "Moves are an aria-hidden 'a > b' string plus a visually hidden est.moves.aria sentence, instead of aria-label on a span (no role, so prohibited by ARIA)"

patterns-established:
  - "Weights of the E-step are read from eStepDetail only; the panel never writes 1 or a literal weight"
  - "Pager and chooser bounds: aria-disabled with an announcement, never disabled"

requirements-completed: [EST-02, EST-05]

coverage:
  - id: D1
    description: "Paginated (25 per page), filterable history with original deal numbers, hidden card shown as icon + text, reveal switch off by default"
    requirement: "EST-02"
    verification:
      - kind: unit
        ref: "web/tests/history-browser.test.ts (order, 25th/26th adjacency, filter, empty filter, hidden-card cells, reveal switch)"
        status: pass
      - kind: e2e
        ref: "web/e2e/estimation.spec.ts (history filter, pages, reveal switch); listed by npm --prefix web run e2e:list, not executed here"
        status: unknown
    human_judgment: false
  - id: D2
    description: "E-step panel: a hidden hand split into weighted completions at the parameters of the EM iteration shown, computed total, revealed / impossible / none states"
    requirement: "EST-05"
    verification:
      - kind: unit
        ref: "web/tests/estep-panel.test.ts (weights = eStepDetail at trace[k], total is the computed sum, ImpossibleBlock, none block, follows emPlayer)"
        status: pass
      - kind: e2e
        ref: "web/e2e/estimation.spec.ts (E-step button selects the same deal, weights sum to total, em-next changes weights); not executed here"
        status: unknown
    human_judgment: false
  - id: D3
    description: "Look and feel at 390 px: history table scrolls in its region with a sticky first column, hidden card readable without colour, split bar and E-step table readable"
    verification: []
    human_judgment: true
    rationale: "Layout and legibility on a phone-width viewport are visual; Playwright/Chromium cannot run in this container (libnspr4 missing)."

duration: 40min
completed: 2026-12-14
status: complete
---

# Phase 3 Plan 11: History browser and E-step panel Summary

**Paginated, filterable history (hidden cards shown as icon + text, true card only on request) and an E-step panel that splits a hidden hand into weighted completions at the parameters of the EM iteration the curve is showing.**

## Performance

- **Duration:** about 40 min
- **Tasks:** 3 of 3
- **Files:** 4 created, 3 modified (web/ only)

## Accomplishments

- **Store** (`estimation.svelte.ts`): `HIST_PAGE_SIZE = 25`, `estView` (filter, page, reveal, selected, situation key), memoised `filteredHands()` / `hiddenHands()` (one array per situation, never a deep `$state`), `setHistFilter` / `setHistPage` (RangeError out of bounds) / `setReveal` / `selectHand` (RangeError for an unknown deal), `selectedHand()` as the single source for the history button and the panel.
- **HistoryBrowser** (`#est-historique`): summary with the engine's counts (`data-hidden`, `data-total`), three filter radios, the reveal switch (off by default, the true card is not in the DOM when off), a scrolling region with a sticky header and first column, 25 rows per page keeping their original numbers, a 44 px "E-step" link per hidden row, the selected row marked by background, 3 px left bar and the word "affichée"; pager with `aria-disabled` bounds that announce `ctl.at.start` / `ctl.at.end`; empty filter shows `est.hist.empty` with both buttons `aria-disabled` and focus kept.
- **EStepPanel** (`#est-etape-e`): `eStepDetail(observedHand(hand), trace[step].theta, .phi)`; one row per candidate card with the likelihood of J1's moves, the weight (focal point) and what it adds to the counts (theta then phi, from the engine); total row is `detail.total`, the computed sum; split bar (`aria-hidden`, card names as text, second segment hatched); revealed hand gives one full-weight row; impossible hand gives `ImpossibleBlock` with no weight; no hidden hand gives the empty-state block. The chooser walks `hiddenHands()` through `selectHand`.
- **Estimation.svelte**: `HistoryBrowser` right after the settings, `EStepPanel` after the EM curve, both nav links; the panel gets the player's current trace step, so it follows the player live.
- **Tests**: 32 new unit tests (18 in `history-browser`, 14 in `estep-panel`), full suite 1796 passed; 7 new e2e tests listed by Playwright (336 total).

## Task Commits

1. Task 1 (tracer): `87cefce` feat(03-11): paginated, filterable history in #est-historique
2. Task 2 RED: `01bfc7d` test(03-11): add failing test for the E-step panel
3. Task 2 GREEN: `db98b13` feat(03-11): E-step panel wired to the EM player
4. Task 3: `9ae9a9d` test(03-11): e2e for the history browser and the E-step panel

Tracer feedback gate (end-of-phase mode, automated-only verify): re-ran `npm --prefix web test -- history-browser estimation-section estimation-store && npm --prefix web run check` after the commit; green, expansion continued.

## TDD Gate Compliance (task 2)

- RED: `01bfc7d`, 14 tests in `estep-panel.test.ts` fail on assertions (missing `est-e-panel`, rows, weights, none block) against an empty skeleton `EStepPanel.svelte`, committed with the test so that the import resolves (an import error would not be a valid RED). Semantic assessment: every failure is the planned assertion on a missing behaviour, none is a load or syntax fault. `workflow.tdd_mode` is not set in `.planning/config.json` and the plan is `type: execute`, so `gsd check tdd-red-evidence` was not run.
- GREEN: `db98b13`, all 14 pass, then the whole suite.
- REFACTOR: none.

## Deviations from Plan

### Auto-fixed / adjusted

**1. [Rule 3 - Blocking] Situation reset is lazy instead of being written in `estimation()`**
- **Found during:** Task 1
- **Issue:** the contract asked `estimation()` to reset `page` and `selected` when the key changes, but `estimation()` is called from `$derived` and template expressions, where writing a `$state` throws `state_unsafe_mutation`.
- **Fix:** `estView` carries the situation `key`; `histPage()` and `selectedHand()` return the defaults (page 1, first hidden deal) when the key differs, and every setter adopts the current key first. Same observable behaviour, tested (`un changement de situation remet la page a 1...`). `selected: null` means "first hidden deal".
- **Files:** `web/src/state/estimation.svelte.ts`

**2. [Rule 3 - Blocking] Announcements are made by the components**
- **Issue:** the plan has `setHistFilter` announce the row count, but the store imports no language module (stated in its header, D-03).
- **Fix:** `HistoryBrowser` announces after calling the setter (`est.hist.range` with the first and last original deal numbers of the page, or `est.hist.empty`). No new catalogue key was added (kept out of fr.ts/en.ts to avoid conflicts with the parallel match plan), so the announcement gives the deal range rather than a bare count.

**3. [Rule 2 - Accessibility] Moves cell and E-step control**
- `aria-label` on a role-less `<span>` is prohibited by ARIA; the moves cell is an `aria-hidden` "mise › suit" plus a visually hidden `est.moves.aria` sentence. The history's E-step control is an `<a href="#est-etape-e">` rather than a `<button>` (it navigates).

**4. [Scope] `em-curve.spec.ts` does not exist in this worktree**
- Plan 03-16 creates it in parallel; the e2e uses the stable `em-next` test id of `PlayerControls` (prefix `em`) directly.

**Total deviations:** 4 (2 Rule 3, 1 Rule 2, 1 scope note). **Impact:** none on behaviour or contract; no new dependency, no catalogue change.

## Known Stubs

None. (The skeleton `EStepPanel.svelte` of the RED commit was replaced in the GREEN commit.)

## Threat Flags

None. The threat register is covered: T-03-28 (25 rows per page, arrays memoised outside `$state`), T-03-29 (reveal switch off by default, "cachée" kept, true card absent from the DOM when off, tested), T-03-30 (total = `detail.total`, tested with unequal weights; impossible hand = `ImpossibleBlock`), T-03-SC (no package added; `npm --prefix web ci` only).

## Verification

- `npm --prefix web run check`: 0 errors, 0 warnings.
- `npm --prefix web test`: 59 files, 1796 tests passed.
- `npm --prefix web run build` and `check:dist`: OK.
- `npm --prefix web run e2e:list`: 336 tests in 10 files, the 7 new estimation tests are listed (desktop and mobile).
- Acceptance greps: `HIST_PAGE_SIZE` 5, `est-hist-table` 1, `aria-disabled` 4, `HistoryBrowser` 2, `eStepDetail` 3, `est-e-total` 1, `est.e.none.title` 1, `EStepPanel` 2, `est-hist-filter-hidden` 7, `est-e-total` (spec) 2.
- **Not run:** the Playwright specs (Chromium cannot start here, libnspr4 missing). They were written against the components' actual markup and type-checked; they run in CI. The human check of the plan (390 px: sticky first column and scrolling table, hidden card readable without colour, split bar and E-step table legible) is still to do by eye.

## Self-Check: PASSED

- Created files exist: HistoryBrowser.svelte, EStepPanel.svelte, history-browser.test.ts, estep-panel.test.ts.
- Commits `87cefce`, `01bfc7d`, `db98b13`, `9ae9a9d` are ancestors of HEAD.
