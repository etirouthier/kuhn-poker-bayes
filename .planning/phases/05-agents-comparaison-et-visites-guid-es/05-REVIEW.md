---
phase: 05-agents-comparaison-et-visites-guid-es
reviewed: 2026-12-28T18:30:00Z
depth: standard
parts: "A (engine, stores, Python reference) and B (UI, copy, accessibility, e2e, README)"
files_reviewed: 62
files_reviewed_list:
  - kuhn_bayes/agents.py
  - scripts/export_fixtures.py
  - web/src/core/agents/constants.ts
  - web/src/core/agents/moments.ts
  - web/src/core/agents/values.ts
  - web/src/core/agents/step.ts
  - web/src/core/agents/voi.ts
  - web/src/core/agents/regret.ts
  - web/src/core/agents/average.ts
  - web/src/core/rng.ts
  - web/src/core/tour/answers.ts
  - web/src/core/tour/steps.ts
  - web/src/state/agents.svelte.ts
  - web/src/state/liveplay.svelte.ts
  - web/src/state/tour.svelte.ts
  - web/src/state/scenario.svelte.ts
  - web/vite.config.ts
  - web/src/App.svelte
  - web/src/i18n/fr.ts
  - web/src/i18n/en.ts
  - web/src/ui/Agents.svelte
  - web/src/ui/AgentCard.svelte
  - web/src/ui/AgentValueTable.svelte
  - web/src/ui/AgentTable.svelte
  - web/src/ui/AgentCurve.svelte
  - web/src/ui/AverageBand.svelte
  - web/src/ui/AverageLegend.svelte
  - web/src/ui/AveragePanel.svelte
  - web/src/ui/AverageTable.svelte
  - web/src/ui/charts/averageBand.ts
  - web/src/ui/charts/seriesStyle.ts
  - web/src/ui/charts/Marker.svelte
  - web/src/ui/DrawDisclosure.svelte
  - web/src/ui/DrawMark.svelte
  - web/src/ui/DrawNumber.svelte
  - web/src/ui/SimNumber.svelte
  - web/src/ui/OracleNumber.svelte
  - web/src/ui/MaskedValue.svelte
  - web/src/ui/HandCursor.svelte
  - web/src/ui/HorizonPicker.svelte
  - web/src/ui/SeriesPicto.svelte
  - web/src/ui/SeriesToggles.svelte
  - web/src/ui/GuidedTour.svelte
  - web/src/ui/GuessQuestion.svelte
  - web/src/ui/RevealPanel.svelte
  - web/src/ui/LiveHand.svelte
  - web/src/ui/Live.svelte
  - web/src/ui/PriorPicker.svelte
  - web/src/ui/PosteriorTable.svelte
  - web/src/ui/MethodPanel.svelte
  - web/src/ui/Calculator.svelte
  - web/src/ui/BayesTable.svelte
  - web/src/ui/EvTable.svelte
  - web/src/ui/Estimation.svelte
  - web/src/ui/EmCurve.svelte
  - web/src/ui/EstimateTable.svelte
  - web/src/ui/HistoryBrowser.svelte
  - web/e2e/agents.spec.ts
  - web/e2e/tour.spec.ts
  - web/e2e/mobile.spec.ts
  - web/e2e/calculator.spec.ts
  - README.md
findings:
  critical: 1
  warning: 10
  info: 10
  total: 21
status: issues_found
---

# Phase 05 code review

Two reviewers ran in parallel. Finding IDs carry the part letter (A or B).

# Part A — engine, stores, Python reference


# Phase 5 (Part A: engine, stores, Python reference): Code Review Report

**Reviewed:** 2026-12-28
**Depth:** standard
**Files Reviewed:** 17
**Status:** issues_found

## Summary

I read all 17 files in full. I also read the `agents-*` and `tour` test names, `fr.ts` copy, `Agents.svelte`, `AgentCard.svelte` and `charts/averageBand.ts` where a finding depends on them. I did not read `.claude/gsd-core/references/necessity-review.md`, so I assessed no necessity findings and omit `necessity:`.

