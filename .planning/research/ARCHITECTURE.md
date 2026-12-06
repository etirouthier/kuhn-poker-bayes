# Architecture Research

**Domain:** Interactive bilingual (FR/EN) static web simulator teaching Bayesian networks on Kuhn poker (inference, offline estimation, online Bayesian learning), validated against an existing Python reference
**Researched:** 2026-12-06
**Confidence:** HIGH for structure and numerics (checked against the Python reference code, see "Verification done"); MEDIUM for Worker and i18n tooling (web sources only, not exercised)

## Verdict in one paragraph

Rewrite the engine in **strict TypeScript as a DOM-free `core/` package** and validate it against the Python library through **committed golden fixtures** (no Pyodide). Layer it as `num -> bn (generic factors) -> kuhn (domain) -> infer / learn -> agents / session -> ui`, with dependencies pointing strictly downward. Three ideas carry the design:

1. **The Bayesian network is the single source of truth of the game.** Exact enumeration, sampling and inference are all derived from the same CPD factors. This removes the Python anti-pattern "game tree encoded twice" (`outcomes()` and `simulate_hand()`).
2. **Engines emit structured, language-neutral traces; the UI is a pure function of `(trace, stepIndex)`.** Engines never produce prose, coordinates or timings.
3. **The posterior over (theta, phi) depends on the data only through 18 numbers** (sufficient statistics), so exact mixture-of-Betas and Gibbs updates cost O(1) per hand in the number of hands, and live updates are cheap.

## Standard Architecture

