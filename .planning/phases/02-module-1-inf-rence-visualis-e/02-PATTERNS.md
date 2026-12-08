# Phase 2: Module 1, inférence visualisée - Pattern Map

**Mapped:** 2026-12-08
**Files analyzed:** 52 (new or modified, from CONTEXT, RESEARCH "Recommended Project Structure" and UI-SPEC "Nouveaux composants")
**Analogs found:** 48 / 52 (4 without a true analog, see the end)

All analog paths were checked as git-tracked (`git ls-files web ...`, `kuhn_bayes`). Paths are relative to `/workspaces/monorepo/projects/kuhn-poker-bayes`. `.planning/codebase/` was not used; the current source is authoritative. Line numbers refer to the current files.

## File Classification

### Python reference and fixtures

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `kuhn_bayes/inference.py` (new) | service (exact engine, mini-factor) | transform | `kuhn_bayes/decision.py` | role-match |
| `kuhn_bayes/outside.py` (new) | service | transform | `kuhn_bayes/decision.py` + `model.outcomes` | exact |
| `kuhn_bayes/model.py` (modify: public alias `slot_probability` for private `_slot`) | model | transform | itself (lines 117-125) | exact |
| `scripts/export_fixtures.py` (modify: 3 builders + `BUILDERS`) | script/exporter | batch | `build_calculator` (lines 139-215) | exact |
| `tests/test_inference.py`, `tests/test_outside.py` (new) | test | request-response | `tests/test_fixtures.py`, `tests/test_kuhn.py` | role-match |
| `tests/test_fixtures.py` (modify: counts) | test | batch | itself | exact |
| `web/tests/fixtures/{outside,joint,elimination}.json` (generated) | config/data | batch | `web/tests/fixtures/calculator.json` | exact |

### Engine `web/src/core` (pure, `Rational`)

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `core/bn/trace.ts` | model (types) | transform | `core/bn/factor.ts` (types lines 3-5) + `calculator.ts` result types (21-25) | role-match |
| `core/kuhn/elimination.ts` | service | transform | `core/kuhn/calculator.ts` `bayesTable` + `core/bn/factor.ts` | role-match |
| `core/kuhn/cliques.ts` | service | transform | same | role-match |
| `core/kuhn/enumeration.ts` | service | transform | `network.ts` `hiddenProbability` (119-126) | exact |
| `core/kuhn/concordance.ts` | service | transform | `calculator.ts` `bestResponse` (compare exact) | partial |
| `core/kuhn/jointTable.ts` | service | transform | `calculator.ts` `bayesTable` | role-match |
| `core/kuhn/frequencies.ts` | utility | transform | `core/kuhn/calculator.ts` + `ui/format.ts` (decimal rounding) | partial |
| `core/kuhn/outside.ts` | service | transform | `payoff.ts` `gameValue` (lines 45-60) | exact |
| `core/kuhn/presets.ts` (modify: P2 cursors) | config | CRUD | itself (lines 15-60) | exact |

### State and animation layer

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `state/scenario.svelte.ts` (modify: p2, a2, a3, `setA1`) | store | CRUD | itself | exact |
| `state/player.svelte.ts` | store (timer) | event-driven | `state/scenario.svelte.ts` (module-level `$state` + functions) | role-match |
| `state/inference.svelte.ts` | store | CRUD | `state/scenario.svelte.ts` | role-match |
| `state/motion.svelte.ts` | store (thin export) | event-driven | `state/locale.svelte.ts` | role-match |
| `ui/anim/frame.ts`, `notation.ts`, `timing.ts` | utility (pure) | transform | `core/kuhn/*.ts` (pure) + `ui/format.ts` | role-match |

