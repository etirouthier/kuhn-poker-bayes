---
phase: 03-module-2-estimation-et-match
plan: 10
subsystem: ui
tags: [svelte, vite, vitest, playwright, match, confidence-interval, exact-rational]

requires:
  - phase: 03-module-2-estimation-et-match
    provides: "match engine (drawScripts, playMatch, summarize, pairedSummary), prepared() strategies, Flt/FltInterval/Frac, mt.* catalogue (plans 03-03, 03-04, 03-08, 03-15)"
provides:
  - "matchResult() / matchKey() / setMatchSize(): memoised match of the four J2 on shared deals from the seed's match stream"
  - "CiCell: an interval, the degenerate text, or nothing (never NaN or [x ; x])"
  - "MatchTable (#match-partie): size pills, focal value (exact EM minus Nash), four-row table"
affects: [03-12, 03-11, match curve and deal list sections]

actuals:
  tokens: 30000
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Exact column ruled off from float columns by a 2 px vertical rule, each with its own badge"
    - "Match memoised by situation key plus match size; plain variable cache, never a $state"

key-files:
  created:
    - web/src/ui/CiCell.svelte
    - web/src/ui/MatchTable.svelte
    - web/tests/match-table.test.ts
  modified:
    - web/src/state/match.svelte.ts
    - web/src/ui/Match.svelte
    - web/tests/match-section.test.ts
    - web/e2e/match.spec.ts

key-decisions:
  - "Match stream only: scripts come from streamRng(est.seed, 'match'), so the 100-deal match is the prefix of the 1 000-deal one and the estimation object is untouched by a size change"
  - "mt.status.match is announced by the size handler in MatchTable (a user action), not inside matchResult(), because writing the status state during a derived read is forbidden in Svelte 5"
  - "When the oracle does not beat Nash, the focal block shows mt.nothing and the real exact focal value in 16/400 (not a hard-coded 0)"

patterns-established:
  - "CiCell is the only renderer of a match interval: ci present, degenerate text, or hidden na text"

requirements-completed: [EST-08]

plan_head_before: 5908ff581be8cf5643927c5e3efab3c89d33e408
plan_head_after: d29bf3ce446a0f7589e08fa3f5a8cc6e32073c6d

coverage:
  - id: D1
    description: "The four J2 (EM, naive, Nash, oracle) play the same new deals from the match stream; exact expectation, observed mean, 95 % CI, paired gap to Nash and its CI are shown per row"
    requirement: EST-08
    verification:
      - kind: unit
        ref: "web/tests/match-table.test.ts#matchResult() : le match joue"
        status: pass
      - kind: e2e
        ref: "web/e2e/match.spec.ts#la table du match a quatre lignes dans l'ordre EM, naif, Nash, oracle (listed, runs in CI only)"
        status: unknown
    human_judgment: false
  - id: D2
    description: "Degenerate and absent intervals never show a number or NaN (mt.ci.degenerate text, hidden na text)"
    requirement: EST-08
    verification:
      - kind: unit
        ref: "web/tests/match-table.test.ts#CiCell : un IC, un IC degenere, ou rien"
        status: pass
    human_judgment: false
  - id: D3
    description: "Focal value reads first; at 390 px the table scrolls in its region with a sticky first column; exact and float read apart without colour"
    requirement: EST-08
    verification: []
    human_judgment: true
    rationale: "Visual hierarchy and mobile scrolling are judgement calls; Chromium cannot run in this container, e2e only runs in CI"

duration: 30min
completed: 2026-12-14
status: complete
---

# Phase 03 Plan 10: Match table Summary

**Match of the four J2 on shared deals from the seed's match stream, with exact expectations, observed means and 95 % normal-approximation CIs, paired gaps to Nash, and a focal value "what EM estimation earns against Nash" computed exactly.**

## Performance

- **Duration:** about 30 min
- **Tasks:** 2 (1 tracer, 1 auto)
- **Files:** 3 created, 4 modified

## Accomplishments