### System Overview

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ UI (framework-specific, thin)                                                │
│  Module1View   Module2View   Module3View   Shell (lang switch, URL state)    │
│  GraphView · FactorTable · TracePlayer · Charts · PlayTable                   │
│  Reads: ViewModels derived from core results.  Writes: Scenario / Config      │
├───────────────┬───────────────────────────────────────────────┬──────────────┤
│ i18n          │ app state (Scenario, Config, Session) + URL    │ ComputeService│
│ catalogs,     │ (seed, module, params serialisable to #hash)   │ inline | worker│
│ t(), formats  │                                                │ (optional)    │
├───────────────┴───────────────────────────────────────────────┴──────────────┤
│ core/ (pure TS, no DOM, no Math.random, no Date)                              │
│                                                                              │
│  session/  World (HandScripts, common random numbers) · offline match ·      │
│            online session reducer (human + agents in lockstep) · regret      │
│  agents/   Agent interface · greedy · epsGreedy · thompson · voi             │
│  learn/    SuffStats · naive · em(trace) · Posterior {exactMixture | gibbs}  │
│            decision/: evTable · bestResponse · policyValue                   │
│  infer/    ve(trace) · cliqueTree{build, calibrate}(trace) · reconcile       │
│  kuhn/     types · params · kuhnNetwork() · payoff · enumerate · sampleHand  │
│  bn/       Variable · Factor<T> · ops (product, sumOut, reduce, normalize)   │
│            graph (moralize, elimination order, induced cliques)              │
│  num/      Rational (BigInt) · Field<T> · Rng (seeded, forkable) ·           │
│            samplers (beta, gamma, binomial, categorical) · special funcs     │
└──────────────────────────────────────────────────────────────────────────────┘
                 ▲ golden JSON fixtures (committed)
┌──────────────────────────────────────────────────────────────────────────────┐
│ Python reference (unchanged library + new scripts/export_fixtures.py          │
│ + test-only exact posterior oracle)                                           │
└──────────────────────────────────────────────────────────────────────────────┘
```

Dependency rule (enforce with an ESLint `no-restricted-imports` boundary rule or `dependency-cruiser`): a layer may import only layers below it. `core/` imports nothing from `ui/`, `i18n/` or the browser. `Math.random`, `Date.now`, `localStorage`, `window` are banned inside `core/` by lint.

### Component Responsibilities

| Component | Responsibility | Talks to | Notes |
|-----------|----------------|----------|-------|
| `num/Rational` + `Field<T>` | Exact arithmetic (BigInt n/d, normalised), plus a float field. `Field<T>` = `{zero, one, add, sub, mul, div, cmp, fromFraction, toNumber, format}` | everything above | `RationalField` for Module 1, ties and Nash presets; `FloatField` for estimation. Ties are real (at Nash, J2 holding D facing a bet is exactly indifferent: EV call = EV fold = -1), so best response must be generic over the field. |
| `num/Rng` | Seeded PRNG (sfc32 or xoshiro128**) with `next()` and `fork(label)` producing independent named streams | samplers, world, agents | Not bit-compatible with Python's Mersenne Twister, on purpose (see Python relationship). |
| `num/samplers` | beta (via gamma, Marsaglia-Tsang), binomial, categorical, uniform | learn, agents, session | Unit-tested statistically (moments, KS) with fixed seeds. |
| `bn/Factor<T>` | Immutable table over a scope of `Variable {name, values[]}`; row-major `T[]`; carries `field`, `id`, `label`, `provenance` | infer, kuhn | Generic, knows nothing about poker. Ops return new factors, so a trace is just a list of references (no copying). |
| `bn/ops` | `product`, `sumOut`, `reduce(evidence)`, `normalize`, `marginalOver(vars)`, `asRows()` | infer | `normalize` returns `{ok: Factor, Z} | {impossible: true}`; no NaN, no uniform fallback. |
| `bn/graph` | `moralize`, `eliminationOrder` (min-fill, or user-supplied), `inducedCliques(order)`, maximal cliques, max-weight spanning tree on separator size | infer | Generic, ~100 lines, used for both VE costs and the clique tree. |
| `kuhn/*` | Domain constants (French ids: V D R, mise check suit couche), `Hand`, `P1Params<T>` (theta, phi), `P2Strategy<T>`, `kuhnNetwork(p1, p2)`, `payoff()`, `enumerate()`, `sampleHand()`, `nash` presets | bn, learn, session | Only place that knows poker rules. Must not contain display strings. |
| `infer/ve` | Variable elimination producing `Trace<VEStep>` + `QueryResult` | bn, kuhn | Takes `order` as an input (default min-fill) so the UI can offer other orders. |
| `infer/cliqueTree` | `build(network) -> CliqueTree` (computed, verified against the expected tree) and `calibrate(tree, evidence) -> Trace<CTStep>` | bn | Two-pass schedule (collect to root, distribute). |
| `infer/reconcile` | Runs both engines (plus brute-force joint) on one query, returns exact-equality verdict | ve, cliqueTree | Feeds the "both methods agree" panel. |
| `learn/decision` | `evTable(theta, phi)` (12 EVs: 6 info sets x 2 actions), `bestResponse`, `policyValue(policy, p1)` exact, `outsideViewWinProbability` | kuhn, bn | Cross-checked against Module 1 inference results (same numbers by two routes). |
| `learn/suffstats` | Immutable `SuffStats`: prior, known-card counts per (param, yes/no), hidden counts per 6 hidden types; `update(stats, hand)` O(1) | learn/* | Replaces `list[Hand]` inside estimators; per-hand `posteriorC1()` kept only for display and tests. |
| `learn/estimators` | `naive`, `em` (with trace, tolerance, log-likelihood), MAP via prior | suffstats | `null` for "no data", not `NaN`. |
| `learn/posterior` | `Posterior` interface with two implementations: `ExactMixturePosterior` and `GibbsPosterior` (both on SuffStats) | suffstats, num | See "Posterior engine" below. |
| `agents/*` | `Agent` interface and four agents | posterior, decision, num | Pure decision logic; no I/O. |
| `session/world` | Generates `HandScript`s (deal + uniform variates for J1) and hidden true (theta, phi) drawn from a prior | num, kuhn | Common random numbers across agents and the human. |
| `session/online` | Reducer: `step(sessionState, event)` for human play and agents in lockstep; tracks gains and regret | world, agents | Pure; UI dispatches events. |
| `i18n/` | Typed catalogs `fr.ts`, `en.ts`, `t(key, params)`, number/fraction formatting, domain label maps | ui only | Core never imports it. |
| `ui/*` | Rendering, layout (static node coordinates), animation timing, charts, input widgets | core, i18n | Stateless w.r.t. maths: all numbers come from core results. |
| `ComputeService` | Async facade over heavy core calls with `inline` and `worker` adapters | ui <-> core | Introduced only if profiling demands it (see Scaling). |

## Recommended Project Structure

```
kuhn-poker-bayes/                 # existing repo, Python untouched except additions
├── kuhn_bayes/  scripts/  tests/ # existing reference
├── scripts/export_fixtures.py    # NEW: writes web/test/fixtures/*.json (stdlib only)
├── kuhn_bayes/exact_posterior.py # NEW (test oracle): exact mixture-of-Betas posterior, small data
├── web/                          # self-contained npm project (Vite + TS + Vitest)
│   ├── src/
│   │   ├── core/
│   │   │   ├── num/        rational.ts field.ts rng.ts samplers.ts special.ts
│   │   │   ├── bn/         variable.ts factor.ts ops.ts graph.ts
│   │   │   ├── kuhn/       types.ts params.ts network.ts payoff.ts enumerate.ts sample.ts presets.ts
│   │   │   ├── infer/      trace.ts ve.ts cliqueTree.ts reconcile.ts
│   │   │   ├── learn/      suffstats.ts estimators.ts decision.ts posterior/{mixture.ts,gibbs.ts,index.ts}
│   │   │   ├── agents/     types.ts greedy.ts epsGreedy.ts thompson.ts voi.ts
│   │   │   └── session/    world.ts offline.ts online.ts regret.ts
│   │   ├── i18n/           fr.ts en.ts t.ts format.ts labels.ts
│   │   ├── ui/             shell/ module1/ module2/ module3/ shared/ (GraphView, FactorTable, TracePlayer, charts)
│   │   ├── workers/        compute.worker.ts compute.client.ts   # only when needed
│   │   └── main.ts
│   ├── test/
│   │   ├── fixtures/       outcomes.json estep.json datasets.json estimators.json posterior_ref.json module1_ref.json
│   │   └── golden/         *.test.ts (load fixtures, compare)
│   └── vite.config.ts      # base: '/<repo>/' for GitHub Pages (import.meta.env.BASE_URL at runtime)
└── .github/workflows/      # test (python + web) + fixtures-up-to-date check + pages deploy
```

### Structure Rationale

- **`web/` inside the existing repo:** keeps the Python reference and the golden-fixture generator next to each other, so one commit can change both and CI can prove they still agree. The Python package stays stdlib-only; Node is needed only for `web/`.
- **`core/` free of DOM and framework:** testable in plain Vitest/Node, reusable later in the planned course (`formation_causalite`) and swappable between main thread and Worker.
- **`bn/` separate from `kuhn/`:** the generic factor library is the teaching object of Module 1; keeping it poker-free makes the trace vocabulary (multiply, sum-out, reduce) reusable and the library testable on textbook networks (K&F examples) independently of the game.
- **Fixtures committed, not generated in CI:** web CI needs no Python; a separate CI job regenerates them and fails on `git diff` (stale-fixture guard).

## Architectural Patterns

### Pattern 1: BN as single source of truth

**What:** `kuhnNetwork(p1, p2)` builds CPD factors for `C1`, `C2|C1`, `A1|C1`, `A2|C2,A1`, `A3|C1,A1,A2`. Everything else derives from it: the exact joint (`enumerate()` = product of factors, non-zero entries), ancestral sampling (`sampleHand()` walks the topological order drawing from CPD rows), VE, clique tree.
**When to use:** always; this is the only encoding of the rules.
**Trade-offs:** domains carry structural zeros (A2 has 4 values, only 2 valid per A1; A3 has `aucun` when no phi decision occurs). Tables are slightly larger (24 and 72 entries), and the UI needs a "hide zero rows" toggle. Worth it: Python anti-pattern removed and the table the learner sees is the table the engine multiplies.

**Example:**
```typescript
const vars = {
  C1: variable('C1', ['V','D','R']), C2: variable('C2', ['V','D','R']),
  A1: variable('A1', ['mise','check']),
  A2: variable('A2', ['suit','couche','check','mise']),
  A3: variable('A3', ['suit','couche','aucun']),
};
export function kuhnNetwork<T>(f: Field<T>, p1: P1Params<T>, p2: P2Strategy<T>): BayesNet<T> {
  return bayesNet(f, [
    cpd('P(C1)', [vars.C1], () => f.fromFraction(1, 3)),
    cpd('P(C2|C1)', [vars.C1, vars.C2], (c1, c2) => c1 === c2 ? f.zero : f.fromFraction(1, 2)),
    cpd('P(A1|C1)', [vars.C1, vars.A1], (c1, a1) => a1 === 'mise' ? p1.theta[c1] : f.sub(f.one, p1.theta[c1])),
    cpd('P(A2|C2,A1)', [vars.C2, vars.A1, vars.A2], /* mise: suit/couche by p2.call; check: mise/check by p2.bet; else 0 */),
    cpd('P(A3|C1,A1,A2)', [vars.C1, vars.A1, vars.A2, vars.A3], /* check+mise: suit w.p. phi_c1; else aucun */),
  ]);
}
```

### Pattern 2: Immutable factors + structured event trace + pure frame function

**What:** Inference engines return `{trace, result}`. `trace.steps` is a discriminated union of language-neutral events; every step stores the `live` factor ids after the step, so the state at step k is O(1), scrubbable and reversible. The UI computes `frame(trace, k)` (which factors are visible, which variables are highlighted, which table is open) and animates between frames with its own timing.
**When to use:** VE, clique tree, EM iterations, posterior updates (any animated computation).
**Trade-offs:** slightly more data than a callback (`on_iteration` in Python), but gives replay, scrubbing, back-stepping, testing and zero coupling. Factors are tiny (<= 72 entries), so memory is irrelevant.

**Example:**
```typescript
type VEStep =
  | { kind: 'init';        live: FactorId[] }                                  // CPDs as factors
  | { kind: 'reduce';      var: VarName; value: string; from: FactorId; to: FactorId; live: FactorId[] }
  | { kind: 'pick';        var: VarName; involved: FactorId[]; live: FactorId[] }
  | { kind: 'multiply';    inputs: FactorId[]; out: FactorId; cost: Cost; live: FactorId[] }
  | { kind: 'sumOut';      var: VarName; from: FactorId; out: FactorId; cost: Cost; live: FactorId[] }
  | { kind: 'normalize';   from: FactorId; out: FactorId; Z: string; live: FactorId[] }; // Z printed as n/d
