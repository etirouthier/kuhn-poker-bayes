---
phase: 02-module-1-inf-rence-visualis-e
plan: 18
subsystem: testing
tags: [playwright, e2e, accessibility, reduced-motion, mobile, readme]

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: "02-17 OutsideView and P2 strategy store; 02-16 #inf-freq; 02-06 reduced-motion guards; 02-09 outside.json fixture"
provides:
  - "e2e for #inf-exterieur: values read from outside.json, calculator P2 card without effect, impossible observation without NaN, P2 cursor resets both animations"
  - "WEB-08 closing net on the real page: keyboard-only walk, reduced motion (getAnimations empty), no state carried by colour alone"
  - "mobile.spec.ts at 390 px: inference anchor, every inf-* subsection, figure box overlap, 44 px targets"
  - "README section for module 1 and its Python reference"
affects: [phase 02 verification, CI Playwright run]

actuals:
  tokens: 8300
  tasks: 2
  commits: 2
plan_head_before: bf64e434754c96709dc1fabb7cc4a7540bb4f583
plan_head_after: acc7899c10ae8209df978c3d01c78cc8b8372b9d

tech-stack:
  added: []
  patterns:
    - "Expected probabilities come from fixtures (outside.json) through Rational.parse(...).toString(), never typed in a spec"
    - "Keyboard walk helper: tabTo(testid) presses Tab until the focused data-testid matches, expectFocusRing checks :focus-visible and a non-zero outline (own or label holder for transparent radios)"
    - "Reduced-motion proof is a measurement: #inference getAnimations({subtree:true}) is 0 under reduce and > 0 at a flowing message under full motion"
    - "Per-subsection counts are scoped (#inf-exterieur), since the page now has two players and six subsections"

key-files:
  created: []
  modified:
    - web/e2e/inference.spec.ts
    - web/e2e/mobile.spec.ts
    - README.md

key-decisions:
  - "No colour-only state: the colour test checks text, pictogram or shape (dashes plus flow arrowhead, done tick) per state at every step, and the legend for the elimination figure; the clique figure has no legend by design, its states carry a word and an icon"
  - "The two-line layout of the control bar at 390 px is not asserted by e2e (row wrapping depends on label widths and cannot be run here); the 44 px size, viewport containment and no horizontal scroll are asserted, the two lines are left to the human check"
  - "A full-motion sanity test (animations > 0 at a flowing message) accompanies the reduced-motion test so that an empty getAnimations cannot pass vacuously"

patterns-established:
  - "Closing e2e for a phase lives with the page-wide net (keyboard, motion, colour) in inference.spec.ts and the geometry checks in mobile.spec.ts"

requirements-completed: [WEB-08, INF-03]

