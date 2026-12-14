---
phase: 03-module-2-estimation-et-match
plan: 14
subsystem: testing
tags: [vitest, playwright, determinism, seed, 390px, keyboard, reduced-motion, readme]

requires:
  - phase: 03-module-2-estimation-et-match
    provides: "estimation, match and repetitions stores and every sub-section of #estimation and #match (plans 03-05 to 03-13)"
provides:
  - "session.test.ts: whole-session replay from the seed through the real stores, setting-order independence, stream independence (D-13)"
  - "session.spec.ts: replay after a page reload, keyboard-only walk, reduced motion, language switch during EM playback"
  - "mobile.spec.ts: 390 px coverage of #estimation and #match (sub-sections, widest states, 44 px targets, label overlap, cut text)"
  - "README section 'Module 2 du simulateur : estimation et match' with the explicit limit of the fixtures"
affects: [phase 3 verification, 03-17 repetitions e2e, module 3]

actuals:
  tokens: 9900  # chars/4 over git diff -U0 of the four task commits
  tasks: 3
  commits: 4
plan_head_before: e39e14f628ade9b41e9fd6e85ce2cc16aa68e7d4
plan_head_after: f1950254b6262487523cb8eb71c5212f6d4f00a7

tech-stack:
  added: []
  patterns:
    - "Session snapshot: serialise every observable (hands, estimates, decisions, gains, exact values as strings, first records) and compare two setting orders"
    - "Pill touch target = the enclosing label, measured by xpath ancestor::label (the visible radio dot is not the hit area)"
    - "Cut-text check by Range boxes of visible text nodes, not scrollWidth, so transparent radio inputs overflowing by 2 px are not read as clipped text"

key-files:
  created:
    - web/tests/session.test.ts
    - web/e2e/session.spec.ts
  modified:
    - web/e2e/mobile.spec.ts
    - web/src/ui/GainCurve.svelte
    - README.md

key-decisions:
  - "Direct labels of the gain curves are spaced by 24 units, not 16: a 14 px label box is about 22 high, so 16 made the 'Prepared EM' and 'Oracle' boxes overlap at the default profile"
  - "Touch targets for pills are measured on their label; sliders, buttons and links on themselves"
  - "The reduced-motion test keeps its zero-animation assertion as a guard: the module 2 components write no CSS animation or transition, so a full-motion twin cannot show a non-zero count"
  - "The README states the fixture limit as three explicit points (browser-drawn deals, free cursors and repetitions, drawing and legibility)"

patterns-established:
  - "Heavy specs set an explicit timeout (120 s) and heavy unit tests a HEAVY_MS constant, so they hold when the suite runs in parallel"

requirements-completed: [WEB-05, EST-01, EST-02, EST-03, EST-04, EST-05, EST-06, EST-07, EST-08]