The engine is sound. I checked the formulas by hand against `kuhn_bayes/agents.py`:
- The gains by action are right: `check = s_c`, `mise = 1 + (2 s_c - 1) phi`, `suit = 2 s_c`, `couche = -1`.
- `E[(1 - theta) phi] = E[phi] - E[theta phi]` is right, so the B-minus-P covariance term is right.
- The knowledge gradient (KG) outcome enumeration is complete. Call probabilities plus the fold sum to 1, and the fold is `1 - called`.
- The TS and Python versions agree line by line.
- The Student CDF and quantile follow Abramowitz & Stegun 26.7.3 and 26.7.4. I re-derived the term recurrences for both odd and even `df`.
- Percentile type 7 maps correctly onto `statistics.quantiles(inclusive)`: `cuts[0]` is p05 and `cuts[18]` is p95.
- RNG lanes 16 to 19 do not collide with lanes 0 to 8. `STREAM_TAGS.avg ^ j` stays distinct for j < 30.

Orchestrator items, as they touch Part A:

- **Item 2 (regret CI below 0):** confirmed. Finding WR-A01.
- **Item 3 (`tour.m3.a.none` copy):** confirmed. The copy is wrong for the shifted-prior case, and the answer type cannot tell the cases apart. Finding WR-A02.
- **Item 4 (sampled KG marking):** no gap found in the engine.
  - `voiStep` sets `method: 'sampled'` whenever KG is sampled. That covers every Gibbs posterior and every exact posterior at or above `VOI_EXACT_STATES`.
  - The `bonus`, `total`, `explore` and `reason` fields all come from that one decision, so they all carry the mark.
  - The mark over-covers: the B values in those entries are exact or Gibbs, but they are stamped `sampled`. That is harmless.
  - Every number in `AvgResult` is `sampled`.
  - The only unmarked derived number is `exploreCount` (`AgentCard.svelte:93`). It counts moves actually played, which are deterministic given the seed, so it is not an estimate. I leave it to Part B.
- **Item 5 (eps reason vs explore):** the engine satisfies it.
  - `epsStep` computes `explore` from `exploration(base, uTie, played)` and derives the reason as `!triggered ? 'eps.exploit' : explore ? 'eps.explore' : 'eps.drawn'`.
  - When not triggered, `played` equals the reference action (same `chooseGreedy` and same `uTie`), so `explore` is false. So `eps.explore` holds iff `explore`, and `eps.drawn` is the triggered-but-not-explore case.
  - One copy nuance is in IN-A01.
- **Item 6 (leaks before reveal):** I found no path in the engine or the stores.
  - `core/agents/*` takes counts, a posterior and a seed only. `regret.ts` takes a CPD from its caller.
  - `liveplay.dealOf` exposes `{k, c2, a1, resolve}`. `resolve` closes over the true CPD but returns only the observed hand, with `c1` null on a fold, plus the gain.
  - `average.ts` derives its own J1s through `deriveSeed(seed, avg ^ j)` and never touches the learner's J1 or hands.
  - Every agent-valued accessor in `agents.svelte.ts` (`agentRecords`, `agentGainSeries`, `regretSeries`, `exploreCount`, `oracleGainSeries`, `learnerRegretSeries`) is gated on `live.revealed` or `revealedJ1()`.
  - `Agents.svelte:120` gates the error card on `revealed`.
  - `agents.errors` itself is not gated in the store (see IN-A02).
- **Item 1 (3-decimal value table):** this is a UI issue in `AgentValueTable`, so it is Part B.

## Warnings

### WR-A01: Student interval of the mean regret can go below 0 and is stored and charted unclamped

