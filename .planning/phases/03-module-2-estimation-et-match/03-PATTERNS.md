# Phase 3: Module 2, estimation et match - Pattern Map

**Mapped:** 2026-12-11
**Files analyzed:** 40 (new or modified, grouped where they share one analog)
**Analogs found:** 38 / 40
All analog paths below were checked as git-tracked (`git ls-files` on `web/` and `kuhn_bayes/`). Paths are relative to `/workspaces/monorepo/projects/kuhn-poker-bayes`.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `kuhn_bayes/estimate.py` (+ `informative_counts`, `expected_counts`) | service (reference) | transform | same file, `em` lines 181-234, `Counts` line 130 | exact (extraction) |
| `kuhn_bayes/decision.py` (+ `prepared_strategy`) | service (reference) | transform | same file, `best_response` 106-112, `game_value` 115 | exact |
| `kuhn_bayes/match.py` (new: `play_script`, `normal_ci`) | service (reference) | batch | `kuhn_bayes/model.py` `simulate_hand` | role-match |
| `scripts/export_fixtures.py` (+ `build_em_stop`, `build_best_response`, `build_match`, register in `BUILDERS`) | utility | file-I/O | same file, `build_estimators` / `_em_record` / `BUILDERS` (lines 608-676) | exact |
| `web/tests/fixtures/{em_stop,best_response,match}.json` | fixture | file-I/O | `web/tests/fixtures/estimators.json` | exact |
| `web/tests/fixtures.schema.test.ts` (modify `EXPECTED_FILES`) | test | file-I/O | itself, line 8 | exact |
| `web/src/core/rng.ts` (+ `fmix32`, `deriveSeed`, `STREAM_TAGS`, `DEFAULT_SEED`, `SEED_MAX`) | utility | transform | same file | exact |
| `web/src/core/num/rational.ts` or `num/dyadic.ts` (+ `fromFloat`) | utility | transform | `rational.ts` `Rational.of` accepts bigint (line 35) | exact |
| `web/src/core/learn/patterns.ts` | utility | transform | `core/kuhn/estep.ts` (`ObservedHand`, `assertLegalHand`) | role-match |
| `web/src/core/learn/estimate.ts` (naive, informative counts, em, eStepDetail) | service | transform | `core/kuhn/estep.ts` + Python `estimate.py` | role-match |
| `web/src/core/learn/history.ts` (`simulateHistory`) | service | streaming (rng) | `core/kuhn/sample.ts` `sampleHand`/`resolve` | exact |
| `web/src/core/learn/repetitions.ts` | service | batch | `core/kuhn/sample.ts` + `learn/estimate.ts` | role-match |
| `web/src/core/match/prepared.ts` | service | transform | `core/kuhn/calculator.ts` `actionValues`/`bestResponse` | exact |
| `web/src/core/match/script.ts` | service | streaming (rng) | `core/kuhn/sample.ts` `deal`/`sampleHand` | exact |
| `web/src/core/match/stats.ts` | utility | transform | none in TS; Python `summarize` (estimate.py:284) | partial |
| `web/src/state/estimation.svelte.ts` | store | event-driven | `state/inference.svelte.ts` + `state/scenario.svelte.ts` | exact |
| `web/src/state/match.svelte.ts` | store | event-driven | `state/inference.svelte.ts` | exact |
| `web/src/state/repetitions runner` (batch runner, injected timers) | store/service | event-driven | `state/player.svelte.ts` `Timers` (15-18) | role-match |
| `web/src/ui/Estimation.svelte`, `Match.svelte` (section shells) | component | request-response | `ui/Inference.svelte` | exact |
| `web/src/ui/ProfileGrid`/`CursorGrid` (extracted from `ProfilePicker.svelte`) | component | request-response | `ui/ProfilePicker.svelte` | exact (refactor) |
| `web/src/ui/SetupPanel.svelte`, `SeedField.svelte` | component | request-response | `ui/ProfilePicker.svelte`, `ui/OutsideView.svelte` | role-match |
| `web/src/ui/HistoryBrowser.svelte`, `DealBrowser`, `DealDetail` | component | CRUD (read/paginate) | `ui/SizeTable.svelte`, `ui/EvTable.svelte` | role-match |
| `web/src/ui/EstimateTable.svelte`, `MatchTable`, `BestResponseTable` | component | request-response | `ui/EvTable.svelte`, `ui/Calculator.svelte` | role-match |
| `web/src/ui/Flt.svelte` (new) | component | transform | `ui/Frac.svelte` (minus the `scenario.display` read) | role-match |
| `web/src/ui/EstimatePlot`, `EmCurve`, `RepetitionPlot`, `GainCurve` (SVG) | component | transform | `ui/NetworkGraph.svelte`, `ui/CliqueFigure.svelte`, `ui/anim/frame.ts` | role-match |
| `web/src/ui/EStepPanel.svelte` | component | request-response | `ui/BayesTable.svelte`, `ui/ImpossibleBlock.svelte` | role-match |
| `web/src/ui/PlayerControls.svelte` (modify `prefix`) | component | event-driven | itself, line 19 | exact |
| `web/src/ui/format.ts` (+ `formatFloat`, `formatSci`) | utility | transform | itself (59 lines) | exact |
| `web/src/App.svelte` (nav + two sections) | component | request-response | itself, lines 44-60 | exact |
| `web/src/i18n/fr.ts`, `en.ts` | config | transform | themselves | exact |
| `web/tests/golden.estimators.test.ts` | test | file-I/O | `tests/golden.estep.test.ts` | exact |
| `web/tests/{learn,match,rng,repetitions}.test.ts` (statistical) | test | batch | `tests/sample.test.ts` | exact |
| `web/tests/estimation-store.test.ts` | test | event-driven | `tests/store.test.ts` | exact |
| `web/tests/purity.test.ts` | test | n/a | unchanged; new `core/learn`, `core/match` are scanned automatically | exact |
| `web/e2e/estimation.spec.ts`, `match.spec.ts`, `mobile.spec.ts` (extend) | test | request-response | `web/e2e/inference.spec.ts`, `mobile.spec.ts` | role-match |

