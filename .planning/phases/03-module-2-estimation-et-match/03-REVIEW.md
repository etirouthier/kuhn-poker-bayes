---
phase: 03-module-2-estimation-et-match
reviewed: 2026-12-14T00:00:00Z
depth: standard
files_reviewed: 58
files_reviewed_list:
  - README.md
  - kuhn_bayes/decision.py
  - kuhn_bayes/estimate.py
  - kuhn_bayes/match.py
  - scripts/export_fixtures.py
  - web/src/App.svelte
  - web/src/core/learn/estimate.ts
  - web/src/core/learn/history.ts
  - web/src/core/learn/patternSampler.ts
  - web/src/core/learn/patterns.ts
  - web/src/core/learn/repetitions.ts
  - web/src/core/match/prepared.ts
  - web/src/core/match/script.ts
  - web/src/core/match/stats.ts
  - web/src/core/num/dyadic.ts
  - web/src/core/rng.ts
  - web/src/i18n/en.ts
  - web/src/i18n/fr.ts
  - web/src/state/batches.ts
  - web/src/state/estimation.svelte.ts
  - web/src/state/match.svelte.ts
  - web/src/state/repetitions.svelte.ts
  - web/src/styles/tokens.css
  - web/src/ui/BestResponseTable.svelte
  - web/src/ui/CiCell.svelte
  - web/src/ui/CursorGrid.svelte
  - web/src/ui/DealBrowser.svelte
  - web/src/ui/DealDetail.svelte
  - web/src/ui/EStepPanel.svelte
  - web/src/ui/EmCurve.svelte
  - web/src/ui/EstimatePlot.svelte
  - web/src/ui/EstimateTable.svelte
  - web/src/ui/Estimation.svelte
  - web/src/ui/Flt.svelte
  - web/src/ui/FltInterval.svelte
  - web/src/ui/GainCurve.svelte
  - web/src/ui/HistoryBrowser.svelte
  - web/src/ui/Match.svelte
  - web/src/ui/MatchTable.svelte
  - web/src/ui/PlayerControls.svelte
  - web/src/ui/ProfileGrid.svelte
  - web/src/ui/ProfilePicker.svelte
  - web/src/ui/RepetitionPlot.svelte
  - web/src/ui/SeedField.svelte
  - web/src/ui/SetupPanel.svelte
  - web/src/ui/charts/Marker.svelte
  - web/src/ui/charts/jitter.ts
  - web/src/ui/charts/scale.ts
  - web/src/ui/format.ts
  - tests/test_decision.py
  - tests/test_match.py
  - web/tests/golden.best_response.test.ts
  - web/tests/em-curve.test.ts
  - web/tests/learn.test.ts
  - web/tests/rng.test.ts
  - web/tests/scroll-containment.test.ts
  - web/e2e/repetitions.spec.ts
  - web/e2e/session.spec.ts
findings:
  critical: 0
  warning: 5
  info: 9
  total: 14
  necessity: 1
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-12-14
**Depth:** standard
**Files Reviewed:** 58
**Status:** issues_found

## Summary

Scope: the 85-file list (diff `113e133..HEAD`), with source files first. I also reviewed `scripts/export_fixtures.py`. It is not in the list, but phase 3 changed it (+342 lines: `em_stop.json`, `best_response.json`, `match.json`). I read every engine, state and Python module in full, and the markup and script of every Svelte component in scope (styles skimmed). For tests I read only the ones that bear on the nine orchestrator questions.

Beyond reading the code, I ran checks against the real engine (scratch bundles built with rolldown, nothing written to the repo):
- **EM fuzz.** 3,000 EM runs on alias-sampled counts, with random J1 and J2 cursors in {0, 1, 6, 11, 12} and 100 or 10,000 hands: no run ended `impossible` or `bug`.
- **Alias sampler.** 2,000,000 draws on the default network. The exact law sums to exactly 1, no zero-probability slot was drawn, and the largest |z| over the 14 positive slots was 1.56.
- **Default session.** For every preset at 100 and 1,000 hands (seed 2026): naive, EM, prepared strategies and exact values.
- **Seed streams.** Overlap of the three mulberry32 streams, measured over 200,000 random seeds.
- **i18n.** FR/EN key and placeholder parity, checked by script.
- **Python tests.** `python3 -m unittest tests.test_match tests.test_decision`: 55 tests OK.