coverage:
  - id: D1
    description: "The same seed and settings replay the whole session (history, naive and EM estimates, best response, match, first repetitions) in any setting order and after a reload; another seed changes it"
    requirement: WEB-05
    verification:
      - kind: unit
        ref: "web/tests/session.test.ts#deux ordres de reglage donnent le meme historique ..."
        status: pass
      - kind: e2e
        ref: "web/e2e/session.spec.ts#la meme graine et les memes reglages rejouent la session ..."
        status: pass
    human_judgment: false
  - id: D2
    description: "The three seed streams are independent: match size, repetitions and history size do not change what they must not change"
    requirement: WEB-05
    verification:
      - kind: unit
        ref: "web/tests/session.test.ts#les trois flux de la graine sont independants (D-13)"
        status: pass
    human_judgment: false
  - id: D3
    description: "At 390 px, in French then English, #estimation and #match and each sub-section never scroll sideways, in their widest states (10 000 deals, true card shown, iteration table open, repetitions done, deal detail open); every table region stays in the window"
    requirement: EST-02
    verification:
      - kind: e2e
        ref: "web/e2e/mobile.spec.ts#390 px : chaque sous-section du module 2 ..."
        status: pass
    human_judgment: false
  - id: D4
    description: "Module 2 controls keep 44 px targets inside the window; the four gain-curve labels do not overlap (default and Nash profile); no button, link or label cuts its text"
    verification:
      - kind: e2e
        ref: "web/e2e/mobile.spec.ts#390 px : les commandes du module 2 ... ; les etiquettes directes ... ; aucun bouton, lien ni libelle ..."
        status: pass
    human_judgment: false
  - id: D5
    description: "Keyboard only: every module 2 control is reached by Tab with a visible focus ring and acts (arrows in radio groups, Enter on buttons, Escape closes the deal detail and returns focus); reduced motion: no animation; language switch during EM playback does not stop it"
    verification:
      - kind: e2e
        ref: "web/e2e/session.spec.ts#clavier seul ... ; mouvement reduit dans le module 2 ; changer de langue pendant la lecture ..."
        status: pass
    human_judgment: false
  - id: D6
    description: "README Module 2 section is accurate and states the limit of the fixtures plainly"
    verification: []
    human_judgment: true
    rationale: "Whether each README sentence matches what the page shows is a reading task; no test asserts prose."
  - id: D7
    description: "Visual quality at 390 px: tables scroll in their region with a sticky first column, the 500-repetition dot plot and four gain curves stay legible, J1/J2 sliders, deal slider and seed field are usable by finger"
    verification: []
    human_judgment: true
    rationale: "Bounding boxes and page overflow are asserted; legibility, sticky-column quality and touch ergonomics are not."

duration: 22min
completed: 2026-12-14
status: complete
---

# Phase 3 Plan 14: Closing checks and README Summary

**The whole session replays from its seed in any setting order and after a reload, module 2 holds at 390 px, keyboard-only and reduced motion, and the README says what the fixtures do and do not prove.**

## Performance

- **Duration:** about 22 min
- **Completed:** 2026-12-14T16:52:00Z
- **Tasks:** 3 (1 tracer, 2 auto)
- **Files modified:** 5 (2 created, 3 modified)

## Accomplishments

- `session.test.ts` (8 tests): two setting orders (seed, profile, size, match size, then the reverse after a full reset) give the same serialised hands, pattern counts, naive and EM estimates, decisions of the three prepared strategies, per-deal gains, exact expectations and first 10 repetition records; seed 124 differs everywhere; match size, repetitions and history size leave the other streams untouched.
- `session.spec.ts` (3 tests per project): replay after `page.reload()` with settings redone in the opposite order, a keyboard walk from the "Estimation" nav link to the deal detail (profile arrows, seed typing, history "Etape E" link, EM "Suivant", E-step "Suivant", repetitions run and stop, match size arrows, deal slider, Enter then Escape with focus returned), no animation under reduced motion during EM playback, and a language switch during playback that keeps it running with "Pause" available in English.
- `mobile.spec.ts`: `ANCHORS` and the nav loop gain `estimation` and `match`; four new tests cover the exact sub-section ids, the widest states in French then English with table regions inside the window, 44 px targets (profile, size and repetition pills measured on their label; sliders, seed, pagers, EM and E-step controls, Run, Stop, deal "Open"), gain-curve label boxes at the default and Nash profiles, and cut text.
- README: section "Module 2 du simulateur : estimation et match", before "Lancer", plus "match" in the `unittest` comment.
- Tracer verified end-to-end before expansion: `vitest session repetition-plot match-table` (50 tests) and `check` passed, then tasks 2 and 3 were built on it.

## Task Commits

1. **Task 1 (tracer): replay a session from its seed** - `c37608a` (test)
2. **Task 2: 390 px, keyboard, reduced motion, language during playback** - `8e37db0` (test), with the gain-curve fix `2352be9` (fix)
3. **Task 3: README Module 2 section** - `f195025` (docs)

**Plan metadata:** the SUMMARY commit that follows this file.

## Files Created/Modified

- `web/tests/session.test.ts` - store-level replay, ordering and stream independence
- `web/e2e/session.spec.ts` - replay after reload, keyboard, reduced motion, language during playback
- `web/e2e/mobile.spec.ts` - 390 px coverage of the two module 2 sections
- `web/src/ui/GainCurve.svelte` - label spacing 16 to 24
- `README.md` - Module 2 section

