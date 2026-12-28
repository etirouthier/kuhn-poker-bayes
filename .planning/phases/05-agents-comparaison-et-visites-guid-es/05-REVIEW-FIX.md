---
phase: 05-agents-comparaison-et-visites-guid-es
fixed_at: 2026-12-28T19:10:00Z
review_path: .planning/phases/05-agents-comparaison-et-visites-guid-es/05-REVIEW.md
iteration: 1
findings_in_scope: 18
fixed: 18
skipped: 0
status: all_fixed
---

# Phase 05: Code Review Fix Report

**Fixed at:** 2026-12-28
**Source review:** `.planning/phases/05-agents-comparaison-et-visites-guid-es/05-REVIEW.md`
**Iteration:** 1

**Summary:**
- Findings in scope: 18 (1 critical, 10 warnings, 7 info chosen by the orchestrator)
- Fixed: 18
- Skipped: 0
- Left as documented, by orchestrator decision (no change): IN-A02, IN-A04, IN-B02

Work was done in the main checkout (branch `main`), as instructed. No push, no package added or upgraded, Python untouched. Several findings share a root and were fixed in one commit; the commit column lists every ID it covers.

## Fixed Issues

### CR-B01 and WR-A02: `answerM3` conflated "did not shrink" with "never learned"

**Files modified:** `web/src/core/tour/answers.ts`, `web/src/state/tour.svelte.ts`, `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`, `web/tests/tour.test.ts`, `web/tests/i18n.test.ts`
**Commit:** a456421
**Applied fix:** `AnswerM3` now counts shrunk (`k`), grew (`grew`) and same (`same`) widths apart. The option ids stay `all | some | none`. The justification key is `tour.m3.a.{some,none}.grew` when any interval widened, and the equal-width wording otherwise. The option « Aucun ne bouge… » is now « Aucun ne rétrécit. » (EN « None shrinks. »), true in both sub-cases. `tour.m3.a.some` no longer says a non-shrinking interval « ne bouge pas » (it says « reste égal »; the new `.grew` key covers widened ones). Two new FR/EN keys (tour keys 87 to 89). Tests cover the all-widen case (the `wrong` prior gives 0 shrunk, 6 grew on seed 2026), a mixed case, and the spec case.
**Status note:** logic fix, requires human verification of the wording (FR typography checked by the NBSP guard).

### WR-A01 and WR-B02: Student interval of the mean regret shown below 0

**Files modified:** `web/src/ui/charts/averageBand.ts`, `web/src/ui/AverageTable.svelte`, `web/src/ui/AverageBand.svelte`, `web/src/ui/AverageLegend.svelte`, `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`, `web/tests/agents-average-ui.test.ts`, `web/tests/i18n.test.ts`
**Commit:** 39698b3
**Applied fix:** `aggregate` is unchanged (it matches the Python reference and the fixture). New display helpers `shownLo` (regret only, floor at 0, `null` stays `null`) and `regretFloored`. The table lower bound, the drawn band and `averageDomain` use `shownLo` for the regret metric; the gain metric is unchanged. The legend shows the new note `agents.avg.ci.floored` when some bound was floored. The wrong `averageDomain` comment is fixed. One new FR/EN key.

### WR-B01 and IN-B03: near-tie invisible at 3 decimals; epsilon draw reads 0,100 on both sides

**Files modified:** `web/src/ui/format.ts`, `web/src/ui/AgentCard.svelte`, `web/src/ui/AgentValueTable.svelte`, `web/src/ui/DrawDisclosure.svelte` (disclosure digits in a2d8d56), tests
**Commit:** 7867fa7 (disclosure part: a2d8d56)
**Applied fix:** new helper `distinguishingDigits(values, base, cap = 6)`: smallest digit count at which the compared values all show differently; exactly equal values stay at `base`; nulls ignored. It sets the digits of the two numbers of the reason sentence, of each column of the value table (the VOI total included), and of the epsilon draw against epsilon (sentence and disclosure).

### WR-B03: VOI sentence stated as certain while the bonus is sampled

