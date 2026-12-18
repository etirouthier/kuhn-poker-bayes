---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
verified: 2026-12-18T15:00:00Z
status: human_needed
score: 12/12 must-haves verified
covered_files:
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-01-PLAN.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-01-SUMMARY.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-02-PLAN.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-02-SUMMARY.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-03-PLAN.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-03-SUMMARY.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-04-PLAN.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-04-SUMMARY.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-05-PLAN.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-05-SUMMARY.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-06-PLAN.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-06-SUMMARY.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-07-PLAN.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-07-SUMMARY.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-08-PLAN.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-08-SUMMARY.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-09-PLAN.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-09-SUMMARY.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-10-PLAN.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-10-SUMMARY.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-11-PLAN.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-11-SUMMARY.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-12-PLAN.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-12-SUMMARY.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-13-PLAN.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-13-SUMMARY.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-14-PLAN.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-14-SUMMARY.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-15-PLAN.md
  - .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-15-SUMMARY.md
  - README.md
  - kuhn_bayes/posterior.py
  - scripts/export_fixtures.py
  - web/src/core/posterior/actionValue.ts
  - web/src/core/posterior/constants.ts
  - web/src/core/posterior/gibbs.ts
  - web/src/core/posterior/learning.ts
  - web/src/core/posterior/mixture.ts
  - web/src/core/posterior/posterior.ts
  - web/src/core/posterior/session.ts
  - web/src/core/posterior/special.ts
  - web/src/state/live.svelte.ts
  - web/src/state/liveplay.svelte.ts
  - web/src/ui/Live.svelte
  - web/src/ui/LiveGainCurve.svelte
  - web/src/ui/LivePlay.svelte
  - web/src/ui/RevealReport.svelte
  - web/tests/fixtures/posterior.json
covered_digest: "v4:sha256:efd519b1706bd306a662731d10b60132889e9bd494acd5765085161b0488e609"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Gibbs histogram legibility near the edges. Play stage 1 past the switch (about hand 364 to 400 under the default seed), then read the six density cards, in particular a parameter whose posterior piles up near 0 or 1 (phi_R, theta_V)."
    expected: "The 40-bin step histogram drawn for a Gibbs result stays readable at the borders (no clipped bar, no empty last bin read as a density of 0), and it is visibly a histogram of draws, not a smooth exact curve."
    why_human: "Visual legibility of a drawing. The numbers (mean, interval) come from the Rao-Blackwell mixture and are tested; only the shape of the histogram is a drawing."
  - test: "Reveal report sentences under the three priors. For each of the three priors (spec, flat, wrong), play some hands, click 'Reveler J1' and read the six sentences, the count, the waiting text and the edge warning, in FR and EN."
    expected: "Only the 'spec' prior speaks of average coverage over J1 drawn from the generation law (D-22). The 'flat' and 'wrong' priors promise no coverage. The in/out verdict per parameter matches the truth marks on the densities and bands. Sentences are natural, with correct typography."
    why_human: "Wording and tone cannot be judged by grep. The verdict logic (inside, insideSince, revealSummary) is tested; the choice of copy per prior is only structurally tested."
  - test: "LIVE-10 wording after 10 hands that never bet after a check. In stage 2, play 10 hands choosing 'check' every time J1 has checked, then read the learning cell of each phi."
    expected: "The phi cells that had an occasion (J1 checked with that card shown) but no J2 bet read as 'not learnable with the current strategy' (the `live.learn.unfed.long` copy: J1 checked k times and you never bet after that check), with the two counts of D-21. Cells with no occasion read as 'no occasion yet', not as 'unfed'."
    why_human: "The meaning and clarity of the sentence, and the IN-A02 semantics change (a revealed hand with another card is no occasion), need a reader."
  - test: "390 px readability of both sections by finger. At 390 px wide (real phone or devtools), operate #apprentissage and #jouer-j2: player, jumps, prior and seed, the six cards, the table, the action cards, the gain curve, the reveal."
    expected: "Text is legible, targets are comfortable (44 px), nothing overflows horizontally, tables scroll inside their region, the two action cards stack."
    why_human: "Automated e2e checks overflow and target size (mobile.spec.ts, live-a11y.spec.ts, 495 passed); legibility and comfort by finger are subjective."
  - test: "README Module 3 promises nothing beyond what the tests prove. Read README.md section 'Module 3 du simulateur' against the code. Known drift to resolve: the README says stage 2 shows 'le gain cumule et celui de Nash sur les memes donnes' without saying that the Nash curve appears only after 'Reveler J1' (user decision 2026-12-18, WR-B02)."
    expected: "Every claim (coverage figures 0,949 / 0,947 / 0,948, the badge at hand 400, the tolerances 0,02 and 0,03, the gain curve) is backed by a named test, and the Nash-after-reveal rule is stated."
    why_human: "Editorial judgement of what the README may promise; the Nash drift needs a one-line decision by the author."
  - test: "MethodBadge borders and 'no action looks recommended' on the real page. Open #jouer-j2 with the page really rendered; compare the three badges (exact: solid, Gibbs: dashed, par tirages: double) and look at the two action cards of several decisions."
    expected: "The three borders are distinguishable without colour at normal zoom; the two action cards have the same visual weight whatever their values, with no highlight, ordering or wording that favours one (D-13)."
    why_human: "Distinguishing a 3 px double border from a 2 px solid one and perceived emphasis are visual judgements. Code review found no highlight or sort by value in ActionIntervals, ActionValueCard or LiveHand."
  - test: "Behaviour changes from the review fixes, read once on the real page. CR-B01: start a +100 jump, scroll to #jouer-j2 and try to decide while it computes (the card is aria-disabled, a press announces live.busy), then decide after it ends; the stage-1 reader and the starting posterior must not move afterwards. WR-B01: press Play, then 'Arreter le calcul'; playback must stop for good. WR-A02: play a long skewed game and check that nothing freezes. IN-A02: confirm the new fed/pending/unfed states of phi match what you expect. WR-B02: before 'Reveler J1' read the DOM of #jouer-j2; no Nash curve, number, row or gap; after the reveal they appear."
    expected: "All five behave as described in 04-REVIEW-FIX.md. In particular no trace of Nash appears before the reveal, and the hand header 'Posterior de depart: n mains' never changes after the first decision."
    why_human: "04-REVIEW-FIX.md marks each of these 'requires human verification' (state machine, loop bounds, semantics change, privacy invariant). Unit and e2e tests exist and pass, but the author asked for a human read."