interface Trace<S> { factors: ReadonlyMap<FactorId, Factor<any>>; steps: readonly S[]; }
```
Messages carry only ids, variable names and params; the UI turns them into FR/EN text. Clique-tree steps reuse `multiply`/`sumOut` and add `assign`, `send(i->j, separator)`, `belief(i)`, so one `FactorTable` component serves both modules.

### Pattern 3: Sufficient-statistics state for all learning

**What:** The posterior, EM and Gibbs depend on hands only through `SuffStats`: known-card counts `[yes,no]` per card for theta and phi (12 numbers) plus counts of 6 **hidden types**: {J2 folded to a bet, per C2} (3 types) and {J1 folded to J2's bet after check, per C2} (3 types). All hands of one hidden type have the same E-step posterior `q(c)`. Hence an EM iteration is O(1), and a Gibbs sweep is 6 binomial draws plus 12 beta draws, independent of the number of hands.
**When to use:** every estimator in `learn/`. Keep the per-hand `posteriorC1(hand, theta, phi)` (identical to Python) for display of the first few hands and as the test oracle for the aggregated form.
**Trade-offs:** a hand-by-hand "E-step table" view needs the raw hand list kept alongside the stats (UI keeps `Hand[]`; engines receive `SuffStats`). Test: aggregated EM equals per-hand EM to 1e-12 and equals Python.

**Example:**
```typescript
interface SuffStats {
  prior: { a: number; b: number };                        // Beta(a,b) on each of the 6 parameters
  bet:  Record<Card, [yes: number, no: number]>;          // revealed hands only
  call: Record<Card, [yes: number, no: number]>;
  hidden: Record<HiddenTypeKey, number>;                  // 6 counts, key = kind + c2
}
const update = (s: SuffStats, h: Hand): SuffStats => /* pure, O(1), returns new object */;
```

### Pattern 4: Posterior behind one interface, exact when affordable (the non-conjugacy answer)

**What:** With hidden cards the posterior is no longer a product of Betas, but it is an exact **finite mixture of products of Betas**: each hidden hand's likelihood is a sum over its two candidate cards, so expanding by hidden type gives one component per assignment vector `(k_t)` with `k_t in 0..n_t`; component weight = `prod_t C(n_t,k_t) * prod_params B(a', b')/B(a, b)`; component parameters = known-card Beta shifts plus assigned hidden counts. Number of components is `prod_t (n_t + 1)`. A grid is not viable (6 dimensions, coupled). Provide:

| Implementation | Used when | Gives | Caveat |
|----------------|-----------|-------|--------|
| `ExactMixturePosterior` | component count <= budget (measure; start at ~1e5) | exact means, exact marginal densities (mixture of Betas, plottable), exact cross-moments, **exact i.i.d. samples** (pick component by weight, draw Betas) | cost grows polynomially but fast in hidden count; can be reduced by aggregating components with identical Beta parameters (state is `(u_c, v_c)` per card: 4 free integers) |
| `GibbsPosterior` | above budget, and as an independent cross-check | approximate means/intervals via data-augmentation Gibbs on SuffStats, warm-started across hands | MCMC error and autocorrelation; UI must label it "approximate" and show sweeps / ESS |

```typescript
interface Posterior {
  readonly kind: 'exact-mixture' | 'gibbs';
  mean(): { theta: Record<Card, number>; phi: Record<Card, number> };
  /** E[ theta^i (1-theta)^j phi^k (1-phi)^l ] for one card: all the cross moments EV needs */
  moment(c: Card, m: { th: [number, number]; ph: [number, number] }): number;
  marginal(p: ParamId): Density1D;                       // exact pdf, or histogram/KDE for gibbs
  interval(p: ParamId, level: number): [number, number];
  sample(rng: Rng): { theta: Record<Card, number>; phi: Record<Card, number> };
  update(h: Hand): Posterior;                            // hypothetical or real, returns a new posterior
}
```
**Why `moment`:** the posterior-predictive EV of "bet after J1 check" involves `E[(1-theta_c) * phi_c]`, which is **not** `(1 - E theta_c) * E phi_c` once hands are hidden (mixture couples theta_c and phi_c across components). Measured on a 60-hand sample: E[(1-theta_R) phi_R] = 0.2974 vs product of means 0.3008. So the "greedy = best response to posterior mean" agent is a plug-in approximation, distinct from the Bayes posterior-predictive decision; the interface must expose both so the UI can say which one is shown.
**Trade-offs:** two implementations to test, but they test each other, and the exact one is the pedagogically honest picture ("the posterior is a mixture, here are its components and weights").

### Pattern 5: Common random numbers via `HandScript`

**What:** The world pre-draws, per hand index, a script `{c1, c2, u1, u3}` (cards plus two uniforms). J1's actions are deterministic given the script and the hidden true parameters: `a1 = u1 < theta[c1] ? mise : check`, `a3 = u3 < phi[c1] ? suit : couche`. J2's action is chosen by the human or an agent. Every agent and the human therefore face the same deals and the same J1 propensities at the same hand index.
**When to use:** Module 3 comparisons and Module 2 match (reuse the same scripts to compare policies: Nash vs estimated BR vs oracle).
**Trade-offs:** requires the world to be a pure function of `(seed, handIndex)`; agents' own randomness (epsilon, Thompson draws) uses forked streams `rng.fork('agent:thompson')`. Payoff: paired comparison with far lower variance, deterministic replay, seed in URL hash for shareable and reproducible sessions.
Report **expected** gain and pseudo-regret (exact EV of the chosen action under the true parameters minus exact EV of the oracle action) next to realised gain, so curves are not dominated by dealing noise.

### Pattern 6: Result types instead of sentinels

**What:** `normalize` returns `{impossible}` when P(evidence)=0 (e.g. theta_D = 0 and J1 "bets" with c2 chosen so only D could bet); estimators return `null` for "no data" (not `NaN`); best response from a `null` parameter is a typed `Undetermined`.
**Why:** Python uses three different missing-data conventions (nan, previous value, uniform fallback); the UI needs explicit states to show a meaningful message instead of a wrong number.

## Data Flow

### Module 1 (exact inference)

```
UI controls (theta, phi as rationals e.g. k/60, J2 strategy, evidence: c2, a1, [a2, a3])
   ↓ Scenario (plain serialisable value, mirrored in URL hash)