No Critical issue. Every number I traced is correct:
- the exact values (`strategyValue`, `focal`, `nothing`);
- exact ties (`Rational`, never a tolerance);
- the float-to-rational conversion (bit-exact, same as `Fraction(x)`);
- the paired summaries;
- the pattern law, the naive estimate, the EM stopping rule, and the bias interval of the repetitions.

The defects are statements the page makes about those numbers. Three Warnings are false or ambiguous texts that a learner sees:
- in the default view (WR-01);
- one slider move away from it (WR-02);
- on every seed change (WR-03).

Two more Warnings are ambiguous or inaccurate labels (WR-04, WR-05). By the project's first rule ("une animation fausse ou approximative sans le dire serait pire que pas d'animation"), a true number next to a false sentence is a defect.

## Orchestrator focus items

1. **EstimateTable, `em.status !== 'ok'` branch: correct, but untested and silent for screen readers.** Both EM cells render `—` with `data-kind="failed"`. The weight cell is `—`. `ImpossibleBlock` (`est.em.error`) or the `role="alert"` block (`est.em.bug`) follows the table. `hasNoData` excludes failed EM cells, and `EstimatePlot` draws no EM mark and no "aucune donnée" text for them. No number is invented. See IN-02 (no accessible text for the dash, no render test) and IN-03 (the branch cannot be reached).
2. **Carry-over values when EM fails: no wrong number can be shown, because failure cannot happen from the UI.** If it did:
   - `failed()` returns `noData: {theta: [], phi: []}`, so `EmCurve.valueAt` (`EmCurve.svelte:97`) would show the trace's carry-over 0.5 as a parameter value;
   - `EStepPanel` would compute its weights at those values;
   - `matchResult()` would still play a strategy prepared on the failed parameters.

   With start 1/2 every likelihood at k = 0 is at least 1/4. After each M-step, the dominant candidate of every observed pattern gets weight ≥ count/2, so its θ and φ for the observed actions are > 0 and Z > 0 (no underflow at N ≤ 10,000). The fuzz confirms 0 failures in 3,000 runs. See IN-03.
3. **`eStepDetail` with a showdown and `c1 = null`: unreachable in the app, so no wrong situation is displayed.** The only caller is `EStepPanel.svelte:41`, through `observedHand(hand)`. That function sets `c1` whenever `revealed`, and `revealed = resolve(...).revealedC1 !== null` (`history.ts:313`), which is true exactly on the showdown paths 0, 2 and 3. The behaviour contradicts `countPatterns`, which rejects that hand. See IN-04.
4. **`mt.nothing` next to a non-zero focal: the texts are true, but the loss is visually demoted.** `nothing` is `exact.oracle.eq(exact.nash)` (exact). The oracle maximizes J2's value, so `focal = EM − Nash ≤ oracle − Nash = 0`: a non-zero focal can only be negative. "Rien à exploiter" together with `mt.focal.neg` is therefore coherent. The one flaw is that the negative focal is rendered in the small style. See IN-05.
5. **Alias sampler: correct.**
   - Zero slots are excluded from `slots`, so they can never be drawn.
   - Every alias points to a slot that was in `large`, so it has positive probability.
   - The leftovers keep `prob = 1` and point to themselves.
   - `Math.min(floor(x), k−1)` guards the column index.
   - One uniform per hand, so a repetition always consumes 11,100 numbers and 500 repetitions extend 200.
   - The `WeakMap` memo is keyed by the immutable network.

   Empirical check: see above. The `est.rep.emfailed` accounting is correct. `summarizeParam` counts a failed EM once in `noData` (its params are `NO_PARAMS`, and the `||` does not double-count it), and `emFailed` counts the same failures, so `noData − emFailed` is the true no-data count.
6. **Seeds and RNG.**
   - `deriveSeed` is a bijection in `seed` for a fixed tag, and the three tags give three different seeds.
   - `parseSeed` accepts only `^\d{1,10}$` ≤ 2^32−1 (`0000000012` gives 12 and the field shows 12).
   - Replay is deterministic: caches are keyed by the situation, a shorter history is a prefix of a longer one, and the match always consumes 5 numbers per deal (`deal` reads exactly 2).

   Independence holds only statistically. mulberry32 has a single 2^32 cycle, so the streams overlap for about 0.27 % of seeds. See IN-01.