### UI components `web/src/ui`

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `ui/NetworkGraph.svelte` (split from `NetworkFigure`) | component (SVG) | transform | `ui/NetworkFigure.svelte` lines 8-92 | exact |
| `ui/NetworkFigure.svelte` (modify) | component | request-response | itself | exact |
| `ui/Inference.svelte` (section `#inference`) | component (section) | request-response | `ui/Calculator.svelte` | exact |
| `ui/PlayerControls.svelte`, `StepCaption.svelte` | component | event-driven | `ui/PokerTable.svelte`, `App.svelte` `.segment` | role-match |
| `ui/FactorShelf/FactorBubble/FactorTable.svelte` | component | request-response | `ui/BayesTable.svelte` | role-match |
| `ui/OrderPicker.svelte`, `SizeTable.svelte` | component | CRUD | `ui/ProfilePicker.svelte`, `BayesTable.svelte` | role-match |
| `ui/CliqueFigure.svelte` | component (SVG) | transform | `ui/NetworkFigure.svelte` | role-match |
| `ui/ConcordancePanel.svelte`, `JointTable.svelte` | component | request-response | `ui/BayesTable.svelte` | role-match |
| `ui/FrequencyTree.svelte`, `Freq.svelte` | component | request-response | `ui/Frac.svelte` + `format.ts` | role-match |
| `ui/OutsideView.svelte` | component | CRUD | `ui/ProfilePicker.svelte` + `PokerTable.svelte` | role-match |
| `ui/ImpossibleBlock.svelte` (extracted from `BayesTable`) | component | request-response | `ui/BayesTable.svelte` impossible block | exact |
| `ui/format.ts` (modify: `formatCount`) | utility | transform | itself | exact |
| `App.svelte` (modify: nav + `<Inference />`) | component | request-response | itself lines 42-54 | exact |
| `i18n/fr.ts`, `i18n/en.ts` (modify) | config | transform | themselves | exact |

### Tests

| New/Modified File | Role | Analog |
|---|---|---|
| `web/tests/golden.elimination/cliques/joint/outside.test.ts` | test | `web/tests/golden.calculator.test.ts` |
| `web/tests/anim-static.test.ts` | test | `web/tests/purity.test.ts` |
| `web/tests/player.test.ts`, `motion`, `contrast` tests | test | `web/tests/store.test.ts` |
| `web/tests/fixtures.schema.test.ts` (modify `EXPECTED_FILES`) | test | itself line 8 |
| `web/tests/store.test.ts` (modify: exact-object compare, line 34) | test | itself |
| `web/tests/i18n.test.ts` (extend: no digit in new key prefixes) | test | itself |
| `web/e2e/inference.spec.ts`, `web/e2e/mobile.spec.ts` (extend `ANCHORS`, nav) | test | `web/e2e/calculator.spec.ts`, `mobile.spec.ts` |

## Pattern Assignments

### `kuhn_bayes/outside.py` and `kuhn_bayes/inference.py` (service, transform)

**Analog:** `kuhn_bayes/decision.py` (frozen dataclass results, `Optional` for impossible) and `kuhn_bayes/model.py` `outcomes` (lines 128-143).

**Imports and layering** (`decision.py` line 14-15): relative import of `.model` only; `model.py` imports nothing internal.
```python
from __future__ import annotations
from dataclasses import dataclass
from fractions import Fraction
from typing import Optional

from .model import CARDS, NASH_P2, TREE, Decision, Leaf, Node, P1Strategy, P2Strategy, Prob, outcomes, payoff
```

**Result shape** (`decision.py` lines 18-34): `@dataclass(frozen=True)` with field comments giving the math meaning; probabilities typed `Prob`; "impossible" is `None`, never NaN. Use the same for `OutsideRow` and `OutsideView(p_win: Optional[Prob])`.

**Core pattern, enumeration** (`model.py` 128-143): `outcomes(p1, p2)` yields `(c1, c2, a1, a2, a3, p)` with `a3` as `None` when not played. Filter on `(a1, a2[, a3])`, then `winner = 2 if payoff(c1, c2, path)[1] > 0 else 1`, with path `tuple(x for x in (a1, a2, a3) if x)` (same idiom as `hidden_probability`, line 146-150). Do not duplicate the win rule: only the sign of `payoff` (`model.py` 153-167).

