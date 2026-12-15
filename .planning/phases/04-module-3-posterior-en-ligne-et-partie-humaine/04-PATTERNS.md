# Phase 4: Module 3, posterior en ligne et partie humaine - Pattern Map

**Mapped:** 2026-12-15
**Files analyzed:** 41 (13 core/Python/state, 18 UI, 10 tests/e2e/config)
**Analogs found:** 41 / 41 (all analog paths are git-tracked; verified through `git ls-files web`)

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `kuhn_bayes/posterior.py` | model (reference) | transform / batch (Fraction enumeration) | `kuhn_bayes/estimate.py` (`gibbs`, `summarize`, `Counts`) + `kuhn_bayes/match.py` (module docstring style, frozen dataclasses) | role-match |
| `tests/test_posterior.py` | test | transform | `tests/test_kuhn.py` (unittest, `Fraction` vs `assertAlmostEqual(delta=)`) | exact |
| `scripts/export_fixtures.py` (+ `build_posterior`, `BUILDERS`) | config / build | file-I/O | same file: `build_match` and `_match_case` (lines 945-1013) | exact |
| `web/tests/fixtures/posterior.json` | fixture | file-I/O | `web/tests/fixtures/match.json` | exact |
| `web/src/core/posterior/priors.ts` | config (constants) | transform | `web/src/core/match/script.ts` (constants block, lines 26-35) | role-match |
| `web/src/core/posterior/special.ts` | utility | transform | `web/src/core/rng.ts` (small pure numeric helpers) | partial |
| `web/src/core/posterior/stats.ts` | service | transform | `web/src/core/learn/patterns.ts` | exact |
| `web/src/core/posterior/mixture.ts` | service | transform | `web/src/core/learn/estimate.ts`, `core/kuhn/estep.ts` | role-match |
| `web/src/core/posterior/gibbs.ts` | service | streaming (RNG) | `web/src/core/rng.ts` (`Rng` interface, `mulberry32`) + Python `gibbs()` | role-match |
| `web/src/core/posterior/posterior.ts` | service (facade) | request-response | `web/src/core/learn/estimate.ts` | role-match |
| `web/src/core/posterior/actionValue.ts` | service | transform | `web/src/core/kuhn/calculator.ts`, `core/match/prepared.ts` | role-match |
| `web/src/core/posterior/learning.ts` | service | transform | `web/src/core/learn/patterns.ts` (`patternEntries`) | role-match |
| `web/src/core/posterior/session.ts` | service | event-driven (scripts) | `web/src/core/match/script.ts` (`drawScripts`, `playScript`, `HandScript`) | exact |
| `web/src/core/rng.ts` (modify: 4 tags) | utility | transform | same file, `STREAM_TAGS` (line 41) | exact |
| `web/src/state/live.svelte.ts` | store | event-driven + batch | `web/src/state/repetitions.svelte.ts` (batches, cache, cancel) + `match.svelte.ts` | exact |
| `web/src/ui/format.ts` (modify: `formatLevel`) | utility | transform | same file, `formatFloat` | exact |
| `web/src/ui/SeedField.svelte` (refactor to props) | component | request-response | itself (lines 1-60) | exact |
| `web/src/ui/PlayerControls.svelte` (modify: prefix `lv`, `positionLabel`) | component | event-driven | itself + `EmCurve.svelte` player | exact |
| `web/src/ui/Live.svelte`, `LivePlay.svelte` | component (section) | request-response | `web/src/ui/Match.svelte` | exact |
| `web/src/ui/MethodBadge.svelte`, `PosteriorNumber.svelte`, `PosteriorInterval.svelte` | component | transform | `Flt.svelte`, `FltInterval.svelte`, `CiCell.svelte` | role-match |
| `web/src/ui/PriorPicker.svelte` | component | request-response | `ProfilePicker.svelte` + `App.svelte` `.segment` | role-match |
| `web/src/ui/ObservationPlayer.svelte`, `ObservedHandCard.svelte` | component | event-driven | `EmCurve.svelte` (player), `DealDetail.svelte` | role-match |
| `web/src/ui/PosteriorDensity.svelte`, `PosteriorBand.svelte` | component (chart) | transform | `EmCurve.svelte`, `EstimatePlot.svelte`, `RepetitionPlot.svelte` | role-match |
| `web/src/ui/PosteriorBoard.svelte`, `ParamCard.svelte`, `PosteriorTable.svelte`, `MethodPanel.svelte` | component | transform | `EstimateTable.svelte`, `MatchTable.svelte`, `CiCell.svelte` | role-match |
| `web/src/ui/RevealPanel.svelte`, `RevealReport.svelte` | component | request-response | `DealDetail.svelte`, `ImpossibleBlock.svelte` | partial |
| `web/src/ui/LiveHand.svelte`, `ActionValueCard.svelte` | component | event-driven | `PlayableHand.svelte`, `EvTable.svelte` | exact / role-match |
| `web/src/ui/ActionIntervals.svelte` | component (chart) | transform | `GainCurve.svelte` (geometry, `Marker`) | role-match |
| `web/src/ui/LiveGainCurve.svelte` | component (chart) | transform | `GainCurve.svelte` | exact |
| `web/src/App.svelte` (modify) | component | request-response | itself (nav links, section order) | exact |
| `web/src/i18n/fr.ts`, `en.ts` | config | transform | existing `mt.*` keys; `web/tests/i18n.test.ts` | exact |
| `web/tests/golden.posterior.test.ts` | test | transform | `web/tests/golden.match.test.ts` | exact |
| `web/tests/fixtures.schema.test.ts` (modify `EXPECTED_FILES`) | test | file-I/O | itself (line 9) | exact |
| `web/tests/posterior-*.test.ts` (engine, MAR metamorphic, Gibbs, calibration) | test | transform | `web/tests/match-engine.test.ts`, `learn.test.ts`, `repetitions.test.ts` | role-match |
| `web/tests/purity.test.ts` | test | transform | itself (scans `src/core` recursively; new modules covered automatically) | exact |
| `web/tests/live-store.test.ts`, `live-section.test.ts` | test | event-driven | `estimation-store.test.ts`, `match-section.test.ts` | exact |
| `web/e2e/live.spec.ts`, `mobile.spec.ts` (extend) | test (e2e) | request-response | `web/e2e/match.spec.ts`, `repetitions.spec.ts`, `mobile.spec.ts` | exact |