7. **Prepared strategy and best response.**
   - Ties are exact (`Rational.isZero`).
   - The corner rule (`dependsOnStart`) matches Python's `_depends_on_start`. Its multi-affinity argument is sound: the numerator of EV(a) − EV(b) is degree ≤ 1 in each θ_c and φ_c.
   - `golden.best_response.test.ts` compares strategies, actions, ties, exact margin strings, `impossible` and `dependsOnStart` for 16 cases, all as strings and never with a tolerance.
   - Problems: the ‡ explanation is false when the true CPD also rules the situation out (WR-02), the "stratégie mixte" label is wrong on pure Nash cells (WR-05), and `near` hides exact oracle margins (IN-06).
8. **i18n: checked, OK.**
   - 571/571 keys, with no placeholder mismatch (checked by script).
   - No U+0020 before `: ; ? !` in `fr`.
   - No hard-coded user text in the phase 3 components: the only literals are the `—` glyphs (IN-02) and the `†`/`‡` marks, each followed by a translated text.
9. **Accessibility.**
   - Every bound or busy control uses `aria-disabled` and never `disabled`: the history and E-step pagers, the deals pager and `est-rep-run`. Every handler guards and announces.
   - Focus moves to "Arrêter" when a run starts and back to "Répéter" when it ends. Escape on a deal detail returns focus to its opener.
   - The fix in 5cee604 is correct (`position: relative` on `.scroll` in DealBrowser and HistoryBrowser, and on `.none` in CiCell). Its source guard does not follow child components (IN-08).
   - A failed run leaves the focus unmanaged and the rejection unhandled (IN-07).

## Warnings

### WR-01: The default view says a parameter "cannot be estimated" while the EM column shows its estimate

**File:** `web/src/ui/EstimateTable.svelte:57,146-147`; `web/src/i18n/fr.ts:452`, `web/src/i18n/en.ts:437`
**Issue:** `hasNoData` is true as soon as one naive cell is `null`, and the note then says "Aucune main informative : ce paramètre ne peut pas être estimé avec cet historique." This happens on opening:
- Default profile "trop prudent" (φ_V = 0), seed 2026, 1,000 hands: naive φ_V = `null`. J1 never calls with V, so every V hand that faces a bet ends on path 4 (fold, hidden).
- In the same row, the EM gives φ_V = 0, with a positive total weight in the "Poids total (EM)" column.

The note thus claims the parameter cannot be estimated, right under an EM estimate that is correct (true value 0). It also never says which parameter it is about. The same happens for every preset except "collant": naive φ_V is `null` in 6 of the 8 (preset × size) default runs. This is exactly the lesson of the module (hidden cards carry information that the naive estimate throws away), and the note contradicts it.
**Fix:** Separate the two cases and name the method.
```svelte
<!-- EstimateTable.svelte -->
const naiveOnly = $derived(rows.some((r) => r.naive === null && !(emOk && r.em === null)))
const noneAtAll = $derived(emOk && rows.some((r) => r.em === null))
{#if naiveOnly}<p class="note" data-testid="est-cmp-nodata-naive">{t('est.nodata.naive')}</p>{/if}
{#if noneAtAll}<p class="note" data-testid="est-cmp-nodata-note">{t('est.nodata.long')}</p>{/if}
```
Use `est.nodata.naive` = "Aucune main révélée pour ce paramètre : le naïf ne peut pas l'estimer ; l'EM l'estime avec les mains cachées." Keep `est.nodata.long` for the case where both methods lack data. Add a unit test on the default store that expects the naive note and not the "cannot be estimated" one.

### WR-02: "‡ … mais la vraie CPD de J1 peut l'atteindre" is shown when the true CPD cannot reach the situation (oracle column included)

**File:** `web/src/ui/BestResponseTable.svelte:39,60-66,189-190`; `web/src/core/match/prepared.ts:154-168,196-198`; `web/src/i18n/fr.ts:640-642`, `web/src/i18n/en.ts:621-623`
**Issue:** `impossible` means "zero likelihood under the CPD this strategy was prepared from". For `oracleStrategy` that CPD is the true one. In free mode one slider move from the default reaches this: trop prudent with θ_V set to 0 (θ_D is already 0) makes (J2 = Roi, J1 mise) impossible for the true J1. The fuzz found a truly impossible situation in 319 of 1,500 random cursor settings. The page then shows:
- In the **Oracle** column: "‡ situation impossible sous l'estimation, J2 joue Nash". The oracle has no estimate.
- Under the table: "‡ : cette situation a une vraisemblance nulle sous l'estimation, mais la vraie CPD de J1 peut l'atteindre ; …". This is false for that row in every column, and the naive column usually carries ‡ there too (θ̂_V = θ̂_D = 0).

