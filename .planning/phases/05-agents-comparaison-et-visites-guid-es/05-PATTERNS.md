# Phase 5: Agents, comparaison et visites guidees - Pattern Map

**Mapped:** 2026-12-28
**Files analyzed:** 27 (new or modified)
**Analogs found:** 25 / 27 (all analog paths are git-tracked source; no mirror paths)

Amendments applied: D-06 (single "before reveal" state, no per-hand `MaskedValue`, no `mask.ts` per-hand rule), D-09 (30 J1, at most 200 stage-2 hands, light Gibbs, "par tirages" on every average number). Paths are relative to `/workspaces/monorepo/projects/kuhn-poker-bayes`.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `kuhn_bayes/agents.py` | service (Python reference) | transform (exact Fractions) | `kuhn_bayes/decision.py` | exact |
| `scripts/export_fixtures.py` (+ `build_agents`, `BUILDERS`) | config/builder | batch, file-I/O | `build_posterior` in same file | exact |
| `tests/test_agents.py` | test | transform | `tests/test_decision.py` | exact |
| `web/tests/fixtures/agents.json` (generated) | fixture | file-I/O | `web/tests/fixtures/posterior.json` | exact |
| `web/src/core/agents/constants.ts` | config | n/a | `web/src/core/posterior/constants.ts` | exact |
| `web/src/core/agents/moments.ts` | utility | transform | `web/src/core/posterior/actionValue.ts` (uses `buildExact`/`gibbsPosterior`) | role-match |
| `web/src/core/agents/values.ts` | utility | transform | `web/src/core/posterior/actionValue.ts` (`valueOf`) | exact |
| `web/src/core/agents/step.ts` | service | request-response (pure) | `web/src/core/posterior/actionValue.ts` + `core/rng.ts` | role-match |
| `web/src/core/agents/regret.ts` | utility | transform | `valueOf` in `actionValue.ts` | role-match |
| `web/src/core/agents/average.ts` | service | batch | `web/src/core/learn/repetitions.ts` + `state/batches.ts` | role-match |
| `web/src/core/rng.ts` (modify: agent lanes/tags) | utility | n/a | itself (`drawRng` lanes doc, l.93-107) | exact |
| `web/src/state/agents.svelte.ts` | store | event-driven, batch | `web/src/state/liveplay.svelte.ts` | exact |
| `web/src/state/liveplay.svelte.ts` (modify: hook + reset) | store | event-driven | itself (`decide`, `restartGame`, `resetLivePlay`) | exact |
| `web/src/state/tour.svelte.ts` | store | event-driven | `web/src/state/live.svelte.ts` (setters returning false when locked) | role-match |
| `web/src/ui/Agents.svelte` (+ sub-components, prefix `ag-`) | component | request-response | `web/src/ui/LivePlay.svelte` | exact |
| `web/src/ui/AgentsGainCurve.svelte` / regret + band chart | component | transform | `web/src/ui/LiveGainCurve.svelte` | exact |
| `web/src/ui/AgentExplain.svelte` (why-panel) | component | transform | `web/src/ui/ActionValueCard.svelte` + `PosteriorNumber.svelte` | role-match |
| `web/src/ui/Tour*.svelte` (prefix `tour-`) | component | event-driven | `web/src/ui/LivePlay.svelte` (nav/section) + `PlayerControls.svelte` | partial |
| `web/src/ui/Inference.svelte`, `Calculator.svelte`, `Estimation.svelte`, `Match.svelte`, `Live.svelte` (modify: tour at top) | component | n/a | themselves | exact |
| `web/src/App.svelte` (modify: nav link + `<Agents />`) | component | n/a | l.49-68 | exact |
| `web/src/i18n/fr.ts`, `en.ts` (+ `agents.*`, `tour.*`) | config | n/a | existing `live.*` keys | exact |
| `web/tests/golden.agents.test.ts` | test | file-I/O | `web/tests/golden.actionvalue.test.ts` | exact |
| `web/tests/agents-*.test.ts` (store, section SSR, static, metamorphic) | test | event-driven | `web/tests/liveplay-store.test.ts`, `liveplay-section.test.ts`, `live-static.test.ts` | exact |
| `web/tests/i18n.test.ts` (modify) | test | n/a | itself (`MODULE_PREFIXES` l.53, count guard l.311, `forbiddenIn` l.302) | exact |
| `web/e2e/agents*.spec.ts`, `web/e2e/tour*.spec.ts` | test (e2e) | request-response | `web/e2e/live-play.spec.ts` | exact |
| `web/src/core/agents/mask.ts` | -- | -- | **Dropped by D-06 amendment** (see below) | n/a |
| `web/src/ui/SimNumber` (mentioned in RESEARCH) | component | -- | **Does not exist**: use `PosteriorNumber` with `method="sampled"` | no analog |