## Pattern Assignments

### `web/src/core/rng.ts` (utility, transform)

**Analog:** itself (22 lines). Append after `mulberry32`; keep the same plain-function style, English comments.

**Existing shape** (lines 5-22):
```typescript
export interface Rng { next(): number }
export function mulberry32(seed: number): Rng {
  let state = seed >>> 0
  return { next(): number { state = (state + 0x6d2b79f5) >>> 0; /* ... */ } }
}
```
Add the `fmix32`, `STREAM_TAGS`, `deriveSeed` block from RESEARCH Q5 verbatim (pure, no forbidden token). `DEFAULT_SEED` and `SEED_MAX = 4294967295` are constants here. Never call `crypto` in `core/`; "Nouveau tirage" lives in the click handler of the UI.

---

### `web/src/core/learn/history.ts` (service, rng stream)

**Analog:** `web/src/core/kuhn/sample.ts` (115 lines).

**Core pattern** (lines 105-115, `sampleHand`) and `resolve` (93-103) which returns `revealedC1` (null when someone folded) — this is exactly the "c1 hidden" rule:
```typescript
export function sampleHand(net: KuhnNetwork<Rational>, rng: Rng): { c1: Card; c2: Card; a1: A1; a2: A2; a3: A3 } {
  const { c1, c2 } = deal(net, rng)
  const a1 = observeA1(net, c1, rng)
  const a2 = draw(tables(net).A2.get(`${c2}|${a1}`), rng) as A2
  const a3 = respondA3(net, c1, a1, a2, rng)
  return { c1, c2, a1, a2, a3 }
}
```
Build `Hand` (estimator-visible, `c1: null` if `resolve(...).revealedC1 === null`) and keep `truth` in a separate array (Pitfall 5, metamorphic test). Reuse `sampleHand`; do not write a second game definition. `a3` convention: `ObservedHand.a3` is `null`, while `sampleHand` returns `'aucun'`; convert via `a3 === 'aucun' ? null : a3` (see `a3FromNullable` in `network.ts`).

