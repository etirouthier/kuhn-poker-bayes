---
phase: 02-module-1-inf-rence-visualis-e
plan: 14
subsystem: ui
tags: [svelte, clique-tree, message-passing, svg, accessibility, vitest, playwright, tdd]
status: complete

requires:
  - phase: 02-module-1-inf-rence-visualis-e
    provides: cliqueTrace and CtTrace with the computed calibrated flag (02-05), FactorShelf and FactorBubble typed on ShelfTrace (02-11, 02-12), PlayerControls and StepCaption with the ve|ct prefix (02-04), the elimination subsection and its situation key (02-13)
provides:
  - cliqueFrameAt and CliqueFrame in web/src/ui/anim/cliqueFrame.ts, a pure frame of box and message states per step
  - CliqueFigure.svelte, the SVG of the clique tree (ct-figure, ct-clique-1|2, ct-separator, ct-msg-1-2|2-1, markers ct-arrow and ct-arrow-flow)
  - ctTrace, ctPlayer, ctBubble and ctSituationKey in the inference store, distinct from the ve* ones
  - the #inf-cliques subsection of Inference.svelte, with the nav link inf.nav.cliques
  - ct.* keys (steps, figure, box states, size note) and inf.nav.cliques in fr and en
  - CtTrace.evidence, the observation the cliques were computed for
affects: [02-15, 02-17]

actuals:
  tokens: 21000
  tasks: 2
  commits: 3
plan_head_before: 22b786e6a34ce0dd7767bdc94d31f39887c148df
plan_head_after: e97ae802a39628cbf065fb132660dd542ffe8ad6

tech-stack:
  added: []
  patterns:
    - "A frame is a pure function of (trace, step); the calibrated mention and the calibrated box state depend only on the engine flag of the step"
    - "The two animations of the section share components but never state: own player, own bubble, own situation key, prefixed testids"
    - "A message is drawn with the unnormalized mark (dashed border and Sigma) in the SVG itself; its table and total mass live only in the factor bubble"

key-files:
  created:
    - web/src/ui/anim/cliqueFrame.ts
    - web/src/ui/CliqueFigure.svelte
    - web/tests/clique-frame.test.ts
    - web/tests/clique-figure.test.ts
  modified:
    - web/src/core/bn/trace.ts
    - web/src/core/kuhn/cliques.ts
    - web/src/state/inference.svelte.ts
    - web/src/ui/Inference.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/tests/inference-section.test.ts
    - web/e2e/inference.spec.ts

key-decisions:
  - "CtTrace carries `evidence` (variable to value), like VeTrace, because the start caption names the card and the action and cliqueFrameAt may only read the trace (Rule 3 deviation, see below)"
  - "Box key is the clique id as a string, message key is `${from}-${to}` read from the send steps; the separator is calibrated only when every clique box is"
  - "The calibrated mention is kept on every step whose flag is true (absorption by clique 1, read, normalise), not only on the absorption"
  - "The figure name follows NetworkGraph: aria-labelledby to the step caption, with ct.figure.alt as the aria-label fallback when no labelledby is given (no <title> with step numbers, which would put digits in the SVG text)"
  - "Clique table sizes (integers read from trace.cliques[].size) are written in the clique boxes as the plan asks; the no-digit SVG test removes them together with variable names, factor names and clique numbers, all of which come from the trace"
  - "Each PlayerControls shows the reduced-motion mention, so the existing e2e count of that mention is now scoped to #inf-elimination and a twin test is scoped to #inf-cliques"

patterns-established:
  - "A second animation reuses PlayerControls, StepCaption, FactorShelf and FactorBubble by prefix; only the figure and the frame are new"

requirements-completed: [INF-06, WEB-06]