## Pattern Assignments

### `web/src/core/posterior/stats.ts` (service, transform)

**Analog:** `web/src/core/learn/patterns.ts` (reuse it, do not fork it).

**Imports pattern** (lines 18-21):
```typescript
import type { A1 } from '../kuhn/calculator'
import { assertLegalHand } from '../kuhn/estep'
import { CARDS, type Card } from '../kuhn/network'
import type { A2 } from '../kuhn/payoff'
```

**Core pattern** (lines 24-34, 54-61, 99-110). `n1[c2]` and `n4[c2]` are cells of the 60-slot vector, and `slot === 3` is the hidden card:
```typescript
export type EstHand = { c1: Card | null; c2: Card; a1: A1; a2: A2; a3: 'suit' | 'couche' | null }
export const PATTERN_SLOTS = 60
export function patternIndex(c2: Card, path: PathId, c1: Card | null): number {
  const c2i = CARDS.indexOf(c2)
  const c1i = c1 === null ? 3 : CARDS.indexOf(c1)
  return (c2i * 5 + path) * 4 + c1i
}
export function patternEntries(counts: PatternCounts) { /* non-zero patterns in patternIndex order */ }
```

**MAR guard (D-11, free):** `countPatterns` throws a `RangeError` when a hidden path (`isHiddenPath`: paths 1 and 4) carries a known `c1`, and when a revealed path carries `null` (lines 83-97):
```typescript
if (isHiddenPath(path) && hand.c1 !== null) {
  throw new RangeError(`main ${m} : la carte de J1 est cachee sur ce chemin, elle ne peut pas etre connue (${hand.c1})`)
}
```
Every `ObservedHand` built in `session.ts` must go through this guard. The metamorphic MAR test changes the true `c1` of hidden hands and expects an identical posterior.

