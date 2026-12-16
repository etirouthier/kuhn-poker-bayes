---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
plan: 06
subsystem: core-posterior
tags: [session, streams, hidden-card, mar, learning-indicator, typescript, vitest]

requires:
  - phase: 04-02
    provides: streams truth/deal/play, PRIORS, PARAM_IDS
  - phase: 04-04
    provides: ObservedHand, toEstHand, posteriorAt
  - phase: 03
    provides: drawScripts, playScript, countPatterns, patternEntries
provides:
  - session.ts: drawJ1, stageOneScripts, stageTwoScripts, toObserved, observe, openStageTwo, learnerP2, resolveStageTwo
  - learning.ts: LearnState, learningStates (LIVE-10)
affects: [04-08, 04-11, 04-12, 04-14]

actuals:
  tokens: 7400
  tasks: 3
  commits: 5
plan_head_before: fcab9bc304ed3c118e2bf5e4edd6ef7b4c26d703
plan_head_after: 3f2ed24699b35affb5fca84351dddb46d63a3b2f

tech-stack:
  added: []
  patterns:
    - "everything random is a pure function of (seed, position): three distinct streams, stable prefixes"
    - "hidden card unreadable by construction: ObservedHand built without the c1 property"
    - "metamorphic test: swap the hidden card in the script, the observed hand and the counts do not move"
    - "indicator oracle written in the test as a direct walk over the hands, never over the pattern counts"

key-files:
  created:
    - web/src/core/posterior/session.ts
    - web/src/core/posterior/learning.ts
    - web/tests/posterior-deals.test.ts
    - web/tests/posterior-learning.test.ts
  modified: []

key-decisions:
  - "drawJ1 reads 18 uniforms of the truth stream (a-th smallest of a + b - 1, in PARAM_IDS order) from the spec prior only, so changing the displayed prior never changes J1"
  - "toObserved is exported next to observe: stage 1 and stage 2 build the learner's hand through the same function, so the 'no c1 on a hidden path' rule has a single implementation"
  - "learnerP2 gives probability 1 to the chosen reply and Nash elsewhere; a reply illegal after a1 is a RangeError, and resolveStageTwo checks the played reply equals the chosen one"
  - "theta_c occasions = hands where J2's card is not c (the hands that can be a hand of J1 with c); phi_c occasions = J1 checked and J2's card is not c, as in 04-UI-SPEC"

requirements-completed: [LIVE-01, LIVE-03, LIVE-05, LIVE-10]

duration: 40min
completed: 2026-12-16
status: complete

coverage:
  - id: D1
    description: "J1 is drawn from the generation law with the truth stream: stable per seed, mean of theta_V 1/4 and of theta_R 3/4 within 4 standard errors over 2 000 seeds"
    requirement: LIVE-01
    verification:
      - kind: unit
        ref: "web/tests/posterior-deals.test.ts#drawJ1 : la vraie CPD de J1 vient de la loi de generation"
        status: pass
    human_judgment: false
  - id: D2
    description: "Stage 1 plays J1 against NASH_P2 on deal-stream scripts with a stable prefix; the posterior at hand k is the same stepwise, by jumps of 10 and 100, or at once (k = 0, 10, 110, 237)"
    requirement: LIVE-03
    verification:
      - kind: unit
        ref: "web/tests/posterior-deals.test.ts#stageOneScripts : prefixe stable; posterior a la main k : independant du chemin"
        status: pass
    human_judgment: false
  - id: D3
    description: "A hidden hand has no c1 property; metamorphic test: replacing the hidden card in the script leaves the observed hand, the counts and the posterior (k = 200) unchanged"
    requirement: LIVE-01
    verification:
      - kind: unit
        ref: "web/tests/posterior-deals.test.ts#carte cachee : jamais dans la main observee"
        status: pass
    human_judgment: false
  - id: D4
    description: "Stage 2 draws its scripts from the play stream: prefix stable on 200 seeds, no (uA1, uTie, uA3) triplet shared with the 500 hands of stage 1, first numbers of deal and play differ, IN-01 overlap 0.30 % of 10 000 seeds (bound 1 %)"
    requirement: LIVE-05
    verification:
      - kind: unit
        ref: "web/tests/posterior-deals.test.ts#etape 2 : donnes du flux play, distinct de deal"
        status: pass
    human_judgment: false
  - id: D5
    description: "Learner reply and Nash played on the same script, both gains integers from -2 to 2; hidden hands of stage 2 carry no c1"
    requirement: LIVE-05
    verification:
      - kind: unit
        ref: "web/tests/posterior-deals.test.ts#joue exactement la reponse choisie; une main cachee de l etape 2 n a pas de c1"
        status: pass
    human_judgment: false
  - id: D6
    description: "LIVE-10 indicator computed from pattern counts: theta always, phi pending/fed/unfed with shown, hidden and occasions, equal to a direct count over the hands (500 hands under Nash, several seeds and lengths, 20 stage-2 hands that never bet after a check), and the mean of an unfed phi equals a/(a+b) to 1e-15"
    requirement: LIVE-10
    verification:
      - kind: unit
        ref: "web/tests/posterior-learning.test.ts"
        status: pass
    human_judgment: false
---

# Phase 4 Plan 06: Session of module 3 and learning indicator Summary

**Pure session of the online posterior: J1 drawn from the generation law by order statistics on the `truth` stream, stage 1 on `deal` scripts and stage 2 on `play` scripts with stable prefixes, a hidden card that cannot be read because the observed hand is built without the field, learner and Nash played on the same script, and the LIVE-10 indicator computed on the pattern counts.**

## Performance