---

# Phase 4: Module 3, posterior en ligne et partie humaine Verification Report

**Phase Goal:** As a learner, I want to play J2 against a hidden J1 while my posterior updates after every hand, so that I see Bayesian learning at work. (mode: mvp)
**Verified:** 2026-12-18 at HEAD bc3fd9d (working tree clean except the untracked `.planning/state.json`)
**Status:** human_needed
**Re-verification:** No, initial verification

Every automated truth is verified in the code. Status is `human_needed` only because the requested human items remain (visual and wording judgements, plus five behaviour changes made by review fixes that the fixer marked "requires human verification"). No gap, no blocker.

## Goal Achievement

The goal-backward chain holds end to end. A hidden J1 is drawn from the generation law (`drawJ1`, stream `truth`). The posterior of its six parameters is computed after every hand by an exact Beta-product mixture below `EXACT_BUDGET` and by multi-chain Gibbs above it. The learner plays J2 with values and intervals read from that posterior. Python oracle, fixture and CI check close the "numbers are right" loop. The hidden card is never read by the engine.

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | SC1 / LIVE-01, LIVE-02: a game draws J1 from the generation law and hides it; the learner chooses the prior (generation law, flat, over-confident wrong); the true CPD is revealed on demand | VERIFIED | `session.ts` `drawJ1` draws 6 Betas from `PRIORS.spec` on the `truth` stream, independent of the chosen prior. `priors.ts` equals D-17 and equals `PRIORS` in `kuhn_bayes/posterior.py` (spec (1,3)(2,2)(3,1) x2, flat (1,1), wrong (1,19)/(19,1)). `live.svelte.ts` `setLivePrior` (refused when locked), `revealLive`, `revealedJ1()` (null before reveal). Wired in `Live.svelte` (PriorPicker, SetupPanel) and `App.svelte`. `live-setup`, `live-reveal` unit and e2e specs pass (full e2e 495 passed). |
| 2 | SC2 / LIVE-03, LIVE-04: stage 1, J2 plays Nash, the six-parameter posterior updates each hand, hidden cards included, with credible interval and an "exact" or "approche (Gibbs)" badge | VERIFIED | `session.ts` `stageOneScripts` + `observe` against `NASH_P2`; `live.svelte.ts` `dataFor` builds cumulative pattern counts, `drive`/`computeOne` compute positions 0 to 500 in order with a generation token. `posterior.ts` `posteriorAt` returns `method`, equal-tail 2.5/97.5 % interval and density. `PosteriorNumber` carries `MethodBadge` for every number; `live-static`, `live-board`, `posterior-number` tests pass. |
| 3 | SC3 / REF-04: on small datasets the displayed posterior equals the exact Python reference (Beta-product mixture), exported as a fixture and checked in CI; an approximation is never presented as exact | VERIFIED | `kuhn_bayes/posterior.py` is an independent brute-force `Fraction` oracle (assignments, exact weights summing to 1, exact CDF and mean). `web/tests/fixtures/posterior.json` is regenerated and `python3 -m scripts.export_fixtures --check` returned "fixtures a jour" (rerun here). `golden.posterior.test.ts` and `golden.actionvalue.test.ts` pass (rerun here, 37 tests with learning and reveal). Python `test_posterior` and `test_fixtures` pass (61 tests, rerun here). Method is a property of each result (`method: 'exact'|'gibbs'`), the switch is announced (`noteShownPosition`), and `PosteriorNumber` takes the method as a prop from the engine, never from the displayed step. Gibbs numbers come with split R-hat (`diag`). CI on ci/phase-04 at bc3fd9d: success. |
| 4 | SC4 / LIVE-05, LIVE-06: the learner plays J2 hand by hand and sees, for each action, the expected gain with a credible interval from the posterior | VERIFIED | `liveplay.svelte.ts` `decide`, `nextHand`, `startCompute` computes `actionValuesAt` on posterior counts (stage-1 counts at the frozen position + stage-2 hands). `actionValue.ts` implements D-18 (mean of `V_a(theta, phi)` over posterior draws, equal-tail 95 %), D-20 (7 of 12 values constant, exact integers, no interval, no method), the draws deterministic by seed. `LiveHand.svelte` wires `ActionIntervals` and `ActionValueCard`; the code has no highlight, sort or "best" wording (grep found none). `golden.actionvalue`, `posterior-action`, `liveplay-*` tests pass. |
| 5 | SC5 / LIVE-10: an indicator flags a parameter that cannot be learned with the current strategy (e.g. phi when J2 never bets after a check) | VERIFIED | `learning.ts` `learningStates`: phi_c is `unfed` iff J1 checked with c possible (occasions > 0) and no J2 bet reached it (`shown + hidden === 0`), `pending` without occasion, `fed` otherwise. Read from pattern counts only. Stage 2 uses `playLearning()` on the learner's own counts (D-16), not Nash. Shown in `PosteriorTable` (D-21: shown and hidden counts). `posterior-learning.test.ts` passes (hand-walk oracle plus invariant `fed <=> shown + hidden > 0` over four seeds). Wording is a human item. |
| 6 | D-11 / MAR: neither engine nor interface ever reads a hidden J1 card | VERIFIED | `ObservedHand` has no `c1` field for hidden hands (`stats.ts`, `session.toObserved`). `sufficientStats` refuses a card on a hidden path. Python `sufficient` never reads `c1` of a hidden hand. Metamorphic tests in `posterior-deals.test.ts` (replace the hidden card by the other candidate: same observed hand, same counts, same posterior at k = 200) pass. `liveTrueJ1` is read only inside the store to simulate J1's answers; no component reads it, components use `revealedJ1()`/`revealedTruth()` (null before reveal). |
| 7 | D-03, D-22: the reveal puts the true value on densities and bands, says per parameter whether it is inside the 95 % interval, and promises coverage only for the generation-law prior | VERIFIED | `reveal.ts` (`inside`, `insideSince`, `revealSummary`, decided by the engine, not by copy), `RevealReport.svelte` (`wellSpecified = live.prior === 'spec'`; `live.reveal.expect.spec` vs `.other`), `TruthNumber`, truth marks in `PosteriorDensity`/`PosteriorBand`. `posterior-calibration.test.ts` measures coverage (README: 0,949 / 0,947 / 0,948; edge case phi_R > 0,98 and wrong prior bounded). Copy quality is a human item. |
| 8 | D-12, D-19 / CR-B01: from the first decision the prior, seed and "Nouveau J1" are locked and the stage-1 reader and its starting posterior never move again; "Recommencer" is confirmed inline | VERIFIED | `lockLive` cancels the stage-1 compute, pauses the reader and drops the target (`abandonTarget`); `drive()` skips `settle()` when `live.locked`; `LiveHand` disables action cards while `live.busy`. Code read in `live.svelte.ts` lines 265-311 and 395-400. `live-store.test.ts` (lock in the middle of a +200 jump, lock after a pending step) and `liveplay-store.test.ts` pass (rerun here, 107 tests over six files). The e2e for the busy card exists and was part of the 495 passed. |
| 9 | D-15 and user decision 2026-12-18: cumulative gain of the learner and of Nash on common deals; Nash cumulative hidden until "Reveler J1" | VERIFIED | `LiveGainCurve.svelte` gates on `live.revealed`: before it only the `you` series, no Nash polyline, number, row, marker, gap or scale (lines 37-44, 109-121). `liveplay.svelte.ts` keeps `gains.nash` and `resolveStageTwo` plays Nash on the same script; `nashJ2` and the per-hand accessors are removed. SSR and e2e tests assert no `[data-testid*=nash]` before the reveal (`liveplay-charts`, `live-play-gain.spec.ts`). Residual noted below: `cumulativeGains().nash` and `gainSeries().nash` still exist in the store. |
| 10 | D-13, D-18, D-20: no advice; values are the posterior mean of `V_a`, constants shown as exact integers without method mark, others marked "par tirages" or "approche (Gibbs)" | VERIFIED | `actionValue.ts` header and body: entries in `legalA2(a1)` order, never sorted, nothing compares two actions; `ActionValueEntry` kind `constant` (a `Rational`) or `posterior` with `method`. Visual neutrality is a human item. |
| 11 | D-07, D-10, D-23: exact while the mixture fits the measured budget, then Gibbs; switch announced; 4 chains x 1200 sweeps (200 warm-up), split R-hat threshold 1.05; 3 decimals exact, 2 for Gibbs and draws | VERIFIED | `constants.ts` `EXACT_BUDGET = 1e6` (re-measured in the review fix), `GIBBS_CHAINS = 4`, `GIBBS_ITERS = 1200`, `GIBBS_BURN = 200`, `DIAG_MAX = 1.05`, `DIGITS_EXACT = 3`, `DIGITS_APPROX = 2`. `posterior.ts` branches on `exactStateCount >= EXACT_BUDGET`; `PosteriorNumber` applies the digits by method. `posterior-gibbs.test.ts` (tolerance 0,02 on means, 0,03 on bounds against the exact fixtures) passes in the full run; `live-long.spec.ts` checks the Gibbs badge at hand 400 and 60 played hands. |
| 12 | Robustness fixes WR-A01, WR-A02, WR-B01, WR-B03, WR-B04 hold in the code | VERIFIED | `handAxisMax` throws `RangeError` on non-finite input; `typeTable` loops follow the state count (20 000-hand test under 500 ms); `cancelLiveCompute` pauses the reader and `drive` pauses on cancel or failure; reveal confirmations are no longer `role="status"` (single `lv-status`); `posteriorFailed()` plus `play.bandsError` show an error instead of "calcul en cours". Each has a regression test in the files run here or in the 2368-test gate. |