**Style:** French error messages without accents in `RangeError`; TS docstrings in English/French mix, mathematical notation in comments.

---

### `web/src/core/posterior/session.ts` (service, event-driven scripts)

**Analog:** `web/src/core/match/script.ts` (exact). Reuse `drawScripts`, `playScript`, `DRAWS_PER_DEAL = 5`, `HandScript`, `toNumberCpd`.

**Constant draw count per deal, prefix stability** (lines 26-27, 51-62):
```typescript
export const DRAWS_PER_DEAL = 5
export function drawScripts(net: KuhnNetwork<Rational>, rng: Rng, n: number): HandScript[] {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`drawScripts: n doit etre un entier >= 1, recu ${n}`)
  const scripts: HandScript[] = []
  for (let i = 0; i < n; i++) {
    const { c1, c2 } = deal(net, rng)
    const uA1 = rng.next(); const uTie = rng.next(); const uA3 = rng.next()
    scripts.push({ c1, c2, uA1, uTie, uA3 })
  }
  return scripts
}
```
`playScript(p1, p2, s)` (lines 74-85) plays a script; for D-15, Nash on the learner's own scripts is `playScript(trueJ1, toNumberCpd(NASH_P2), script)`. For stage 2 the learner chooses `a2`, so the `PlayedDeal` is built by hand, with the same `payoffs(...)` call and the same reading of `uA1` and `uA3` (a bet when `uA1 < bet[c1]`, a call when `uA3 < call[c1]`).

**Observation:** convert `PlayedDeal` + script into `EstHand`, setting `c1 = null` when `isHiddenPath(pathOf(...))`. The engine never reads `script.c1` for a hidden path.

**Stream rule (03-REVIEW IN-01):** each stream is read sequentially from its own generator (`streamRng(seed, name)`), never one seed per deal. The J1 draw uses `truth`; the stage-1 scripts use `deal`; the stage-2 scripts use `play`.

---

### `web/src/core/rng.ts` (modify)

**Analog:** itself (lines 36-52).
```typescript
export const STREAM_TAGS = { history: 0x68697374, match: 0x6d617463, reps: 0x72657073 } as const
export function deriveSeed(seed: number, tag: number): number {
  return fmix32((fmix32(seed >>> 0) ^ tag) >>> 0)
}
export function streamRng(seed: number, stream: StreamName): Rng {
  return mulberry32(deriveSeed(seed, STREAM_TAGS[stream]))
}
```
Add four ASCII tags: `truth` 0x74727574, `deal` 0x6465616c, `play` 0x706c6179, `gibbs` 0x67696262. `mulberry32` stays for `truth`, `deal` and `play`. Gibbs needs `sfc32` (RESEARCH, Anti-Patterns): add it in `gibbs.ts` or `rng.ts`, implementing the same `Rng` interface (`next(): number` in [0, 1)) and seeded by `deriveSeed(seed, tag) + chain index` through `fmix32`. `rng.test.ts` shows the stream-independence assertions to extend.

---

### `web/src/core/posterior/gibbs.ts`, `mixture.ts`, `special.ts`, `posterior.ts`, `actionValue.ts` (services)

**Analog for TS conventions:** `web/src/core/match/script.ts` and `rng.ts`: pure modules, injected `Rng`, no `Math.random`, no clock, no DOM (`purity.test.ts` forbids `Math.random`, `Date.now`, `window.`, `document.`, `localStorage`, `navigator`, and imports of `svelte`, `../ui`, `../state`, `../i18n`).

**Analog for algorithm semantics:** Python `kuhn_bayes/estimate.py` `gibbs()` (lines 255-299). The TS Gibbs works on sufficient statistics (binomial splitting) but must target the same posterior:
```python
if iterations < 1: raise ValueError(...)
if burn_in >= iterations: raise ValueError(...)
rng = random.Random(seed)
theta = {c: rng.betavariate(a, b) for c in CARDS}
...
theta = {c: rng.betavariate(a + counts.bet[c][0], b + counts.bet[c][1]) for c in CARDS}
```
"Counts are recomputed from scratch each sweep, never accumulated" (docstring). Preserve validation: `RangeError` for `burn_in >= iterations`, non-positive Beta prior. "No data" and "impossible" are `null`, never `NaN` (CLAUDE.md numeric conventions).