**Private helper**: `_slot` is private (`model.py` 117-125). Add a public alias `slot_probability` rather than importing the underscore name (RESEARCH, Fixtures section). Build the mini-factor CPDs from `TREE`, not from a second legality table.

**Error handling**: `ValueError` for invalid input, `None` for zero total, never a uniform fallback (CLAUDE.md "Numeric Conventions"). Use `Fraction` only; stdlib only (D-19). Rounding for natural frequencies must be `(2 * n + d) // (2 * d)`, not `round()` (Pitfall 7).

### `scripts/export_fixtures.py` (modify: add `build_outside`, `build_joint`, `build_elimination`)

**Analog:** `build_calculator` and `_calculator_case` (lines 139-215), `BUILDERS` (lines 352-359).

**Imports pattern** (lines 11-30): explicit names from `kuhn_bayes.*`, `frac()` for every exact value, `dump()` canonical, constants `SCHEMA`, `GENERATOR`.

**Case builder with invariants raised before any write** (lines 139-150):
```python
where = f"{profile} / {c2} / {a1}"
if (table is None) != (values is None):
    raise SystemExit(f"{where}: table et actions ne sont pas impossibles ensemble")
if table is None or values is None:
    return {"profile": profile, "c2": c2, "a1": a1, "impossible": True, "table": None, ...}
if sum(r.posterior for r in table.rows) != 1:
    raise SystemExit(f"{where}: les posteriors ne somment pas a 1")
```

**Builder shape** (lines 190-215): loop `CALCULATOR_PROFILES` x `CARDS` x `("mise", "check")`, `SystemExit` on wrong count (`66 situations`), return `{"schema": SCHEMA, "generator": GENERATOR, ...}`. Impossible cases serialise as `None` -> JSON `null`.

**Registration** (lines 352-359): add `"elimination.json"`, `"joint.json"`, `"outside.json"` to `BUILDERS`. Fractions in size fields are integers (JSON numbers), every fraction string must be reduced (schema test, `FRACTION_LIKE`). `a3` is written `null`, never `'aucun'`.

### `tests/test_fixtures.py` (modify)

**Analog:** itself, lines 1-40: `from scripts.export_fixtures import BUILDERS, FIXTURE_DIR, check, render_all, write_all`; `test_every_builder_is_rendered` asserts `set(render_all()) == set(BUILDERS)`. Add the three new names to the subset check and a test like `test_estimation_fixtures_are_rendered`. Keep `FORBIDDEN_KEYS = {"timestamp","date","commit","python"}`.

### `web/src/core/bn/trace.ts` (types) and the traces

**Analog:** `core/bn/factor.ts` type header (lines 3-5) and `core/kuhn/calculator.ts` discriminated unions (lines 21-25):
```ts
export type NormalizeResult<T> = { ok: true; factor: Factor<T>; z: T } | { ok: false; impossible: true }
export type BayesTableResult<T> =
  | { ok: true; rows: BayesRow<T>[]; total: T }
  | { ok: false; impossible: true; rows: Omit<BayesRow<T>, 'posterior'>[]; total: T }
```
Use the same `{ok:false, impossible:true}` convention for `VeTrace.posterior: null` / `impossible` step. Trace types per RESEARCH Pattern 1 plus the C3 additions: `evidence`, `query` on VE trace; `cliques: {id, vars, size}[]`, `separator: {vars, size}` on clique trace. `fillIn` is computed generically (always `[]` here), `createdTotal` = 48 / 27 (RESEARCH C1, C2; UI-SPEC lines 458-470).

### `web/src/core/kuhn/elimination.ts` and `cliques.ts` (service, transform)

**Analog:** `core/kuhn/calculator.ts` `bayesTable` (lines 30-55) and `Factor` API (`core/bn/factor.ts` 56-101).

