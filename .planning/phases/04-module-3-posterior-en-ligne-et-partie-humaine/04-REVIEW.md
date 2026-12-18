---
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
reviewed: 2026-12-18T13:00:00Z
depth: standard
files_reviewed: 52
files_reviewed_list:
  - kuhn_bayes/posterior.py
  - scripts/export_fixtures.py
  - web/src/core/posterior/actionValue.ts
  - web/src/core/posterior/constants.ts
  - web/src/core/posterior/draws.ts
  - web/src/core/posterior/error.ts
  - web/src/core/posterior/gibbs.ts
  - web/src/core/posterior/learning.ts
  - web/src/core/posterior/mixture.ts
  - web/src/core/posterior/posterior.ts
  - web/src/core/posterior/priors.ts
  - web/src/core/posterior/reveal.ts
  - web/src/core/posterior/session.ts
  - web/src/core/posterior/special.ts
  - web/src/core/posterior/stats.ts
  - web/src/core/rng.ts
  - web/src/i18n/en.ts
  - web/src/i18n/fr.ts
  - web/tests/golden.actionvalue.test.ts
  - web/tests/golden.posterior.test.ts
  - web/tests/posterior-calibration.test.ts
  - web/src/App.svelte
  - web/src/state/live.svelte.ts
  - web/src/state/liveplay.svelte.ts
  - web/src/state/player.svelte.ts
  - web/src/ui/ActionIntervals.svelte
  - web/src/ui/ActionValueCard.svelte
  - web/src/ui/Live.svelte
  - web/src/ui/LiveGainCurve.svelte
  - web/src/ui/LiveHand.svelte
  - web/src/ui/LivePlay.svelte
  - web/src/ui/MethodBadge.svelte
  - web/src/ui/MethodPanel.svelte
  - web/src/ui/ObservationPlayer.svelte
  - web/src/ui/ObservedHandCard.svelte
  - web/src/ui/ParamCard.svelte
  - web/src/ui/PlayerControls.svelte
  - web/src/ui/PosteriorBand.svelte
  - web/src/ui/PosteriorBoard.svelte
  - web/src/ui/PosteriorDensity.svelte
  - web/src/ui/PosteriorInterval.svelte
  - web/src/ui/PosteriorNumber.svelte
  - web/src/ui/PosteriorTable.svelte
  - web/src/ui/PriorPicker.svelte
  - web/src/ui/RevealPanel.svelte
  - web/src/ui/RevealReport.svelte
  - web/src/ui/SeedField.svelte
  - web/src/ui/SetupPanel.svelte
  - web/src/ui/TruthNumber.svelte
  - web/src/ui/charts/actionAxis.ts
  - web/src/ui/charts/posterior.ts
  - web/src/ui/format.ts
findings:
  critical: 1
  warning: 6
  info: 12
  total: 19
status: issues_found
---

# Phase 4: Code Review Report

Split review: part A (Python oracle, posterior core, RNG, i18n, golden and calibration tests) and part B (Svelte stores and module-3 UI). IDs carry the part letter (CR-B01, WR-A01...). The e2e specs and the other unit tests were not reviewed line by line; they run in the gate.

## Part A: posterior core


**Reviewed:** 2026-12-18
**Depth:** standard
**Files Reviewed:** 21
**Status:** issues_found

### Summary

The exact-posterior maths is correct and agrees with the Python oracle. Checked by reading and by running the code:

- The tables `typeTable` and `stateCountOf` agree on the number of states for 8 skewed and balanced cases.
- The type-to-candidate mapping (t=0 -> D, t=1 -> V, t=2 -> V) matches `CAND` in `gibbs.ts` and `[c for c in CARDS if c != c2]` in Python.
- The Gibbs sweep recomputes `m` and `x` each sweep, so nothing accumulates (`m.fill(0)`, `x.fill(0)`).
- The Rao-Blackwell conditionals are right: theta_c ~ Beta(A+m_c, B+x_c) and phi_c ~ Beta(A', B'+x_c).
- The split R-hat is the standard BDA3 formula.
- Knuth's binomial splitting is correct.
- sfc32 and the lanes are separated: 0-3 for the posterior, 4-7 for the action-value Gibbs chains, 8 for the exact draws.
- The constant-action detection is correct. There are 7 of 12 constants, and `valueOf` matches the closed form.
- FR/EN parity holds. I loaded both catalogues: 729 keys on each side, no missing or extra key, identical `{placeholder}` sets, no empty values, same tags, and NBSP typography kept in the FR strings.
- Gibbs forced on 5 large, skewed datasets (about 1e6 states) lands within 0.0015 of the exact posterior, with R-hat at most 1.005.
- On Nash games at 100-500 hands, the worst `posteriorAt` took 116-164 ms.
- `betaContinuedFraction` never failed to converge on 20 000 random (a, b, x) with a, b up to 40 000.

