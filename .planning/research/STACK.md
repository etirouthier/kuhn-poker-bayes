# Technology Stack

**Project:** Kuhn poker bayésien : simulateur interactif (static, bilingual FR/EN, GitHub Pages)
**Researched:** 2026-12-06
**Scope:** web stack only. The existing Python library (`kuhn_bayes/`) is not re-researched; it becomes the reference oracle.

**How versions were verified:** all versions below were read from the npm registry / GitHub releases API / jsDelivr on 2026-12-06 (not from training data), including peer-dependency ranges. Documentation pages were fetched with WebFetch (the confidence seam rates that provider LOW; every version and size claim is therefore cross-checked against the registry or a direct HTTP measurement, noted per row). Context7 and the other research providers are disabled in `.planning/config.json`.

---

## Decision summary (the key question)

**Rewrite the engine in TypeScript. Keep the Python library as the test oracle and fixture generator (hybrid: TS at runtime, Python in CI). Do not ship Pyodide in v1.**

| | (A) TypeScript engine + Python golden fixtures | (B) Pyodide in the browser |
|---|---|---|
| First-visit download | Estimated 60-150 kB gzip total (app + engine + d3 modules); not measured yet | Measured: `pyodide.asm.wasm` 9.6 MB (3.4 MB brotli on jsDelivr), `python_stdlib.zip` 2.5 MB, `pyodide.asm.mjs` 1.25 MB, plus our code. About 7 MB over the wire before a single hand is dealt |
| Startup | Instant | Seconds (WASM compile + stdlib unzip), worse on phones; must be hidden behind a loader |
| Interactivity | Synchronous calls; a human plays hand by hand, posterior charts update per click | Must run in a Web Worker (a main-thread boot freezes the page); every call is async RPC; structured results (animation traces, tables) cross the JS/Python boundary via proxies/`toJs` |
| Reuse of existing code | Re-implement ~265 lines (`model.py` 118, `estimate.py` 147) | Reuse as-is |
| Share of the engine that is *new* | Same new work in both cases: variable elimination, clique-tree message passing, step traces, Beta posteriors, best response, Thompson, value of information, regret. The existing Python covers roughly the model, naive/EM/Gibbs only | Same new work, but written in Python, so every UI-facing feature pays the boundary cost |
| Exact rationals | `bigint`-based `Rational` class (about 80 lines, tested against `fractions.Fraction`) | `fractions.Fraction` for free |
| Seeded reproducibility vs Python | Exact for deterministic code; **not** bit-for-bit for RNG-driven code (see "Parity strategy") | Bit-for-bit (same Mersenne Twister), the one real advantage of B |
| Python version | n/a | Pyodide 314.0.8 ships CPython 3.14.2; the library targets 3.11. Works (stdlib only) but means CI tests 3.11 and the browser runs 3.14 |
| GitHub Pages | Trivial | Works (static files, CDN or self-hosted; COOP/COEP headers not needed for single-threaded use) |
| Durability | Plain ES modules, nothing to track except npm majors | Tied to Pyodide's yearly releases (version scheme follows CPython) and its WASM runtime |
| Testability | Vitest in Node, milliseconds | Needs a browser or Node+WASM harness, seconds per run |

**Why A wins:** the product's core value is "exact numbers, shown live". Exactness is a property of the *algorithm and arithmetic*, not of the language, and it can be enforced by tests rather than by runtime reuse. B buys reuse of 265 lines and costs a 7 MB boot, async plumbing for every UI interaction, and a worse mobile first impression, for a site meant to be shared as a link on LinkedIn.

**Where B is genuinely better:** bit-exact seeded reproducibility with the Python scripts. We replace that with a stronger, cheaper guarantee (golden fixtures built from recorded hands, see below).