**Factor composition idiom** (`calculator.ts` 32-37, 48):
```ts
const priorResult = net.cpds.C1.product(net.cpds.C2).reduce('C2', c2).normalize()
if (!priorResult.ok) throw new Error(`bayesTable: prior impossible pour C2 = ${c2}`)
const likelihood = net.cpds.A1.reduce('A1', a1)
const posterior = product.normalize()
if (!posterior.ok) return { ok: false, impossible: true, rows: partial, total: product.total() }
```

**Rules from the Factor API to respect:**
- `reduce` throws on a variable absent from scope (`factor.ts` 82-85): guard with `g.vars.some(v => v.name === name)` before reducing (RESEARCH code example, Pitfall 4). f_C1 has neither C2 nor A1.
- `product` puts the first factor's variables first (`factor.ts` 56-60): re-index to canonical order C1, C2, A1, A2, A3 via `Factor.fromFn` for the stored trace (Pitfall 6).
- `normalize()` never divides by zero (`factor.ts` 96-101): map `{ok:false}` to an `impossible` step.
- Cliques: evidence as an indicator factor built with `Factor.fromFn` and multiplied in (not `reduce`, otherwise 72 becomes 24). Shafer-Shenoy, no division (Pitfall 3).
- Generic over `Field<T>` as in `network.ts`; the trace itself is `Rational` (`RationalField`).

### `web/src/core/kuhn/enumeration.ts` (service, transform)

**Analog:** `core/kuhn/network.ts` `hiddenProbability` (119-126), a loop over `joint(net).entries()`:
```ts
for (const [a, p] of joint(net).entries()) {
  if (folder(a.A1, a.A2, a.A3) !== 0) s = field.add(s, p)
}
```
Filter on `a.C2 === c2 && a.A1 === a1`, accumulate per `a.C1`. This is the independent third route (no `reduce`, no `sumOut`).

### `web/src/core/kuhn/outside.ts` (service, transform)

**Analog:** `core/kuhn/payoff.ts` `gameValue` (45-60, `joint` loop + `payoffs(...).j2`). Reuse `payoffs(c1, c2, a1, a2, a3).j2 > 0` as the only win rule (payoff.ts 33-43). Observed path from the user: `legalA2(a1)`, `legalA3(a1, a2)` from `network.ts` 47-54 gate which moves can be chosen. `a3` in the domain is `'aucun'`; the only null boundary is `a3FromNullable` (network.ts 57-61). Zero total returns the `impossible` shape of `bayesTable`, never NaN.

### `web/src/core/kuhn/presets.ts` (modify: P2 cursors)

**Analog:** itself. Mirror `nashCursors` and `toP1Cpd` (lines 39-60):
```ts
export const CURSOR_DEN = 12
export function assertGridValue(k: number, max: number, what: string): void { ... throw new RangeError(...) }
export function toP1Cpd(c: Cursors): P1Cpd<Rational> {
  for (const card of CARDS) {
    assertGridValue(c.bet[card], CURSOR_DEN, `toP1Cpd bet.${card}`)
    out.bet[card] = Rational.of(c.bet[card], CURSOR_DEN)
  }
```
Add `NASH_P2_CURSORS` (call 0, 4, 12; bet 4, 0, 12; matches `NASH_P2` network.ts 74-77), `toP2Cpd`, `isNashP2` via `Rational.eq`. Keep the file pure (no state, ui, i18n imports).

### `web/src/state/scenario.svelte.ts` (modify)

**Analog:** itself (lines 25-59). Pattern: one module-level `$state` object, named setters that call `assertGridValue` BEFORE writing and throw `RangeError`.
```ts
export function setCursor(kind: 'bet' | 'call', card: Card, k: number): void {
  assertGridValue(k, CURSOR_DEN, `setCursor ${kind}.${card}`)
  scenario.cursors[kind][card] = k
  scenario.profile = 'libre'
}
export function currentP1(): P1Cpd<Rational> { return toP1Cpd(scenario.cursors) }
```
Add `p2` (copy with `copyCursors`-style deep copy, lines 35-37), `setP2Cursor`, `resetP2Nash`, `currentP2`, `a2`, `a3`, and `setA1(a1)` that resets `a2`/`a3` to their default. The two direct assignments to replace: `ui/PokerTable.svelte:38` and `ui/PlayableHand.svelte:81`. Must not import `locale.svelte.ts` (header comment lines 1-3).