No critical defect. Two warnings (a hang on non-finite input, and an O(N^2) scan with a performance comment that is wrong for skewed games). The rest is exactness-hygiene and quality.

### Warnings

### WR-A01: `handAxisMax(NaN)` never returns (infinite loop freezes the tab)

**File:** `web/src/core/posterior/constants.ts:62-68`
**Issue:** `target = Math.max(position, 1)` is `NaN` when `position` is `NaN`. Every `step >= target` and `decade * mult >= target` comparison is false, and the `for (let decade = 1000; ; decade *= 10)` loop has no other exit. `decade` becomes `Infinity` and the loop spins forever. I reproduced this in node: after 400 decades, `decade` is `Infinity` and the loop is still running.
The function is called from `ui/PosteriorBand.svelte:58` inside a `$derived`, so a single `NaN` or `undefined` position from upstream would hang the page. Every other function of the module validates its inputs (`lf`, `betaCdf`, `binomialDraw` throw `RangeError`). This one is the only function that can loop without end.
**Fix:**
```ts
export function handAxisMax(position: number): number {
  if (!Number.isFinite(position)) throw new RangeError(`handAxisMax: position finie attendue, recu ${position}`)
  const target = Math.max(position, 1)
  ...
}
```
This also removes the `Infinity` return for `position = Infinity`.

### WR-A02: `typeTable` scans O(N^2) cells whatever the state count, and the "40 ms + 11 ms at 1e6 states" budget comment is wrong for skewed games

**File:** `web/src/core/posterior/mixture.ts:60-77` (and the claim in `web/src/core/posterior/constants.ts:12-14`)
**Issue:** The loops `for m0 <= total` and `for m0 + m1 <= total` visit about total^2/2 cells and `continue` on the unreachable ones. `stateCountOf` (lines 90-100) already knows the admissible `m1` interval for each `m0`. The gate `exactStateCount >= EXACT_BUDGET` bounds S1xS4, not the scan, so a game with many hands on one hidden type is not protected. I benchmarked a standalone copy of `typeTable`:

| `n` (single type) | states | `typeTable` time |
|---|---|---|
| `[1000,0,0]` | 1 001 | 27 ms |
| `[5000,0,0]` | 5 001 | 99 ms |
| `[20000,0,0]` | 20 001 | 1 327 ms |
| `[0,0,20000]` | 20 001 | 1 401 ms |

The time is quadratic in N while the state count is linear, so the gate never sends such a game to Gibbs. Stage 2 has no hand cap (D-14), so the cost grows without bound on the main thread.

Second, I ran the real `buildExact` plus the `posteriorAt` summary (12 quantiles and 6 densities) on skewed games just under the budget:

| `n1` | `n4` | states | build | quantiles | density | total |
|---|---|---|---|---|---|---|
| `[1000,0,0]` | `[0,999,0]` | 1.00e6 | 224 ms | 505 ms | 919 ms | about 1.65 s |
| `[0,0,999]` | `[999,0,0]` | 1.00e6 | 193 ms | 504 ms | 901 ms | about 1.6 s |
| `[700,0,0]` | `[0,0,1400]` | 9.8e5 | 147 ms | 407 ms | 529 ms | about 1.1 s |