coverage:
  - id: D1
    description: "On the real page the outside view follows the chosen moves and P2 strategy: out-win equals outside.json, the calculator P2 card has no effect, an impossible observation shows out-impossible without NaN, Nash restores out.p2.isnash, a P2 cursor change resets both animations to step 0 with the auto-reset announcement"
    requirement: INF-03
    verification:
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#mise puis « suit » donne la probabilite de la fixture ; « couche » donne 0 et le dit"
        status: not-run
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#observation impossible : bloc d'impossibilite sans NaN, curseurs et jetons actifs ; Nash rend le resultat"
        status: not-run
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#changer un curseur de J2 remet les deux animations a l'etape 0 et l'annonce (WEB-06)"
        status: not-run
    human_judgment: true
    rationale: "Playwright cannot run in this container (libnspr4 missing): the specs are type-checked and listed (e2e:list) and run in CI only; the unit-level proof of the same behaviour is in 02-17"
  - id: D2
    description: "WEB-08 on the real page: keyboard-only walk from the module navigation to the P2 cursor with a visible focus ring and an effect at each stop, reduced motion with no running CSS animation in #inference, no state carried by colour alone"
    requirement: WEB-08
    verification:
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#WEB-08 clavier seul : de la navigation du module au curseur de J2, focus visible et effet a chaque etape"
        status: not-run
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#WEB-08 mouvement reduit sur la page entiere"
        status: not-run
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#WEB-08 couleur : chaque etat des deux figures a un texte, un pictogramme, une forme ou une legende"
        status: not-run
    human_judgment: true
    rationale: "Full keyboard walk, system reduce-motion setting and colour independence need a real browser and a human pass at 390 px and 1280 px (plan human-check); e2e run in CI only"
  - id: D3
    description: "At 390 px: no horizontal page scroll on every inf-* subsection with the factor bubble, concordance, joint and outside tables open (also in English); no overlap between ve-figure node boxes or ct-figure boxes and chips; control bars, six P2 sliders and the approx counts keep 44 px targets"
    requirement: WEB-08
    verification:
      - kind: e2e
        ref: "web/e2e/mobile.spec.ts#390 px : chaque sous-section de #inference, bulle de facteur, concordance et detail exterieur ouverts, sans defilement horizontal"
        status: not-run
      - kind: e2e
        ref: "web/e2e/mobile.spec.ts#390 px : barres de controle, curseurs de J2 et effectifs cliquables gardent des cibles de 44 px"
        status: not-run
    human_judgment: true
    rationale: "Bounding boxes and scroll widths are measured, but legibility of chips and legends, quality of table scrolling and finger ergonomics are a human check; e2e run in CI only"
  - id: D4
    description: "README describes module 1 (#inference, what it shows, the exact methods and their agreement) and the Python reference (inference.py, outside.py, elimination.json, joint.json, outside.json, export_fixtures --check)"
    verification:
      - kind: command
        ref: "grep -c 'outside.json' README.md; grep -c '#inference' README.md"
        status: pass
    human_judgment: false

duration: 31min
completed: 2026-12-09
status: complete
---

# Phase 2 Plan 18: Closing e2e, WEB-08 net and README Summary

**Page-wide WEB-08 safety net (keyboard-only walk, measured reduced motion, no colour-only state), outside-view e2e driven by outside.json, 390 px geometry checks for `#inference`, and a README section for module 1 and its Python reference**

## Performance

- **Duration:** 31 min
- **Started:** 2026-12-09T13:46:00Z
- **Completed:** 2026-12-09T14:17:00Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments

- `inference.spec.ts` covers `#inf-exterieur` end to end: `out-win` equals the `outside.json` value for mise/suit, mise/couche, check/check, check/mise (none, suit, couche); the calculator's P2 card has no effect; all `p2-call-*` at 12 then couche shows `out-impossible` with no NaN and sliders and tokens still enabled; `out-p2-nash` restores `out.p2.isnash`; one P2 cursor change puts `ve-controls` and `ct-controls` back at step 0 with `ctl.reset.auto`; language toggle.
- WEB-08 closing: a keyboard-only test walks from the module navigation to `ve-next`, a `ve-chip-*`, `ct-play`, `jt-stage-none` (arrow keys from the checked radio), `fq-count-a1-V`, `out-a2-couche` and `p2-call-V`, asserting `:focus-visible`, a non-zero outline and the effect at each stop.
- Reduced motion: under `reducedMotion: 'reduce'` both controls report `data-motion="reduced"` and `getAnimations({subtree: true})` on `#inference` is empty at a flowing message, during playback and at the end; a full-motion twin asserts it is greater than zero, so the measure cannot pass vacuously.
- Colour: at every step of both animations each node, arc, clique box, separator and message has a word, a pictogram or a shape (dashes plus flow arrowhead, done tick), and the elimination figure's legend names each state present; a sweep checks no other `data-state` exists in `#inference`.
- `mobile.spec.ts`: `inference` in `ANCHORS` and the navigation loop; every `section[id^="inf-"]` at 390 px with bubble, all cells, concordance, joint and outside tables open (and in English), no overlap between `ve-node-*` boxes or `ct-*` boxes and chips at several steps, 44 px targets for both control bars, the six P2 sliders, the Nash button and the approx counts.
- README: module 1 section (where, six subsections, reduced motion and keyboard) and the Python reference.