**Score:** 12/12 truths verified (0 present, behavior-unverified).

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `kuhn_bayes/posterior.py` | Exact oracle, quantile, action value | VERIFIED | 280 lines, stdlib only, `Fraction` weights; no hidden-card read; imports only `decision`, `estimate`, `model` (one-way layering kept) |
| `web/tests/fixtures/posterior.json` + `scripts/export_fixtures.py` | Fixture and `--check` | VERIFIED | `--check` passes: "fixtures a jour" |
| `web/src/core/posterior/*` (13 files) | Engine: stats, mixture, Gibbs, special functions, priors, session, learning, reveal, action values | VERIFIED | Substantive, imported by `posterior.ts` and the stores; pure modules |
| `web/src/state/live.svelte.ts`, `liveplay.svelte.ts`, `player.svelte.ts` | Module state, own store | VERIFIED | Do not import scenario, estimation or match stores; generation tokens guard every async result |
| `web/src/ui/Live.svelte`, `LivePlay.svelte` and children | Sections `#apprentissage`, `#jouer-j2` | VERIFIED | Imported in `App.svelte` (lines 7-8, 67-68), nav links at lines 57-58 |
| `README.md` section Module 3 | Documentation | VERIFIED with a drift | See anti-patterns (Nash after reveal not stated) |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `App.svelte` | `Live`, `LivePlay` | import and render | WIRED | plus nav anchors `#apprentissage`, `#jouer-j2` |
| `Live.svelte` | `live.svelte.ts` store | `live`, `livePlayer`, `requestPosition` | WIRED | player gate `ready`/`request`/`frozen` bound to the cache and the lock |
| `live.svelte.ts` | `posteriorAt` | injectable `engine`, `computeOne` | WIRED | cache keyed by position, generation token |
| `liveplay.svelte.ts` | `actionValuesAt`, `posteriorAt` | `startCompute` | WIRED | keys include seed, prior, position, deal or stats version |
| `LiveHand` | `decide` | action cards | WIRED | refuses while `live.busy` (CR-B01) |
| `PosteriorDensity`, `Band`, `Table`, `RevealReport` | `revealedJ1`/`revealedTruth` | null before reveal | WIRED | the only route to the truth |
| `LiveGainCurve` | `live.revealed` | gating of the Nash series | WIRED | |
| `golden.posterior.test.ts` | `posterior.json` | fixture read | WIRED | |