## Pattern Assignments

### `kuhn_bayes/agents.py` (Python reference, transform)

**Analog:** `kuhn_bayes/decision.py` (exact Fractions, frozen dataclasses, `None` for impossible).

**Imports and module style** (decision.py l.1-17):
```python
"""J2's exact decision layer: ... Everything is computed in exact Fractions from J1's CPDs ..."""
from __future__ import annotations
import itertools
from dataclasses import dataclass
from fractions import Fraction
from typing import Optional
from .model import CARDS, NASH_P2, TREE, Decision, Leaf, Node, P1Strategy, P2Strategy, Prob, outcomes, payoff
```
Rules to copy (CLAUDE.md): `Optional[X]` not `X | None`; frozen dataclasses for value objects; return `None` for "no data / impossible" (never a substitute value); never touch the global `random`; stdlib only; iterate `CARDS`, no hard-coded card/action lists; `kuhn_bayes/agents.py` may import `model`, `decision`, `posterior` (one-way layering, nothing imports it back except scripts/tests).

**Core pattern to reuse for the regret oracle** (decision.py l.90-113): `action_values(p1, c2, a1)` returns `list[ActionValue]` with `.ev`; `best_response(values)` uses exact `max`. The regret per hand is `max(v.ev) - ev_of_played`, in Fractions, then converted to float only at JSON write time (Pitfall 12). Moments `E[theta_c]`, `E[phi_c]`, `E[theta_c phi_c]`, P, B, F, KG (RESEARCH sections "Definitions exactes" and "Trois moments") come from `kuhn_bayes/posterior.py` (`exact_posterior`) plus closed forms; port them from the spike `spike05/py/ref.py` (scratchpad, not tracked: rewrite, do not import).

---

### `scripts/export_fixtures.py` (+ `build_agents`)

**Analog:** `build_posterior` (l.1117-1142) and `BUILDERS` (l.1144-1158).

Register a new entry, keeping alphabetical order:
```python
BUILDERS: dict[str, Callable[[], dict]] = {
    "best_response.json": build_best_response,
    ...
    "payoffs.json": build_payoffs,
    "posterior.json": build_posterior,
}
```
Add `"agents.json": build_agents` first. Reuse helpers `frac()` (l.80), `dump()` (l.86), `_cpd()` (l.91), `_floats()` (l.552), `_posterior_datasets()` (l.1027) for the datasets; emit exact values as `frac(...)` strings, floats only for moments. `--check` cost is about +4 s (RESEARCH). Fixture covers deterministic agents (plug-in, predictive), moments, KG, and regret (480-value oracle); Thompson/epsilon/VOI-by-draws are not in the fixture (stream-dependent).

---

### `tests/test_agents.py`

**Analog:** `tests/test_decision.py` (l.1-25: `unittest`, `Fraction` literals, exact `assertEqual`, `inspect`/subprocess for layering checks). Use `assertEqual(Fraction(...))` for exact values, `assertAlmostEqual(..., delta=)` only for float estimators. Include: worked example (D, mise) tie `-1/-1`, (D, check) check `1/2`, mise `5/8`; P == B when no path-4 hidden hand; regret >= 0; KG >= 0 and 0 after `couche`.

---

### `web/src/core/agents/constants.ts` (config)