The exact values remain right, because the situation has weight 0. The explanation is false, though, and it is the explanation of D-16. Python's `best_response.json` does not cover the case: `TRUE_PROFILES` are the presets and Nash, and none of them rules out a situation.
**Fix:** Compute reachability under the truth once and choose the text from it.
```ts
// match.svelte.ts / prepared(): reachable[c2|a1] = actionValues(RationalField, kuhnNetwork(RationalField, trueP1, NASH_P2), c2, a1).ok
// BestResponseTable: impossible && reachable  -> '‡' + mt.br.fallback (+ note mt.br.fallback.note)
//                    impossible && !reachable -> '‡' + mt.br.unreachable ("situation que ce J1 n'atteint jamais : J2 y joue Nash, sans effet sur l'espérance")
```
For the oracle column use only the second text. Add a fixture case to `best_response.json` with a true J1 that has θ_V = θ_D = 0, plus a component test for each text.

### WR-03: Every seed change announces that the repetitions are recomputed; they are not

**File:** `web/src/i18n/fr.ts:482`, `web/src/i18n/en.ts:467`; announced from `web/src/ui/SeedField.svelte:38,47`
**Issue:** `est.seed.changed` = "Nouvelle graine : {seed}. L'historique, les répétitions et le match sont recalculés." The repetitions store does the opposite by design. A new seed only makes the results stale: `repStale()` becomes true, a banner appears, and nothing is recomputed until the next click (`repetitions.svelte.ts:3-5,66-68`). A screen-reader user hears that the repetitions were updated, while the table still shows the previous seed's results (only the visual banner says otherwise).
**Fix:** Change the string to "L'historique, les estimations et le match sont recalculés ; les répétitions déjà calculées sont périmées." (and the same in English). Alternatively, append `est.rep.stale` to the announcement when `rep.status !== 'empty'`.

### WR-04: The non-convergence count does not say which history size it refers to

**File:** `web/src/ui/RepetitionPlot.svelte:401-402`; `web/src/i18n/fr.ts:603-604`, `web/src/i18n/en.ts:584-585`
**Issue:** The sentence is rendered once per size inside `{#each REPETITION_SIZES as size}`, but `est.rep.notconverged` has no size placeholder: "{k} répétitions sur {n} ont atteint {max} itérations avant le critère d'arrêt". When two or three sizes have non-converged runs, the learner reads two or three sentences such as "118 répétitions sur 200…" and "37 répétitions sur 200…" and cannot tell which history each one describes. The sibling sentence `est.rep.emfailed` does name the size ("Pour {n} donnes, …"). D-15 asks for this count per size, as a reading aid. Unattributed counts are misleading.
**Fix:** Add the size: `'Pour {size} donnes, {k} répétitions sur {n} ont atteint {max} itérations …'`, and pass `size: formatCount(size, lang)` (same in English). Extend the parity test so that it checks the new placeholder in both languages.

### WR-05: Every Nash cell is labelled "stratégie mixte", including the four situations where Nash plays a pure action

**File:** `web/src/ui/BestResponseTable.svelte:157-171`; `web/src/i18n/fr.ts:643-644`
**Issue:** The Nash column shows, for example, "suit avec probabilité 1 — stratégie mixte" for J2 = Roi facing a bet. Nash J2 is pure in 4 of the 6 situations: call V = 0, call R = 1, bet D = 0, bet R = 1. Only D facing a bet and V after a check (both 1/3) are mixed. D-17's reason for showing probabilities instead of a margin is that Nash *as a whole* is mixed. The per-cell label turns that into a false statement about each situation, on the one table whose purpose is to compare decisions situation by situation.
**Fix:** Show `mt.br.mixed` only when `0 < p < 1`. Show nothing in the margin row otherwise, or a neutral "stratégie de Nash" (new key) on every cell.

## Info