**Constants:** `EXACT_BUDGET = 1_000_000`, `GIBBS_CHAINS = 4`, `GIBBS_ITERS = 1200`, `GIBBS_BURN = 200`, `DIAG_MAX = 1.05`, `HIST_BINS = 40`, `EV_DRAWS = 20_000`, `LOG_CUT = 40`, `QUANTILE_MASS_EPS = 1e-13` (RESEARCH, "Constantes résolues"). Export them, as `match/script.ts` exports `MATCH_SIZES` and `DEFAULT_MATCH_SIZE`.

**Quantile convention:** `CREDIBLE_LEVEL = 0.95`, equal-tailed (D-09); Python `summarize` (estimate.py:302-308) uses `lo = v[int((1-level)/2*n)]`: the reference for the new quantile is the exact CDF bisection in `posterior.py`, not this empirical rule.

**Return shape:** every number carries its method (`'exact' | 'sampled' | 'gibbs'`) so `PosteriorNumber` can attach the badge (D-10, D-20). Constant action values (7 of 12) return `Rational` with method `exact`.

---

### `kuhn_bayes/posterior.py` (reference, Fraction)

**Analog:** `kuhn_bayes/match.py` (module docstring that states the model, `@dataclass(frozen=True)`, `Optional`, `from __future__ import annotations`) and `kuhn_bayes/estimate.py` (`Params`, `CARDS`, `Counts`, `candidates`).

**Header pattern** (match.py lines 1-31):
```python
"""... module docstring stating the model, the notation and the mathematical role ..."""
from __future__ import annotations
import math
import random
from dataclasses import dataclass
from typing import Optional, Sequence
from .model import CARDS, TREE, Decision, P1Strategy, P2Strategy, payoff, slot_probability
```
Dependency layering (CLAUDE.md): `posterior.py` imports from `model.py` (and may import `estimate.py` for `candidates`/`Counts`); `model.py` imports nothing internal. stdlib only (D-19): `Fraction`, `math.comb`/`lgamma` are stdlib. Do not re-export from `__init__.py`. Brute-force oracle enumerates all assignments of hidden hands in `Fraction`; the closed forms use `B(a, b) = (a-1)!(b-1)!/(a+b-1)!` with integer priors (D-17). `None` for an impossible observation, `ValueError` for invalid input. The nearest existing posterior cross-check is `gibbs()` with `a = b = 1` against the exact mixture (60 hands, 11 000 draws).

---

### `tests/test_posterior.py`

**Analog:** `tests/test_kuhn.py`. Exact checks compare `Fraction(...)` literals; float checks use `assertAlmostEqual(..., delta=...)`. Run: `python3 -m unittest -v`. Include the cross-check against `gibbs()` (uniform prior) with an explicit `seed`.

---

### `scripts/export_fixtures.py` (add `build_posterior`)

**Analog:** same file, `build_match` / `_match_case` (lines 945-1013) and the registry (lines 1016-1030).

**Builder pattern:**
```python
def build_match() -> dict:
    """Match of four J2 strategies ... on 200 listed scripts, for two true J1."""
    runs = {run.name: run for run in _em_stop_runs()}
    cases = [_match_case(profile, runs[history]) for profile, history in MATCH_CASES]
    return {"schema": SCHEMA, "generator": GENERATOR, "z_95": Z_95, "cases": cases}

BUILDERS: dict[str, Callable[[], dict]] = {
    "best_response.json": build_best_response,
    ...
    "match.json": build_match,
}
```
Rules to copy: `"schema": SCHEMA, "generator": GENERATOR` at the top level; fractions go through `frac(x)` and are reduced; floats pass `_check_finite(where, *values)` before export; raise `SystemExit(f"{where}: ...")` on an inconsistent case; no timestamp, date, commit or python keys; cases listed with their inputs (counts, prior as integers, scripts if any) so the TS test replays them. Add `"posterior.json": build_posterior` in alphabetical order. CI runs `python3 scripts/export_fixtures.py --check` (byte for byte).