**Hybrid kept open (not v1):** a lazily loaded "Check against the Python reference" button that loads Pyodide from jsDelivr only on click, runs the original `kuhn_bayes` files, and compares with the TS result. Strong credibility feature for a teaching site, zero cost to anyone who does not click. Defer to a late phase; it needs the Python files copied into `web/public/`. Confidence MEDIUM (feasible, unmeasured).

**Confidence in the decision: HIGH.**

---

## Recommended Stack

### Core Framework
| Technology | Version (registry, 2026-12-06) | Purpose | Why | Confidence |
|------------|---------|---------|-----|-----------|
| Svelte | 5.60.2 | UI components, reactivity | Runes (`$state`, `$derived`) give fine-grained updates, ideal for a posterior that changes every hand and a stepper whose state drives SVG. Compiler output has a tiny runtime. Templates are close to HTML/SVG, which matters because the graph and charts are hand-written SVG. Built-in `Tween` / `Spring` classes (since 5.8, `svelte/motion`) cover animation without a library. Reactive `.svelte.ts` classes let the engine state be observed without framework code leaking into the engine | HIGH (version), MEDIUM-HIGH (choice) |
| Vite | 8.4.1 | Dev server, bundler (Rolldown-based), worker bundling | De facto standard; `new Worker(new URL(...), {type:'module'})` is bundled natively; documented GitHub Pages recipe. Node `^20.19 \|\| >=22.12` | HIGH |
| @sveltejs/vite-plugin-svelte | 7.3.3 | Svelte integration | Peer range `vite ^8`, `svelte ^5.46.4`: matches the above exactly | HIGH |
| TypeScript | **~6.0.3 (pin; do not use 7.x yet)** | Typing for engine and UI | `latest` on npm is 7.0.2, but `svelte-check` 4.7.9 declares peer `typescript ^5 \|\| ^6`. Staying on 6.0.3 keeps `svelte-check` supported. Revisit when svelte-check lists 7. Vite 8 transpiles TS itself, so the compiler is for type-checking only | HIGH (peer evidence), MEDIUM (will TS 7 work in practice: untested) |
| Node.js (dev + CI) | 24 LTS (local v24.22.3) | Tooling | Vitest 5 requires `^22.12 \|\| ^24 \|\| >=26` | HIGH |

**No SvelteKit.** SvelteKit 3.5.0 needs Node >=22.17 and TS `^6 \|\| ^7.1`; its value (routing, SSR, prerender) is not needed for a three-module static page. Use plain Vite + Svelte, hash-based navigation (`#/inference`, `#/offline`, `#/online`), a 30-line router. Fewer moving parts, no adapter, no `base` path gymnastics. Revisit only if per-language prerendered URLs (`/fr/`, `/en/`) become a hard requirement for sharing/SEO. Confidence MEDIUM-HIGH.

### Engine (pure TypeScript, no DOM, no framework imports)
| Component | Choice | Purpose | Why | Confidence |
|-----------|--------|---------|-----|-----------|
| Exact rationals | **Hand-rolled `Rational` over `bigint`** (`src/engine/rational.ts`) | All exact quantities: CPDs, factor tables, messages, 11/27, EV | Needs only add/sub/mul/div/neg/compare/eq/parse/format, about 80 lines. Constructor accepts only `bigint`, integer `number`, or `"n/d"` strings and **throws on non-integer floats**. This is deliberate: see "What NOT to use" for fraction.js | HIGH |
| Numeric field abstraction | `interface Field<T>` with `RationalField` and `FloatField` | Write factor product/marginalisation, VE, clique-tree once, run it exact (Nash CPDs, display) or in float64 (learned CPDs, speed) | Mirrors the Python `Prob = float \| Fraction` polymorphism, which is what already makes the library both exact and fast | HIGH |
| PRNG | pure-rand 8.4.2 (xoroshiro128+) | Seeded sampling for hands, Gibbs, Thompson, agents | Zero dependency, seedable, state serialisable (replay, "same seed" sharing in URL), maintained by the fast-check author. A hand-rolled sfc32 (10 lines) is an acceptable fallback if the dependency is unwanted | MEDIUM-HIGH |
| Special functions | Hand-rolled `lgamma` (Lanczos), regularised incomplete beta (Lentz continued fraction), quantile by bisection/Newton, Beta sampler via Marsaglia-Tsang gamma (`src/engine/beta.ts`, about 100 lines) | Beta pdf/cdf/quantile for credible intervals, Thompson draws, Gibbs | Avoids `jstat` (last real release years ago, 1.9.6) and `@stdlib/*` (modular but heavy for 4 functions). Fully testable: for integer a, b the regularised incomplete beta is a finite binomial sum, so **exact reference values can be produced with `fractions.Fraction` in the stdlib-only Python fixture script** | HIGH (approach), MEDIUM (effort) |
| Worker RPC | Comlink 4.4.2 (optional) | Run Gibbs batches and multi-seed agent experiments off the main thread | 1 kB; or hand-roll `postMessage` (about 30 lines). Only add when a phase actually needs it; the engine has no DOM so it moves into a worker unchanged | MEDIUM |