**Analog:** `web/src/core/posterior/constants.ts`. Each constant carries a doc comment citing the measurement or locked decision:
```ts
/** I.i.d. draws for an action value (D-23): exact posterior from the mixture; Gibbs: 4 chains x 5 500. */
export const EV_DRAWS = 20_000
```
Define `AGENT_EPS` (0.1, D-12), `VOI_HORIZONS` ([10, 50, 200], D-11), `AVG_J1_COUNT = 30`, `AVG_MAX_HANDS = 200` (D-09 amended), light-Gibbs settings (4 chains, 300 iters, burn 100), `TIE_EPS = 1e-12`, `VOI_EXACT_STATES = 60_000`, lane numbers (16 tie, 17 epsilon, 18 Thompson per RESEARCH Pitfall 7). Pure module: no clock, no random, no browser API.

---

### `web/src/core/agents/values.ts` and `regret.ts` (transform)

**Analog:** `web/src/core/posterior/actionValue.ts`.

**Imports** (l.29-41):
```ts
import type { A1 } from '../kuhn/calculator'
import { CARDS, legalA2, type Card } from '../kuhn/network'
import type { A2 } from '../kuhn/payoff'
import { drawRng } from '../rng'
import { PosteriorError } from './error'
import { gibbsPosterior } from './gibbs'
import { buildExact, exactStateCount } from './mixture'
import { sufficientStats } from './stats'
```
**Core pattern** (`valueOf`, l.99-118): closed form over the two candidate cards, `STRENGTH`/`showdown(c2, c)`, throws `PosteriorError('bug', ...)` on a zero or non-finite sum; never substitute. Regret = `max_a' valueOf(...) - valueOf(played)` with `valueOf` at the true J1 (theta*, phi*), computed only after `live.revealed` and from history `(c2, a1, action)`. Do NOT reuse `actionValuesAt` as the predictive value (Pitfall 3: it is M = E[V], the predictive agent needs the ratio of expectations B). Clamp `|x| < 1e-12` to 0 and `Math.max(0, kg)` (Pitfall 6). Entries follow `legalA2(a1)` order, never sorted (D-13 phase 4).

---

### `web/src/core/agents/step.ts` (pure agent decision) and RNG

**Analog:** `web/src/core/rng.ts` (l.93-107) for the per-agent, per-hand generator:
```ts
export function drawRng(seed: number, lane: number, index: number): Rng {
  const base = deriveSeed(seed, GIBBS_TAG)
  ...
  return sfc32(a, b, c, d)
}
```
Use `drawRng(seed, LANE_X, handIndex)` per agent per hand with fixed draw order (`uEps`, `uAct`; shared tie-break uniform on its own lane). Posterior chains keep lanes 0-3, action-value chains 4-7, iid draws 8: do not reuse. Update the lane doc comment at rng.ts l.93-99 when adding lanes. For the average, derive `seed_j = deriveSeed(seed, TAG ^ j)` (rng.ts l.57-59, `deriveSeed`). Never `Math.random`.

---

### `web/src/core/agents/moments.ts`

**Analog:** `actionValue.ts` consumption of the posterior (exact when `exactStateCount(stats) <= EXACT_BUDGET`, else `gibbsPosterior`). Use `sufficientStats(counts)` (`core/posterior/stats.ts` l.52), `buildExact(stats, prior)` (`mixture.ts` l.118, has `.marginal()` and `.sample()`), `gibbsPosterior(stats, prior, seed, {chains, iters, burn})`. Memoize by counts key (Pitfall 8: `addCounts` returns a new array, never mutate).

---

### `web/src/core/agents/average.ts` and the average run

**Analog:** `web/src/state/batches.ts` (l.31-50) and `core/learn/repetitions.ts`.
```ts
export async function runBatches(
  total: number, step: (i: number) => void, io: BatchIo, budgetMs: number = BATCH_BUDGET_MS,
): Promise<{ done: number; cancelled: boolean }> { ... }
```
and the browser wiring (l.61-73): `browserBatchIo(isCancelled, onProgress, timers?, now?)`. One step = one hand of one J1 for the five agents; order J1 by J1 so each complete J1 can enter the aggregate; partial results labelled when cancelled; `onProgress` drives a progress line and the single `role="status"` announce. The core module stays pure (no clock); the store owns the `BatchIo`. Student CI via `betaCdf` in `core/posterior/special.ts` plus bisection; percentiles type 7. Scripts per J1: `drawJ1(seed_j)`, `stageOneScripts(seed_j, live.position)`, `stageTwoScripts(seed_j, min(n2, AVG_MAX_HANDS))` (session.ts l.46-64).