coverage:
  - id: D1
    description: "cliqueFrameAt gives, per step, which clique sends or absorbs, which message flows (1-2 then 2-1), and the calibrated state and mention only when the engine flag is true; a false flag never shows them"
    requirement: INF-06
    verification:
      - kind: unit
        ref: "web/tests/clique-frame.test.ts"
        status: pass
      - kind: unit
        ref: "web/tests/inference-section.test.ts#la mention coherentes et l etat des boites n apparaissent qu a l absorption qui etablit la coherence"
        status: pass
    human_judgment: false
  - id: D2
    description: "CliqueFigure draws the stacked cliques and separator with two message lanes; each message chip carries the unnormalized mark, no digit appears in the SVG text beyond trace-derived names, clique numbers and sizes, every state has a word or an icon, and dashes do not animate in reduced motion"
    requirement: INF-06
    verification:
      - kind: unit
        ref: "web/tests/clique-figure.test.ts"
        status: pass
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#mouvement reduit, arbre de cliques"
        status: not-run
    human_judgment: false
  - id: D3
    description: "A message opens in the bubble as a raw table with its total mass 24 (read from the Python fixture in the e2e), labelled unnormalized, with no distribution label and no normalized table next to it"
    requirement: INF-06
    verification:
      - kind: unit
        ref: "web/tests/inference-section.test.ts#la bulle d un message est une table brute avec sa masse totale"
        status: pass
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#un message est une table brute"
        status: not-run
    human_judgment: false
  - id: D4
    description: "The clique-tree player has the same controls as the elimination one, resets to step 0 paused when the situation changes, and the two players, bubbles and situation keys are independent (changing the elimination order does not reset the tree)"
    requirement: WEB-06
    verification:
      - kind: unit
        ref: "web/tests/inference-section.test.ts#section #inference, sous-section #inf-cliques"
        status: pass
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#les deux lecteurs sont independants"
        status: not-run
    human_judgment: false
  - id: D5
    description: "An impossible observation ends the tree animation on Normalisation refusee with ct.s.impossible.c, no posterior and no NaN"
    requirement: INF-06
    verification:
      - kind: unit
        ref: "web/tests/inference-section.test.ts#observation impossible : la derniere etape est Normalisation refusee"
        status: pass
      - kind: e2e
        ref: "web/e2e/inference.spec.ts#observation impossible : l arbre se termine par Normalisation refusee"
        status: not-run
    human_judgment: false
  - id: D6
    description: "At 390 px the stack clique 1, separator, clique 2 is readable, the message chips overlap no box, and the messages read in the right direction during playback"
    requirement: WEB-06
    verification: []
    human_judgment: true
    rationale: "Plan human-check; the geometry is fixed in the viewBox and chips sit outside the separator, but legibility at 390 px needs a browser (Chromium cannot run in this container)"

duration: 28 min
completed: 2026-12-09
---

# Phase 02 Plan 14: Clique tree animation Summary

**The clique-tree trace of plan 02-05 is now an animated `#inf-cliques` subsection: a dedicated SVG figure, the same player, caption, shelf and bubble as the elimination (prefix `ct`), messages always shown as raw unnormalized tables, and the "consistent" mention gated by the engine's computed flag.**

## Performance

- **Duration:** 28 min
- **Started:** 2026-12-09T12:41:00Z
- **Completed:** 2026-12-09T13:09:00Z
- **Tasks:** 2
- **Files modified:** 12 (4 created, 8 modified)

## Accomplishments

- `cliqueFrameAt(trace, step)` is pure: it reads `kind`, `from`, `to`, `drop` and `calibrated` of the step and nothing else. Boxes go `idle`, `send`, `absorb`, then `calibrated` for good once the engine flag is true. Messages `1-2` and `2-1` go `idle`, `flow`, `done`. With the flag false (synthetic trace) no box is calibrated and `extra` is null at every step.
- `CliqueFigure.svelte` stacks clique 1 (328 x 72), the separator (112 x 48) and clique 2 in a `0 0 360 296` viewBox, with a downward lane on the left and an upward lane on the right so that the message chips never touch a box. Chips carry a dashed 2 px border and a Sigma. State words (`envoie`, `absorbe`, `cohérente`) and pictograms double the colours.
- The `#inf-cliques` subsection reuses `PlayerControls`, `StepCaption`, `FactorShelf` and `FactorBubble` with `prefix="ct"`, with its own `ctPlayer`, `ctBubble`, announcement region (`ct-bubble-status`) and a situation key that leaves out the elimination order.
- Opening `ct-chip-mu_2_1` at the calibration step shows a raw table of 24 ones with total mass 24, the `non normalisé` badge and note, and never the distribution badge.
- An impossible observation (J1 never bets V or D, J2 holds R and sees a bet) ends on `ve.s.impossible.t` / `ct.s.impossible.c`; no posterior, no NaN.

## Task Commits

1. **Task 1 RED:** `6b4a332` (test) - failing tests for the frame and the figure, with minimal stubs so the target tests ran and failed on their assertions
2. **Task 1 GREEN:** `40a5cae` (feat) - `cliqueFrameAt`, `CliqueFigure`, `CtTrace.evidence`, `ct.*` keys
3. **Task 2:** `e97ae80` (feat) - state, `#inf-cliques`, SSR and e2e tests

## TDD notes