- **Duration:** about 40 min
- **Tasks:** 3 (1 tracer, 2 TDD)
- **Files:** 4 created, none modified (two pure modules, two test files)

## Accomplishments

- `session.ts`: `drawJ1(seed)` (18 uniforms, order statistics, `spec` prior only); `stageOneScripts` and `stageTwoScripts` delegate to `drawScripts` on the `deal` and `play` streams (n = 0 gives the empty list); `observe` and `toObserved` erase `c1` on paths 1 and 4 by building the object without the property; `openStageTwo`, `learnerP2`, `resolveStageTwo` play the learner's reply and Nash on the same script and return realised integer gains only (no value of a decision under J1's true CPD, Pitfall 8).
- `learning.ts`: `learningStates(counts)` reads only the pattern cells. theta_c is `always`; phi_c is `pending` without an occasion (J1 check, J2's card not c), `fed` if J2 bet after one, `unfed` otherwise, each with `shown`, `hidden`, `occasions`.
- Tests: 20 in `posterior-deals.test.ts`, 9 in `posterior-learning.test.ts`. Full suite 71 files, 2 054 tests; `npm --prefix web run check` 0 errors.
- IN-01 measurement (to report as the plan asks): over 10 000 seeds, 30 seeds (0.30 %) have a repeated value between the first 2 500 numbers of `deal` and of `play` at any offset; the test bound is 1 %. That figure is mostly accidental value coincidences (2 500 x 2 500 / 2^32 is 0.15 % for independent lists), not stream overlap.

## Task Commits

1. Task 1 (tracer): `e914cc5` feat
2. Task 2: `d57edad` test (RED), `c4bbdd2` feat (GREEN)
3. Task 3: `ff6d5d2` test (RED), `3f2ed24` feat (GREEN)

## TDD record (tasks 2 and 3)

`workflow.tdd_mode` is not enabled and the plan is `type: execute`, so `check tdd-red-evidence` was not run; RED was inspected by hand.

- **RED task 2:** 5 of 20 tests failed on the stub (`openStageTwo: pas encore implemente`): open, a1 independence, played reply and gains, illegal reply, hidden hands. The prefix, triplet, first-number and IN-01 tests were already green because `stageTwoScripts` belongs to the tracer; they act as characterisation tests.
- **RED task 3:** 8 of 9 tests failed on the stub; the `posteriorAt` mean test of an unfed phi was already green (it depends on 04-04 only).
- **GREEN:** one test of mine was wrong, not the code: I expected phi_R `pending` after a check-bet-call hand with c2 = D, but J2's card D is not R, so the hand is an occasion that is fed (the contract definition); the test was corrected in the GREEN commit.
- No REFACTOR commit.
- Tracer feedback gate: `human_verify_mode` is end-of-phase and the tracer verify is automated only; it was re-run (vitest posterior-deals and purity, svelte-check, tsc) and passed before expansion.

## Decisions Made

- `toObserved` is exported (not in the plan's contract): one construction of the learner's hand for both stages.
- The metamorphic test swaps the hidden card in the script and gives the new card the old card's probabilities for that hand. A plain swap would change J1's decision (the CPD depends on the card), hence the hand itself, which tests nothing about the hidden card.
- The k = 500 check compares counts; the posterior at 500 hands under Nash may exceed `EXACT_BUDGET` (plan 04-04), so the exact posterior is compared at k = 200 and at 500 only as "same result or same error".
- theta_c `occasions` (not specified in the contract): hands where J2's card is not c.

## Deviations from Plan

**1. [Rule 3 - Blocking] Test run command**
- The plan's verify calls `npm --prefix web test -- posterior-deals purity`; `web/node_modules` was absent in the fresh worktree, so `npm ci` (approved lockfile, no package added) ran first.

**2. [Plan precision] Timeouts**
- Heavy tests use a numeric third argument (Vitest 4 and later), as recorded in 04-04.

**Total deviations:** 2 (1 Rule 3, 1 plan precision). **Impact:** none on the contract.

## Issues Encountered

- Under Nash, 500 hands may exceed the exact budget (04-04 asserted a switch between 250 and 550 hands). The session does not depend on it; 04-05 supplies the Gibbs branch of `posteriorAt`.

## Known Stubs

None.

## Threat Flags

None. T-04-12 mitigated (type without `c1`, `observe` builds the object without the property, `'c1' in hand` test, metamorphic test); T-04-13 mitigated (`play` stream, triplet disjointness and IN-01 measure); no package added (T-04-SC).

## Next Phase Readiness

04-08, 04-11, 04-12, 04-14 can import `drawJ1`, `stageOneScripts`, `stageTwoScripts`, `observe`, `openStageTwo`, `resolveStageTwo`, `learnerP2` from `web/src/core/posterior/session.ts` and `learningStates` from `learning.ts`. The stage-1 posterior to display is `posteriorAt(countPatterns(observed.slice(0, k).map(toEstHand)), prior, seed)`.

## Self-Check: PASSED

- Files present: `session.ts`, `learning.ts`, `posterior-deals.test.ts`, `posterior-learning.test.ts`.
- Commits `e914cc5`, `d57edad`, `c4bbdd2`, `ff6d5d2`, `3f2ed24` are ancestors of HEAD.
- Acceptance greps: `export function drawJ1` 1, `'truth'` 1, metamorphic in the deals test 3, `export function resolveStageTwo` 1, `'play'` 1, `expected|espérance` in session.ts 0, `export function learningStates` 1, `'unfed'` 2.
- Verification: `npm --prefix web test` (71 files, 2 054 tests) and `npm --prefix web run check` (0 errors) pass.