kuhnNetwork(RationalField, p1, p2)
   ├─ ve(network, evidence, query, order)        → Trace<VEStep>  + QueryResult
   ├─ cliqueTree.build(network) (cached) ─ calibrate(tree, evidence) → Trace<CTStep> + beliefs
   └─ enumerate(network)  (brute force joint)    → reference marginal
reconcile(...)  → { equalExact: boolean, results }          // the "both methods agree" panel
decision.evTable(posterior over C1, A3 | c2, a1) → EV per action  (J2 inside view)
decision.outsideView(joint belief over C1,C2 | a1,a2,a3) → P(J2 wins)   (read from the clique containing C1,C2)
   ↓ ViewModels (frame(trace,k) + result)  ↓ i18n labels
TracePlayer / GraphView / FactorTable
```
Everything here is exact rational arithmetic, recomputed from scratch on any input change (sub-millisecond: factors have at most 72 entries). Memoise on the scenario key only if profiling asks.

### Module 2 (offline estimation, then match)

```
Config (seed, N hands, true J1 preset, J2 data-collection strategy)
   ↓ world(seed) → HandScripts → hands: Hand[]  (J1 true params, J2 = NASH_P2 by default)
SuffStats(hands) ── naive ──────────────→ estimate (null where no data)
                └── em(trace: θ,φ,logLik per iteration) → estimate
estimate → decision.bestResponse → J2Policy (6 info sets)
J2Policy vs true J1:
   • exact: policyValue (Rational/Float field)         • simulated: same HandScripts, N' hands
   baselines: Nash J2 policy, oracle BR(true params)   → gains, bias of naive made visible
```

### Module 3 (online Bayesian learning)

```
Session(seed, prior Beta(a,b) per parameter)
   world draws hidden true (theta, phi) from the prior (stream 'truth'), scripts (stream 'deal')
loop per hand index t:
   script_t → J1's a1 revealed to J2 (human and each agent, in lockstep)
   decide: human (UI) | agent.decide(state, {c2, a1}, rng_agent)
   resolve with script (a3, showdown or fold) → Hand (c1 hidden iff someone folded)
   SuffStats.update → Posterior (exact mixture or gibbs) → agent.observe
   record: realised payoff, expected payoff (exact), pseudo-regret
UI: posterior marginals live, cumulative gain/regret curves, "reveal J1" at the end
```

### State management

```
 URL hash  <──────────────┐
   │ (module, seed, params, lang)        │
   ▼                                     │
 AppState (single store, plain object) ──┴── dispatch(event)
   │  derives (memoised pure functions of core)         ▲
   ▼                                                    │
 ViewModels → Components (render only)  ── user input ──┘