## Decisions Made

See `key-decisions`. Chief among them: the gain-curve labels are spaced by their real box height, and pill targets are measured on their label.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Gain-curve direct labels overlapped at the default profile**
- **Found during:** Task 2 (label bounding-box check at 390 px)
- **Issue:** `LABEL_GAP = 16` while a 14 px SVG label box is about 22 high, so "Prepared EM" (y 33) and "Oracle" (y 49) overlapped by about 6 px, which the plan's truth ("the direct labels of the four gain curves do not overlap") forbids.
- **Fix:** `LABEL_GAP = 24` in `GainCurve.svelte`; labels are spread within the same bounds.
- **Files modified:** `web/src/ui/GainCurve.svelte`
- **Verification:** the label test passes at the default profile, Nash profile and deal 0; `gain-curve.test.ts` still passes.
- **Committed in:** `2352be9`

### Plan precisions (no behaviour change)

- **Keyboard order.** The plan lists the EM player before the history link; in the page the history comes first, so the walk follows the DOM order (seed, history link, EM, E-step, repetitions, match). Every control the plan names is still reached; E-step "Suivant" and the match-size and deal-slider arrows are added.
- **Pill targets.** The radio dot is 13 px high; the 44 px hit area is the pill label. The check measures the label for pills and the element itself otherwise.
- **Cut text.** `scrollWidth` flagged the speed pills of the shared player by 2 px (their transparent radio input is inset by -2 px). The check measures the boxes of visible text nodes instead, and keeps `scrollWidth` for buttons and links.
- **Local server.** Another agent's `vite preview` held port 4173 from a sibling worktree, so the first e2e runs measured that tree. The final runs used a temporary Playwright config on port 4273 (not committed, deleted) against this worktree's build.

**Total deviations:** 1 auto-fixed (Rule 1), 4 plan precisions. **Impact:** the only user-visible change is 8 more units of spacing between the curve labels.

## Issues Encountered

- The reduced-motion measurement cannot be shown non-vacuous by a full-motion twin: no component of module 2 writes a CSS animation or transition. The test asserts `data-motion="reduced"` and zero running animations, and says so in a comment.
- The repetition spec and the 10 000-deal states are slow (the replay e2e takes about 25 s alone); both set explicit timeouts.

## Verification

- `node web/scripts/audit-lockfile.mjs`: OK.
- `python3 -m unittest`: 192 tests OK. `python3 -m scripts.export_fixtures --check`: fixtures up to date.
- `npm --prefix web run check`: 0 errors, 0 warnings. `npm --prefix web test`: 64 files, 1883 tests passed.
- `npm --prefix web run build` and `check:dist`: OK. `e2e:list`: 384 tests, including 30 from `session.spec.ts` and `mobile.spec.ts`.
- Playwright (Chromium, user-space libraries), `session.spec.ts` and `mobile.spec.ts` on desktop and mobile projects, 4 workers: 30 passed.
- Acceptance criteria: `runRepetitions` 3, `matchResult` 14, `reload` 1 (session), `'estimation'` 2, `est-repetitions` 1, `reducedMotion` 1, `## Module 2 du simulateur` 1, `em_stop.json` 2, `kuhn_bayes/match.py` 1.

## Known Stubs

None.

## Threat Flags

None. T-03-37 (replay, ordering, streams), T-03-38 (explicit fixture limit in the README) and T-03-39 (390 px overflow, targets, cut text, labels) are mitigated as planned; T-03-SC: no package added, `npm ci` only.

## Next Phase Readiness

Phase 3 closing checks are in place. Human checks remain open: README read-through, and the 390 px visual quality of the tables, the 500-repetition dot plot, the four curves and the finger ergonomics of the sliders.

## Self-Check: PASSED

- FOUND: `web/tests/session.test.ts`, `web/e2e/session.spec.ts`, `web/e2e/mobile.spec.ts`, `web/src/ui/GainCurve.svelte`, `README.md`
- FOUND commits: `c37608a`, `2352be9`, `8e37db0`, `f195025`
