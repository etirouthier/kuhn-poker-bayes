---
phase: 03-module-2-estimation-et-match
plan: 12
subsystem: ui
tags: [svelte, svg, chart, pagination, a11y, kuhn-match]

requires:
  - phase: 03-module-2-estimation-et-match
    provides: "matchResult() with play.scripts, plays and gains (03-08, 03-10); charts/scale.ts and Marker (03-09); cumulative() and STRATEGY_IDS (03-04)"
provides:
  - "GainCurve: cumulative gain of the four J2 with the series grammar, direct labels, zero line, accent cursor, deal scrubber and equivalent table (#match-courbe)"
  - "DealBrowser and DealDetail: deals in draw order, 25 per page, per-deal detail of the four J2 (#match-donnes)"
  - "envelope(values, buckets) in charts/scale.ts: min and max per column, order kept"
  - "match store deal state: DEALS_PAGE_SIZE, setDeal, openDeal, closeDeal, setDealsPage, syncMatchKey, chosenDeal, openedDeal"
affects: [03-13, 03-14, 03-17, phase-3-verification]

actuals:
  tokens: 18500
  tasks: 3
  commits: 3
plan_head_before: a087fa2781aeed0da367623de18a96969fdec761
plan_head_after: 4c016c6e0ad23d4d4f8cbaeba4f96a44526aca99

tech-stack:
  added: []
  patterns:
    - "One source for the chosen deal (mt.deal / mt.open / mt.page) read by the curve, the table and the detail"
    - "State reset on a new match through syncMatchKey() called from a $effect in Match.svelte (never inside a $derived)"
    - "Chart down-sampling by envelope() so the polyline stays bounded without hiding extremes"

key-files:
  created:
    - web/src/ui/GainCurve.svelte
    - web/src/ui/DealBrowser.svelte
    - web/src/ui/DealDetail.svelte
    - web/tests/gain-curve.test.ts
    - web/tests/deal-browser.test.ts
  modified:
    - web/src/state/match.svelte.ts
    - web/src/ui/charts/scale.ts
    - web/src/ui/Match.svelte
    - web/tests/match-section.test.ts
    - web/e2e/match.spec.ts

key-decisions:
  - "mt.deal is the number of deals played (0..N) and defaults to N, so the curve opens on the full match; a change of match key puts it back to N, closes the detail and returns to page 1"
  - "The reset on a changed estimation key is done by syncMatchKey() from an $effect in Match.svelte; setMatchSize does the same reset itself. State is never written from matchResult() because Svelte 5 forbids it during a derived read"
  - "While a detail is open, moving the scrubber to n >= 1 opens n and jumps to its page; moving to 0 closes the detail (nothing to detail before the first deal)"
  - "Escape handling lives in DealDetail through a window listener limited to events whose target is inside #match-donnes, so there is no global shortcut"
  - "Existing wording reused for the pager and column headers (est.hist.prev/next/range/page/selected, est.col.n/c1/c2, mt.br.col.a1): no new catalogue key was needed"

patterns-established:
  - "data-moves uses a comma separator, never '>' (a raw '>' inside an attribute value breaks regex-based tag matching in render tests)"
  - "Render tests normalise whitespace on both sides before comparing SVG text with thousands separators (U+202F)"

requirements-completed: [EST-08]

duration: 38min
completed: 2026-12-14
status: complete
---

# Phase 3 Plan 12: Gain curve and deal browser Summary

**Cumulative gain curve of the four J2 with a keyboard-driven deal scrubber, plus a paginated deal browser whose detail shows the same J1 move for all four J2 before they diverge.**

## Performance

- **Duration:** 38 min
- **Tasks:** 3 (1 tracer, 2 auto)
- **Files modified:** 10 (5 created, 5 modified)

## Accomplishments

- `#match-courbe`: one SVG with the four series (oracle solid 3 px + diamonds, EM solid 2 px + discs, naive dotted + hollow squares, Nash dashed + triangles), direct labels spread by `spreadLabels`, a zero line, graduations from `scale.ts`, and a 3 px accent cursor at the chosen deal. No gain is written inside the SVG: values are in the always-visible equivalent table (`mt-curve-cum-{id}`, exact integers through `Frac signed`).
- `envelope()` keeps the first and last point and the min and max of each of 360 columns, so a 10 000-deal match draws at most 722 points per series and no extreme disappears; markers are placed every N/10 deals only.
- `#match-donnes`: deals 1 to N in draw order, 25 per page, cards, J1 move and the net gain of each J2 (never coloured), `aria-disabled` pager, selected row marked by background, left border and the word "affichée".
- `DealDetail`: for each J2 the move sequence (J1, J2, J1 answer), the exact gain, `mt.deal.draw` only on an exact indifference of a prepared strategy (never for Nash), and a computed same/differ summary. J1's first move is the same on the four lines (checked on all 1 000 default deals).
- Cursor, marked row and open detail are one state; opening a deal puts the cursor on it and jumps to its page; Escape closes and returns focus to the button.