```
Keep one store per module (Scenario for M1, Config+results for M2, `SessionState` for M3 via the pure reducer). No cross-module state except language and seed. Persistence is URL only (no backend, no accounts).

### Key Data Flows

1. **Trace flow:** engine -> `Trace` -> `frame(trace,k)` -> view. One-way; the player owns time.
2. **Exactness flow:** rationals from `Rational` through factors to `format()` at the very edge; floats appear only in Modules 2 and 3 and are formatted with a stated precision.
3. **Language flow:** core emits ids and params; `ui` composes `t('trace.sumOut', {var, ...})`. Switching language re-renders without recomputing.
4. **Reference flow:** Python generates fixtures; Vitest reads them; nothing flows back at runtime.

## i18n layer

- **Single bundle, runtime switch.** Catalogs `fr.ts` (source of truth, matches the project language) and `en.ts` typed `satisfies Messages`, so a missing key is a compile error. `t(key, params)` with simple `{name}` interpolation; plurals as function-valued entries. Language persisted in URL (`?lang=`) and localStorage, default from `navigator.language`, `<html lang>` updated.
- **Domain ids never change** (V D R, mise check suit couche, per project constraint); display labels come from `labels.ts` maps: cards `V/D/R` -> "Valet/Dame/Roi" or "Jack/Queen/King" (letters J/Q/K in EN), actions -> bet/check/call/fold in EN. Math symbols (theta, phi, tau, psi) are shared.
- **Numbers:** fractions print `11/27` in both languages; decimals via `Intl.NumberFormat(lang)` (comma vs point); never pre-format in core.
- **Tests:** key parity FR/EN, placeholder parity per key, and a grep-style lint that `ui/` has no raw French/English string literals in JSX/templates.
- **Cost of retrofit is high** (every trace step needs text): introduce the catalogs and `t()` in the first phase with the skeleton, even if only the shell is translated.
- Plain Vite has no built-in i18n (web search); a typed in-house `t()` of ~40 lines is enough for two languages and avoids a runtime dependency. Revisit only if a library is chosen for UI reasons by STACK.md.

## Python reference relationship (golden fixtures)

**Principle:** TypeScript reproduces Python's *numbers*, not its random streams. Python's `random.Random` (Mersenne Twister, its own `betavariate`/`sample`) is not worth porting bit-for-bit. Instead, Python emits **inputs and expected outputs**; TS consumes the inputs.

| Fixture | Generated by (Python) | TS test | Tolerance |
|---------|-----------------------|---------|-----------|
| `outcomes.json`: for a set of (p1, p2) incl. Nash alpha in {0, 1/6, 1/3} and non-Nash rationals: every `(c1,c2,a1,a2,a3,p)` with `p` as `"n/d"`, plus `hidden_probability` | `outcomes()` | TS `enumerate(network)` and joint-factor product equal it | exact (Rational equality) |
| `module1_ref.json`: conditional tables `P(C1 | c2, a1)`, EV per J2 action, `P(J2 wins | a1,a2,a3)` computed by **brute-force enumeration from `outcomes()`** (new small Python helper) | new helper | VE, clique tree, TS enumeration all equal it | exact |
| `estep.json`: `posterior_c1` cases | `posterior_c1()` | TS per-hand and aggregated E-step | 1e-12 |
| `datasets.json`: hands lists from `simulate(n, p1, seed)` (n = 50, 500, 2000) serialised explicitly | `simulate()` | none (they are inputs) | n/a |
| `estimators.json`: `naive` and `em` (ML and MAP) results at iteration counts {1, 2, 5, 50, 200} and the first iterations of the trace, on those datasets | `naive()`, `em()` | TS `naive`, `em(tol=0, fixed iterations)` | 1e-12 relative |
| `posterior_ref.json`: **exact** posterior means/cross-moments/quantiles by mixture enumeration for small datasets (new test-only `exact_posterior.py`), plus a long-chain `gibbs()` run (e.g. 200k sweeps) as secondary reference | new + `gibbs()` | TS exact mixture equals it (1e-9); TS Gibbs within MC error (z-test, fixed seed); TS exact vs TS Gibbs agree | as stated |

Rules:
- Encode `Fraction` as `"n/d"` strings, floats as JSON numbers (Python `json` writes shortest round-trip `repr`; JS parses it exactly), cards/actions as the French ids.
- Fixtures contain `meta {python_version, git_commit, generator_version}`. CI job `fixtures-fresh` re-runs `python3 -m scripts.export_fixtures` and fails on `git diff --exit-code web/test/fixtures`.
- Golden tests pin **algorithm semantics** (fixed iteration count, fixed prior), not UI defaults. The TS `em` adds a convergence tolerance (Python has none, a known concern); the fixture test runs it with `tol = 0`.
- Do not put crashing cases in fixtures (Python Gibbs fails if burn-in >= iterations or prior is zero; alpha outside [0, 1/3] is accepted); TS validates inputs and returns typed errors.
- **Three independent routes to the same number** make Module 1 non-self-referential: Python enumeration (fixture) / TS enumeration / TS VE / TS clique tree. Property tests on random rational parameters assert pairwise exact equality.
- Additional TS-only invariants (no Python needed): simulated frequencies vs exact probabilities (chi-square, fixed seed); EM log-likelihood non-decreasing; sum of factor entries; hidden-type E-step identical across hands of a type.

**Why not Pyodide:** (1) Python has no VE / clique-tree / trace code, so the new code would be written either way; (2) a bare Pyodide runtime is reported at roughly 6.4 MB and 4-5 s initial load, ~10 s in some real deployments (LOW confidence, web only, no GitHub Pages measurement), which hurts a "click and play" page; (3) structured traces and 60 fps interaction cross a Python/JS proxy boundary awkwardly; (4) golden fixtures give the same "numbers match Python" guarantee at no runtime cost. If Pyodide were chosen anyway, the `core/` interfaces above stay valid as the adapter boundary.

## Clique tree: computed, with the expected result asserted

For `C1->C2, C1->A1, (C2,A1)->A2, (C1,A1,A2)->A3`, moralisation adds the edges C2-A1 (parents of A2) and C1-A2, A1-A2 (parents of A3). **Verified by script:** the moral graph is already chordal (no fill-in needed) and has exactly two maximal cliques, `{C1,C2,A1,A2}` and `{C1,A1,A2,A3}`, sharing the separator `{C1,A1,A2}`. Initial potentials (assignment of CPDs to cliques): `psi1 = P(C1) P(C2|C1) P(A1|C1) P(A2|C2,A1)`, `psi2 = P(A3|C1,A1,A2)`. Messages: `delta_1->2(C1,A1,A2) = sum_C2 psi1` and `delta_2->1(C1,A1,A2) = sum_A3 psi2` (identically 1 without evidence on A3, which is itself a teachable fact: A3 is barren). Two messages calibrate the tree.

Recommendation: **compute** the structure with the generic `bn/graph` functions at startup (cheap, ~60 lines) so VE and the tree share one graph module and the UI can show the construction steps (marry parents, check chordality, extract cliques, connect), then **assert in tests** that the result is exactly the two cliques above. Hard-code only layout coordinates in `ui/`. Do not generalise beyond small discrete networks (no loopy BP, out of scope).

Consequence for the roadmap: the tree has only 2 nodes and 1 separator, so message passing alone is a thin animation. Make it richer with (a) the construction steps, (b) the evidence-dependent factor reductions, (c) an optional **elimination-order chooser** in VE showing intermediate factor sizes (each intermediate factor scope = a clique of the induced graph, K&F ch. 10), which `inducedCliques(order)` gives almost for free.

## Decision layer for J2 (EV, best response)

- **Utility** `payoff(c1,c2,a1,a2,a3) -> J2 net gain`: J1 bets and J2 folds -1; bet-call showdown +/-2; check-check showdown +/-1; check, J2 bets, J1 folds +1; bet-call after check +/-2.
- **EV of J2's action given inside-view evidence (c2, a1):** `EV(a2) = sum_{c1,a3} P(c1,a3 | c2,a1,a2) * U`. Treat `a2` as evidence (a decision, so conditioning equals intervening and `P(A2=a2|c2,a1)` cancels). Reuse the same engine for `P(C1,A3 | evidence)`, then a small explicit `expectation` step (terms listed) so the learner sees "posterior x payoff". For Module 1 show: posterior over C1, then the EV table with the sum written out.
- **`P(C1 | c2, a1)` needs only C1, C2, A1:** A2 and A3 are unobserved leaves (barren). The trace should *show* their eliminated factors summing to 1 rather than special-casing them.
- **Outside view:** observe actions only; read `P(C1,C2 | a1,a2,a3)` from the calibrated clique `{C1,C2,A1,A2}`; fold outcomes are deterministic wins, showdowns need `P(C2 > C1 | actions)`. Do **not** add a `Winner` node to the BN (would enlarge cliques); compute it as a query function.
- **Best response:** `bestResponse<T>(field, theta, phi) -> {policy, evs, ties}` over 6 info sets, generic over `Field<T>` so exact ties are detected (at Nash J2 is indifferent in several info sets). Tie rule must be explicit (return the set of optimal actions; the policy picks by a documented rule or mixes). BR is discontinuous at indifference: small estimation error can flip actions (expected, worth showing in Module 2).
- `policyValue(policy, p1)` exact over `enumerate()`, used for the oracle/Nash/estimated comparison and for pseudo-regret.

## Agents interface (Module 3)

```typescript
interface AgentContext { c2: Card; a1: Action1; handIndex: number; handsRemaining: number }
interface Decision { action: Action2; info?: DecisionInfo }   // info = ids+numbers for the UI (EVs, sampled theta, VOI terms), no prose