### UI, graphs, animation
| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|-----------|
| Hand-rolled SVG in Svelte components | n/a | Bayesian-network graph, clique tree, probability flow, tables | Both graphs are tiny and fixed (BN: C1, C2, A1, A2, A3; clique tree: a handful of cliques). Hand-placed coordinates beat any layout engine for readability and give full control over pedagogy (highlighted factor, message arrows, edge thickness proportional to probability mass). No force layout, no dagre/ELK needed | HIGH |
| Step-trace architecture | pattern, not a library | Animation = pure function of a step index over an engine-produced trace | Engine returns `Step[]` (factor multiplied, variable summed out, message sent, with the Rational tables). UI renders `state(step)`, tweens between steps, offers prev/next/play/scrub. Deterministic, testable, scrubbable, and the trace itself is what gets compared with Python | HIGH |
| `svelte/motion` `Tween`/`Spring`, `svelte/transition`, CSS transitions, `<animateMotion>` or `getPointAtLength` for particles along edges | built in | "Probability flows" along edges | Zero extra dependency. `Tween` accepts custom `interpolate`, enough for flow widths and colour | HIGH |
| d3-scale | 4.0.3 | Linear/log scales | Math only; Svelte owns the DOM. Tree-shaken to a few kB | HIGH |
| d3-shape | 3.2.1 | `line`, `area`, curves for Beta densities and regret curves | idem | HIGH |
| d3-array | 3.2.5 | `ticks`, `extent`, `quantile`, `bin` for histograms of Gibbs draws | idem | HIGH |
| @types/d3-scale 4.0.9 (+ `@types/d3-shape`, `@types/d3-array`) | dev | Typings | d3 modules ship no types | HIGH |

Charts needed: Beta density per card (with prior vs posterior), posterior mean + credible band vs hands, cumulative gain and regret per agent (bands over seeds), EM convergence trace, naive-vs-EM-vs-truth bars, EV bars per action. Five small Svelte SVG components built on d3-scale/d3-shape cover everything, are fully bilingual (axis labels via i18n), and are accessible (titles, `aria-label`, table fallback). Confidence HIGH.

### i18n
| Choice | Purpose | Why | Confidence |
|--------|---------|-----|-----------|
| Hand-rolled typed dictionaries: `src/i18n/fr.ts` (source) and `en.ts` typed `satisfies Record<keyof typeof fr, string>` + a `t(key, params)` function over a Svelte `$state` locale | UI strings, FR/EN switch | Two languages, a few hundred strings: a 40-line module with compile-time key parity (a missing English key fails `svelte-check`) is enough. Locale from `?lang=` then `localStorage` then `navigator.language`; sets `<html lang>`. No runtime dependency | MEDIUM-HIGH |
| Built-in `Intl.NumberFormat` / `Intl.PluralRules` | Decimal separator (`0,5` vs `0.5`), percentages, plurals | **This matters for correctness**: probabilities must display consistently per locale. Rationals are formatted by our own code as `11/27` (language-neutral) with an optional decimal via `Intl` | HIGH |
| Domain vocabulary | Keep Python/domain tokens (V, D, R; mise, check, suit, couche) as *internal ids*; EN labels map them (J, Q, K; bet, check, call, fold) in the dictionary | Engine and fixtures never see a translated string | HIGH |