## Task Commits

1. **Task 1 (tracer): gain curve and deal scrubber** - `e1e1ae7` (feat)
2. **Task 2: deal browser and deal detail** - `ee3b4a8` (feat)
3. **Task 3: e2e for the curve, scrubber and deals** - `4c016c6` (test)

The tracer gate (`<verify>` is automated only, mode `end-of-phase`) was re-run end to end after task 1: `npm --prefix web test -- gain-curve charts match-table` and `npm --prefix web run check` both passed before expansion.

## Files Created/Modified

- `web/src/ui/GainCurve.svelte` - curve, legend, scrubber, equivalent table
- `web/src/ui/DealBrowser.svelte` - paginated table, open buttons, pager
- `web/src/ui/DealDetail.svelte` - per-deal detail, Escape handling
- `web/src/ui/charts/scale.ts` - `envelope`
- `web/src/state/match.svelte.ts` - deal state and its setters
- `web/src/ui/Match.svelte` - mounts both sub-sections, nav links, reset effect
- `web/tests/gain-curve.test.ts`, `web/tests/deal-browser.test.ts` - unit and render tests
- `web/e2e/match.spec.ts` - seven new specs (list validated, not run: Chromium unavailable here)

## Decisions Made

See `key-decisions` in the frontmatter. In short: deal defaults to N, reset lives in `syncMatchKey`, scrubber and detail stay aligned, Escape is scoped to the sub-section.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Existing assertions forbade any input other than the size pills in #match**
- **Found during:** Task 1
- **Issue:** `web/tests/match-section.test.ts` and the e2e "le rappel de graine..." spec asserted that #match holds no input besides `mt-size`; the deal scrubber is a legitimate new input.
- **Fix:** both now also allow `data-testid="mt-curve-scrub"`.
- **Files modified:** `web/tests/match-section.test.ts`, `web/e2e/match.spec.ts`
- **Committed in:** `e1e1ae7`

**2. [Rule 3 - Blocking] resetMatch default for `deal`**
- **Found during:** Task 1
- **Issue:** the plan says a changed match key puts `deal` back to `size`, and its render test reads the curve "à la donne N" by default, but the 03-08 default was `deal: 0` (asserted by `match-section.test.ts`).
- **Fix:** the default is now `deal = DEFAULT_MATCH_SIZE`; the test expects `{ size: 1000, deal: 1000, open: null, page: 1 }`.
- **Files modified:** `web/src/state/match.svelte.ts`, `web/tests/match-section.test.ts`
- **Committed in:** `e1e1ae7`

**3. [Rule 1 - Bug] `data-moves` separator**
- **Found during:** Task 2
- **Issue:** a first version joined moves with `>`; a raw `>` in an attribute value broke the render-test tag regex and read as a missing attribute.
- **Fix:** comma separator in the component and the tests.
- **Committed in:** `ee3b4a8`

---

**Total deviations:** 3 auto-fixed (2 blocking, 1 bug)
**Impact on plan:** all necessary, no scope change. The two edits to existing tests only widen what the new section legitimately adds.

## Issues Encountered

- A first draft of the SVG-text guard compared texts that had their thousands separator (U+202F) reduced to a plain space by the helper; the allowed set is now normalised the same way.
- The Playwright specs cannot run in this container (Chromium libraries missing). They were checked by `e2e:list`, type-checking and by reading the real markup (testids, `data-*` attributes and the order of attribute and state updates). They must run in CI before they count as proven.

## Verification

- `npm --prefix web test`: 59 files, 1 816 tests passed
- `npm --prefix web run check`: 0 errors, 0 warnings
- `npm --prefix web run build` and `npm --prefix web run check:dist`: OK
- `npm --prefix web run e2e:list`: lists the seven new `match.spec.ts` tests (desktop and mobile projects)
- Acceptance greps of the three tasks: all >= 1

## Known Stubs

None.

## Threat Flags

None. The plan's register is mitigated as specified: T-03-31 (`envelope`, markers every N/10, pages of 25), T-03-32 (min and max kept per column, exact value in the equivalent table), T-03-33 (single source, aligned by tests and e2e), T-03-SC (no package added; `npm ci` only).

## Next Phase Readiness

- The match section now has its best-response table, match table, curve and deal browser; later plans can add chrome around them without touching the deal state.
- Human check still pending (task 3 `<human-check>`): at 390 px the direct labels do not overlap, the scrubber is usable by touch, the deals table scrolls inside its region, and the series are distinguishable without colour.

## Self-Check: PASSED

- FOUND: web/src/ui/GainCurve.svelte, web/src/ui/DealBrowser.svelte, web/src/ui/DealDetail.svelte, web/tests/gain-curve.test.ts, web/tests/deal-browser.test.ts
- FOUND commits: e1e1ae7, ee3b4a8, 4c016c6 (ancestors of HEAD)

---
*Phase: 03-module-2-estimation-et-match*
*Completed: 2026-12-14*