**File:** `web/src/core/agents/average.ts:153-160`, consumed at `web/src/ui/charts/averageBand.ts:25-47` and `web/src/ui/AverageTable.svelte:75`
**Issue:** `aggregate` returns `lo = mean - half` for every metric. Cumulative regret is a sum of terms >= 0 (`regretOf` clamps to >= 0), so each J1's regret is >= 0. The normal-theory interval of the mean is not bounded below, so for small means or skewed spread it can go negative.
- This is likely for plug-in or bayes at small `k`: many J1 have regret exactly 0 and a few have a large value.
- The table prints `SimNumber value={point.lo} signed={metric === 'gain'}`, so a negative regret bound is shown as a plain negative number with no explanation.
- `averageDomain` stretches the chart below 0. Its doc comment claims regret "ne descend jamais sous le zero". That is true of the mean and the percentiles, but false of `lo`.
- The percentile band stays in [0, inf) by construction, so the two bands visibly disagree on the same chart.
- Learner-facing scenario: a learner reads "regret moyen 0,4, intervalle de -0,3 à 1,1" on a quantity that cannot be negative. The exactness criterion of the workspace is not met, because a bound that cannot occur is shown without saying it is a normal approximation.

**Fix:** Keep the interval an honest Student interval but make the floor explicit. In `average.ts`, give `aggregate` a `floor` option and clamp for regret only.

```ts
export function aggregate(values: readonly number[], k: number, floor: number | null = null): AvgPoint {
  // ...
  const lo = mean - half
  return { k, n, mean, lo: floor !== null ? Math.max(floor, lo) : lo, hi: mean + half, /* ... */ }
}
// curve() for regret: aggregate(all.map((c) => c[k]!), k + 1, 0)
```

Also add one line of copy such as "Borné à 0 : un regret ne peut pas être négatif". Fix the `averageDomain` comment, or keep `lo` unclamped and say so in the caption. Clamping is the smallest honest fix, because the true mean regret is >= 0.

### WR-A02: `answerM3` conflates "did not shrink" with "never learned", so `tour.m3.a.none` and `.some` copy can state something false

**File:** `web/src/core/tour/answers.ts:66-74` (and the copy at `web/src/i18n/fr.ts:1148-1149`)
**Issue:** `answerM3` counts only `wn < w0`. It returns `none` and `some` for two causes: width equal (no occasion to learn) and width larger (the data contradict the prior, so the posterior is wider).
- Under a shifted prior (a strong prior far from the data), all six widths can grow. This is the orchestrator's observed case.
- The `none` copy then says "le posterior n'a pas encore eu d'occasion d'apprendre". That is false: it learned, and the data contradicted the prior.
- The `some` copy says a φ without the "check, mise" occasion has an interval that "ne bouge pas". That is also false for a parameter whose interval widened.
- The tour's guess-before-you-see lesson then teaches a wrong reason.

**Fix:** Return the split from the engine so the copy can pick the right sentence.

```ts
export type AnswerM3 = { id: 'all'|'some'|'none'; k: number; total: number; grew: number; same: number }
// in the loop: if (wn[p] < w0[p]) k++; else if (wn[p] > w0[p]) grew++; else same++
```

Then add keys such as `tour.m3.a.none.grew` and `tour.m3.a.some.grew`, with text like "N intervalles se sont élargis : les données contredisent le prior, le posterior s'est déplacé avant de se resserrer". Choose the key in `answerForM3` (`tour.svelte.ts:297-320`). Keep the equal-width wording for `same > 0`.

### WR-A03: A throwing stage-two listener aborts `decide()` after learner state is committed

**File:** `web/src/state/liveplay.svelte.ts:464-465` (listener side: `web/src/state/agents.svelte.ts:388-401`)
**Issue:** `decide()` has already pushed the gains, `learnerA2` and `play.phase = 'done'`, and has locked the game, when it runs `for (const listener of listeners) listener.hand(deal)`. If any listener throws, the exception propagates out of `decide()`. `syncPlay()` is skipped and the click handler errors.
- `agents.hand` calls `countsAt(live.position)` and `stageTwoDeals()` (the catch-up branch), so it is not exception-proof.
- A bug in the agents side then blocks the learner's own game flow, which contradicts D-02: the learner is never to wait on, or be broken by, the agents.
- The stores otherwise isolate agent failures (`stepOnce` catches per agent).

**Fix:** Isolate the listeners and run the learner's own sync regardless.

```ts
for (const listener of listeners) {
  try { listener.hand(deal) } catch (error) { console.error(error) } // agents never break the learner's game
}
syncPlay()
```