**Test to update:** `web/tests/store.test.ts` lines 12-19 (`resetScenario`) and 34-44 (`expect({ ...scenario }).toEqual({...})`): add the new fields or the test breaks.

### `web/src/state/player.svelte.ts` (store, timer)

**Analog:** `state/scenario.svelte.ts` (module-level state, exported functions) and `state/locale.svelte.ts` (locale not touched by language switching, WEB-02). Contract: `createPlayer(totalSteps) -> { step, playing, speed, next(), prev(), reset(), toggle(), goto(k) }`, two instances created at module scope (so the language toggle never remounts them). Pure logic in plain functions (`clamp`, next, prev); `setTimeout` chain reading speed each tick; `pause()` clears the timer. Test with `vi.useFakeTimers()` (RESEARCH Pattern 4, `[ASSUMED]` for Vitest 5), no DOM, no component `$effect`. Delays live only in `ui/anim/timing.ts`.

### `web/src/state/motion.svelte.ts`

Thin export of `prefersReducedMotion` from `svelte/motion` (`.current`), per RESEARCH C6. No `matchMedia` code. Sets `data-motion="reduced|full"` consumed by components; CSS already has `@media (prefers-reduced-motion: reduce)` in `styles/tokens.css`.

### `web/src/ui/anim/frame.ts` (utility, transform)

**Analog:** `core/kuhn/calculator.ts` style (pure, typed) plus `NetworkFigure.svelte` arc derivation (lines 45-48):
```ts
const arcs = VARIABLES.flatMap((child) =>
  (PARENTS[child] as readonly Variable[]).map((parent) => ({ parent, child, d: arcPath(parent, child) })),
)
```
`frameAt(trace, step)` derives everything from `PARENTS` and the trace (observed from `trace.evidence`, query from `trace.query`, direction `forward|backward` by comparing to the `(parent, child)` pair). No store, DOM, clock, or numeric literal other than 0 and 1; no variable name written by hand. Enforced by `anim-static.test.ts` using `ts.createSourceFile` (typescript is a devDependency); only `timing.ts` is exempt.

### `web/src/ui/NetworkGraph.svelte` (split from `NetworkFigure`)

**Analog:** `ui/NetworkFigure.svelte` lines 8-92 (move the SVG and `POS`, `arcPath`, `arcs` into it). Keep, byte for byte when no `frame`: `viewBox="0 0 360 272"`, marker `net-arrow`, `data-edge`, `data-testid="network-figure"` and `node-{v}`, dashed C1 (`stroke-dasharray={v === 'C1' ? '6 4' : undefined}`). Add `prefix` prop (`ve-` testids, markers `ve-arrow`/`ve-arrow-flow`) to keep ids unique (Pitfall 11).

**Pitfall 8 (`arcPath` not reversible, lines 30-43):** the vertical branch assumes `b.y - a.y === ROW_GAP`, the L-branch starts at the bottom of the first node. For a `backward` flux compute parent-to-child points and reverse them (or expose `pathPoints`); do not call `arcPath(child, parent)`. Add a geometry test on the 7 arcs. Layout numbers (`W`, `H`, `ROW_GAP`, `POS`) stay as layout constants in this file, as in phase 1.

**Styling idiom** (lines 137-168): tokens only (`var(--border-strong)`, `--accent`, `--accent-soft`, `--panel`), `font-family: var(--font-family)`.

### `web/src/ui/Inference.svelte` (section component)