interface Agent {
  readonly id: 'greedy' | 'epsGreedy' | 'thompson' | 'voi';
  init(prior: Prior, rng: Rng): AgentState;                              // immutable state
  decide(s: AgentState, ctx: AgentContext, rng: Rng): Decision;
  observe(s: AgentState, hand: Hand): AgentState;                        // updates SuffStats + posterior
}
```
- **greedy:** best response to the posterior mean (plug-in). **epsGreedy:** same, random action with prob. epsilon (own RNG stream). **Thompson:** `posterior.sample(rng)` then best response (exact i.i.d. draws under the mixture). **voi:** myopic knowledge-gradient: `Q(a) = EV(a) + horizon * (E_o[V*(posterior_o)] - V*(posterior))` where outcomes `o` follow what the action reveals: showdown reveals c1; folding hides it; phi is observed only when J1 faces a bet; J1's a1 is always observed. Needs `posterior.update(hypotheticalHand)` (hence immutable posteriors) and the predictive probability of each outcome. Define `V*` and the horizon explicitly in the phase.
- The human is just another "agent" whose `decide` is an async UI event; the online reducer treats them uniformly, with an optional "show EV hint" toggle (UI concern).
- Hidden-hand ignorability: J2's policy depends only on observed history, so the likelihood factors for J2's actions cancel and the posterior update is valid for adaptive agents (hiding depends only on observed actions: MAR).

## RNG and seeding

- One `Rng` interface in `core/num`; `fork(label)` derives independent streams by hashing `(seed, label)`. Streams used: `truth`, `deal`, `data`, `match`, `agent:<id>`, `mc:gibbs`, `mc:posterior`.
- UI chooses a seed (random at first load, editable, in URL hash). Same seed gives the same session, deals, and agent behaviour (given the same inputs), which also makes bug reports and shared links exact.
- Lint-ban `Math.random` in `core/`. Samplers (beta, gamma, binomial) get statistical unit tests; do not rely on JS engine RNG.

## Scaling Considerations

The scaling axis is data size and posterior complexity, not users (static site; zero server cost).

| Scale | Architecture adjustments |
|-------|--------------------------|
| M1: any scenario | Factors <= 72 entries; recompute everything per input change, no memoisation needed. |
| M2: N up to ~1e4-1e5 hands | SuffStats makes EM and Gibbs O(1) per iteration in N. Only simulating and rendering hand tables scales with N; show the first ~20 hands and aggregate counts. |
| M3: <= ~50 hidden hands | Exact mixture is cheap (measured: 25 hidden hands, 1500 components, enumerated in about 2 s of unoptimised Python including a 20k-sweep Gibbs check; TS is far faster). |
| M3: 100+ hidden hands | Component count `prod_t (n_t+1)` is up to ~(H/6+1)^6 (H=60 -> up to ~1.8M worst case): use aggregation by `(u,v)` or fall back to Gibbs, labelled approximate. |
| VOI agent | Needs several hypothetical posterior updates per decision: the first thing that may justify a Worker. Benchmark before adding one. |

### Scaling Priorities

1. **First bottleneck:** exact mixture size in Module 3 (and VOI's repeated updates). Mitigate with aggregation, a component budget, and the Gibbs fallback behind the same `Posterior` interface.
2. **Second bottleneck:** main-thread jank from MCMC or mixture work. Core is already pure and DOM-free, so moving it behind `ComputeService` with a module Worker (`new Worker(new URL('./compute.worker.ts', import.meta.url), {type: 'module'})`, bundled by Vite) is a local change. Messages must be structured-cloneable: send plain data (Rational as `{n,d}` strings or `bigint` fields), not class instances, since prototypes are lost across `postMessage`. Do not add the Worker before measuring.

## Anti-Patterns

### Anti-Pattern 1: Game rules encoded twice

**What people do:** one enumeration of the game tree for exact probabilities and a separate hand-written sampler (exactly what `outcomes()` / `simulate_hand()` do in Python).
**Why it's wrong:** they can drift; the exactness promise silently breaks.
**Do this instead:** derive both from the BN (product of CPDs / ancestral sampling), and add the simulated-vs-exact frequency test.

### Anti-Pattern 2: Engine produces prose, coordinates or timings

**What people do:** the inference code returns strings like "Multiplying factors..." or animation durations.
**Why it's wrong:** breaks bilingual support, couples engine to layout, makes traces untestable.
**Do this instead:** structured events (ids, kinds, params); layout and timing live in `ui/`.

### Anti-Pattern 3: Floats where ties matter, or sentinels for "undefined"

**What people do:** compute EV and best response in floats; return `NaN` / uniform fallback for impossible evidence or missing data.
**Why it's wrong:** at Nash the indifference is exact and meaningful; `NaN` propagates into a wrong "best response" without any message.
**Do this instead:** `Field<T>` generics with `Rational` for presets/Module 1, explicit result types, tolerance-based comparison only in float modules.

### Anti-Pattern 4: Per-hand loops and full-history resampling in the live loop

**What people do:** rerun Gibbs over all hands from scratch at each new hand (as Python does for a batch).
**Why it's wrong:** O(M x sweeps) per hand; also tempting to accumulate counts across sweeps (Python's docstring warns this fakes certainty).
**Do this instead:** SuffStats + 6 binomial draws per sweep, warm-started chain; counts rebuilt from the completed data each sweep, never accumulated.

### Anti-Pattern 5: Presenting an approximation as exact

**What people do:** show Gibbs means to 4 decimals next to exact values with no label; show a normal approximation of the posterior.
**Why it's wrong:** violates the core value ("a false or unlabeled-approximate animation is worse than none").
**Do this instead:** `posterior.kind` drives a visible badge; MC error shown; exact mixture preferred whenever affordable.

### Anti-Pattern 6: Independent comparison runs

**What people do:** each agent plays its own random deals.
**Why it's wrong:** regret curves are dominated by luck; the human looks better or worse by chance.
**Do this instead:** common random numbers through `HandScript` plus expected-gain and pseudo-regret from exact EVs.

### Anti-Pattern 7: Silently mutating shared factors / state

**What people do:** in-place `sumOut` and table updates to "save memory".
**Why it's wrong:** destroys the trace and back-stepping; heisenbugs in animations.
**Do this instead:** immutable factors (tiny), `live` sets in trace steps.

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| GitHub Pages | Actions workflow builds `web/` and deploys `web/dist` | Project site needs Vite `base: '/<REPO>/'`; read runtime base from `import.meta.env.BASE_URL` (literal form only); wrong base gives 404s on assets. Use hash-based state (no client router) to avoid 404 on deep links. |
| Python reference | Committed JSON fixtures, regenerated by `scripts/export_fixtures.py` | One-way, build-time only. |
| Browser APIs | `localStorage` (language only), `URLSearchParams`/hash, optional module Worker | Isolated in `ui/shell`, never in `core/`. |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| `ui` <-> `core` | Direct function calls returning immutable results; async only via `ComputeService` | UI never does arithmetic on probabilities, only formatting. |
| `core/infer` <-> `core/bn` | Factor ops | Generic over `Field<T>`. |
| `core/learn` <-> `core/kuhn` | `Hand`, `P1Params<T>`, `payoff` | `learn` uses floats; `decision` generic. |
| `core/agents` <-> `core/learn` | `Posterior`, `SuffStats`, `decision` | Agents hold immutable state; no shared mutable posterior across agents. |
| `i18n` <-> `ui` | `t()`, `labels` | One-way; core independent. |
| Python <-> `web` | Fixtures only | Fresh-check in CI. |

## Suggested Build Order (dependencies, for phase structure)

Dependency chain: `num` -> `bn` -> `kuhn` -> (`infer` ‖ `learn`) -> `agents` -> `session`; UI modules attach after the layer they display. i18n and deployment are cross-cutting and go first.

| # | Build unit | Depends on | Delivers / why here |
|---|------------|-----------|---------------------|
| 0 | **Walking skeleton**: `web/` with Vite + TS + Vitest, lint boundary rules, CI (Python tests, web tests, fixtures-fresh), Pages deploy, i18n catalogs + language switch, URL-hash state | none | A deployed, bilingual, empty shell; retrofit of i18n or `base` later is costly. |
| 1 | `num` (Rational, Field, Rng, samplers) + `bn` (Factor, ops, graph) + `kuhn` (types, `kuhnNetwork`, `enumerate`, `sampleHand`, payoff, presets) + `export_fixtures.py` for `outcomes.json` | 0 | Foundation. Golden test `11/27`, `17/108`, exact joint. Everything else depends on it. |
| 2 | `infer`: VE with trace, clique tree (build, calibrate), reconcile; module-1 fixtures (brute-force Python helper); `decision` EV and outside view | 1 | **Module 1 core.** Engines can be finished and tested before any animation. |
| 3 | Module 1 UI: GraphView, FactorTable, TracePlayer, i18n of trace steps, "both methods agree" panel | 2 | **Module 1 shippable.** Establishes the shared UI vocabulary reused by M2/M3. |
| 4 | `learn`: SuffStats, naive, EM (trace, tolerance), `bestResponse`, `policyValue`, offline match on `HandScript`s; estimator fixtures | 1 (and `decision` from 2) | **Module 2 core.** Can start in parallel with step 3 (disjoint code). |
| 5 | Module 2 UI (history generator, naive vs EM bias view, EM convergence, BR table, match vs Nash/oracle) | 4 | **Module 2 shippable.** |
| 6 | `learn/posterior`: Gibbs on SuffStats, exact mixture; Python `exact_posterior.py` oracle and `posterior_ref.json`; cross-validation exact vs Gibbs | 4 | Riskiest numerics; do it as its own unit with tests before agents depend on it. |
| 7 | `session`: world, `HandScript`, online reducer, human play with live posterior view | 6 | **Module 3 playable (human only).** |
| 8 | `agents`: greedy, epsGreedy, Thompson (in that order), then VOI; regret and comparison UI | 6, 7 | **Module 3 complete.** VOI last: most design risk and highest compute cost. |
| 9 | Polish: Worker if benchmarks demand, performance, accessibility, copy review FR/EN | all | Optional hardening. |

Suggested phase grouping (coarse granularity): **P1** steps 0-1; **P2** steps 2-3 (Module 1); **P3** steps 4-5 (Module 2); **P4** steps 6-8 (Module 3, possibly split P4a posterior + human play, P4b agents + comparison). Steps 3 and 4 may run in parallel if parallelisation is wanted.

**Research flags for phases:**
- P2 (Module 1 UI): needs UI/UX design work (how to animate "flow of probabilities" on a loopy graph, factor table interaction, a thin 2-clique message animation). Engine side: standard patterns (K&F ch. 9-10), no research needed.
- P4 posterior: needs a focused spike (exact mixture size and aggregation, budget, Gibbs mixing near boundaries such as phi_R = 1; credible interval semantics at the boundary: Python's reference CI for phi_R already excludes the true value 1).
- P4b VOI: needs a definition spike (myopic KG vs finite horizon, what `V*` averages over, cost of hypothetical updates).
- P1, P3: standard patterns; fixtures and EM semantics already exist in Python.

## Verification done for this document

Script run on the existing Python code (scratch only, not committed):
- Moral graph of the network has exactly 9 edges and two maximal cliques `{C1,C2,A1,A2}` and `{C1,A1,A2,A3}` (already chordal).
- Hidden hands fall into 6 types (observed 4 present on a 60-hand Nash sample: 25 hidden = 41.7%, consistent with 11/27).
- Exact mixture-of-Betas posterior (1500 components, Beta(1,1) priors) vs the project's `gibbs()` (20,000 sweeps): theta means V/D/R 0.1583/0.0519/0.5277 vs 0.1582/0.0521/0.5265; phi means 0.1068/0.3780/0.6368 vs 0.1062/0.3790/0.6374. Agreement to about 1e-3 (MC error), confirming both the mixture derivation and the Gibbs sampler.
- Cross moment `E[(1-theta_c) phi_c]` differs from the product of means (0.2974 vs 0.3008 for R), confirming that the plug-in and posterior-predictive agents genuinely differ.

## Sources

- Project files: `.planning/PROJECT.md`, `.planning/codebase/ARCHITECTURE.md`, `kuhn_bayes/model.py`, `kuhn_bayes/estimate.py`, `tests/test_kuhn.py` (HIGH)
- Koller & Friedman, *Probabilistic Graphical Models* (2009): ch. 9 (variable elimination), ch. 10 (clique trees, induced graph), ch. 17 (parameter estimation), ch. 19 (partially observed data); cited from the project's own references, not re-read here (MEDIUM)
- Pyodide size/startup figures: discussion threads surfaced by web search, e.g. https://discuss.python.org/t/most-optimized-pyodide-build/28108 and the Pyodide docs https://pyodide.readthedocs.io/en/stable/usage/downloading-and-deploying.html (LOW: no GitHub Pages measurement; re-measure if Pyodide is reconsidered)
- Vite static deploy and `base` for GitHub Pages: https://vite.dev/guide/static-deploy (MEDIUM)
- Vite module Worker pattern and `?worker`: https://web.dev/articles/module-workers and Vite docs mirrors surfaced by search (LOW-MEDIUM; not exercised in this repo)
- Own verification script results above (HIGH for the claims they cover)

---
*Architecture research for: interactive bilingual Bayesian-network simulator on Kuhn poker*
*Researched: 2026-12-06*