Apply the same isolation to the `reset()` calls at `liveplay.svelte.ts:493` and `:512`.

## Info

### IN-A01: Exploit reasons ignore the tie flag, so the copy is slightly inaccurate in an exact tie

**File:** `web/src/core/agents/step.ts:115, 159, 187`
**Issue:** The two greedy agents report `reason: 'tie'` when `choice.tie` is set. `epsStep` (not triggered), `voiStep` and `tsStep` keep `eps.exploit`, `voi.exploit` or `ts` even though `tie: true` is set on the decision.
- Ties are real. `constants.ts` notes that (D, bet) is an exact tie under the `spec` prior at hand 0.
- The `eps.exploit` text says "joue l'action de plus grande valeur". In a tie it flipped a common coin between equal values.
- It is not false, since both actions are of greatest value, but it is imprecise.
- `eps.drawn` under a tied B is accurate.

**Fix:** In the three steps, prefer the tie sentence when `choice.tie` is true and the agent did not explore: `reason: tie ? 'tie' : ...`. Or let the card append the tie note when `record.tie` is true.

### IN-A02: `agents.errors` and `agentsStatus` are exposed in the store without a reveal guard

**File:** `web/src/state/agents.svelte.ts:82, 89, 170`
**Issue:** Every other agent-derived accessor is gated on the reveal (T-05-16). `agents.errors` is public reactive state holding `{k, kind}` for an agent that failed. Whether an agent fails depends on what it observed.
- The only consumer, `Agents.svelte:120`, gates it correctly, so there is no leak today.
- A future component that reads `agents.errors` directly would leak "an agent stopped at hand k" before the reveal. The invariant lives in the UI, not the store.
- `agentsStatus.text` also carries `agents.busy`, `agents.lag` and `agents.horizon.changed` before the reveal. These are hand counts and a setting only, which is acceptable.

**Fix:** Export a guarded accessor, for example `agentError(agent): {k:number; kind:string} | null` that returns `null` unless `live.revealed`. Make `Agents.svelte` use it. Keep the raw state module-private, as `records` already is.

### IN-A03: `answerM2` calls a flat trace "up"

**File:** `web/src/core/tour/answers.ts:46-55`, `web/src/state/tour.svelte.ts:268-275`
**Issue:** `id` is `'up'` whenever no step lowers the log-likelihood beyond tolerance. A trace of length 1, or one that starts at a fixed point (`first === last`), is then answered "up" while the copy says "elle passe de X à X en 0 itérations". Marking the option "elle monte" right is not exact in that case. The `tour.m2.a.up` text does say "ou la laisse égale", but the option verdict does not.
**Fix:** Return `up` only when `last > first + tol`. Otherwise add an `'equal'` verdict, or return `correct: null` with the `other` text. This also removes the duplicate `it`, `first` and `last` text for a one-point trace.

### IN-A04: Redundant lookup in `answerM1`, and a blanket test-timeout bump

**File:** `web/src/core/tour/answers.ts:29`; `web/vite.config.ts:11`
**Issue:**
- `table.rows.find((r) => r.card === c1b)!.posterior` repeats the `rowB` lookup made above it. Use `rowB.posterior`.
- `testTimeout: 30_000` raises the limit for the whole suite to hide render tests that exceed 5 s under parallel load. This also hides real regressions in any other test. The comment says explicit budgets exist where timing matters.

**Fix:** Use `rowB.posterior`. Scope the long timeout to the heavy files with `describe(..., { timeout })` or `it(..., 30_000)`, and keep the default for the engine tests.

---

_Reviewed: 2026-12-28_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_


# Part B — UI, copy, accessibility, e2e, README


# Phase 5, part B: Code Review Report

**Reviewed:** 2026-12-28
**Depth:** standard
**Files reviewed:** 44 distinct paths (the config list groups several files per line)
**Status:** issues_found

## Summary