The `constants.ts` comment gives build 40 ms plus summary 11 ms at 1e6 states. That is true only for balanced games; the density sweep (`mixPdf` over about 98 000 components x 103 points x 6 parameters) is not in it. On realistic Nash games the cost is fine: 6 seeds x 7 positions up to 500 hands gave at most 164 ms. So the exposure is theoretical, because J2's card is dealt uniformly and a single type cannot dominate. But the comment is a measured claim that does not hold, and the O(N^2) scan is easy to remove.
**Fix:** Replace the nested loop bounds in `typeTable` with the interval already derived in `stateCountOf`.
```ts
for (let m0 = 0; m0 <= n1 + n2; m0++) {
  for (let m1 = Math.max(0, n2 - m0); m1 <= Math.min(n0 + n2, total - m0); m1++) {
    const lo = Math.max(0, m0 - n1, n2 - m1)
    const hi = Math.min(n2, m0, n0 + n2 - m1)
    ...
```
This makes the cost proportional to the state count. For the density, prune the mixture as `mixQuantile` does (`pruned`) before calling `mixPdf`. Correct the "40 ms + 11 ms" comment to say "balanced game".

### Info

### IN-A01: `lf` running sum loses accuracy beyond a few hundred, so `betaCdf` misses the 1e-14 quantile tolerance and the golden 1e-12 tolerance at large counts

**File:** `web/src/core/posterior/special.ts:14-18` (consumers: `special.ts:27-30`, `special.ts:75-77`, `special.ts:114-115`)
**Issue:** `lf(k)` accumulates `Math.log(i)` into `LOG_FACTORIAL`. The summation error grows with k, and `lBeta` takes a difference of three such values. By symmetry `betaCdf(0.5, n, n)` must equal 0.5. I measured `betaCdf(0.5, n, n) - 0.5`:

| n | error |
|---|---|
| 100 | 1.6e-13 |
| 1 000 | 6.4e-12 |
| 5 000 | 1.8e-10 |
| 20 000 | 2.6e-10 |
| 100 000 | -2.9e-9 |

Consequences:
- `QUANTILE_TOL = 1e-14` (line 115) cannot be reached for any component with a+b above about 200, so `mixQuantile` runs all 60 iterations on those mixtures.
- The `1e-12` golden tolerance (`golden.posterior.test.ts:19`) holds only because the fixture datasets are tiny (at most 60 hands). No test checks the large-count regime against an exact oracle.
- The displayed digits (3 for exact, 2 for approximate) are not affected, so this is not a user-visible wrong number today.
- The weights in `buildExact` get the same relative error, about 1e-12 at n = 1 000.

**Fix:** Use a compensated sum (Kahan or `Math.fround`-free two-sum) when extending the table, or Stirling with the 1/(12k) series above k = 30. Alternatively document that "exact" means double precision, with absolute CDF error about 1e-9 at 1e5 hands, and relax `QUANTILE_TOL` to 1e-12.

### IN-A02: Learning state `fed` can be true while the parameter received no evidence

**File:** `web/src/core/posterior/learning.ts:61-67` (test oracle repeats it at `web/tests/posterior-learning.test.ts:32-34`)
**Issue:** `fed = others(bets, c) > 0` counts hands (paths 3 and 4) by J2's card, whatever J1's revealed card. Take one hand of path 3 with `c2 = V` and `c1 = D` (J1 holds D, shown, and called). For c = R: `occasions = checks[V] + checks[D] = 1` and `fed = bets[V] + bets[D] = 1`. The state is `fed`, but `shown = answered[R] = 0` and `hidden = others(hiddenAfterBet, R) = 0`. J1 is known not to hold R in that hand, so phi_R received nothing and its posterior is exactly the prior. The header comment (lines 9-12) defines an occasion as a hand where "J1 may hold c", which is false for a revealed hand with another card.
**Fix:** Count, for `occasions` and `fed`, only the hands where J1 may hold c. That means revealed hands with `c1 = c`, plus hidden hands with `c2 != c`. At minimum, show `unfed` when `shown + hidden === 0`.

### IN-A03: `PosteriorError('impossible')` and `live.err.impossible` guard a state the model rules out, and the message blames the user's choices