- RED: `npm --prefix web test -- clique-frame clique-figure` ended with 15 failed, 3 passed (the 3 are source-text guards on a stub). The stubs threw `cliqueFrameAt: pas encore implemente` and rendered an empty svg, so the target tests executed and failed on missing behaviour, not on import or syntax errors. `workflow.tdd_mode` is off for this project and the plan is `type: execute`, so the `tdd-red-evidence` classifier was not run.
- GREEN: the same command, with `anim-static` and `i18n`, ended with 4 files and 52 tests passed.
- No REFACTOR commit.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `CtTrace` had no `evidence` field**
- **Found during:** Task 1 (writing the start caption `ct.s.start.c` with `{c2: {card}, a1: {action}}`)
- **Issue:** the plan says `cliqueFrameAt` reads only the trace, but `CtTrace` carries no record of the card and action it was computed for (unlike `VeTrace.evidence`), so the start phrase could not name them without a second input.
- **Fix:** added `evidence: Record<string, string>` to `CtTrace` and returned the existing local `evidence` object from `cliqueTrace`. Additive; the 02-05 tests and goldens still pass.
- **Files modified:** `web/src/core/bn/trace.ts`, `web/src/core/kuhn/cliques.ts`
- **Commit:** `40a5cae`

**2. [Rule 1 - Bug] Reduced-motion e2e counted one mention, the page now has two**
- **Found during:** Task 2 (adding a second `PlayerControls`)
- **Issue:** each `PlayerControls` renders `ctl.reduced` under reduced motion; the existing e2e asserted `toHaveCount(1)` on the whole page and would have failed in CI.
- **Fix:** scoped the three assertions to `#inf-elimination` and added a twin test scoped to `#inf-cliques`.
- **Files modified:** `web/e2e/inference.spec.ts`
- **Commit:** `e97ae80`

### Choices where the plan and the UI spec disagree

- The UI spec says the figure `<title>` is `ct.figure.alt` and also that the SVG holds no number. `ct.figure.alt` carries the step numbers, so the figure follows `NetworkGraph`: `aria-labelledby` to the caption title, `ct.figure.alt` as the `aria-label` fallback without `labelledby`. Same choice as 02-06.
- The plan puts table sizes in the clique boxes while the UI spec lists the clique number as the only number. The sizes are integers read from `trace.cliques[].size`, not game probabilities. The no-digit test strips them together with the other trace-derived words and fails on any other digit.
- The task 2 key list (`inf.nav.cliques`, `ct.title`, `ct.intro`, `ct.size.note`) was added in the task 1 commit with the other `ct.*` keys so that the dictionaries stayed in one coherent edit.

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug) plus 3 documented choices. **Impact:** none on scope; `CtTrace.evidence` is the only change outside the plan's file list.

## Verification

- `npm --prefix web test`: 36 files, 1237 tests passed.
- `npm --prefix web run check`: 0 errors, 0 warnings.
- `npm --prefix web run build` and `check:dist`: OK.
- `node web/scripts/audit-lockfile.mjs`: OK; `python3 -m unittest`: 146 tests OK; `python3 -m scripts.export_fixtures --check`: fixtures up to date.
- `npm --prefix web run e2e:list`: `inference.spec.ts` lists 92 entries across projects, including the new clique specs. The e2e specs could not run here (Chromium needs libnspr4); they run in CI.
- Acceptance greps: `cliqueFrameAt`, `viewBox="0 0 360 296"`, `ct-msg-`, `calibrated` in the frame test, `'ct.s.calibrated'`, `id="inf-cliques"`, `export const ctPlayer`, `'inf.nav.cliques'` and `ct-chip-mu_2_1` all return 1 or more.

## Known Stubs

None. The only stubs of this plan were the RED-commit placeholders, replaced in `40a5cae`.

## Threat Flags

None. No new endpoint, input or storage; T-02-15 and T-02-33 are mitigated and tested (flag-false trace, independent players and keys).

## Issues Encountered

None blocking. The 390 px human check (D6) is left to the end-of-phase verification.

## Next Phase Readiness

Ready for 02-15: `ctTrace().posterior` and the `mass` and `post` factors are available for the three-method agreement panel.

## Self-Check: PASSED

- Files: `web/src/ui/anim/cliqueFrame.ts`, `web/src/ui/CliqueFigure.svelte`, `web/tests/clique-frame.test.ts`, `web/tests/clique-figure.test.ts` exist.
- Commits `6b4a332`, `40a5cae`, `e97ae80` are ancestors of HEAD.