Alternative if the string count or translators grow: `@inlang/paraglide-js` 3.5.0 (compile-time, tree-shakable messages, Vite plugin). Not chosen: heavy dev-time dependency tree (`@inlang/sdk`, valibot, etc.) for two languages. `i18next` 27, `svelte-i18n` 4.0.1 and `typesafe-i18n` rejected for the same reason (runtime weight, or weaker Svelte 5 story). Confidence MEDIUM (Paraglide not tried).

Math display: start with a hand-written `<Frac n d />` component and plain Unicode (θ, φ, Σ, ∝). Add KaTeX 0.19.1 lazily only if multi-line formulas become necessary; it adds CSS and fonts. Confidence MEDIUM.

### Testing and quality
| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|-----------|
| Vitest | 5.1.2 | Unit tests of the engine in Node; golden-fixture tests | Shares Vite config, TS out of the box, fast. Peers `vite ^6.4 \|\| ^7 \|\| ^8`, Node `^22.12 \|\| ^24`. Most of the testing value is here because the engine is DOM-free | HIGH |
| fast-check | 4.11.0 | Property tests for `Rational` (field axioms, normalisation), factor algebra, VE order-independence, "VE equals clique-tree equals brute-force enumeration" | The invariants are exactly the claims the site makes | MEDIUM-HIGH |
| @playwright/test | 1.65.2 | End-to-end smoke tests against `vite preview` | Few tests: each module loads, stepper advances, language switch changes text and decimal separator, a displayed value equals the fixture (11/27), no console errors. Run in CI with `npx playwright install --with-deps chromium` | HIGH |
| svelte-check | 4.7.9 | Type + template + a11y check | Requires the TS pin above | HIGH |
| Prettier + prettier-plugin-svelte | 3.10.2 + 4.2.0 | Formatting | Mature Svelte support | MEDIUM-HIGH |
| `vitest-browser-svelte` 3.1.0 + `@vitest/browser-playwright` 5.1.2 | optional | Component tests in a real browser | Skip in v1; Playwright e2e plus engine unit tests cover the risk. Add only if UI components gain real logic | MEDIUM |

Python side (existing): keep `unittest`, add one stdlib-only script `scripts/export_fixtures.py` (see below). No new Python dependency.

### Infrastructure
| Technology | Version | Purpose | Why | Confidence |
|------------|---------|---------|-----|-----------|
| GitHub Pages via Actions | n/a | Hosting | Official Vite recipe: Settings, Pages, Source = GitHub Actions; permissions `contents: read`, `pages: write`, `id-token: write`; concurrency group `pages` | HIGH |
| actions/checkout | v7 (7.0.1) | | Latest per Vite docs and releases API | HIGH |
| actions/setup-node | v7 (7.2.0), `node-version: 24`, `cache: npm` | | idem | HIGH |
| actions/setup-python | v7 (7.1.0), `python-version: '3.11'` | Run the reference tests and regenerate fixtures | Python 3.11 is the documented target | HIGH |
| actions/configure-pages v6, upload-pages-artifact v5, deploy-pages v5 | | Deploy | Latest per Vite docs and releases API; pin by commit SHA as the Vite recipe does | HIGH |
| `vite.config.ts` `base: './'` + hash routing | | Works for `user.github.io/<repo>/` and any rename | Avoids hard-coding the repository name; workers and assets resolve relatively. If a relative base causes trouble with workers, fall back to `base: '/<repo>/'` from an env var | MEDIUM |