**File:** `web/src/core/posterior/mixture.ts:172`, `web/src/core/posterior/mixture.ts:188-190`, `web/src/i18n/fr.ts` and `web/src/i18n/en.ts` (key `live.err.impossible`), `web/src/state/live.svelte.ts:255`
**Category:** necessity
**Issue:** The guarded state (all hidden-card assignments have zero weight) cannot arise from the app's data. Every prior is a Beta with integer a, b >= 1, so every weight is exp of a finite log (`priors.ts:1-5` says "no hand is ever impossible"). `typeTable` always has at least one state for non-negative integer counts, and `sufficientStats` only produces such counts. The branch fires only on corrupt counts (NaN or negative), which is an engine fault. The copy shown then says "Choisissez un autre prior ou une autre graine", which cannot help. The `D-15` convention (never substitute a value) is respected, so keeping the throw is fine; the user-facing text is what is misleading.
**Fix:** Keep the throw but type it as `bug`, or reword `live.err.impossible` so it does not invite the user to change the prior or seed.

### IN-A04: Dead and duplicated exports in the posterior core

**File:** `web/src/core/posterior/error.ts:10` (`'budget'` kind), `web/src/core/posterior/mixture.ts:283-285` (`sampleExact`), `web/src/core/posterior/gibbs.ts:224-228` (`maxRhat`)
**Issue:**
- `'budget'` is declared in `PosteriorErrorKind` but never thrown or tested for (grep: the only occurrence is the declaration).
- `sampleExact` is never imported (`actionValue.ts` calls `buildExact(...).sample` directly). It would also bypass the `EXACT_BUDGET` gate.
- `maxRhat` is used only by tests, while `ui/MethodPanel.svelte:54` recomputes the maximum itself. The R-hat threshold logic therefore has two sources.

**Fix:** Delete `'budget'` and `sampleExact`. Have `MethodPanel` call `maxRhat` (or delete `maxRhat`).

### IN-A05: Silent zeros where the D-15 convention says to fail

**File:** `web/src/core/posterior/special.ts:86`, `web/src/core/posterior/special.ts:95-111`
**Issue:**
- `betaPdf(NaN, a, b)` returns 0 while `betaCdf(NaN, ...)` throws `RangeError` (line 72). A NaN abscissa is turned into a zero density, which is the Pitfall-9 case.
- `mixMean`, `mixCdf` and `mixPdf` return 0 on an empty mixture, while `mixQuantile` throws (line 153).
- Neither case is reachable today: the grid is constant and `marginal()` always returns at least one component. The inconsistency means a future bug would show as a flat curve or a mean of 0.

**Fix:** Throw on `Number.isNaN(x)` in `betaPdf`, and on `m.w.length === 0` in `mixMean`, `mixCdf` and `mixPdf` (share the guard with `mixQuantile`).

### IN-A06: Oracle and fixture hygiene (Python side and tests)

**File:** `kuhn_bayes/posterior.py:43`, `kuhn_bayes/posterior.py:81-104`, `kuhn_bayes/posterior.py:212-215`, `web/src/core/posterior/priors.ts:3`, `web/tests/golden.posterior.test.ts:20,47,67`, `web/tests/golden.actionvalue.test.ts:104`
**Issue:**
- `posterior.py:43` uses a module-level `assert` for the `PARAM_ORDER`/`PARAMETER_NAMES` sync. CLAUDE.md says assertions are not used for runtime validation, and `python -O` strips it. A `ValueError` at import would follow the convention.
- `sufficient` accepts a revealed `c1` on a hidden path (J1 folded, card shown) and counts it as revealed. The TS `sufficientStats` refuses that history with a `RangeError` (`stats.ts:61-67`). The oracle and the engine therefore disagree on such input, and no fixture exercises it.
- `quantile` converts `math.comb(n, j)` to float, which raises `OverflowError` for n above about 1030. It is fine for the fixtures (at most 2 000 assignments) but the module advertises itself as an oracle.
- `priors.ts:3` says "the fixture compares them", yet no test reads `fixture.priors`. Drift is caught only indirectly through the means.
- `golden.posterior.test.ts` uses module-level counters (`compared`, `tails`) read by "a compare toutes les ..." tests. They fail under `-t`/`.only` filtering and depend on execution order.
- `golden.actionvalue.test.ts:104` hardcodes lane `8` while `actionValue.ts:51` keeps `EXACT_LANE` private. If the lane changes, the exact-equality check at line 115 fails with a misleading message.
- The fixture floats come from `random.betavariate` and libm, and `--check` compares bytes, so a different platform or Python build can report "perimee" without a real change.