---

### `web/src/state/agents.svelte.ts` (store, event-driven)

**Analog:** `web/src/state/liveplay.svelte.ts` (copy its structure wholesale).

**Header doc, imports, scheduler** (l.19-43):
```ts
import { untrack } from 'svelte'
...
import { addCounts, toEstHand } from '../core/posterior/stats'
import { announceLive, countsAt, live, liveStatus, liveTrueJ1, lockLive, unlockLive } from './live.svelte'
import { locale, t } from './locale.svelte'
export type Scheduler = (task: () => void) => void
const defaultScheduler: Scheduler = (task) => void globalThis.setTimeout(task, 0)
```
**State layout** (l.69-105): public `$state` object from a `defaults()` factory; heavy data in `$state.raw` republished on change; a `gen` token that silences stale computations; a situation key (`${live.seed}|${live.prior}|${live.position}|${statsVersion}`, l.221-224) so a result of another situation is never rendered; errors kept in a field (`play.error`), never thrown out of a task.
```ts
let gen = 0
let running: { gen: number; vKey: string; pKey: string; promise: Promise<void> } | null = null
```
**Compute task shape** (l.265-336): `gen += 1; const g = gen`, `scheduler(() => { if (g !== gen) { done(); return } ... try { ... } catch { fail() } })`, `finish()` re-syncs. Expose `agentsReady()` mirroring `playReady()` (l.356-359) for tests.
**Reset** (`restartGame` l.412-428, `resetLivePlay` l.434-452): bump `gen`, null `running`, clear history/counts, so the agents store resets with the game (D-02). Agents must never read `.nash` (`cumulativeGains().nash`, `gainSeries().nash`, l.134-146): static test.
**Reveal gating (D-06 amended):** the store computes in the background, but exposes actions, values, why-text, gains, regret only through selectors that return the "hidden" state while `!live.revealed`; the regret is computed lazily at reveal from history, never stored before. This replaces the per-hand `strict` mask.

---

### `web/src/state/liveplay.svelte.ts` (modify)

Hook after `decide` pushes gains (l.379-396):
```ts
const resolved = resolveStageTwo(liveTrueJ1(), scriptAt(play.hand - 1, dealtSeed), a2)
counts = addCounts(counts, countPatterns([toEstHand(resolved.observed)]))
history.push(counts)
...
statsVersion += 1
```
Notify the agents store with `(handIndex, script, dealtSeed)` (agents reuse `scriptAt`/`dealtSeed`, same deal); call the agents reset inside `restartGame` (l.412) and `resetLivePlay` (l.434). Keep `resetLivePlay`'s option bag extensible (it takes only `schedule` today, l.434): add a test hook such as `scripts` here or test at the engine layer (RESEARCH, "Test metamorphique"). Careful: `agents.svelte.ts` imports `liveplay`, so avoid a cycle (pass a callback registered by `agents` or have `agents` subscribe via `$effect` on `statsVersion`).

---

### `web/src/state/tour.svelte.ts` (store)

**Analog:** `web/src/state/live.svelte.ts` setters that return `false` when locked (`setLivePrior`, `setLiveSeed`, `lockLive`, `requestPosition`) and `state/motion.svelte.ts` for a small browser-guarded store. Wrap `localStorage` in `try/catch` with a `typeof window` guard, key `kuhn.tour.<module>.v1`, boolean only (D-17). Check `live.locked` / `play.started` before any setting in module 3; never call `revealLive`, `decide`, `nextHand`, `restartGame`. "Right answers" are computed from engine numbers (`bayesTable` in `core/kuhn/calculator.ts`, EM log-likelihood trace, interval widths), never typed text, and never import `liveTrueJ1`.

---

### `web/src/ui/Agents.svelte` and sub-components (component)

**Analog:** `web/src/ui/LivePlay.svelte`.