Part B covers the UI, FR/EN copy, accessibility, e2e and README of the agents, comparison and tours. The structure is sound. The reveal gate is applied at the store (`agentRecords`, `agentGainSeries`, `regretSeries`, `learnerRegretSeries`, `exploreCount` all return `null` once `live.revealed` is false) and again at the component level. I found no pre-reveal path that carries a decision, value, gain, regret or error of an agent into the DOM (orchestrator item 6, see "Orchestrator items" below). FR and EN keys are in exact parity (checked by diffing the key lists).

The defects are in copy and display honesty, which is the first criterion of the project:
- One false statement in the module 3 tour: `tour.m3.a.none` and the option `tour.m3.o.none`. This is the BLOCKER.
- A near-tie that the display hides at 3 decimals.
- A Student interval that goes negative for a quantity that is never negative.
- A VOI explanation sentence stated as certain while it rests on a rough estimate.
- Several smaller copy and accessibility points.

## Orchestrator items

1. Item 1 (3-decimal near-tie): confirmed, see WR-B01.
2. Item 2 (negative regret interval): confirmed, see WR-B02.
3. Item 3 (tour.m3.a.none): confirmed, see CR-B01.
4. Item 4 (sampled VOI): numbers are marked, the sentence is not, see WR-B03.
5. Item 5 (ε-greedy reason keys): `epsStep` (`core/agents/step.ts:159`) derives `eps.explore` iff `triggered && explore`, `eps.drawn` iff `triggered && !explore`, and `eps.exploit` iff `!triggered`. This matches the `explore` flag. One copy defect remains when `!triggered` and B is tied, see WR-B04.
6. Item 6 (pre-reveal leaks): none found. I read `Agents.svelte`, `AgentCard`, `AgentValueTable`, `AgentTable`, `AgentCurve`, `HandCursor`, `SeriesToggles`, `AverageTable` and `AverageBand`, and grepped for `.nash`, `liveTrueJ1`, `revealedJ1` and `trueJ1`. Only `regretSeries`, `learnerRegretSeries` and `oracleGainSeries` read `revealedJ1()`, and they return `null` before the reveal. What does appear before the reveal is hand counts only (`agents.computed`, `agents.lag`, the VOI replay `<progress>`), which depend on no hidden card. The Y domain of the average charts excludes the learner's regret curve before the reveal (`Agents.svelte:66`), so the scale does not move with the true J1 until the learner reveals it.

## Critical Issues

### CR-B01: `tour.m3.a.none` and `tour.m3.o.none` state a false cause and mark a false MCQ answer right

**File:** `web/src/i18n/fr.ts:1146,1149`, `web/src/i18n/en.ts:1122,1125`, `web/src/core/tour/answers.ts:63-73`
**Issue:** `answerM3` returns `none` whenever no width is strictly smaller (`wn[p] < w0[p]` false for all six). That covers two different situations:
- (a) the intervals did not move (no learning occasion), and
- (b) the intervals grew. With a shifted prior, data that contradict the prior move the posterior mean toward 0.5 and widen all six, which is the case the orchestrator reported.

For (b) the justification reads « Aucun intervalle n'a rétréci en 30 mains : le posterior n'a pas encore eu d'occasion d'apprendre ». That is false: the posterior did learn, and that is why it widened. The option itself, « Aucun ne bouge : le prior pèse plus que les mains », is also false in (b). The intervals moved, and the data outweighed the prior. Yet the learner who picks it gets « Vous aviez deviné juste » and a « Bonne réponse » tick. The `some` justification has the same flaw. It says « sans cette occasion, son intervalle ne bouge pas » about every non-shrinking parameter, when a non-shrinking parameter may have widened.
**Fix:** make the verdict three-way on the width change, not two-way, and word the options on what is measured.
```ts
// answers.ts: count shrink and grow separately
let shrunk = 0, grew = 0
for (const p of PARAM_IDS) { if (wn[p] < w0[p]) shrunk++; else if (wn[p] > w0[p]) grew++ }
// ids: 'all' | 'some' | 'none-flat' | 'none-grew'
```
Then add `tour.m3.a.grew`: « Aucun intervalle n'a rétréci : {g} se sont même élargis. Les mains contredisaient votre prior, donc le posterior s'est déplacé et sa dispersion a augmenté. ». Reword `tour.m3.o.none` to « Aucun ne rétrécit. » (neutral, true in both sub-cases). In `tour.m3.a.some`, drop the φ-only causal sentence, or only say it when the non-shrinking parameters are exactly the unchanged ones. Mirror every change in `en.ts`.