### Data-Flow Trace (Level 4)

| Artifact | Data variable | Source | Real data | Status |
|----------|---------------|--------|-----------|--------|
| `PosteriorBoard` / `ParamCard` (stage 1) | `posteriorAtPosition(k)` | `drive` -> `computeOne` -> `posteriorAt(countsAt(k), prior, seed)` on simulated hands | yes | FLOWING |
| `PosteriorBoard` (stage 2) | `currentPosterior()` | `startCompute` -> `posteriorAt(base + played)` | yes | FLOWING |
| `ActionIntervals` | `currentValues()` | `actionValuesAt` on posterior draws | yes | FLOWING |
| `PosteriorTable` learning cell | `learningAt(k)` / `playLearning()` | `learningStates(counts)` | yes | FLOWING |
| `LiveGainCurve` | `gainSeries()` | `resolveStageTwo` realised integer gains | yes | FLOWING |
| `RevealReport` | `revealSummary(result, truth, bandSeries)` | engine numbers and true CPD | yes | FLOWING |

### Behavioral Spot-Checks (run here, single named files, no full suite)

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Python oracle and fixtures | `python3 -m unittest tests.test_posterior tests.test_fixtures` | 61 tests OK | PASS |
| Fixtures current | `python3 -m scripts.export_fixtures --check` | "fixtures a jour" | PASS |
| Web golden, learning, reveal | `vitest run golden.posterior golden.actionvalue posterior-learning posterior-reveal` | 4 files, 37 passed | PASS |
| Stores, charts, static guards, MAR metamorphic | `vitest run live-store liveplay-store liveplay-charts liveplay-bands-error live-static posterior-deals` | 6 files, 107 passed | PASS |
| Orchestrator gate at HEAD | npm ci, unittest 220, check 0 errors, test 2368 passed, build, check:dist, e2e:list | OK (not rerun) | PASS (reported) |
| Full e2e desktop+mobile | Playwright | 495 passed, 1 skipped, 0 failed (not rerun, reported) | PASS (reported) |
| CI on ci/phase-04 at bc3fd9d | `gh run list` | success (run 50314338026) | PASS |

