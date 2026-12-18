---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
fixed_at: 2026-12-18T14:00:00Z
review_path: .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-REVIEW.md
iteration: 1
findings_in_scope: 8
fixed: 8
skipped: 0
status: all_fixed
---

# Phase 4: Code Review Fix Report

**Fixed at:** 2026-12-18
**Source review:** `.planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-REVIEW.md`
**Iteration:** 1

**Summary:**
- Findings in scope: 8 (explicit list: CR-B01, WR-B01, WR-B03, WR-B04, WR-A01, WR-A02, IN-A02, and WR-B02 added later by the coordinator)
- Fixed: 8
- Skipped: 0
- WR-B02 was first held back for a user decision; the decision came in during the run (user decision 2026-12-18: hide Nash before reveal) and it was fixed last, together with IN-B01 (see below). Every other finding of REVIEW.md (IN-A01, IN-A03 to IN-A06, IN-B02 to IN-B06) is outside the requested scope and remains open.

Execution context: no worktree (`workflow.use_worktrees` override from the caller). All edits and commits were made on `main` in `projects/kuhn-poker-bayes`. All verification ran in that main checkout, so the figures below are reproducible from it.

Every fix has a regression test that fails before the fix (checked by stashing `web/src` for the unit tests, and by reverting the one-line `blocked` condition for the CR-B01 e2e).

## Fixed Issues

### CR-B01: The stage-1 reader moves after the first decision

**Files modified:** `web/src/state/live.svelte.ts`, `web/src/state/player.svelte.ts`, `web/src/ui/ActionValueCard.svelte`, `web/src/ui/LiveHand.svelte`, `web/tests/live-store.test.ts`, `web/tests/player.test.ts`, `web/e2e/live-play.spec.ts`
**Commit:** 7df4337
**Status:** fixed: requires human verification (state-machine logic)
**Applied fix:**
- `lockLive` now cancels the pending stage-1 compute (`cancelLiveCompute`), pauses the reader and drops the player target through a new `Player.abandonTarget()`.
- `drive()` skips `settle()` when `live.locked`, and a compute stopped by the lock does not raise `live.stopped` or announce "calcul arrete" (it would overwrite the hand-result announcement).
- `settle()` is itself a no-op under the frozen gate (it abandons the target and returns), as the review asked.
- `LiveHand` disables the action cards while `live.busy`. A press on a refused card announces the existing `live.busy` text (`{k}` = `live.target`) through a new optional `onrefuse` prop of `ActionValueCard`. No new i18n key, so the key-count test is untouched.
**Tests:** two store tests (lock in the middle of a +200 jump; lock right after a pending step), one player test (frozen `settle`, `abandonTarget`), one e2e (slow CPU, +100 pending, card is `aria-disabled`, a forced click announces `live.busy` and plays no hand). Playwright refuses to click an `aria-disabled` element, so the e2e uses `force: true`.

### WR-B01: "Arreter le calcul" does not stop an autoplay, and an engine error loops

**Files modified:** `web/src/state/live.svelte.ts`, `web/tests/live-store.test.ts`
**Commit:** 7475477
**Status:** fixed: requires human verification (state-machine logic)
**Applied fix:** `cancelLiveCompute` also calls `livePlayer.pause()`; `drive()` pauses the reader when the compute was cancelled or failed, before `settle()`. `tick` therefore no longer re-requests the failing or stopped position every delay.
**Tests:** stop during autoplay (reader paused at once and after the drive ends); engine error at hand 5 under autoplay (reader paused, `live.error` set, 4 hands computed).

### WR-B03: The reveal is announced up to three times

**Files modified:** `web/src/ui/RevealPanel.svelte`, `web/tests/live-reveal.test.ts`, `web/e2e/live-reveal.spec.ts`
**Commit:** 29c5138
**Applied fix:** the two confirmations (`lv-reveal-obs`, `lv-reveal-play`) stay visible and keep their focus target, but are no longer `role="status"`. The module status region (`lv-status`, written by `revealLive`) is the single announcement.
**Tests:** SSR test (the confirmation has no `role="status"`; exactly one status region carries `live.reveal.done`, and it is `lv-status`); the e2e now asserts one `[role=status]` with that text on the full page.

### WR-B04: A stage-2 posterior error stays "calcul en cours" forever