---

### `web/src/core/learn/estimate.ts` + `patterns.ts` (service, transform)

**Analog:** `web/src/core/kuhn/estep.ts` (types, legality guard, null-on-impossible) and Python `kuhn_bayes/estimate.py` (`naive` 147, `em` 181-234, `Counts` 130, `_ratio` 142).

**Types and guard to reuse** (estep.ts 57-73):
```typescript
export type ObservedHand = { c2: Card; a1: string; a2: string; a3: string | null }
export function assertLegalHand(hand: ObservedHand): void { /* throws on illegal, never on impossible */ }
```
**E-step oracle** (estep.ts 80-102): `posteriorC1(p1, hand, p2 = UNIFORM_P2)` returns `null` for impossible. In `src/` use the closed form on pattern counts; keep `posteriorC1` as the test oracle (`|closed form - posteriorC1| <= 1e-15` on the four `estep.json` cases, OTHER_P2 trick of `golden.estep.test.ts:16-19`).

**EM loop to port (per pattern, not per hand)** (estimate.py 205-233): init 0.5, `loglik0`, per iteration E-step counts then `theta = ratio(counts.bet[c])`, `phi = ratio(counts.call[c])`, `gain = loglik_k - loglik_{k-1}`; stop when `tol > 0 and 0 <= gain < tol` (`converged=True`); gain `< -LOGPOST_DECREASE_TOLERANCE` is a bug (throw; UI shows `est.em.bug`); an impossible hand raises (UI shows `est.em.error`). Differences required by CONTEXT D-06: a parameter with zero weight returns `null` (Python `_ratio` keeps the previous value; add a Python field that says so).

**Null rule** (CLAUDE.md numeric conventions): "no data" and "impossible" are `null`, never NaN, never substitution.

---

### `web/src/core/match/prepared.ts` (service, transform)

**Analog:** `web/src/core/kuhn/calculator.ts` lines 60-112.

**Reuse as is** (calculator.ts 68-74 and 102-112):
```typescript
export function actionValues<T>(field: Field<T>, net: KuhnNetwork<T>, c2: Card, a1: A1):
  { ok: true; values: ActionValue<T>[] } | { ok: false; impossible: true }
export function bestResponse(values: ActionValue<Rational>[]): BestResponse  // { actions, tie, margin }
```
Flow: float -> `Rational` dyadic (`null` -> `Rational.of(1, 2)` with `usedStart`), `kuhnNetwork(RationalField, p1Hat, NASH_P2)`, `actionValues` for the 6 situations, `bestResponse`; tie -> p = 1/2; `{ ok: false, impossible: true }` -> Nash action for that situation and a flag `impossibleUnderEstimate` (D-16, distinct mark from "†"). "Depends on start value" by the corner rule (RESEARCH Q2). Margin near-zero test must be exact (`margin.cmp(Rational.of(1, 1000)) < 0`).
Value of a strategy: `gameValue(RationalField, kuhnNetwork(RationalField, trueP1, prepared))` (`payoff.ts:47`). `P2Cpd` fields: `call[c2]` = P(suit | mise), `bet[c2]` = P(mise | check) (`presets.ts` `toP2Cpd` 51-64).

---

### `web/src/core/match/script.ts` (service, rng stream)

**Analog:** `web/src/core/kuhn/sample.ts` `deal` (72-77) and `observeA1`/`respondA3` (80-91).

**Pattern:** `deal(net, rng)` consumes 2 draws; then always draw `uA1`, `uTie`, `uA3` (5 fixed draws per deal, RESEARCH Pattern 3). Do NOT call `respondA3` inside the match flow (it draws conditionally, `sample.ts:88-91`, Pitfall 2). Use `u < p` for "first move" like Python `simulate_hand` (`model.py:185`). Gains come from `payoffs`/`resolve` (integers -2..2).

---