**Analog:** `ui/Calculator.svelte` (lines 1-45): section with id, `aria-labelledby`, derived network and results from the store, children for visuals, scenario is read, never written.
```svelte
const net = $derived(kuhnNetwork(RationalField, currentP1(), NASH_P2))
const table = $derived(bayesTable(net, scenario.c2, scenario.a1))
...
<section id="calculateur" aria-labelledby="calculateur-title">
  <h2 id="calculateur-title">{t('calc.title')}</h2>
```
Here: `id="inference"`, network built with `currentP2()` instead of `NASH_P2`. One computation costs about 2 ms, synchronous `$derived` is fine. Note Calculator.svelte line 11 has an over-indented import; do not copy that.

### `web/src/App.svelte` (modify)

Lines 44-53: add `<a href="#inference">{t('nav.inference')}</a>` in `<nav>` and `<Inference />` after `<Calculator />`. Native anchors only. Extend `ANCHORS` and the nav link list in `web/e2e/mobile.spec.ts` (lines 22-40) and keep `.segment` as the radio pill model (lines 88-119).

### `web/src/ui/FactorTable.svelte`, `ConcordancePanel.svelte`, `JointTable.svelte`, `SizeTable.svelte`, `ImpossibleBlock.svelte`

**Analog:** `ui/BayesTable.svelte` (lines 1-50).

**Number rendering rule:** only `<Frac value={...} />` renders an engine number; sums are computed, never typed:
```svelte
const posteriorSum = $derived(
  table.ok ? table.rows.reduce((sum, row) => sum.add(row.posterior), Rational.ZERO) : null,
)
<td><Frac value={row.prior} /></td>
{#if 'posterior' in row}<td><Frac value={row.posterior} /></td>{/if}
```
Table structure: scroll wrapper `<div class="scroll" role="region" tabindex="0" aria-labelledby=...>` (with the `svelte-ignore a11y_no_noninteractive_tabindex` comment), `<caption>`, `<th scope="col">` with a `.notation` sub-line, `data-testid` per row (`bayes-row-{card}` pattern -> `jt-cell-{c1}-{c2}`, `concord-row-{x}`). Extract the impossible block of `BayesTable` into `ImpossibleBlock.svelte`; an impossible observation has no posterior column and no fallback law.

**Collision to avoid:** `calculator.spec.ts` and `i18n.spec.ts` count `[data-testid^="bayes-row-"]` across the whole page. New prefixes (`ve-`, `ct-`, `factor-`, `p2-`, `jt-`, `concord-`, `out-`) must not collide.

### `web/src/ui/Freq.svelte`, `FrequencyTree.svelte`, `ui/format.ts`

**Analog:** `ui/Frac.svelte` (lines 12-53): takes a `Rational`, `data-value={value.toString()}` keeps the exact string, `≈` flag via `formatDecimal(...).approx`, `role="math"` with an `aria-label` built from `t(...)`. `Freq` takes the exact count as `Rational`; integer shows plain text; non-integer shows a 44 px button "≈ 28" with `aria-expanded` revealing the exact fraction through `Frac`. Rounding with `Rational.toDecimal(0)` (BigInt, half-up), never `toNumber()` or `Math.round`. Add `formatCount(n, lang)` to `format.ts`. Proportions are never recomputed from rounded counts (28/111 != 1/4).

### `web/src/ui/OutsideView.svelte`, `OrderPicker.svelte`

**Analog:** `ui/ProfilePicker.svelte` (two-column 12-step range grid, `setCursor`) and `ui/PokerTable.svelte` (toggle buttons with `aria-pressed`, `data-testid="a1-mise"`). J2 sliders call `setP2Cursor`; action tokens use `legalA2(scenario.a1)`; radio pills follow `.segment` in `App.svelte`. `Frac` for `out-win`.

### `web/src/i18n/fr.ts`, `en.ts` (modify)