## Warnings

### WR-B01: near-tie between two action values is invisible at 3 decimals, so the stated reason cannot be checked

**File:** `web/src/ui/AgentCard.svelte:136-143`, `web/src/ui/AgentValueTable.svelte:99`, `web/src/ui/PosteriorNumber.svelte:26`, `web/src/i18n/fr.ts:981-982`
**Issue:** `PosteriorNumber` rounds to `DIGITS_EXACT = 3` (exact) or `DIGITS_APPROX = 2` (Gibbs, sampled). The reason sentence reads « joue l'action de plus grande valeur : « mise » (≈ 0,426 contre ≈ 0,426) » while the values differ by 4.3e-4. The reader sees two equal numbers and a claim that one is greater. Only an exact difference below `TIE_EPS = 1e-12` is a tie (`constants.ts:46`), so rounded-equal does not mean equal. Under Gibbs or sampled methods (2 digits) the display is even coarser, and a gap of 0.004 reads as equal. The same applies to the table cells, to the Thompson `{v1}` and `{v2}`, and to the VOI totals.
**Fix:** `PosteriorNumber` already accepts `digits`. Compute one `digits` per (sentence, table) from the two compared values and pass it to both numbers: the smallest `d >= base` such that `a.toFixed(d) !== b.toFixed(d)` (cap at 6; if still equal at 6, the engine would have returned `tie`). The helper can be a pure function in `ui/format.ts`:
```ts
export function distinguishingDigits(a: number, b: number, base: number, cap = 6): number {
  let d = base
  while (d < cap && a.toFixed(d) === b.toFixed(d)) d += 1
  return d
}
```
Pass the same `digits` to the two values in `AgentCard.whyParts` and to the two rows of `AgentValueTable` (computed once from `record.entries`). For the VOI table do the same on the `total` column, since the total decides the action.

### WR-B02: Student interval of the mean regret is shown below 0, and the chart domain follows it

**File:** `web/src/ui/AverageTable.svelte:96-97`, `web/src/ui/charts/averageBand.ts:34-45`, `web/src/ui/AverageBand.svelte:120-122`, `web/src/i18n/fr.ts:1009`
**Issue:** `lo = mean - half` is not clamped (`core/agents/average.ts:159`). For the regret metric the true quantity is >= 0 and `agents.regret.def` says « Il n'est jamais négatif ». Yet the interval column can read « ≈ −0,43 – ≈ 1,20 » beside a mean of 0,38, with no explanation. `averageDomain` takes `p.lo` into the shared domain, so all five charts get a negative axis and a drawn zero line (`yDomain[0] < 0`), even if only one agent's interval dips below 0. A learner cannot tell that a Student interval is a statement about the sampling of the mean, not a range of attainable regrets.
**Fix:** smallest honest fix, no change to the statistics: add one note under the average table or legend, only when `metric === 'regret'` and some `lo < 0`: « L'intervalle de Student peut descendre sous 0 : c'est une incertitude sur la moyenne, le regret lui-même n'est jamais négatif. » (key `agents.avg.ci.negative`, FR and EN). Keep the displayed bound as computed. Optionally clip the *drawn* band and the domain at 0 for the regret metric, but then the table must still show the unclipped number.

### WR-B03: VOI explanation sentence is categorical while the bonus is a rough sampled estimate