### IN-01: The three seed streams are distinct seeds on one mulberry32 cycle and overlap for about 0.27 % of seeds

**File:** `web/src/core/rng.ts:11-22,44-52`; claim in `README.md` ("trois flux indépendants"); tests `web/tests/rng.test.ts:44-49,72-74`
**Issue:** mulberry32's output depends only on `state`, and `state` advances by the odd constant `0x6d2b79f5`. Every seed is therefore a position on a single 2^32-step cycle, and two streams overlap when their offsets differ by less than the number of draws consumed. The ranges are 50,000 for history and match, and 11,100 × 500 = 5,550,000 for the repetitions. Over 200,000 random seeds, 0.27 % have overlapping streams (the default seed 2026 does not). An overlap correlates the repetitions with the displayed history. It does not bias anything visible and does not break determinism. The tests check that the derived seeds are distinct, not that the streams are disjoint.
**Fix:** Either derive streams with a generator whose seeds select independent sequences (for example a splitmix64 or xoshiro128** seeded through `deriveSeed`), or reword the README to "trois flux distincts" and document the residual overlap probability.

### IN-02: The failed-EM cells of EstimateTable are a bare "—", with no accessible text and no render test

**File:** `web/src/ui/EstimateTable.svelte:106-121`
**Issue:** Focus item 1. The branch is correct, but a screen reader reads the cell as empty or as "dash", and the meaning only comes from the block below the table. No unit test renders `EstimateTable` with `em.status !== 'ok'` (only `em-curve.test.ts` covers the EmCurve branch).
**Fix:** Write `<span aria-hidden="true">—</span><span class="visually-hidden">{t('est.em.failed.cell')}</span>`, with `position: relative` on `.scroll` per 5cee604. Add a render test that overrides the store result with an `impossible` EmResult.

### IN-03: Impossible-state guard: EM `impossible`/`bug` statuses cannot occur from the UI, and the match does not honour them anyway

**File:** `web/src/core/learn/estimate.ts:201-214,223,229,242`; handled in `EstimateTable.svelte`, `EstimatePlot.svelte`, `EmCurve.svelte:97-101`, `EStepPanel.svelte:41`, `BestResponseTable.svelte:38-39,112`, `RepetitionPlot.svelte`, `repetitions.ts:277-285`; not handled in `web/src/state/match.svelte.ts:65,212`
**Category:** necessity
**Issue:**
- **The state cannot occur.** The UI always calls `em(counts)` with `start = 1/2`, so at k = 0 every candidate likelihood is ≥ 1/4. After an M-step, the most likely candidate of each observed pattern holds weight ≥ count/2, so its θ (and φ) for the observed actions are ≥ 1/(2N) > 0 and Z > 0. `bug` would need a log-likelihood drop > 1e-9, which EM's monotonicity rules out up to float noise (about 1e-11 at N = 10,000). The fuzz agrees: 0 non-`ok` runs in 3,000, extreme cursors included. Only tests reach the branch (`em(counts, { start: 0 })`, `learn.test.ts:291`).
- **The guard is not applied uniformly.** If the state did occur:
  - `matchResult()` would still play `preparedStrategy(est.em)`, built on the last-iteration parameters and with no "no data" flags (`noData` is empty after `failed()`). MatchTable and the focal value would show its exact value with no warning, although BestResponseTable says "aucune décision n'en est tirée".
  - `EmCurve.valueAt` and `EStepPanel` would show carry-over values as parameter values.
  - With an empty trace, EStepPanel would declare the hand impossible.
  - `hasStart`/`hasFallback` would show notes for EM cells that are hidden.
**Fix:** This is a scope decision, so keep it at Info. Either drop the UI branches and keep a single invariant check (throw in `estimation()` if `em.status !== 'ok'`), or make the guard complete: in `matchResult`, play Nash in place of the EM strategy and flag the EM row when `estimation().em.status !== 'ok'`; in `failed()`, compute `noData` from the last successful weights; filter EM cells out of `hasStart`/`hasFallback` when the EM failed.

### IN-04: `eStepDetail` explains a showdown hand with `c1 = null` as hidden, a hand that `countPatterns` rejects