### `web/src/core/match/stats.ts` (utility, transform)

**Analog:** none in TS. Python `kuhn_bayes/estimate.py:284 summarize` is the nearest numeric pattern. Use RESEARCH Q4 formulas (Bessel, `Z_95 = 1.96` named constant, `degenerate` flag when SE = 0, `null` when N < 2, never NaN). Mirror in `kuhn_bayes/match.py normal_ci` for the fixture.

---

### `web/src/state/estimation.svelte.ts` and `match.svelte.ts` (store, event-driven)

**Analog:** `web/src/state/inference.svelte.ts` (situation key + module-level player) and `web/src/state/scenario.svelte.ts` (module `$state`, `copyCursors`, grid guards). Do not import `scenario`.

**State shape** (scenario.svelte.ts 32-47, 44-47):
```typescript
export const scenario = $state({ /* ... */ cursors: nashCursors(2) as Cursors, p2: copyCursors(NASH_P2_CURSORS) })
function copyCursors(c: Cursors): Cursors { return { bet: { ...c.bet }, call: { ...c.call } } }
```
(Copy `copyCursors` or export it from `presets.ts`; assigning `PRESETS` directly would mutate the reference table.) Setters validate with `assertGridValue(k, CURSOR_DEN, ...)` and throw `RangeError` before any write.

**Situation key + player at module level** (inference.svelte.ts 128-150):
```typescript
export function veSituationKey(): string { return JSON.stringify({ ...situationBase(), order: veOrder() }) }
const stepCount = $derived(veTrace().steps.length)
export const vePlayer = createPlayer(() => stepCount)
```
Use the same shape for key = seed|J1|J2|n and `emPlayer = createPlayer(() => trace.length)`. Memoize history/EM/match by key inside the store: a `$derived` read outside a reaction recomputes at every read (RESEARCH anti-pattern). Use `$state.raw` or plain arrays for 10 000 hands, not deep `$state`. Default profile `PRESETS.trop_prudent`, J2 `NASH_P2_CURSORS`, n 1000, `DEFAULT_SEED`. Seed validation `^\d{1,10}$` and `<= SEED_MAX`; invalid keeps the active seed.

**Batch runner:** model on `Timers` in `player.svelte.ts` lines 15-18 (injected `{ now, yieldToUi, isCancelled, onProgress }`); `performance.now` and `setTimeout` live in `state/`, never `core/`.

---

### `web/src/ui/Estimation.svelte`, `Match.svelte` (section shells)

**Analog:** `web/src/ui/Inference.svelte` (section with `<h2>`, `aria-labelledby`, internal nav, sub-sections, `scroll-margin-top: 76px`) and the nav in `App.svelte` lines 44-50.

**App.svelte edit** (lines 44-60): add `<a href="#estimation">{t('nav.estimation')}</a>` and `<a href="#match">{t('nav.match')}</a>` after `#inference`; mount `<Estimation />` and `<Match />` after `<Inference />`. `PlayerControls` call site pattern: see `Inference.svelte` (reads `motionMode()`), reuse with `prefix="em"` (type at `PlayerControls.svelte:19` is `'ve' | 'ct'`, widen to include `'em'`; `EVENT_MESSAGE` map is keyed by `PlayerEvent` and is prefix independent).

---

### `ProfileGrid` / `CursorGrid` (extraction from `ProfilePicker.svelte`)

**Analog:** `web/src/ui/ProfilePicker.svelte` (222 lines, coupled to `scenario`) and `OutsideView.svelte` (the six J2 cursors, 518 lines).

**Rule (RESEARCH Q7):** props for state, callbacks, radio group `name` (two groups with `name="profile"` merge in the DOM), `data-testid` generator functions (`est-profile-*`, `est-j1-bet-*`, `est-p2-*`), and label function. The phase 1 wrapper must stay behaviourally identical (existing e2e `profiles.spec.ts`, `calculator.spec.ts`). Cursor value text for screen readers: copy `valueText(k)` of `OutsideView.svelte` (uses `Rational.of(k, CURSOR_DEN)`, `formatFraction`, `frac.over`) but the module sliders show twelfths from `CURSOR_DEN`.