---

### `web/tests/golden.posterior.test.ts` (test)

**Analog:** `web/tests/golden.match.test.ts`.

**Imports and loading pattern** (lines 1-35):
```typescript
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Rational } from '../src/core/num/rational'
const fixture = JSON.parse(readFileSync(new URL('./fixtures/match.json', import.meta.url), 'utf-8')) as { schema: number; ... cases: Case[] }
const TOL = 1e-12
function near(actual: number | null | undefined, expected: number | null, what: string): void {
  if (expected === null) { expect(actual, what).toBeNull(); return }
  expect(actual, what).not.toBeNull()
  expect(Math.abs((actual as number) - expected), `${what} : ${actual} contre ${expected}`).toBeLessThanOrEqual(TOL)
}
```
**Anti-truncation guard** (lines 54-65): a first test asserts `fixture.schema === 1`, `cases.length >= N` and a `compared` counter, so a truncated fixture fails. Tolerances: 1e-14 on means and CDF, quantiles to the measured 1.6e-14 (RESEARCH Q3); use `TOL = 1e-12` as a safe ceiling unless the plan tightens it. Parse fractions with `Rational.parse(...)`.

### `web/tests/fixtures.schema.test.ts` (modify)

Line 9: add `'posterior.json'` to `EXPECTED_FILES` in sorted position (between `outside.json` and `payoffs.json`). Generic contract (schema 1, generator, forbidden keys, reduced fractions) applies automatically.

---

### `web/src/state/live.svelte.ts` (store, event-driven + batch)

**Analog:** `web/src/state/repetitions.svelte.ts` (batches, cancel, `$state.raw`) with `match.svelte.ts` (memoisation, defaults, sync key). Must not import `scenario.svelte.ts`, `estimation.svelte.ts` or `match.svelte.ts` (UI-SPEC line 436), so the seed lives in its own state.

**State pattern** (repetitions.svelte.ts lines 36-56; match.svelte.ts lines 39-54):
```typescript
const defaults = () => ({ n: DEFAULT_REPETITIONS as number, status: 'empty' as RepStatus, done: 0, total: 0 })
export const rep = $state(defaults())
type Run = { key: string; trueP1: P1Cpd<Rational> | null; records: readonly RepetitionRecord[] }
let run = $state.raw<Run>(emptyRun())
let cancelRequested = false
```
Per-position results live in a plain `Map` outside reactivity; only the position and status are `$state` (RESEARCH Anti-Patterns; phase-3 lesson). A memo keyed on a situation string, as in `prepared()` (match.svelte.ts lines 63-82):
```typescript
let cache: PreparedSet | null = null
export function prepared(): PreparedSet {
  const key = estSituationKey()
  if (cache !== null && cache.key === key) return cache
  ...
}
```
**Batches** (`web/src/state/batches.ts` lines 31-50, 61-73): `runBatches(total, step, io, budgetMs = BATCH_BUDGET_MS)` runs `step(i)` per hand; cancellation is read between batches; `browserBatchIo(isCancelled, onProgress)` for the browser; tests inject a fake `BatchIo` (see `batches.test.ts`). A cancelled run keeps exactly `done` positions and the position falls back to the last computed hand (`live.obs.stopped`). Changing the prior or seed cancels and returns to hand 0.

**Seed button:** `crypto.getRandomValues(new Uint32Array(1))[0]!` only inside the click handler (SeedField.svelte lines 43-50), never in `core/`.

**Imports pattern** (repetitions.svelte.ts lines 12-33): `streamRng` from `../core/rng`, `runBatches`/`browserBatchIo`/`BATCH_BUDGET_MS` from `./batches`, `locale`/`t` from `./locale.svelte`, `formatCount` from `../ui/format`.

---

### `web/src/ui/SeedField.svelte` (refactor)