Pipeline (one workflow): job `reference` (Python 3.11: `python -m unittest`, `python scripts/export_fixtures.py`, `git diff --exit-code web/tests/fixtures` so stale fixtures fail the build) then job `web` (`npm ci`, `svelte-check`, `vitest run`, `vite build`, Playwright against `vite preview`) then job `deploy` on `main` only.

### Supporting libraries
| Library | Version | Purpose | When to use |
|---------|---------|---------|-------------|
| comlink | 4.4.2 | Worker RPC | When multi-seed agent experiments or long Gibbs runs block the UI |
| katex | 0.19.1 | Formula rendering | Only if hand-written `<Frac>` and Unicode are insufficient |
| pyodide | 314.0.8 (jsDelivr CDN, lazy) | Optional "verify against Python" button | Late phase, on explicit click only |
| motion | 15.0.1 | Timeline/spring animation | Not needed; consider only if choreographing many simultaneous particles proves clumsy with Svelte tweens |

---

## Parity strategy (how "concordant with the Python reference" is enforced)

This is the part to design carefully; it replaces runtime reuse.

1. **Single source of truth for fixtures:** `scripts/export_fixtures.py` (stdlib only) imports `kuhn_bayes` and writes JSON into `web/tests/fixtures/`. Fixtures are committed; CI regenerates and fails on diff.
2. **Encoding:** rationals as strings `"11/27"`; floats as JSON numbers (Python's `repr`-based `json` round-trips float64 exactly); cards/actions as the existing French ids.
3. **Four test tiers, by determinism:**
   - **Exact (string equality):** `outcomes()` for several alpha values (including 0, 1/6, 1/3), `hidden_probability()` (11/27), posterior over C1 given observations, EV of each J2 action, every VE factor/message table. TS computes in `Rational`; compare `toString()`.
   - **Deterministic float (tolerance 1e-12):** feed TS the **recorded hands** exported by Python (`simulate(n, p1, seed)` output as JSON). Then `naive()` and `em()` (every iteration of the trace) are deterministic and must match. This sidesteps RNG differences entirely.
   - **Stochastic (statistical bands, not equality):** Gibbs posterior mean/CI on the same recorded hands: TS means must fall within a few Monte-Carlo standard errors of Python's and of a long-run reference. Our own seeded runs get **snapshot regression tests** (detect accidental change, not correctness).
   - **Simulator vs exact consistency (TS-internal):** empirical frequencies of 200k simulated hands vs `outcomes()`. This also closes the known "game tree encoded twice" concern from `CONCERNS.md`; in TS, derive both from one tree definition.
4. **Do not port Python's Mersenne Twister to chase bit-for-bit equality.** `random.sample`, `betavariate`/`gammavariate` and seeding details make it a fragile, low-value port. Equality on recorded data plus statistical bands is a stronger and cheaper guarantee.
5. **Known float traps to encode in tests:** Python 3.12+ `sum()` uses compensated summation (differences about 1e-16 vs naive loops; hence 1e-12 tolerance); `float(Fraction)` is correctly rounded, so `Rational.toNumber()` must be correctly rounded too (exact for |n|,|d| < 2^53, which covers every CPD here); JSON `NaN` is not valid, so export the naive estimator's "no data" as `null`.

---

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| Engine runtime | TypeScript + Python oracle | Pyodide in the browser | 7 MB boot, async/worker plumbing for every interaction, new features (VE, clique tree, agents) would be new code anyway; keep as optional lazy "verify" button |
| Engine runtime | TypeScript | Python to WASM via other toolchains (e.g. compile to JS) | Adds a transpiler dependency for 265 lines; no gain over a hand port |
| UI framework | Svelte 5 (plain Vite) | React 19.3.1 | Heavier runtime and more ceremony (hooks, memoisation) for a live-updating SVG scene; its ecosystem advantage is irrelevant because charts/graphs are hand-rolled |
| UI framework | Svelte 5 | Vanilla JS + web components | State sync between stepper, tables, charts and i18n becomes the main source of bugs; Svelte removes it for about 10 kB |
| UI framework | Svelte 5 | Solid 2.0.5 / Preact 11.3.0 | Fine technically, smaller communities for teaching/maintenance; no decisive gain |
| Meta-framework | Plain Vite | SvelteKit 3.5.0 / Astro 7.4.14 | Routing/SSR/islands not needed; more churn surface. Astro would only help if the future course text lives in the same site (re-evaluate at the "formation" milestone) |
| Graph rendering | Hand-rolled SVG | Cytoscape 3.35.0 | Generic graph editor/layout with its own event model; overkill for 5 nodes and fights Svelte's DOM ownership; harder to animate custom flows |
| Graph rendering | Hand-rolled SVG | D3 force / selection (d3 7.9.2 whole) | Force layout gives unstable, non-pedagogical positions; d3-selection competes with Svelte for the DOM. Use only the pure-math d3 modules |
| Graph layout | Hand-placed coordinates | dagre (@dagrejs/dagre 3.1.4) / elkjs 0.12.2 | Automatic layout of 5-8 nodes loses the designed reading order; elkjs is large |
| Animation | Svelte Tween + step-trace | Motion 15.0.1 / GSAP 3.15.1 | Extra dependency (GSAP also has a restrictive licence history) for something a step index + tween already solves |
| Charts | d3-scale/shape in Svelte SVG | Observable Plot 0.6.19 | Excellent for exploration, but outputs imperative DOM, harder to make reactive per hand and to localise; acceptable fallback for quick histograms |
| Charts | d3-scale/shape in Svelte SVG | Chart.js 4.6.2, ECharts 6.1.0, uPlot 1.6.32 | Canvas/imperative APIs, large (ECharts), weak at labelled density bands and fully bilingual a11y; uPlot is for big time series, unnecessary here |
| Rationals | Hand-rolled BigInt `Rational` | fraction.js 5.3.4 | BigInt-based and zero-dep, but its constructor silently approximates JS doubles (Farey), parses decimals loosely, `valueOf()` returns a double. For an "exactness is the product" site those are traps. Acceptable only behind a strict wrapper, which is no less code than the hand-rolled class |
| Rationals | Hand-rolled | Decimal/BigNumber libs | Not rationals; 1/3 stays inexact |
| Beta/statistics | Hand-rolled `beta.ts` + exact-sum fixtures | jstat 1.9.6, simple-statistics 8.0.0, @stdlib | jstat is stale; simple-statistics has no Beta; stdlib is heavy for four functions and cannot be checked as simply |
| Seeded RNG | pure-rand 8.4.2 | seedrandom 3.0.5, alea, prando | Older, global-state-style APIs, less rigorous statistical pedigree |
| i18n | Typed dictionaries + Intl | @inlang/paraglide-js 3.5.0, i18next 27.2.11, svelte-i18n 4.0.1 | Heavier than two languages need; revisit if translators or >1000 strings |
| Lint/format | svelte-check + Prettier | Biome 2.6.10 | Biome's Svelte support is experimental (formatter opt-in, linter false positives on `.svelte`). ESLint 10 + eslint-plugin-svelte can be added later; not needed for v1 |
| Component tests | Playwright e2e + engine unit tests | Vitest browser mode + vitest-browser-svelte | Extra moving part; revisit if UI logic grows |
| Type checker | TypeScript 6.0.3 | TypeScript 7.0.2 (`latest`) | svelte-check peer excludes 7 today |

## Installation

```bash
# in web/  (Node 24 LTS; add .nvmrc with 24 and "engines" in package.json)
npm create vite@latest web -- --template svelte-ts   # then align versions below

# Runtime
npm install svelte@5.60.2 pure-rand@8.4.2 d3-scale@4.0.3 d3-shape@3.2.1 d3-array@3.2.5

# Dev
npm install -D vite@8.4.1 @sveltejs/vite-plugin-svelte@7.3.3 typescript@~6.0.3 svelte-check@4.7.9 \
  vitest@5.1.2 fast-check@4.11.0 @playwright/test@1.65.2 \
  @types/d3-scale @types/d3-shape @types/d3-array @types/node \
  prettier@3.10.2 prettier-plugin-svelte@4.2.0

# Optional, only when needed
npm install comlink@4.4.2          # worker RPC
npm install katex@0.19.1           # formulas

# Playwright browser (CI and local)
npx playwright install --with-deps chromium
```

Commit `package-lock.json`; CI uses `npm ci`. Python fixtures: `python3 scripts/export_fixtures.py` (stdlib only).

## Suggested layout

```
kuhn-poker-bayes/            (existing Python repo root)
  kuhn_bayes/  tests/  scripts/        existing; scripts/export_fixtures.py is new
  web/
    src/engine/    rational.ts field.ts model.ts factor.ts ve.ts cliquetree.ts
                   estimate.ts beta.ts rng.ts agents.ts   (pure TS, no DOM)
    src/ui/        graph/, charts/, modules/{inference,offline,online}/
    src/i18n/      fr.ts en.ts index.ts
    tests/fixtures/  *.json (generated, committed)
    tests/          *.test.ts (Vitest)   e2e/ (Playwright)
  .github/workflows/pages.yml
```

Keep `src/engine/` importable from a Worker and from Node tests without any browser global.

## Sources

- npm registry (`npm view`, 2026-12-06): versions and peer/engine ranges for vite 8.4.1, svelte 5.60.2, @sveltejs/vite-plugin-svelte 7.3.3, svelte-check 4.7.9 (peer `typescript ^5 || ^6`), typescript dist-tags (latest 7.0.2; 6.0.3), vitest 5.1.2, @vitest/browser-playwright 5.1.2, vitest-browser-svelte 3.1.0, @sveltejs/kit 3.5.0, @inlang/paraglide-js 3.5.0, fraction.js 5.3.4, pure-rand 8.4.2, d3-* modules, comlink 4.4.2, fast-check 4.11.0, playwright 1.65.2, katex 0.19.1. HIGH (primary registry data).
- https://vite.dev/guide/static-deploy.html: GitHub Pages workflow (permissions, concurrency, action majors checkout v7 / setup-node v7 / configure-pages v6 / upload-pages-artifact v5 / deploy-pages v5), Vite 8.4.1. HIGH-MEDIUM (official docs, fetched via WebFetch).
- https://pyodide.org/en/stable/usage/downloading-and-deploying.html: Pyodide 314.0.8, jsDelivr CDN, self-hosting on static hosts incl. GitHub Pages. File sizes measured directly from jsDelivr (data API and HTTP `content-length`); `pyodide-lock.json` reports Python 3.14.2. HIGH (measured).
- https://svelte.dev/docs/svelte/svelte-motion: `Tween`/`Spring` classes since 5.8.0; `tweened`/`spring` stores deprecated. MEDIUM-HIGH.
- https://biomejs.dev/internals/language-support/: Svelte support experimental. MEDIUM.
- https://github.com/rawify/Fraction.js README (via WebFetch): BigInt representation; double-to-fraction approximation caveats; `valueOf()` returns double. MEDIUM (v5-specific behaviour of the float constructor not re-verified in source; check before ever adopting).
- GitHub releases API (2026-12-06): actions/setup-python v7.1.0, checkout v7.0.1, setup-node v7.2.0, configure-pages v6.0.0, upload-pages-artifact v5.0.0, deploy-pages v5.0.1. HIGH.
- Not verified (flagged): bundle-size estimate of the TS app (no prototype built); `base: './'` behaviour with module workers on Pages; TS 7 behaviour with Svelte tooling; Paraglide ergonomics.