---

### `web/src/ui/Flt.svelte` (new)

**Analog:** `web/src/ui/Frac.svelte` (81 lines). Copy the prop/`$derived` structure and the spoken-text pattern (`frac.approx` "environ"), but: take `value: number | null`, never import `scenario` (a float does not follow the fraction/decimal toggle), always prefix "≈", italic, `data-kind="float"`, `null` renders the circled dash + `est.nodata`. Format through `format.ts` (`formatFloat`, `formatSci` to add; `t()` only accepts strings, so format before `t`). Frac header excerpt:
```svelte
import type { Rational } from '../core/num/rational'
import { locale, t } from '../state/locale.svelte'
import { formatDecimal, formatFraction } from './format'
let { value, signed = false }: { value: Rational; signed?: boolean } = $props()
```

---

### SVG charts: `EstimatePlot`, `EmCurve`, `RepetitionPlot`, `GainCurve`

**Analog:** `web/src/ui/NetworkGraph.svelte` + `web/src/ui/graphLayout.ts` (pure layout helper tested by `tests/graph-layout.test.ts`) and `web/src/ui/anim/frame.ts`. Pattern: layout/scale math in a pure `.ts` helper, the component only draws; `role="img"` + `aria-labelledby`; no data number written inside the SVG (UI-SPEC); viewBox width 360; marker size via `--chart-marker`. Static render tests follow `tests/network-graph.test.ts` and `tests/anim-static.test.ts`.

---

### `scripts/export_fixtures.py` (+ three builders) and Python reference additions

**Analog:** same file lines 589-676.

**Builder pattern** (608-643): refuse before write with `SystemExit`, `_check_finite`, monotonic invariant, `_floats`/`_maybe_floats` for null, fraction strings via `frac()` (line 57). Registration (663-673):
```python
BUILDERS: dict[str, Callable[[], dict]] = {
    "calculator.json": build_calculator,
    ...
}
```
Add `em_stop.json`, `best_response.json`, `match.json`. Return `{"schema": SCHEMA, "generator": GENERATOR, ...}`. Forbidden keys: `timestamp`, `date`, `commit`, `python`. Add the knife-edge guard on `stop_k` (RESEARCH Q1). Invariants to assert before writing: `game_value(true, oracle) == best_response_value(true)` (`decision.py:122`).

**Python style rules (CLAUDE.md):** stdlib only; `Fraction(x)` for exact; `None` for no data; explicit `random.Random`; `Optional[...]` in signatures; English comments/docstrings; no custom exceptions. Extract `expected_counts` from the E-step lines 217-220 of `em` without changing behaviour; keep the layering `match.py -> model.py/decision.py`, never the reverse. `best_response` margin differs from TS (`best - max(others)` vs `max - min`): equal with two actions; check before exporting.

---

### `web/tests/golden.estimators.test.ts` (test, file-I/O)

**Analog:** `web/tests/golden.estep.test.ts` (readFileSync + typed fixture, `schema` check, "truncated fixture does not pass" assertions, compared/nulls counters).
```typescript
const fixture = JSON.parse(readFileSync(new URL('./fixtures/estep.json', import.meta.url), 'utf-8')) as { schema: number; cases: FixtureCase[] }
expect(fixture.schema).toBe(1)
expect(fixture.cases.map((c) => c.name)).toEqual([...])
```
Tolerances (RESEARCH Q1 table): naive `toBe`; EM params <= 1e-12; loglik <= 1e-10; `stop_k`/`converged` exact. This test is also the first to read `datasets.json` and `estimators.json` (no TS test reads them today). Also extend `fixtures.schema.test.ts` line 8 `EXPECTED_FILES`.

---

### `web/tests/{learn,match,repetitions}.test.ts` (statistical tests)