**Header and effect wiring** (l.1-50): `<script lang="ts">` with a doc comment saying "numbers come from the store: none is written here"; `$effect` that reads reactive inputs then `untrack(() => sync(...))`, first run announces nothing:
```svelte
let first = true
$effect(() => {
  void live.position; void live.prior; void live.seed
  untrack(() => syncPlay(!first))
  first = false
})
```
**Section skeleton** (l.60-70):
```svelte
<section id="jouer-j2" aria-labelledby="liveplay-title">
  <h2 id="liveplay-title">{t('live.play.title')}</h2>
  <p class="lead">{t('live.play.lead')}</p>
  <nav aria-label={t('live.nav.aria')}><a href="#live-main">...</a></nav>
  <section id="live-main" class="sub" aria-labelledby="live-main-title" data-testid="lv-main">
```
Use `id="agents"`, `ag-` testid prefix, internal sub-nav, `<section class="sub">` blocks. Strings via `t('agents.*')`; counts via `formatCount(n, lang)` (`./format`). Numbers: `PosteriorNumber` (`value`, `method`, `signed`, `testid`; `null` renders "aucune donnee", never 0) with `method="sampled"` for "par tirages" (no `SimNumber` component exists; the badge words come from `live.method.*`). Before reveal render only rules, settings (epsilon, VOI horizon), and the average; after reveal, per-agent table, explanations, curves.

**App wiring** (`App.svelte` l.49-68): add `<a href="#agents">{t('nav.agents')}</a>` after `#jouer-j2` (l.58) and `<Agents />` after `<LivePlay />` (l.68).

---

### Curves with bands (gain, regret, average) (component)

**Analog:** `web/src/ui/LiveGainCurve.svelte` (396 lines).
Reuse: reveal gating via one derived flag (l.37-44)
```ts
const revealed = $derived(live.revealed)
const ids = $derived<readonly Id[]>(revealed ? ALL : ['you'])
...return { you: all.you, nash: revealed ? all.nash : [] }
```
the SVG `role="img"` with alt text (l.109), a table equivalent in a focusable region (l.199-206, `lv-gain-table`, `data-kind="exact" data-value=...`), scrub slider and `lv-gain-at`, legend with shapes (not colour alone), hidden-state paragraph (`lv-gain-hidden`, l.127). For bands, copy the polyline construction and add two filled paths: light band = percentiles 5/95, dark band = 95 % CI of the mean (D-10), legend says which is which. Under D-06 amended the whole comparison on the learner's game is hidden before reveal (one hidden paragraph), not curve-by-curve.

---

### `web/tests/golden.agents.test.ts`

**Analog:** `web/tests/golden.actionvalue.test.ts` (l.1-50): `readFileSync(new URL('./fixtures/...json', import.meta.url))`, typed record shapes, `Rational.parse(t.V).toNumber()` for CPD strings, `TOL_FIXED = 1e-14`; use 1e-12 for per-hand regret, 1e-9 for cumulative. Deterministic agents compared exactly; stochastic ones (Thompson, VOI by draws) never bit-for-bit.

---

### Store, section and static tests

**Analogs:**
- `web/tests/liveplay-store.test.ts` (l.1-30): `beforeEach` `resetLive()` + `resetLivePlay({ schedule })`, `playReady()`, drive with `decide`/`nextHand`, scripts from `stageTwoScripts`. Copy for `agents-store.test.ts` (reset on `restartGame`, same deal, symmetric counts, determinism under horizon change).
- `web/tests/liveplay-section.test.ts` (l.1-22): `render(LivePlay).body` from `svelte/server`, `setLocale`, `unmarkedFloats` from `live-marks.ts` (every float must carry a method mark). Copy for the `#agents` SSR test; add: before `revealLive` no agent action/value/gain/regret in the DOM (D-06 amended), after reveal present.
- `web/tests/live-static.test.ts`: static guards (no `tabindex` > 0, no modal, no animation, tables in focusable region, SVG `role="img"`); extend to `agents*`/`tour*` and add "no `.nash`, no `liveTrueJ1` in agents/tour files".

---

### `web/tests/i18n.test.ts` (modify)