- `matchResult()` (store) draws `mt.size` scripts from `streamRng(seed, 'match')`, plays EM, naive, Nash and oracle on them, and returns exact values (`strategyValue`), summaries, paired gaps to Nash, `focal = exact.em - exact.nash` and `nothing = (exact.oracle == exact.nash)` (exact equality). Memoised by `matchKey()` = situation key + size.
- `CiCell` renders an interval via `FltInterval`, the `mt.ci.degenerate` text for a zero standard error, or only a visually hidden `est.hist.na` for fewer than two deals.
- `MatchTable` (`#match-partie`): size pills `mt-size-{n}` (1 000 checked), focal block `mt-focal` (status region, Display 28/600), table `mt-table` with rows `mt-row-{em|naive|nash|oracle}`, exact column (`Frac`, exact badge), 2 px rule, float columns (`Flt`, `CiCell`, float badge), notes `mt.exact.note`, `mt.ci.note`, `est.kind.float.note`, scrolling region, sticky first column, no coloured gain.
- Tests: unit tests in `match-table.test.ts` (defaults: oracle > Nash and naive < EM; 100-deal match is the prefix of 1 000 and `estimation()` is the same object; Nash profile gives `nothing`; bluffeur oracle 1/6 and Nash 1/18; CiCell states; SSR without NaN or `[x ; x]`; RangeError on 999) and 7 new e2e specs (listed for desktop and mobile).

## Task Commits

1. **Task 1 (tracer): scripts to table and focal value** - `8b8e31b` (feat)
2. **Task 2: e2e of the match table** - `d29bf3c` (test)

## Decisions Made

- Announcement of `mt.status.match` is done in the pill handler (user action) rather than in `matchResult()`, which is read inside `$derived`.
- With `nothing` true, the focal block shows the actual exact focal value (zero when EM equals Nash), not an unconditional 0, and still shows `mt.focal.neg` when the value is negative. A prepared strategy can in principle be worse than Nash even when the oracle ties it; hiding that would show a wrong number.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The "recap has no field" tests no longer held once the match section had inputs**
- **Found during:** Task 1 verification (`match-section.test.ts`) and Task 2 (`match.spec.ts`)
- **Issue:** both asserted that `#match` contains no `<input>`; the new size pills are radio inputs.
- **Fix:** the assertions now forbid `select`, text and number fields and any input other than `name="mt-size"`.
- **Files modified:** web/tests/match-section.test.ts, web/e2e/match.spec.ts
- **Committed in:** 8b8e31b and d29bf3c

**2. [Rule 1 - Correctness] Focal value when `nothing` is true**
- **Issue:** plan said to show the value 0; EM minus Nash can be non-zero while the oracle ties Nash.
- **Fix:** show the real exact focal value (see Decisions).
- **Files modified:** web/src/ui/MatchTable.svelte

**Total deviations:** 2 auto-fixed. **Impact:** none on scope.

## Issues Encountered

- Under full-suite parallel load, `concordance.test.ts` (5 s timeout) and `estimation-store.test.ts` (100 ms perf budget) failed once; both pass when run alone and are unrelated to this plan's files. Not fixed (out of scope).
- Playwright cannot run here: e2e specs were verified by `e2e:list` (desktop and mobile) and type-checking only.

## Known Stubs

None.

## Threat Flags

None. T-03-25 (degenerate or absent CI) mitigated by `CiCell` and SSR tests; T-03-26 (stream separation) by the match-stream-only draw, the unchanged `estimation()` object test and the e2e on `est-cmp-theta_V-em`.

## Verification

- `npm --prefix web test -- match-table match-section purity`: 41 passed.
- `npm --prefix web run check`: 0 errors, 0 warnings.
- `npm --prefix web test`: all pass except the two load-dependent timing tests above (pass in isolation).
- `npm --prefix web run build` and `check:dist`: OK. `e2e:list` lists the new `match.spec.ts` tests.
- Acceptance greps: streamRng 2, pairedSummary 4, mt-focal 4, mt.ci.degenerate 2, MatchTable 2, mt-row-oracle 1, mt.nothing 1 (all >= 1).

## Next Phase Readiness

`MatchResult`, `matchKey`, `matchResult`, `setMatchSize` and `CiCell` (props `summary`, `testid`) are in place for plan 03-12 (curve and deal list). Human check outstanding: 390 px layout of the match table.

## Self-Check: PASSED

---
*Phase: 03-module-2-estimation-et-match*
*Completed: 2026-12-14*