**File:** `web/src/i18n/fr.ts:988-989`, `web/src/i18n/en.ts:964-965`, `web/src/ui/AgentCard.svelte:80-89`
**Issue:** the numbers are marked (`PosteriorNumber` with `record.method = 'sampled'`), but the sentence « le bonus d'information ({bonus}) l'emporte » / « ne compense pas l'écart » is the same whether KG is exact or sampled. Under sampling the median relative error is 0.10 and the p90 is 0.89 (orchestrator figure), so the stated comparison (and hence the choice of explore versus exploit) can be reversed by a re-draw. The explanation is thus stated with more certainty than the engine has. Separately, `AgentValueTable.svelte:99` marks the immediate value (an exact B) with the decision's `sampled` method, rounded to 2 digits. That is conservative but it also hides precision (see WR-B01) and the header says « par tirages » for a number that is not.
**Fix:** when `record.method === 'sampled'` and `agent === 'voi'`, append a one-sentence hedge key `agents.why.voi.sampled`: « Ce bonus est estimé par tirages : le choix peut changer avec une autre graine. » (FR/EN). For the immediate-value column, mark it with `posterior.method` if the record carried it (engine change in part A); otherwise leave the doc comment but add a column note.

### WR-B04: `eps.exploit` says « plus grande valeur » when the two values are tied