**Fix:**
- Raise `ValueError` in place of the assert.
- Make `sufficient` reject a revealed card on a hidden path, or document the divergence.
- Add a test comparing `PRIORS` with `fixture.priors`.
- Export `EXACT_LANE` and import it in the test.
- Replace the order-dependent counters with a per-test count.

---

_Reviewed: 2026-12-18_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_


## Part B: stores and UI


**Depth:** standard. All 31 files of r04-B.txt were read in full or in the relevant parts. The core math (`web/src/core`) was read only for API semantics (`toObserved`, `bandSegments`, `reveal`). Nothing was executed: every claim below is a trace through the source.

### Summary

The race handling inside `live.svelte.ts` is sound. The `generation` token covers cache writes, progress and the final bookkeeping. Positions are computed in order, so the cached prefix has no gaps. `restart()` clears everything consistently. `liveplay.svelte.ts` keys every result with a situation key and fills band gaps from `history`. LIVE-10 is read from the learner's own counts only. Reveal survives `restartGame` and a prior change, and a new seed clears it. No component reads `liveTrueJ1()` before the reveal. A hidden J1 card has no `c1` field at runtime (`toObserved`). Hidden hands never expose a card in the DOM.

Two interactions between the stage-1 compute and the stage-2 lock are not covered:
- the reader moves after the lock (critical);
- the Stop button does not stop an autoplay.

The D-15 suspicion about the Nash curve is confirmed.

### Critical Issues

### CR-B01: The stage-1 reader moves after the first decision, which changes the starting posterior and can crash the band charts

**Files:** `web/src/state/live.svelte.ts:301` (`livePlayer.settle()`), `web/src/state/live.svelte.ts:387-390` (`lockLive`), `web/src/state/player.svelte.ts:257-269` (`settle`), `web/src/ui/LiveHand.svelte:166` (cards enabled while `live.busy`), `web/src/ui/charts/posterior.ts:125` (`bandSegments` throws)

**Failure scenario:**
1. In stage 1, the learner presses "+100". The player does `moveTo(100)`, so `target = 100` and `waiting = true`. `drive()` starts and runs for seconds, because the Gibbs positions are slow. The player step stays at p.
2. Meanwhile the learner scrolls to `#jouer-j2`. The values for position p are already computed (`ready` is true), so the two cards are enabled. `disabled={!deciding || !ready}` ignores `live.busy`.
3. The learner clicks an action. `decide()` sets `play.started = true` and calls `lockLive()`. `lockLive` only calls `livePlayer.pause()`. It neither cancels the compute nor drops the player's `target`.
4. `drive()` ends and calls `livePlayer.settle()`. `settle` does not check `isFrozen()`. It sets `raw = 100` (or whatever was computed). `live.position` has moved after the lock, which contradicts D-12 and D-19.

The same happens with autoplay. `tick` sets `target = next` while waiting on the gate, and `lockLive` pauses without clearing it.

**Consequences, all traced:**
- `posteriorKeyNow` and `valuesKeyNow` include `live.position`. The `$effect` in `LivePlay.svelte:33` calls `syncPlay`. The values and the posterior of the "next hand" are recomputed from a different base (`startK` = 100). The hand header "Posterior de depart: n mains" changes silently mid-game.
- `recordBands` already holds points `k = p + j`. With the new `startK`, `have >= playedHands` makes it return early. The density shows the new posterior and the band keeps the old one.
- The next hand then appends points with `k = 100 + j`.
- `PosteriorBoard.seriesOf` concatenates `bandSeries(param, stageOne)`, whose last k is now 100, with `extraSeries` starting at `p + 1`. `bandSegments` throws `RangeError("mains strictement croissantes attendues")` inside a `$derived`. Opening the `lv-play-bands-toggle` breaks the component tree.

**Fix:**
```ts
// live.svelte.ts
export function lockLive(): void {
  live.locked = true
  cancelLiveCompute()        // stop pending stage-1 batches
  livePlayer.pause()
  livePlayer.abandonTarget() // new Player method: target = null; waiting = false
}
// in drive(), at the end:
if (!live.locked) livePlayer.settle()
```
Also make `settle()` a no-op (apart from abandoning the target) when `isFrozen()`. In `LiveHand`, add `|| live.busy` to `disabled` so a decision cannot start while a stage-1 compute is pending.

### Warnings