**Analog:** `fr.ts` is the key source (`export const fr = {...}`), `en.ts` is `satisfies Record<MessageKey, string>` with identical keys and `{param}` names (checked by `web/tests/i18n.test.ts` lines 25-39). Keys dotted by prefix (`inf.`, `ctl.`, `fig.`, `fac.`, `ve.`, `ct.`, `cc.`, `jt.`, `fq.`, `out.`, `nav.inference`); U+00A0 before `:` and `?` in French; English uses P1/P2 not J1/J2. Add the Pitfall 14 test: after removing `{x}`, variable names, and P1/P2, no digit remains in the new prefixes. Also `net.soon` -> `net.more` per UI-SPEC.

### Golden tests `web/tests/golden.elimination|cliques|joint|outside.test.ts`

**Analog:** `web/tests/golden.calculator.test.ts`. Pattern to copy:
```ts
const fixture = JSON.parse(readFileSync(new URL('./fixtures/calculator.json', import.meta.url), 'utf-8')) as {...}
const parseCpd = (c: Cpd) => ({ V: Rational.parse(c.V), D: Rational.parse(c.D), R: Rational.parse(c.R) })
it('lit 11 profils et 66 situations (une fixture tronquee ne passe pas)', () => {
  expect(fixture.schema).toBe(1); expect(fixture.cases).toHaveLength(66) ...
})
let compared = 0   // ... compared += 1 in each case ...
it('a compare les 66 situations', () => { expect(compared).toBe(66) })
```
Compare `toString()` strings with `toEqual`, count comparisons, assert impossible cases explicitly (`r.ok === false`, total `'0'`). Build the network with `kuhnNetwork(RationalField, {bet: parseCpd(...), call: parseCpd(...)}, p2)`. Additional property test: VE posterior equals `bayesTable` posterior for a grid of J2 cursors (Pitfall 13). Structural integers (36, 9, 12, 72, 24, 216, createdTotal 48/27, `fillIn` empty) are asserted only in tests.

### `web/tests/anim-static.test.ts`

**Analog:** `web/tests/purity.test.ts`: `listTsFiles` recursion (23-31), `fileURLToPath(new URL('../src/...', import.meta.url))`, forbidden tokens built by concatenation so the test does not contain what it searches for (lines 11-21), a final test proving the detector works (71-75). Use `ts.createSourceFile` instead of regex for numeric literals; allow 0 and 1; exclude `timing.ts`. Also extend purity to cover new `core` files automatically (it already globs `src/core`).

### `web/tests/fixtures.schema.test.ts` (modify)

Line 8: `EXPECTED_FILES = ['calculator.json', 'datasets.json', 'elimination.json', 'estep.json', 'estimators.json', 'joint.json', 'outcomes.json', 'outside.json', 'payoffs.json']` (sorted, equality asserted at line 37-39).

### E2E `web/e2e/inference.spec.ts`

**Analog:** `web/e2e/calculator.spec.ts` (lines 1-35): expected values read from the fixture JSON, texts imported from `../src/i18n/{fr,en}`, no number or label copied by hand, `getByTestId`, `getByRole('group', { name: fr['...'], exact: true })`. Also `mobile.spec.ts` `watch(page)` (console, pageerror, HTTP >= 400) and no-horizontal-scroll check at 390 px. Reduced motion via `page.emulateMedia({ reducedMotion: 'reduce' })`. Playwright runs in CI only (no Chromium in the container).

## Shared Patterns

### Exactness, no rounding shown as exact (WEB-07, Core Value)
**Source:** `web/src/ui/Frac.svelte` 39-53 and `web/src/ui/BayesTable.svelte`.
**Apply to:** every component showing an engine number. Only `Frac` / `Freq` render numbers; SVG shows names and words only; caption sentences cite no fraction; no `toFixed`, `toNumber()`.

### Pure engine boundary
**Source:** `web/tests/purity.test.ts` and `core/kuhn/presets.ts` header (lines 1-6).
**Apply to:** all of `web/src/core`. No browser globals, no `Date.now`, no global random, no imports of svelte, `../ui`, `../state`, `../i18n`.