**Files modified:** `web/src/state/liveplay.svelte.ts`, `web/src/ui/LivePlay.svelte`, `web/src/ui/PosteriorBoard.svelte`, `web/src/ui/ParamCard.svelte`, `web/src/ui/PosteriorDensity.svelte`, `web/src/ui/PosteriorTable.svelte`, `web/tests/liveplay-store.test.ts`, `web/tests/liveplay-bands-error.test.ts` (new)
**Commit:** 7955b23
**Applied fix:**
- New `posteriorFailed()` (key matches, posterior null, `play.error` set). `LivePlay` passes it as `failed` down to the board, the density cards and the table; they show `live.err.compute` (with `data-testid="...-error"` on the densities) instead of `live.busy`. No new i18n key.
- `recordBands` has its own `try`. A gap-fill failure sets a new `play.bandsError`, announces `live.err.compute` and shows a `role="alert"` line (`lv-play-bands-error`); the posterior that was computed stays displayed.
**Tests:** store tests (error state, recovery on a valid prior); a new file that wraps `posteriorAt` with `vi.mock` to fail one call (bands gap-fill failure keeps the posterior; SSR of the page shows six `-error` densities and no `-busy`). New file added because `vi.mock` is file-wide.

### WR-A01: `handAxisMax(NaN)` never returns

**Files modified:** `web/src/core/posterior/constants.ts`, `web/tests/posterior-special.test.ts`
**Commit:** 6fdd52c
**Applied fix:** `RangeError` on a non-finite position (also removes the `Infinity` return).
**Tests:** NaN, +Infinity, -Infinity, `undefined` throw; a negative finite value still returns 25. Before the fix the test did not terminate (killed by `timeout`).

### WR-A02: `typeTable` scans O(N^2) cells; the budget comment is wrong

**Files modified:** `web/src/core/posterior/mixture.ts`, `web/src/core/posterior/special.ts`, `web/src/core/posterior/posterior.ts`, `web/src/core/posterior/constants.ts`, `web/tests/posterior-mixture.test.ts`
**Commit:** 0d36e68
**Status:** fixed: requires human verification (loop bounds)
**Applied fix:**
- `typeTable` loops over `m0 <= n1 + n2` and the `m1` interval of `stateCountOf`, so the cost follows the state count. Measured here: `[20000,0,0]` goes from 1 300 ms to 20 ms (`[5000,0,0]`: 100 ms to 6 ms). The table is unchanged (same states, order and multiplicities, checked against a brute-force enumeration).
- `pruned` is exported and applied before the density sweep in `posteriorAt`. The effect is modest (15 to 20 % of the density time on skewed games), because the heavy marginals have 5e4 to 1e5 components of real mass.
- The `EXACT_BUDGET` comment now states re-measured numbers: balanced game at 1.1e6 states: build 120-125 ms, summary 35-100 ms; skewed game at 0.98-1.0e6 states: build 130-180 ms, summary 0.7-1.1 s. The earlier "40 ms + 11 ms" held for a balanced game only.
- Golden tests unchanged and green at 1e-12. Pruning moves a density ordinate by up to 2e-12 absolute (about 1e-13 relative) on a 420-hand skewed game, so the new pruning test asserts 1e-12 relative, not absolute. Quantiles already used the same pruning.
**Tests:** `typeTable` equals the brute force on 8 count triples; best-of-3 under 500 ms on 20 000 hands of one type (before: 1.3 s); pruned density within 1e-12 relative.

### IN-A02: Learning state `fed` while the parameter received no evidence

**Files modified:** `web/src/core/posterior/learning.ts`, `web/tests/posterior-learning.test.ts`
**Commit:** dc6f866
**Status:** fixed: requires human verification (semantics change)
**Applied fix:** an occasion for phi_c is now a check where J1 may hold c: c shown (paths 2 and 3), or a hidden fold with J2's card other than c (path 4). A revealed hand with another card is no occasion. `fed` iff `shown + hidden > 0`; `pending` without occasion; `unfed` otherwise. The header comment, the counts and the existing `live.learn.unfed.long` copy ("J1 a checke {k} fois ... et vous n'avez jamais mise apres ce check") now agree; no i18n change. `learning.ts` no longer needs the `checks` and `bets` tallies, so they were removed.
**Behaviour change to be aware of:** the example of the review (one path-3 hand, J2 holds V, J1 shows D) now gives phi_D `fed`, phi_R and phi_V `pending` (they were `fed`). A check-check hand with J1 showing V now makes phi_V `unfed` and phi_D `pending` (phi_D was `unfed`).
**Tests:** the hand-walk reference of the test file was rewritten to the new definition and the three tests that encoded the old behaviour were updated; new tests for the review example and for the invariant `fed <=> shown + hidden > 0` over four seeds.

### WR-B02: The cumulative Nash curve leaks the per-hand Nash gain, and J1's hidden card