### WR-B01: "Arreter le calcul" does not stop an autoplay, and an engine error loops under autoplay

**Files:** `web/src/state/live.svelte.ts:326-329` and `:301`, `web/src/state/player.svelte.ts:137-148`, `web/src/ui/ObservationPlayer.svelte:119`

**Failure scenario:** The learner presses Play and the compute lags behind. `tick` keeps `playing = true`, calls `gate.request(next)` and reschedules itself. The learner clicks "Arreter le calcul". `cancelLiveCompute()` only sets `cancelRequested`. `drive()` ends with `stopped` and `settle()`, but `playing` is still true. One delay later (750 to 2500 ms) `tick` finds `!gate.ready(next)` and calls `requestPosition` again, which starts a new `drive()`. That clears `live.stopped` and the stop message. The Stop button is therefore ineffective during playback.

If the engine throws (`live.error`), the same loop re-requests the failing position every tick forever and re-announces the error.

**Fix:** `cancelLiveCompute()` must also call `livePlayer.pause()`. In `drive()`, when `cancelled || failure !== null`, call `livePlayer.pause()` before `settle()`.

### WR-B02: D-15 suspicion confirmed: the cumulative Nash curve leaks the per-hand Nash gain, and with it J1's hidden card

**Files:** `web/src/ui/LiveGainCurve.svelte:9-12` (comment claiming otherwise), `:101-103` (cursor), `:181-193` (table), `:188` (`data-value`), `:135` (polyline coordinates); `web/src/state/liveplay.svelte.ts:46,377` (`nashJ2`)

**Failure scenario:** The component comment says only the cumulative Nash is shown, never its single-hand gain, because that "would betray the hidden card" (T-04-27). The claim does not hold:
- `lv-gain-cum-nash` (text and `data-value`) is shown at the chosen hand.
- The learner steps the cursor from k-1 to k, or reads the polyline points, and gets `nash[k] - nash[k-1]` exactly.
- The learner folded to a bet or bet into a fold, so J1's card stayed hidden. Nash played the same script. If Nash called, the gain is ±2. If Nash bet or checked, the gain differs from the learner's.
- The sign and size of that realized Nash gain give the order of J1's hidden card against J2's card.

This is not a crash. It does contradict the intended design (D-11, MAR, "no hidden card derivable"). D-15 requires the cumulative Nash, so the leak is inherent to the display. It should be an explicit, documented trade-off or be gated.

**Fix options:**
- Accept it, correct the comment, and note it in the UI-SPEC and threat model.
- Hide the Nash cumulative until "Reveler J1" (`live.revealed`).
- Show the Nash series only at the last hand, with no cursor, and no per-step polyline.

### WR-B03: Two `role="status"` reveal confirmations plus the module status region announce the reveal three times

**Files:** `web/src/ui/RevealPanel.svelte:27`, `web/src/ui/ObservationPlayer.svelte:165`, `web/src/ui/LiveHand.svelte:202`, `web/src/state/live.svelte.ts:157`

**Failure scenario:** `lv-reveal-obs` and `lv-reveal-play` are always both in the DOM and share `live.revealed`. On reveal, both buttons are replaced by `<p role="status">live.reveal.done</p>`, and `announceLive('live.reveal.done')` writes the same text into `lv-status`. Depending on the screen reader, the sentence is announced up to three times, which breaks the "announce once" rule of UI-SPEC 577.

**Fix:** Give the `role="status"` to only one instance (for example the one holding focus, via a prop), or render the confirmation without `role="status"` and rely on `lv-status`.

### WR-B04: A posterior compute error leaves the stage-2 posterior permanently in the "calcul en cours" state

**Files:** `web/src/state/liveplay.svelte.ts:289-298` (catch sets `posterior = null`, then `posteriorKey = pKey`), `:178-180`, `web/src/ui/PosteriorTable.svelte:130-131`, `web/src/ui/PosteriorDensity.svelte:82-84`

**Failure scenario:** If `posteriorAt` or `recordBands` throws, `posterior` is `null` and the key is stamped. `currentPosterior()` returns `null` forever, which every child reads as "calcul en cours". `play.busy` is false and `play.error` is set, so the screen says both "computing" and "error".