**Analog:** itself. Today it reads `est.seed`, calls `setEstSeed`, `announceEst`, with `data-testid="est-seed"` and id `est-seed` (lines 11-60). Extract props `{ seed, onSeed, testidPrefix, idPrefix, helpKey, changedKey, locked? }`; phase-3 instance passes the `est-` values so its DOM and test ids stay identical (`est-seed`, `est-seed-new`, existing `estimation.spec.ts` selectors must not change). Module 3 instance uses `lv-seed`, `lv-seed-new`. Keep the `commit` logic: `parseSeed` rejects with `aria-invalid="true"`, the field reverts to the active seed, an announcement is made. Lock with `aria-disabled` from D-19.

---

### `web/src/ui/LiveHand.svelte` (component, event-driven)

**Analog:** `web/src/ui/PlayableHand.svelte` (template; do not read `scenario` or show a J1 profile).

**Core pattern** (lines 8-47): hidden J1 card face down until the end, the DOM carries it only at showdown (T-01-26); `Frac` for the gain; `tick`/`untrack` for focus.
```typescript
import { tick, untrack } from 'svelte'
import { deal, observeA1, resolve, respondA3 } from '../core/kuhn/sample'
const rng = mulberry32(crypto.getRandomValues(new Uint32Array(1))[0]!)   // phase 1 only
```
For LiveHand replace the rng by the next `HandScript` of the `play` stream (store provides it), resolve the learner's `a2` with the script's `uA1`/`uA3` through the session helper, and show `ActionValueCard` before the choice with no highlighted action (copy test bans "best/optimal/recommended" in `live.*`). Test ids use the `lv-` prefix only.

### `web/src/ui/ActionValueCard.svelte`

**Analog:** `web/src/ui/EvTable.svelte` (props `values`, `best`; `Frac` for every number; `t(`action.${action}`)` label helper, lines 9-19). Differences: no `best`/verdict block (D-13), values are `PosteriorNumber`/`PosteriorInterval` for the 5 non-constant ones and plain `Frac` without mark for the 7 constant ones (D-20), 2 decimals for sampled values (D-23).

---

### `web/src/ui/LiveGainCurve.svelte` and `ActionIntervals.svelte` (charts)

**Analog:** `web/src/ui/GainCurve.svelte` (exact for the curve, copy the grammar; do not modify the original).

**Geometry and downsampling** (lines 17-80):
```typescript
import { cumulative } from '../core/match/stats'
import Marker from './charts/Marker.svelte'
import { envelope, integerTicks, linearScale, markerPoints, niceTicks, spreadLabels, tickLabel } from './charts/scale'
const LEFT = 52, RIGHT = 254, TOP = 28, BOTTOM = 228, COLUMNS = 360
const sx = $derived(linearScale([0, Math.max(total, 1)], [LEFT, RIGHT]))
const polylines = ... envelope(cum[id], COLUMNS).map((p) => `${r1(sx(p.i))},${r1(sy(p.v))}`).join(' ')
```
Rules: no gain written inside the SVG (only series names, a translated word and ticks from `scale.ts`); exact values in an always-visible equivalent table with `Frac signed`; two series (learner, Nash) with distinct marker shapes (`Marker`), colour never alone. For unbounded games, `envelope` bounds the plot, a scrollable 320 px region bounds the table. `ActionIntervals` (`viewBox 0 0 360 152`) reuses `linearScale`, `niceTicks`, `tickLabel`.

### `web/src/ui/PosteriorDensity.svelte`, `PosteriorBand.svelte`

**Analog:** `web/src/ui/EmCurve.svelte` (player + scrubbed cursor, `mt.curve.scrub` pattern), `EstimatePlot.svelte` and `RepetitionPlot.svelte` (793 lines: scatter, ticks, `Marker`, `spreadLabels`). Use `UNIT_TICKS` for the [0, 1] axis and `envelope` for the band. Density: 40 bins from raw Gibbs draws (step histogram) or the mixture density (101 points, endpoints handled apart, RESEARCH Pitfall 6); prior dashed; true value as a `Marker` only after reveal. Each chart carries `MethodBadge` (D-10) and a `role="img"` alt.

### `web/src/ui/Live.svelte` and `LivePlay.svelte`