**File:** `web/src/core/learn/estimate.ts:134-151`, `web/src/core/learn/patterns.ts:63-67,91-93`
**Issue:** Focus item 3. In the app this path is unreachable (see the summary), so no wrong situation is displayed. The two functions still disagree on what a legal observed hand is. `eStepDetail` would split a revealed showdown into two weighted completions, a decomposition the EM never performs on that hand, while `countPatterns` throws a RangeError for it. A future caller could show a split that the EM does not use.
**Fix:** Reject it like `countPatterns`: `if (!isHiddenPath(path) && hand.c1 === null) throw new RangeError(...)`. Remove the sentence "A hand on a showdown path with c1 = null is explained as if hidden".

### IN-05: When there is "nothing to exploit", a negative EM-prepared value is demoted to the small style

**File:** `web/src/ui/MatchTable.svelte:36-44`
**Issue:** Focus item 4. With `nothing` true the focal value is necessarily ≤ 0 (see the summary), and the texts are true. But the only case in which the focal value is non-zero there is a *loss*: the EM preparation picked an action worse than Nash against a J1 that cannot be exploited. That loss is rendered in body size under "Rien à exploiter", while `mt.focal.neg` is semibold. The lesson ("a bad estimate costs you even when there is nothing to gain") is visually inverted.
**Fix:** Use `.focal-small` only when `result.focal.isZero()`; otherwise keep `.focal-value`, so that the loss is as prominent as a gain would be.

### IN-06: `near` hides exact oracle margins, and "marge sous la précision d'affichage" is not exactly what it does

**File:** `web/src/ui/BestResponseTable.svelte:95-104`; `web/src/core/match/prepared.ts:33,71-75`; `web/src/i18n/fr.ts:634`
**Issue:**
- The 1/1000 threshold also applies to the oracle column, whose margin is an exact `Frac`. That column has no display precision limit, yet any exact margin below 1/1000 would be replaced by "marge sous la précision d'affichage".
- For the float columns, `Flt` with 3 digits renders a margin in [0.0005, 0.001) as "≈ 0,001", which is visible, so the wording is approximate.
**Fix:** Apply `near` only to the float columns (`kind !== 'oracle'`). Reword it as "marge inférieure à 1/1000" (fr) / "margin below 1/1000" (en), or compare with 5 × 10^-4 if the wording stays.

### IN-07: A rejected repetitions run leaves an unhandled rejection and the focus unmanaged

**File:** `web/src/ui/RepetitionPlot.svelte:156-166`, `web/src/state/repetitions.svelte.ts:126-134`
**Issue:** `runRepetitions` rethrows after setting `status = 'cancelled'`. `start()` awaits it with no try/catch, so the click handler produces an unhandled promise rejection. The focus restoration after `await finished` never runs, and focus stays on the removed "Arrêter" button (body). Nothing tells the user that the run failed: `est.rep.cancelled` is never announced on that path.
**Fix:** Use `try { await finished } catch (e) { announceEst(t('est.rep.error')); console.error(e) } finally { await tick(); restoreFocus() }`.

### IN-08: The scroll-containment guard reads only each component's own markup

**File:** `web/tests/scroll-containment.test.ts:41-55`
**Issue:** The test flags a `visually-hidden` element written inside a `<table>` of the same file. A child component rendered in a table cell is not followed. CiCell is special-cased, but `Freq` (phase 2, `visually-hidden` in its markup) or any future cell component would pass the guard while reproducing the 5cee604 overflow.
**Fix:** Also require a positioned root for every component whose markup contains `visually-hidden` and which is imported by a file that renders it inside `<table>`. Alternatively, define `.visually-hidden` once globally with `position: absolute` and require a positioned `.scroll` in every component that has a table.

### IN-09: The repetition plot's "± un écart-type" bar is clamped to [0, 1] without saying so

**File:** `web/src/ui/RepetitionPlot.svelte:94-95`
**Issue:** `Math.max(0, mean − sd)` and `Math.min(1, mean + sd)` make the bar asymmetric for estimates near 0 or 1. This is the common case for θ_D (truth 0) and φ_R (truth 1). The legend still says "± un écart-type". The exact sd is in the table, so no number is wrong, but the figure becomes approximate without telling the reader.
**Fix:** Draw an open end (an arrowhead, or no cap) when the bar is clamped, and add a sentence to `est.rep.chart.alt` or the legend: "barre coupée aux bornes 0 et 1".

---

_Reviewed: 2026-12-14_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