**Analog:** `web/tests/sample.test.ts` (injected `mulberry32(SEED)`, frequency vs exact `joint(net)` within 4 sigma, `{ timeout: 60_000 }` for slow ones, line ~131). Use 20 repetitions in unit tests (not 500). Common-random-number tests: identical `a1` across the four J2; prefix-stability of the match; fixture-listed scripts replay Python gains exactly.

### `web/tests/estimation-store.test.ts`

**Analog:** `web/tests/store.test.ts`: `render` from `svelte/server`, explicit reset function for module state, `afterEach(() => { setLocale('fr'); reset...() })`.

---

## Shared Patterns

### Purity of `core/`
**Source:** `web/tests/purity.test.ts` (lines 8-30). No `Math.random`, `Date.now`, `window.`, `document.`, `localStorage`, `navigator`, no imports of `svelte`, `../ui`, `../state`, `../i18n`. Applies to everything under `web/src/core/learn/` and `web/src/core/match/`. Randomness is always an injected `Rng` (CLAUDE.md "never use global random").

### Exactness / null convention (D-15 of phase 1, WEB-07)
**Source:** `web/src/core/kuhn/estep.ts` (null = impossible), `web/src/core/kuhn/calculator.ts:75` (`{ ok: false, impossible: true }`), `ui/ImpossibleBlock.svelte` (`testid`, `body` props). Apply to: estimate, prepared strategy, stats, every UI cell. Never NaN, never uniform fallback, never a float shown as a fraction.

### Exact vs float display
**Source:** `ui/Frac.svelte` (exact only) and new `Flt.svelte` (float only). Exact things: true CPD, expectations, gains per deal, margins of the oracle. Float things: estimates, weights, observed means, SD, CI, loglik. Do not align an exact and a float in the same cell.

### i18n
**Source:** `web/src/i18n/fr.ts` / `en.ts` typed dictionaries (`MessageKey` type used in `PlayerControls.svelte`); parity and U+00A0-before-`: ; ? !` guarded by `tests/i18n.test.ts`. All keys of UI-SPEC "Catalogue bilingue" are new; no game number written in text.

### Fixtures and reference first
**Source:** `scripts/export_fixtures.py`. Order of work: Python additions, exporter + `--check`, then TS engine, then UI. Stochastic quantities are never compared bit for bit across the two PRNGs; use listed hands/uniforms.

### Component conventions
**Source:** `ui/OutsideView.svelte` header comment and structure: Svelte 5 runes (`$props`, `$derived`, `$derived.by`), data from engine functions, no calculation in markup, 44 px targets, `data-testid` prefixes `est-`, `em-`, `mt-`, scoped CSS with tokens from `styles/tokens.css`.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `web/src/core/match/stats.ts` (CI, paired CI, cumulative) | utility | transform | No statistics code in TS yet; use RESEARCH Q4 and Python `summarize` |
| Batch runner with yield/cancel in `state/` | service | event-driven | No batched long computation exists; closest is the `Timers` injection in `player.svelte.ts:15-18` |
| Scatter plot / dot-plot SVG (`RepetitionPlot`) | component | transform | Existing SVGs are graphs and trees, not axes-based plots; reuse layout-helper pattern of `graphLayout.ts` |

## Metadata

**Analog search scope:** `web/src/{core,state,ui,i18n}`, `web/tests`, `kuhn_bayes/`, `scripts/`
**Files read for excerpts:** rng.ts, sample.ts, estep.ts, calculator.ts (60-112), scenario.svelte.ts, inference.svelte.ts, player.svelte.ts (head), PlayerControls.svelte (head), OutsideView.svelte (head), Frac.svelte (head), App.svelte, presets.ts (30-60), golden.estep.test.ts, store.test.ts, sample.test.ts, purity.test.ts (head), export_fixtures.py (529-676), estimate.py (160-234), decision.py (100-140)
**Pattern extraction date:** 2026-12-11
**Not read in full:** UI-SPEC lines 365-714 and RESEARCH lines 477-666 (truncated by the reader); component list taken from the UI-SPEC coverage table and section headings. The planner should consult the UI-SPEC "Nouveaux composants" section for exact props and test ids.