A second effect: `recordBands` runs inside the same `try`. A throw while filling a gap (`posteriorAt` for a past hand) is reported as a posterior failure. Because `have` never advances, the bands stay stuck behind and the next hands re-throw.

**Fix:** Expose `play.error` in the board (a message instead of `busy`). Put `recordBands` in its own `try`.

### Info

### IN-B01: `nashJ2`, `learnerGains()` and `nashGains()` are unused public accessors of per-hand Nash gains

**Files:** `web/src/state/liveplay.svelte.ts:46,131-139,377`

No UI imports them. They keep the per-hand Nash gain available to any future component (see WR-B02). If the cumulative Nash stays visible, they are dead and should be removed (necessity: generality without instantiation).

### IN-B02: The `SeedField` commit announces the change twice

**Files:** `web/src/ui/SeedField.svelte:77,92`, `web/src/state/live.svelte.ts:382`

`setLiveSeed` announces `live.seed.changed` with the seed formatted by `formatCount`. `SeedField` then announces the same key with `String(parsed)`. For seeds of four or more digits the two texts differ, so the polite region is rewritten twice. Pass a single formatted text, or let the module announce alone.

### IN-B03: An identical refusal text is not re-announced

**Files:** `web/src/ui/PriorPicker.svelte:45,49`, `web/src/ui/SeedField.svelte:53`, `web/src/state/live.svelte.ts:83`

A second click on a locked control writes the same `live.locked` string into `liveStatus.text`. The text does not change, so most screen readers say nothing. UI-SPEC says every refusal announces.

### IN-B04: Pressing +10 during a +100 compute lowers the player's target

**Files:** `web/src/ui/ObservationPlayer.svelte:44`, `web/src/state/player.svelte.ts:228-233`

`jump(n)` is relative to the displayed step, not to the pending target. While the +100 compute runs, +10 sets `target = step + 10`. `runTarget` stays at 100 (it uses `Math.max`). At the end `settle()` places the reader at 10 after 100 hands were computed. This is harmless and slightly surprising.

### IN-B05: Reduced motion (checked, no defect)

The files of this part contain no `transition`, `animation` or `scroll-behavior`. `data-motion` on `lv-controls` is therefore enough. `tokens.css` also applies `prefers-reduced-motion` globally. The only motion is the autoplay timer, which stays available by design.

### IN-B06: Failure of the position-0 compute in `restart()` is not guarded

**Files:** `web/src/state/live.svelte.ts:359`

`computeOne(0, generation)` is called after the state has been mutated. If the engine ever throws, `restart` aborts halfway: the seed or prior is already changed but the player is not synced. Position 0 has all-zero counts, so this is theoretical today.

### Checked and found sound

- **Stage-1 race handling.** The `generation` token is read in `computeOne` and in `drive`'s `stale()`. A restart during a compute leaves the old `drive` silent. `cancelRequested` is reset by both `restart` and the new `drive`.
- **Band points.** `bandSeries` breaks at the first missing position, so it has no gaps. `recordBands` fills missing hands from `history`.
- **LIVE-10.** `playLearning()` reads only `counts` (stage-2 hands). `recordBands` and `PosteriorTable` take `learn` from the play counts.
- **Stage-2 situation keys.** `valuesKey` and `posteriorKey` use seed, prior, position and deal or `statsVersion`, so a result of another situation is never rendered. `restartGame` bumps `gen`, clears `bands`, `history` and `gains`, and keeps `live.revealed`. A new seed clears it.
- **Hidden J1 card (D-11).** Hidden hands have no `c1` field. `lv-hand-c1` has `data-face="hidden"` and no card attribute. The truth marks and columns exist only when `revealedJ1()` is non-null.
- **Aria-disabled controls.** Action cards, `PlayerControls`, the jump buttons, the seed field and the prior radios all refuse the gesture and keep their focus.
- **Focus management.** The focus goes to "Main suivante", then to the first action, "Garder la partie" and the reveal text, as specified.
- **Memory.** The stage-1 cache is 501 results. `history` is 60 floats per hand. Bands are copied per hand, which is fine for a 500-hand game.
- **Svelte 5.** No `$effect` loop was found. `syncPlay` runs under `untrack`. `dealHand` writes `play.deal`, but only when `dealtSeed` differs, so it runs once.

---

_Reviewed: 2026-12-18_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