### Probe Execution

SKIPPED: no `probe-*.sh` is declared by any PLAN of the phase and `scripts/*/tests/probe-*.sh` does not exist in this project.

### Requirements Coverage

| Requirement | Source plans | Description | Status | Evidence |
|-------------|--------------|-------------|--------|----------|
| REF-04 | 04-01, 04-04, 04-15 | Exact Beta-product mixture oracle on small datasets | SATISFIED | `kuhn_bayes/posterior.py`, fixture, `--check`, golden tests |
| LIVE-01 | 04-06, 04-08, 04-09, 04-13 | J1 drawn at random, hidden, CPD revealed at the end | SATISFIED | truths 1, 6, 7 |
| LIVE-02 | 04-02, 04-07, 04-09, 04-13 | The learner chooses the prior | SATISFIED | truth 1 |
| LIVE-03 | 04-06, 04-08, 04-15 | Stage 1 without exploration, J2 fixed (Nash) | SATISFIED | truth 2 |
| LIVE-04 | 04-02 to 04-05, 04-08, 04-10, 04-11, 04-14, 04-15 | Six-parameter posterior each hand, exact or Gibbs labelled, with interval | SATISFIED | truths 2, 3, 11 |
| LIVE-05 | 04-06, 04-11, 04-12, 04-14, 04-15 | The learner plays J2 hand by hand | SATISFIED | truth 4 |
| LIVE-06 | 04-03, 04-07, 04-11, 04-12 | Expected gain per action with credible interval | SATISFIED | truths 4, 10 |
| LIVE-10 | 04-06, 04-08, 04-14 | Unlearnable-parameter indicator | SATISFIED | truth 5 |