**Files modified:** `web/src/core/agents/step.ts`, `web/src/ui/AgentCard.svelte`, `web/src/ui/AgentValueTable.svelte`, `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`, tests
**Commit:** 7867fa7
**Applied fix:** when the VOI decision is `sampled`, a hedge sentence (`agents.why.voi.sampled`) follows the reason. The decision gets a new field `valueMethod` (the posterior's method). The VOI immediate-value column, header badge and sentence numbers now carry `valueMethod` (exact under an exact posterior), while the bonus and total keep the decision's `sampled` mark. One new FR/EN key.

### WR-B04 and IN-A01: `eps.exploit` and friends say « plus grande valeur » on an exact tie

**Files modified:** `web/src/core/agents/step.ts`, tests
**Commit:** 7867fa7
**Applied fix:** the existing `tie` reason (`agents.why.tie`) is used for eps (draw not fired, B tied), ts and voi when the greedy choice is an exact tie and the move is not an exploration move. `eps.explore` still holds iff `explore`. The stream and panel tests were updated, and a new test checks the invariants. No new key.

### WR-A03: a throwing stage-two listener aborts `decide()`

**Files modified:** `web/src/state/liveplay.svelte.ts`, `web/src/state/agents.svelte.ts`, `web/tests/agents-store.test.ts`
**Commit:** 1be6a15
**Applied fix:** each `hand` and `reset` listener call is wrapped by `notifyListeners` (try/catch; the remaining listeners and `syncPlay()` still run). The listener type gets an optional `fail(error, deal)`; the agents store registers `recordListenerFailure`, which stops the not-yet-stopped agents at that hand with the error kind (the existing `agents.errors` path, shown only after the reveal). Tests: a throwing listener leaves the learner's hand done, the lock set, later listeners called, and `restartGame` does not throw.

### WR-B05: module 2 answer log-likelihoods without « ≈ »

**Files modified:** `web/src/state/tour.svelte.ts`, `web/src/ui/GuessQuestion.svelte`, `web/tests/tour.test.ts`
**Commit:** 6fd9f58
**Applied fix:** `TourAnswer` gets an optional `floats` map; `first` and `last` are rendered by `Flt` (kind `loglik`, 2 digits, with « ≈ »). They are no longer plain text parameters. Test: two `data-kind="float"` and « ≈ » in the rendered answer, FR and EN separators.

### WR-B06: average hand cursor bound to the agents' progress

**Files modified:** `web/src/ui/HandCursor.svelte`, `web/src/ui/Agents.svelte`, `web/tests/agents-average-ui.test.ts`
**Commit:** 971508a
**Applied fix:** `HandCursor` takes an optional `max`; the average section passes `agents.avg.result.hands`. The two agent sections keep `agents.computed`. Test: with `agents.computed = 0` the slider keeps `max` of the result.

### WR-B07: `agents.diff.banner` misstates why the greedy agents differ

**Files modified:** `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`
**Commit:** e956c99
**Applied fix:** the banner now says the two differ only in the value of « mise » after a J1 check, where the plug-in multiplies the means of J1's bet and call probabilities and the Bayesian takes the mean of their product under the posterior (the joint moment E[θφ]).

### IN-B05: VOI rule says H hands, the engine uses H-1

**Files modified:** `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`, `web/tests/agents-panel.test.ts`
**Commit:** a679cd2 (test follow-up in b1b7315)
**Applied fix:** `agents.a.voi.rule` now says the bonus is counted over the {h} − 1 hands that follow the current one (horizon of {h} hands, current one included), matching `(horizon - 1) * KG`.

### IN-B06: README states a measured duration as fact

**Files modified:** `README.md`
**Commit:** 1db2167
**Applied fix:** the figure is now given as measured on a desktop computer in Node (about 95 s for 30 J1 of 200 hands), dependent on the machine, not measured in a browser.

### IN-A03: `answerM2` calls a flat trace « up »

**Files modified:** `web/src/core/tour/answers.ts`, `web/tests/tour.test.ts`
**Commit:** 49c5ca1
**Applied fix:** new neutral id `flat` (monotone but last not strictly above first beyond the tolerance, including a one-point trace). `answerForM2` already marks no option right for anything other than `up`, so a flat trace gets `correct: null` and the neutral `tour.m2.a.other` text. No new key.

### IN-B04: `aria-controls` on a region absent when closed

**Files modified:** `web/src/ui/DrawDisclosure.svelte`, `web/tests/agents-panel.test.ts`
**Commit:** a2d8d56
**Applied fix:** `aria-controls` is set only when the region is rendered (open and a draw exists). The existing test that asserted the old closed-state attribute was updated.

### IN-B01: « Aller à » link to an element that is not rendered

**Files modified:** `web/src/ui/GuidedTour.svelte`, `web/e2e/tour.spec.ts`
**Commit:** 70b081f (follow-up b1b7315: a 100 ms timer instead of `requestAnimationFrame`, which the motion guard forbids)
**Applied fix:** the link is rendered only when `document.getElementById(target)` exists. The presence is re-read in the highlight effect and by a throttled `MutationObserver` for late targets. Server-side render keeps the link. The `[e2e-tour-target]` spec now asserts the link exists iff its target does.

## Not changed (orchestrator decision)

- IN-A02 (`agents.errors` exposed without a reveal guard): left as documented; the only consumer gates it.
- IN-A04 (redundant lookup in `answerM1`, blanket test timeout): left as documented.
- IN-B02 (several tours open, one highlight): left as documented; the e2e asserts it as intended.

## Verification

Run in the main checkout `/workspaces/monorepo/projects/kuhn-poker-bayes` (not an isolated worktree), so the numbers are reproducible from the tree you see.

- `python3 -m unittest`: 243 tests, OK.
- `npm --prefix web run check`: 0 errors, 0 warnings.
- `npm --prefix web test`: all files pass except one pre-existing flaky test, `tests/tour.test.ts` « Retablir » avant la fin du calcul (module 3). It fails intermittently on the base commit c939644 too (4 failures out of 5 runs there), because it assumes the jump to hand 30 has not resolved synchronously. It is unrelated to these fixes and was left alone.
- `npm --prefix web run build`: OK (the chunk-size warning is pre-existing).
- e2e (Chromium via the approved local libs): `agents.spec.ts` and `tour.spec.ts` 10 passed; `mobile.spec.ts` 26 passed.
- i18n key counts in `web/tests/i18n.test.ts`: `agents.` 139 to 141 (+`agents.avg.ci.floored`, +`agents.why.voi.sampled`), `tour.` 87 to 89 (+`tour.m3.a.some.grew`, +`tour.m3.a.none.grew`). FR and EN stay in parity.

---

_Fixed: 2026-12-28_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