**File:** `web/src/core/agents/step.ts:159` (reason), `web/src/i18n/fr.ts:985`, `web/src/i18n/en.ts:961`
**Issue:** when the draw did not fire and B is tied (`greedy.tie`), the reason stays `eps.exploit` and the sentence reads « il joue l'action de plus grande valeur : « X » ». There is no strictly greater value; the action was drawn from the common tie stream. `tie: !triggered && greedy.tie` is recorded on the decision but the reason ignores it, unlike the two greedy agents (`reason: choice.tie ? 'tie' : agent`).
**Fix:** add `eps.tie` (« Le tirage ε vaut {u}, au-dessus de ε = {eps}, mais les deux valeurs sont égales : il tire l'action au hasard, « {action} ». ») and set `reason: !triggered ? (greedy.tie ? 'eps.tie' : 'eps.exploit') : ...`. Extend `ReasonKey` and the e2e/unit tests that enumerate reasons.

### WR-B05: module 2 tour answer prints floats with no « ≈ » mark

**File:** `web/src/state/tour.svelte.ts:290-299` (via `formatFloat`), `web/src/ui/GuessQuestion.svelte:155-157`, `web/src/i18n/fr.ts:1127-1128`
**Issue:** `tour.m2.a.up` and `.other` inject `{first}` and `{last}` (log-likelihoods, floats) as plain text with 2 decimals. Everywhere else a float is rendered by `Flt` with its « ≈ ». Here « elle passe de −412,37 à −389,02 » looks exact. The `rationals` slot mechanism exists (used by module 1) but is bypassed for floats.
**Fix:** add `first` and `last` as component slots rendered with `Flt` (`kind="loglik"`) in `GuessQuestion` (slots list: `[...Object.keys(answer.rationals), ...floatSlots]`), or at minimum prefix the text with « ≈ » in the key (`« de ≈ {first} à ≈ {last} »`).

### WR-B06: the average's hand cursor is bound to the agents' progress, not to the average's hands

**File:** `web/src/ui/HandCursor.svelte:20-21,29-35`, `web/src/ui/Agents.svelte:171-173`
**Issue:** `HandCursor` takes `total = agents.computed`. In `#agents-moyenne` it is mounted whenever `agents.avg.result !== null`, which does not depend on the agents. After `setHorizon` the VOI replays from hand 0, so `agents.computed` is 0 for as long as the replay runs (it can take a long time at horizon 200). During that time the average section shows a slider with `max=0`, the text « Aucune main jouée » and a table that has results, and `onScrub` writes `setCursor(1)` into a range whose max is 0. Conversely the average only covers `result.hands` hands, so a cursor above that is silently clamped in the table (`AverageTable.svelte:35`) but not on the slider, which therefore shows a hand number the table is not at.
**Fix:** give `HandCursor` an optional `max` prop; in the average section pass `max={agents.avg.result.hands}` and let the label use it. Keep `agents.computed` for the two agent sections.

### WR-B07: `agents.diff.banner` misstates why the two greedy agents differ

**File:** `web/src/i18n/fr.ts:966-967`, `web/src/i18n/en.ts:966`
**Issue:** « le premier n'utilise que la moyenne du posterior, le second tient compte de toute sa dispersion ». `core/agents/values.ts:21-24` proves that P and B differ only for `mise` after a check, through `Cov(theta_c, phi_c)`. After a bet, and for `check`, P = B exactly. "Dispersion" suggests the variance of the posterior matters; it does not. A learner would infer a wider posterior means more disagreement, which is wrong. The README is right (« ils ne diffèrent que pour miser après un check »); the on-page copy is looser than the README.
**Fix:** « …le premier n'utilise que les moyennes du posterior, le second tient aussi compte de la corrélation, dans ce posterior, entre la mise de J1 et son suivi. » (FR) and the EN equivalent.

## Info

### IN-B01: « Aller à » link can point at an element that is not rendered

**File:** `web/src/ui/GuidedTour.svelte:157-159`, `web/src/ui/EvTable.svelte:24`
**Issue:** the `href="#tour-target-ev"` link stays even when the EV table is not rendered (impossible observation, `Calculator.svelte:38` is conditional). The link then does nothing and nothing says why. The e2e already tolerates `present === 0` (`tour.spec.ts:97`).
**Fix:** render the link only when `document.getElementById(target)` exists (the highlight effect already reads it), or show a muted « (non affiché pour ce réglage) ».

### IN-B02: with several tours open only one highlight survives

**File:** `web/src/ui/GuidedTour.svelte:100-105`
**Issue:** each tour's effect first removes every `[data-tour-target]` in the document, so on a first visit (three tours open, `tour.spec.ts:84-89`) two open tours say « Aller à : … » with no highlighted element; whichever effect ran last wins, and any `scenario` change re-runs the m1 effect and takes the highlight back from the others. The e2e asserts exactly one target as the intended behavior, but the doc comment says « L'étape affichée met en évidence un élément réel ».
**Fix:** either open only the first tour on a first visit, or scope the removal to this tour's own previous target (keep a local `current` element) and let up to three highlights coexist.

### IN-B03: ε draw rounded to 3 decimals can read « 0,100 » on both sides of ε = 0,1

**File:** `web/src/ui/DrawNumber.svelte:14`, `web/src/i18n/fr.ts:984-985`
**Issue:** for `u` in [0.0995, 0.1005) (about 0.1% of hands) the sentence says « le tirage ε vaut ≈ 0,100, au-dessous de ε = 0,1 » or « au-dessus », which reads as a contradiction. Over 200 hands this shows up in roughly one game in five.
**Fix:** reuse the digit helper from WR-B01 with `a = uEps`, `b = AGENT_EPS`.

### IN-B04: `aria-controls` on the draw toggle references an element absent when closed

**File:** `web/src/ui/DrawDisclosure.svelte:62-69,70`
**Issue:** the region `#ag-draw-*-body` exists only when `open`; while closed `aria-controls` points at nothing. Some assistive tech ignores it, others announce a broken reference.
**Fix:** render the region always with `hidden={!open}`, or set `aria-controls` only when open.

### IN-B05: `agents.a.voi.rule` says the bonus is counted over H hands, the engine uses H−1

**File:** `web/src/i18n/fr.ts:947` (`agents.a.voi.rule`), `web/src/core/agents/step.ts:100`
**Issue:** `bonus = (horizon - 1) * KG`. The rule says « compté sur les {h} mains qu'il croit lui rester », and `agents.horizon.def` says « main en cours comprise ». Both are consistent only if the reader knows the current hand is excluded from the bonus. A one-clause precision removes the ambiguity.
**Fix:** « …compté sur les {h} − 1 mains qui suivent la main en cours. »

### IN-B06: README states a measured duration as fact

**File:** `README.md` (average bullet: « prend environ 100 secondes pour 200 mains »)
**Issue:** the figure comes from a research estimate (17 ms × hands per J1, `constants.ts:58`) and depends on the machine. Everything else in the README section matches the code (`AVG_J1_COUNT = 30`, `AVG_MAX_HANDS = 200`, 4 chains of 300 sweeps, percentiles 5 and 95, `kuhn.tour.{module}.v1 = "1"`, the files named exist), so this is the only unsupported claim.
**Fix:** « de l'ordre de la minute et demie sur un ordinateur récent pour 200 mains (estimation) ».

---

_Reviewed: 2026-12-28_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