No orphaned requirement: REQUIREMENTS.md maps exactly REF-04, LIVE-01 to LIVE-06 and LIVE-10 to Phase 4, and every ID is claimed by at least one plan. LIVE-07 to LIVE-09 are Phase 5 (pending), out of scope.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| (phase files) | - | TBD/FIXME/XXX/TODO/HACK, placeholder, "coming soon" | none | grep over the phase's source returned no match; no debt marker |
| `README.md` | Module 3, stage 2 bullet | Says the cumulative gain "et celui de Nash" is shown, without saying it appears only after "Reveler J1" | Warning | Documentation drift after the 2026-12-18 decision; the code is correct, the README over-promises before the reveal. Folded into human item 5. |
| `.planning/phases/04-.../04-CONTEXT.md` D-15 | - | D-15 still reads "On montre le gain cumule ... de Nash" with no amendment for the 2026-12-18 decision | Info | Only recorded in 04-REVIEW-FIX.md; add a line to CONTEXT for the record |
| `web/src/state/liveplay.svelte.ts` | 134-145 | `cumulativeGains().nash` and `gainSeries().nash` remain public store functions | Info | Safe today (only the gated `LiveGainCurve` reads them, `LiveHand` reads `.hands`); a future component that renders either would reopen the leak. The test that asserts no per-hand accessor exists mitigates it. |
| 04-REVIEW.md | - | Open and out of scope: IN-A01 (`lf` summation error, absolute CDF error 6e-12 at n = 1000, 3e-9 at 1e5; display digits unaffected), IN-A03 (misleading `live.err.impossible` copy), IN-A04 (dead `'budget'` kind, `sampleExact`, duplicated `maxRhat` logic), IN-A05 (silent zeros in `betaPdf(NaN)` and empty mixtures), IN-A06 (oracle and fixture hygiene), IN-B02 (seed change announced twice), IN-B03 (identical refusal text not re-announced), IN-B04 (+10 during +100 lowers the target), IN-B06 (position-0 compute in `restart` unguarded) | Info | None blocks a truth; all are unreachable or cosmetic today. Candidates for a follow-up quick task, none for Phase 5 gating. |
| `.planning/phases/04-.../deferred-items.md` | - | Two load-sensitive e2e (`live.spec.ts:181`, `mobile.spec.ts:405`) failed on the pre-plan base under throttling | Info | Both passed in the 495-pass full run at HEAD; `bc3fd9d` raised the throttled-stop timeout to 120 s. Keep watching for flakes in CI. |

### Human Verification Required

Seven items, listed with their expected results in the frontmatter `human_verification` block:

1. Gibbs histogram legibility near the edges (phi_R, theta_V after the switch).
2. Reveal report sentences under the three priors, FR and EN.
3. LIVE-10 wording after 10 hands never betting after a check, and the new IN-A02 states.
4. 390 px readability of both sections by finger.
5. README Module 3 promises nothing beyond the tests (resolve the Nash-after-reveal drift).
6. MethodBadge borders and "no action looks recommended" on the real page.
7. Behaviour changes of CR-B01, WR-B01, WR-A02, IN-A02 and WR-B02, which 04-REVIEW-FIX.md marks "requires human verification" (read the DOM of `#jouer-j2` once before the reveal).

### Gaps Summary

No gap. All five ROADMAP success criteria and the locked decisions D-01 to D-23, plus the 2026-12-18 user decision (Nash cumulative hidden until the reveal), are implemented, wired and backed by tests that I re-ran at the unit level (Python 61 OK, fixtures current, 37 + 107 vitest tests passing) on top of the orchestrator's gate (2368 unit tests, 495 e2e, CI success). The review's critical finding (CR-B01) and all eight in-scope findings are fixed in the code, not only claimed in the SUMMARY. Remaining open items are info-level review findings and the human checks above. Bookkeeping for the orchestrator: ROADMAP.md still shows Phase 4 unchecked in the overview list (line 22) although its 15 plans are executed.

---

_Verified: 2026-12-18T15:00:00Z_
_Verifier: Claude (gsd-verifier)_