**Analog:** `web/src/ui/Match.svelte` (lines 1-40): `<section id="..." aria-labelledby="...-title">`, `<h2 id="lv-title">`, `<p class="lead">`, in-section `<nav aria-label>`, and `$effect` + `untrack` to sync a store key on change:
```typescript
$effect(() => { matchKey(); untrack(() => { syncMatchKey() }) })
```
No number is written in the component: all come from engine and store. Section ids per UI-SPEC: `#apprentissage` and `#jouer-j2`, placed after `<Match />` in `App.svelte`, with `nav.live` and `nav.liveplay` links.

### Number components (`MethodBadge`, `PosteriorNumber`, `PosteriorInterval`)

**Analog:** `Flt.svelte`, `FltInterval.svelte` (only way to show floats and intervals), `Frac.svelte` (exact), `CiCell.svelte`. Wrap, do not replace: add `data-source` and `data-method`, plus the mark; format through `format.ts` (`formatFloat`, new `formatLevel(level, lang)` producing "95 %" with a non-breaking space in French).

### `web/src/ui/PlayerControls.svelte` (modify)

Add `'lv'` to `prefix` (`'ve' | 'ct' | 'em'`) and an optional `positionLabel` string that replaces the visible `ctl.step` text. Existing e2e selectors (`ve-`, `ct-`, `em-`) must not change. Jumps of 10 and 100 are extra buttons wired to the store, not new player logic (`state/player.svelte.ts` stays unchanged except as needed for prefix typing).

---

### i18n (`web/src/i18n/fr.ts`, `en.ts`)

**Analog:** existing `mt.*` keys; `web/tests/i18n.test.ts` enforces key and parameter parity. Add all `live.*`, `nav.live`, `nav.liveplay` keys (UI-SPEC lines 192, 392). Rules: U+00A0 before `: ; ? !` in French, P1/P2 in English, 95 % produced by `formatLevel`, never typed, forbidden terms test on `live.*` (FR: meilleur, recommandé, conseil, optimal; EN: best, recommended, advice, optimal).

---

### e2e (`web/e2e/live.spec.ts`, extend `mobile.spec.ts`)

**Analog:** `web/e2e/match.spec.ts` (lines 1-30, 39-50). Texts come from dictionaries, never hard-coded:
```typescript
import { en } from '../src/i18n/en'
import { fr } from '../src/i18n/fr'
const nav = page.getByRole('navigation', { name: fr['nav.aria'], exact: true })
await expect(nav.getByRole('link', { name: fr['nav.match'], exact: true })).toHaveAttribute('href', '#match')
// order of sections
const order = await page.locator('main').evaluate((main) => { ... indexOf(querySelectorAll('*')) ... })
```
Selectors use `data-testid` with the `lv-` prefix only; the global selector prefixes `bayes-row-`, `ev-`, `cursor-`, `profile-`, `display-`, `c2-`, `a1-`, `hand-`, `node-`, `leaf-`, `alpha`, `inf-`, `ve-`, `ct-`, `factor-`, `concord`, `jt-`, `fq-`, `out-`, `p2-`, `est-`, `em-`, `mt-` must not collide. Cancel/non-freeze: see `repetitions.spec.ts` and `slow-cpu.ts`. 390 px overflow: `scrollWidth <= innerWidth` as in `mobile.spec.ts`. The e2e runs only in CI.

### Store/section unit tests

**Analogs:** `web/tests/estimation-store.test.ts`, `match-section.test.ts`, `batches.test.ts`, `repetitions.test.ts` (fake `BatchIo` for cancel and non-freeze), `scroll-containment.test.ts`, `motion-static.test.ts`, `contrast.test.ts`, `anim-static.test.ts` (static scans of new `.svelte` files; add `lv-` components where those tests enumerate files).

## Shared Patterns

### Purity of `core/`
**Source:** `web/tests/purity.test.ts` (lines 10-24). **Apply to:** every file under `web/src/core/posterior/`. Forbidden: `Math.random`, `Date.now`, `window.`, `document.`, `localStorage`, `navigator`; imports of `svelte`, `../ui`, `../state`, `../i18n`. All randomness comes from an injected `Rng`. The test lists `src/core` recursively, so new files are covered with no edit.