**Decision:** user decision 2026-12-18: hide Nash before reveal. The learner's cumulative curve stays visible hand by hand; the Nash curve, its number, its polyline and its table column appear only after "Reveler J1".
**Files modified:** `web/src/ui/LiveGainCurve.svelte`, `web/src/state/liveplay.svelte.ts`, `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`, `web/tests/i18n.test.ts`, `web/tests/liveplay-charts.test.ts`, `web/tests/liveplay-section.test.ts`, `web/tests/liveplay-store.test.ts`, `web/e2e/live-play-gain.spec.ts`, `web/e2e/live-play.spec.ts`, `web/e2e/live-long.spec.ts`
**Commit:** 13feb6d
**Status:** fixed: requires human verification (privacy invariant; read the DOM once with the page open before the reveal)
**Applied fix:**
- Gate on `live.revealed`. Before it, the component builds only the `you` series: no Nash polyline, marks, direct label, legend entry, table row or `lv-gain-cum-nash`; no `data-series="nash"`, no triangle marker. The "you minus Nash" gap (`lv-gap`, a live region whose value is `you - nash`, hence also a leak) is absent too. The vertical scale is computed from the visible series only, so it cannot encode Nash either. `lv-gain-hidden` (a placeholder line) takes their place.
- Three new FR/EN keys, because no existing key fitted: `live.gain.nash.hidden` (placeholder), `live.gain.curve.alt.you` and `live.gain.table.caption.you` (the existing alt and caption name Nash). The live key guard in `tests/i18n.test.ts` goes from 150 to 153. FR typography (NBSP before colons and inside guillemets) respected.
- The `LiveGainCurve` comment (T-04-27) no longer claims that showing only the cumulative is safe; it states why and the new rule.
- IN-B01: `nashJ2` (field of `play.last`), `learnerGains()` and `nashGains()` are removed from the store. Tests derived per-hand gains from the differences of `gainSeries()` (the independent oracle `playScript` is kept).
**Tests:** unit (SSR of `LivePlay`): before the reveal, for cursors 12, 5 and 1, no Nash test id, series, marker, gap or Nash text; the only `data-value` is the learner's; the placeholder is shown (FR and EN); after `revealLive` the Nash line, number and gap appear and equal the series; the store exposes no per-hand Nash accessor or field, and `JSON.stringify(play)` contains no "nash". e2e: before the reveal, at cursor 5, 3, 1, 5, `#jouer-j2` has no element matching `[data-testid*=nash]`, `[data-series=nash]`, a triangle marker or `lv-gap`, and exactly one polyline; after the reveal there are two polylines, the Nash row and the gap. The multi-hand and long-game e2e specs now reveal before reading Nash. Existing tests that read the Nash curve were moved after `revealLive()`. Four of the new unit tests fail on the previous source.
**Residual:** `cumulativeGains().nash` (an aggregate, rendered nowhere; `LiveHand` reads only `.hands`) and `gainSeries().nash` still exist in the store. They are safe as long as components keep going through the gated `LiveGainCurve`; a future component that renders either one would reopen the leak.

## Test timing flakes

**Files modified:** `web/tests/posterior-action.test.ts`, `web/tests/prepared.test.ts`, `web/tests/rng.test.ts`
**Commit:** f765a14
The heavy loops (stage-1 sweeps of 13^3 CPDs, 10 000-seed derivations, six-situation action values) relied on the default 5 s timeout and timed out under parallel load. They now have an explicit `{ timeout: 60_000 }`. No assertion changed and no threshold was loosened (these files have no elapsed-time assertion). Checked by running the three files while 24 busy loops saturated the 8 cores: 57 of 57 pass in 23 s.

## Verification

All run in the main checkout (no worktree), after the last commit:

| Gate | Result |
|---|---|
| `npm --prefix web run check` | 0 errors, 0 warnings |
| `npm --prefix web test` | 88 files, 2368 tests passed |
| `python3 -m unittest` | 220 tests OK |
| `python3 -m scripts.export_fixtures --check` | fixtures a jour |
| `npm --prefix web run build` | built |
| e2e, affected specs (live-play, live-reveal, live-play-board, live, live-a11y, live-board, live-setup), before WR-B02 | 87 passed, 1 skipped |
| e2e, affected specs (live-play-gain, live-long, live-play, live-reveal), after WR-B02 | 30 passed (after updating one spec) |
| e2e, full suite, last code state (desktop + mobile, 496 tests) | 494 passed, 1 skipped, 1 failed |

The one failure, `live.spec.ts:181` (desktop, "arreter un saut de 100 sous processeur ralenti"), was a `locator.click` 60 s timeout under 20x CPU throttling at the end of an 11-minute run. It passed in the same file alone (desktop and mobile, 1.1 min), and it passed in the earlier full run (495 passed, 1 skipped) taken before the WR-B02 commit. It is a load flake, not caused by a fix: that test goes through `cancelLiveCompute`, which now also pauses the reader, and the assertions on `stopped`, the position and the announcement hold when it runs alone.

## Not done

- IN-A01, IN-A03 to IN-A06, IN-B02 to IN-B06: out of the requested scope, still open in REVIEW.md.

---

_Fixed: 2026-12-18_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