### Grid validation before write
**Source:** `core/kuhn/presets.ts` 32-36 and `state/scenario.svelte.ts` 45-55: `assertGridValue` -> `RangeError`, thrown before any mutation.
**Apply to:** `setP2Cursor`, `toP2Cpd`.

### Impossible observation, no fallback
**Source:** `core/bn/factor.ts` 96-101, `core/kuhn/calculator.ts` 48-49 (TS); `kuhn_bayes/decision.py` / `estimate.py` returning `None` (Python).
**Apply to:** elimination, cliques, enumeration, joint, outside, fixtures (`null`).

### Fixtures: exact strings, Python is the reference, invariants before write
**Source:** `scripts/export_fixtures.py` 45-53, 139-215, 352-359 and `web/tests/golden.calculator.test.ts`.
**Apply to:** the three new builders and golden tests.

### Svelte component conventions
**Source:** `ui/NetworkFigure.svelte`, `ui/BayesTable.svelte`: `<script lang="ts">` with French doc comment header, runes (`$props`, `$derived`), text via `t(...)` from `state/locale.svelte`, CSS tokens only, sections styled with `margin-top: var(--space-xl)` and a `@media (min-width: 640px)` override, touch targets `var(--touch-min)`.
**Apply to:** all new `.svelte` files. Language toggle must never reset step, speed, or playing (players live in a store module).

### No Svelte `transition:`/`animate:`
They use the Web Animations API and are not neutralised by the global `animation: none !important` in `styles/tokens.css`. CSS-only animation and SVG attributes (RESEARCH "Mouvement réduit", UI-SPEC lines 591-598).

### No new npm package
`web/scripts/audit-lockfile.mjs` rejects anything outside the nine approved devDependencies and a non-empty `dependencies`.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `web/src/state/player.svelte.ts` | store (timer) | event-driven | No timer or play/pause state exists; follow RESEARCH Pattern 4 with `scenario.svelte.ts` for the module-state shape only |
| `web/src/ui/CliqueFigure.svelte` | component (SVG) | transform | No clique/stack diagram exists; reuse the SVG style tokens of `NetworkFigure` (box `rx="8"`, `--border-strong` 2 px) and the UI-SPEC geometry (`viewBox="0 0 360 296"`) |
| `web/src/ui/FactorShelf/FactorBubble.svelte` | component | event-driven | No disclosure/bubble (focus return, Escape) pattern in the codebase; follow UI-SPEC "FactorShelf" and aria-disabled conventions |
| `web/tests/player.test.ts` (fake timers) | test | event-driven | No fake-timer test exists; Vitest `vi.useFakeTimers()` not yet verified for Vitest 5 (RESEARCH `[ASSUMED]`) |

## Metadata

**Analog search scope:** `web/src/{core,ui,state,i18n,styles}`, `web/tests`, `web/e2e`, `kuhn_bayes`, `scripts`, `tests`.
**Files scanned and read:** about 20 (factor.ts, network.ts, presets.ts, calculator.ts, scenario.svelte.ts, Frac.svelte, NetworkFigure.svelte, BayesTable.svelte, Calculator.svelte, App.svelte, golden.calculator.test.ts, purity.test.ts, store.test.ts, i18n.test.ts, fixtures.schema.test.ts, mobile/calculator specs, export_fixtures.py, decision.py, model.py, test_fixtures.py).
**RESEARCH corrections that bind the plans:** C1 (no fill-in link, `fillIn` always computed, empty), C2 (48 vs 27, "enfants d'abord" is the cheapest), C3 (trace carries `evidence`, `query`, `cliques`, `separator`), C5 (`setA1`, update `store.test.ts`), C6 (`prefersReducedMotion` from Svelte). The remaining part of RESEARCH.md (lines 466-715: validation architecture, open questions) was not read in this pass.
**Pattern extraction date:** 2026-12-08