### Exactness and "no data"
**Source:** CLAUDE.md "Numeric Conventions"; `core/num/rational.ts`. **Apply to:** all core and Python posterior files. `Rational`/`Fraction` where possible; floats only in the estimation layer and always marked. "No data" and "impossible" are `null`, never `NaN` nor a substituted uniform. Never present an approximation as exact (D-07, D-10).

### Hidden-card MAR guard
**Source:** `web/src/core/learn/patterns.ts` lines 83-97 (`countPatterns`). **Apply to:** `stats.ts`, `session.ts`. Engine and UI never read a hidden `c1`.

### Seeds and streams
**Source:** `web/src/core/rng.ts` lines 36-66. **Apply to:** `session.ts`, `gibbs.ts`, `live.svelte.ts`. One generator per named stream, read sequentially; `parseSeed`, `SEED_MAX`, `DEFAULT_SEED` for the field.

### Interruptible computation
**Source:** `web/src/state/batches.ts` (`runBatches`, `browserBatchIo`). **Apply to:** `live.svelte.ts` only. The clock and timers live here, not in `core/`.

### Number display
**Source:** `web/src/ui/Frac.svelte`, `Flt.svelte`, `FltInterval.svelte`, `format.ts`. **Apply to:** all new UI. No other way to show fractions, floats or intervals; decimals: 3 exact, 2 Gibbs and sampled (D-23).

### Accessibility and mobile
**Source:** `web/src/ui/GainCurve.svelte` header comment, `tokens.css`, `motion.svelte.ts`. **Apply to:** all new UI. `aria-disabled` for locked controls, colour never alone, reduced motion, 44 px targets, tables in `role="region" tabindex="0"` scroll regions with a sticky first column, nothing overflows at 390 px.

### Fixture contract
**Source:** `web/tests/fixtures.schema.test.ts` + `scripts/export_fixtures.py`. **Apply to:** `posterior.json`. Schema 1, generator string, no variable metadata, reduced fraction strings, `--check` byte-equal.

## No Analog Found

| File / piece | Role | Data Flow | Reason |
|---|---|---|---|
| `special.ts` (`lf`, `lBeta`, `betaCdf` Lentz, mixture quantile with guarded Newton) | utility | transform | No special-function code in the repo; use the RESEARCH spike (`lib.mjs`) and the oracles named in "À écrire dans le cœur" |
| `gibbs.ts` `sfc32`, Marsaglia-Tsang gamma, Knuth binomial, split R-hat | utility | streaming | Only `mulberry32` exists; copy the `Rng` interface shape only |
| `mixture.ts` two-table aggregated mixture and two-pass marginals | service | transform | No existing mixture code; RESEARCH Patterns 1-3 are the source |
| `RevealPanel.svelte` / `RevealReport.svelte` (true value on density and band, per-parameter coverage sentences) | component | request-response | No existing reveal UI; closest structure is `DealDetail.svelte`; copy per UI-SPEC and D-22 wording |
| `PriorPicker.svelte` | component | request-response | Closest is `ProfilePicker.svelte` with the `.segment` radio style of `App.svelte` |

## Metadata

**Analog search scope:** `web/src/{core,state,ui,i18n}`, `web/tests`, `web/e2e`, `kuhn_bayes/`, `scripts/export_fixtures.py`, `tests/`
**Files scanned/read:** about 20 read in full or in part (script.ts, patterns.ts, rng.ts, batches.ts, match.svelte.ts, repetitions.svelte.ts, GainCurve, SeedField, PlayableHand, EvTable, Match, export_fixtures, estimate.py, match.py, test files) plus the full tracked-file listing
**Note:** RESEARCH.md lines 458-719 (Q8 onward, Assumptions, Pitfalls) and the detailed UI-SPEC were only partly read; the planner should consult them for Pitfall 6 (density limits 0 and 1), A1 (`DIAG_MAX`) and the test-id catalogue.
**Pattern extraction date:** 2026-12-15