Lines to touch: `MODULE_PREFIXES` (l.53) append `'agents.'`, `'tour.'`; count guard (l.311, `expect(LIVE_KEYS.length).toBe(153)`): keep it for `live.`, add per-prefix guards; `forbiddenIn` (l.302) applies only to `live.` keys today: extend to the two new prefixes with an explicit allow-list for the locked label "meilleure reponse au vrai J1 (oracle)" (D-07). Copy FR rules: non-breaking space before `: ; ? !` (l.39-41). Mind `agents.a.bayes.rule`: it must describe the predictive expectation B, not the mean M (CONTEXT amendment).

---

### `web/e2e/agents*.spec.ts`, `tour*.spec.ts`

**Analog:** `web/e2e/live-play.spec.ts` (l.1-40): texts from `fr`/`en` dictionaries, no hard-coded game numbers (read `data-value`), `slowCpu` helper, wait for `aria-disabled` to clear, selectors scoped to a section (text keys are shared), no DOM lib in specs, nav link assertion by `getByRole('navigation', { name: fr['nav.aria'], exact: true })` and ordering check via `main.querySelectorAll('*')` indexes. Add: tour after 3 hands played leaves the game intact (Pitfall 9); 390 px no overflow; reduced motion.

---

## Shared Patterns

### Method marks on every number (D-03, D-13, D-20 phase 4)
**Source:** `web/src/ui/PosteriorNumber.svelte` (l.9-12, 32-41) and `MethodBadge.svelte`. `Method = 'exact' | 'gibbs' | 'sampled'`; exact = 3 decimals, others 2. Apply to every agent value, the VOI bonus (exact or "par tirages" per level) and all average numbers (always `sampled`).

### Reveal gating and hidden information (D-06 amended)
**Source:** `web/src/ui/LiveGainCurve.svelte` l.37-44, 121-127 (`live.revealed` derived once, hidden paragraph) and the phase-4 amendment in `.planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-REVIEW-FIX.md` (WR-B02). Apply: one derived flag in `agents.svelte.ts` selectors; no `data-source="oracle"` before reveal; regret computed only at reveal from history.

### Null / error discipline
**Source:** `web/src/core/posterior/actionValue.ts` l.105-117 (`PosteriorError('bug', ...)`), `liveplay.svelte.ts` l.249-258 (`fail()` stores error, announces once). "No data" is `null`, never 0/NaN.

### Randomness
**Source:** `web/src/core/rng.ts` (`drawRng`, `deriveSeed`, `streamRng`). Per agent and per hand streams, injected, no global hasard; flux separation test.

### Single announcement channel
**Source:** `announceLive` / `liveStatus` in `web/src/state/live.svelte` (used at `liveplay.svelte.ts` l.206-211, 251). One `role="status"`; do not overwrite another module's message with a recompute.

### Python reference constraints
**Source:** CLAUDE.md "Conventions" and `kuhn_bayes/decision.py`: stdlib only, `Fraction` for exact, `Optional`, no re-exports from `__init__.py`, scripts run as modules.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `web/src/ui/Tour*.svelte` (highlight on real page element, no modal) | component | event-driven | No collapsible guided-tour or step widget exists; use RESEARCH "Don't Hand-Roll" (class on the real element plus `aria-describedby`); reuse `PlayerControls.svelte` only for previous/next button and focus conventions |
| Student t quantile / percentile helper | utility | transform | `core/posterior/stats.ts` and `special.ts` offer `betaCdf` and a quantile at l.120 of `actionValue.ts` (linear-interpolation, rank q(n-1) = type 7), but no Student t; build t-CDF from `betaCdf` plus bisection, tested at 2.045 (df 29) |
| `SimNumber` | component | -- | Cited by RESEARCH but absent from the tree; use `PosteriorNumber` with `method="sampled"` |

## Metadata

**Analog search scope:** `kuhn_bayes/`, `scripts/`, `tests/`, `web/src/{core,state,ui,i18n}`, `web/tests`, `web/e2e`.
**Files scanned:** about 40 read or grepped (file listing from `git ls-files`).
**Pattern extraction date:** 2026-12-28