## Task Commits

1. **Task 1: e2e of the outside view and WEB-08 closing** - `cc7b755` (test)
2. **Task 2: 390 px checks in mobile.spec.ts and module README** - `acc7899` (test)

**Plan metadata:** the SUMMARY commit that follows this file (`docs(02-18)`).

## Files Created/Modified

- `web/e2e/inference.spec.ts` - outside-view e2e (fixture-driven), keyboard walk, reduced motion, colour check
- `web/e2e/mobile.spec.ts` - `inference` anchor, subsection scroll checks, figure overlap, 44 px targets
- `README.md` - module 1 section and Python reference

## Decisions Made

See `key-decisions`. The two notable ones: the two-line control bar at 390 px is left to the human check rather than asserted (wrapping cannot be verified without running a browser), and a full-motion sanity test backs the reduced-motion measurement.

## Deviations from Plan

### Auto-fixed Issues

None for production code: no production file was touched.

**Plan interpretation notes (not deviations)**
- Task 1 item 4 asks for "un texte d'état visible ou une légende" next to each `data-state`. The clique figure has no legend, so for cliques and messages the test checks word, pictogram or shape (which is what `CliqueFigure` documents); the legend is checked where it exists (elimination figure).
- Task 2 item 1 mentions the control bar "sur deux lignes" in the truths. The e2e asserts 44 px targets, containment in the viewport and no horizontal scroll; the line count is not asserted.

**Total deviations:** 0 auto-fixed. **Impact on plan:** none.

## Issues Encountered

- Playwright cannot run here (libnspr4 missing): the new specs were validated by `svelte-check` and `tsc` (0 errors), by `e2e:list` (268 tests in 8 files, both projects), and by reading each component's actual markup for test ids, roles and class names. They run in CI.
- `npm --prefix web ci` was needed first (no `node_modules` in the worktree).
- One type-check error (`Element` has no DOM lib in the e2e tsconfig) was fixed by typing the helper off the evaluated element.

## Verification Run

- `node web/scripts/audit-lockfile.mjs`: OK
- `python3 -m unittest`: 146 tests OK
- `python3 -m scripts.export_fixtures --check`: fixtures up to date
- `npm --prefix web run check`: 0 errors, 0 warnings
- `npm --prefix web test`: 39 files, 1309 tests passed
- `npm --prefix web run build` and `check:dist`: OK
- `npm --prefix web run e2e:list`: 268 tests in 8 files; the new `inference.spec.ts` and `mobile.spec.ts` tests are listed for desktop and mobile
- Acceptance greps: `out-impossible` 3, `outside.json` 2 and `getAnimations` 1 and `p2-call-V` 6 in `inference.spec.ts`; `'inference'` 1 and `ve-figure` 2 in `mobile.spec.ts`; `outside.json` and `#inference` in `README.md`

## Known Stubs

None.

## Threat Flags

None. No production code, package or network surface was added; T-02-26 is mitigated by the closing e2e (keyboard, reducedMotion, colour, 390 px) plus the human check, and T-02-SC by the lockfile audit with no package added.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Phase 2 plans are complete. Remaining before closing the phase: the CI Playwright run of the new specs (they could not be executed here) and the human check of task 2: full `#inference` walk with the keyboard only at 390 px and 1280 px, system "reduce animations" on, no colour-only state, tables, figures, P2 sliders and clickable counts usable by finger.

## Self-Check: PASSED

- Modified files exist: `web/e2e/inference.spec.ts`, `web/e2e/mobile.spec.ts`, `README.md` (checked on disk).
- Commits exist on this branch: `cc7b755`, `acc7899`.

---
*Phase: 02-module-1-inf-rence-visualis-e*
*Completed: 2026-12-09*
