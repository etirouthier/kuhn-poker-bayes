---
phase: 01-socle-v-rifi-et-calculateur-de-j2
reviewed: 2026-12-08T00:00:00Z
depth: standard
files_reviewed: 75
files_reviewed_list:
  - .github/workflows/ci.yml
  - README.md
  - kuhn_bayes/decision.py
  - kuhn_bayes/estimate.py
  - kuhn_bayes/model.py
  - pyproject.toml
  - scripts/compare_estimators.py
  - scripts/exact_probabilities.py
  - scripts/export_fixtures.py
  - scripts/gibbs_posterior.py
  - tests/test_decision.py
  - tests/test_fixtures.py
  - tests/test_kuhn.py
  - web/.gitignore
  - web/e2e/calculator.spec.ts
  - web/e2e/hand.spec.ts
  - web/e2e/i18n.spec.ts
  - web/e2e/mobile.spec.ts
  - web/e2e/profiles.spec.ts
  - web/e2e/rules.spec.ts
  - web/e2e/smoke.spec.ts
  - web/index.html
  - web/package.json
  - web/playwright.config.ts
  - web/public/favicon.svg
  - web/scripts/audit-lockfile.mjs
  - web/scripts/check-dist.mjs
  - web/src/App.svelte
  - web/src/core/bn/factor.ts
  - web/src/core/kuhn/calculator.ts
  - web/src/core/kuhn/estep.ts
  - web/src/core/kuhn/network.ts
  - web/src/core/kuhn/payoff.ts
  - web/src/core/kuhn/presets.ts
  - web/src/core/kuhn/sample.ts
  - web/src/core/kuhn/tree.ts
  - web/src/core/num/field.ts
  - web/src/core/num/rational.ts
  - web/src/core/rng.ts
  - web/src/i18n/en.ts
  - web/src/i18n/fr.ts
  - web/src/main.ts
  - web/src/state/locale.svelte.ts
  - web/src/state/scenario.svelte.ts
  - web/src/styles/tokens.css
  - web/src/ui/BayesTable.svelte
  - web/src/ui/Calculator.svelte
  - web/src/ui/EvTable.svelte
  - web/src/ui/Frac.svelte
  - web/src/ui/GameTree.svelte
  - web/src/ui/NetworkFigure.svelte
  - web/src/ui/PlayableHand.svelte
  - web/src/ui/PokerTable.svelte
  - web/src/ui/ProfilePicker.svelte
  - web/src/ui/Rules.svelte
  - web/src/ui/format.ts
  - web/svelte.config.js
  - web/tests/fixtures.schema.test.ts
  - web/tests/format.test.ts
  - web/tests/frac.test.ts
  - web/tests/golden.calculator.test.ts
  - web/tests/golden.estep.test.ts
  - web/tests/golden.outcomes.test.ts
  - web/tests/golden.payoffs.test.ts
  - web/tests/i18n.test.ts
  - web/tests/network.test.ts
  - web/tests/presets.test.ts
  - web/tests/purity.test.ts
  - web/tests/rational.test.ts
  - web/tests/sample.test.ts
  - web/tests/store.test.ts
  - web/tests/tree.test.ts
  - web/tsconfig.app.json
  - web/tsconfig.json
  - web/tsconfig.node.json
  - web/vite.config.ts
findings:
  critical: 0
  warning: 7
  info: 9
  total: 16
  necessity: 1
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-12-08
**Depth:** standard
**Files Reviewed:** 75
**Status:** issues_found

## Summary

Scope: the Python reference (`kuhn_bayes/`, `scripts/`, `tests/`), the pure TypeScript core (`web/src/core/**`), the Svelte UI and stores, the web tests (vitest golden tests and Playwright e2e), the build/audit scripts and the CI workflow. No structural-findings (fallow) block and no external reviewer evidence were provided. Necessity rubric (`.claude/gsd-core/references/necessity-review.md`) was read.

Baseline run before reviewing: `python3 -m unittest` (67 tests), `python3 -m scripts.export_fixtures --check`, `npm --prefix web test` (291 tests) and `npm --prefix web run check` all pass.

Exactness, the project's first criterion, holds up. I traced the engine against the Python reference line by line and found no numeric divergence:

- `payoffs()` (TS) and `payoff()` (Python) give the same stakes, pot and net gain on all 5 leaves.
- `bayesTable` and `bayes_table` give the same prior (1/2 on the two cards other than C2), likelihood, product, posterior and total, and report an impossible observation (total 0) without a fallback.
- `actionValues` and `action_values` give the same branches (zero-probability branches skipped), terms and EV.
- `Rational` normalisation is correct: gcd, positive denominator, `0 -> 0/1`, zero denominator rejected, exact cross-multiplication comparison, `toDecimal` in pure BigInt rounding half away from zero with no `-0`.
- The mulberry32 implementation is equivalent to the reference algorithm.
- Every engine number in the UI goes through `Frac` (grep for `toFixed`, `toNumber`, `Math.round` in `ui/` finds nothing), and FR/EN parity is enforced by `satisfies Record<MessageKey, string>` plus a parameter-parity test.
- The core is pure (no browser globals, no `Date.now`, no global random).

The defects below are therefore mostly CI/supply-chain hardening, silent-failure edges in the numeric/validation layer, and maintainability. No critical issue. Per the brief these are reported, not blocking.

## Warnings

### WR-01: Lockfile audit runs after `npm ci`, defeating its stated purpose

**File:** `.github/workflows/ci.yml:38-39` (and `web/scripts/audit-lockfile.mjs:1`)
**Issue:** `audit-lockfile.mjs` states it is "run before any install and again in CI before the build" and is dependency-free pure Node. In CI, however, `npm ci` (line 38) executes first and the audit second (line 39). `npm ci` runs lifecycle scripts of every package in the lockfile, so a malicious or off-registry package would already have executed arbitrary code on the runner before the audit can reject it. The audit's job (approved direct deps, exact versions, official registry only) is a pre-install gate, and in this order it only reports after the damage window.
**Fix:** Run the audit before installing, and disable scripts for the install since the lockfile lists which packages have install scripts and the audit prints them for review:
```yaml
      - run: node scripts/audit-lockfile.mjs
      - run: npm ci --ignore-scripts
```
If a legitimate package needs its postinstall (check the `hasInstallScript` list the audit prints), run it explicitly for that package.

### WR-02: No `timeout-minutes` on any job

**File:** `.github/workflows/ci.yml:15, 26, 54`
**Issue:** The three jobs (`reference`, `web`, `deploy`) have no `timeout-minutes`. The `web` job runs `vite preview` plus Playwright in two projects (desktop, mobile), and `check-dist.mjs` spawns a server; a hung browser or a server that never exits keeps the runner for the 6 hour default, blocking the `pages` concurrency group's deploy queue and burning minutes.
**Fix:** Add per-job limits, for example:
```yaml
  reference:
    timeout-minutes: 10
  web:
    timeout-minutes: 20
  deploy:
    timeout-minutes: 10
```

### WR-03: `Rational.toNumber()` silently returns `NaN`/imprecise values for large operands

**File:** `web/src/core/num/rational.ts:92-94`
**Issue:** `toNumber()` is `Number(this.n) / Number(this.d)`. When `n` or `d` exceeds about 1.8e308, `Number(...)` is `Infinity`, and `Infinity / Infinity` is `NaN` (verified: `Number(10n**400n) / Number(10n**400n + 1n)` is `NaN`). Even below that, once both operands exceed 2^53 the result takes two roundings instead of one. `toNumber()` feeds `FloatField.fromRational` (`field.ts:37`) and the sampler tables (`sample.ts:33`), so a NaN would propagate into probabilities with no error. This contradicts the project rule that an impossible/degenerate value must never become a silent NaN. Current engine values (denominators dividing 12^k) are far from the limit, so this is latent, but `Rational` is a general exact type whose whole point is to be safe at any size.
**Fix:** Fail loudly or scale exactly:
```ts
toNumber(): number {
  const x = Number(this.n) / Number(this.d)
  if (!Number.isFinite(x)) throw new RangeError(`Rational.toNumber: ${this.toString()} hors de la plage des flottants`)
  return x
}
```
For full precision on big operands, shift both by the same power of two in BigInt before converting.

### WR-04: `posteriorC1` reports an illegal observation as "impossible under theta/phi"

**File:** `web/src/core/kuhn/estep.ts:29-50` (same behaviour in `kuhn_bayes/estimate.py:41-52`)
**Issue:** The function reduces the joint on `hand.a1`, `hand.a2` and `a3FromNullable(hand.a3)`. Only domain membership is checked by `Factor.reduce`. A structurally illegal hand such as `a1='mise', a2='check'`, or `a1='check', a2='check', a3='suit'`, is in the variable domains but has zero probability in the A2/A3 factors regardless of theta and phi. The result is `null`, the exact value the contract reserves for "this observation is impossible under (theta, phi)" (D-05). A caller (the later EM/Gibbs UI) cannot distinguish "bad data" from "J1's parameters rule this out", and the UI could tell the learner their parameters are impossible when the real problem is malformed input.
**Fix:** Validate legality up front and throw (programming error) before computing:
```ts
if (!(legalA2(hand.a1 as 'mise' | 'check') as readonly string[]).includes(hand.a2)) {
  throw new Error(`posteriorC1: A2 ${hand.a2} illegal after ${hand.a1}`)
}
const expectNull = legalA3(hand.a1 as 'mise' | 'check', hand.a2 as A2).length === 0
if (expectNull !== (hand.a3 === null)) throw new Error('posteriorC1: A3 incoherent with the action path')
```
Add the same guard to `estimate.posterior_c1`, and golden cases for it.

### WR-05: `GameTree` infers who folded from the sign of the gain instead of the engine's `folder`

**File:** `web/src/ui/GameTree.svelte:114-121` (header comment lines 4-6)
**Issue:** The header says the folding player "viennent de leafSummaries()", and `LeafSummary` carries `folder: 0|1|2` computed by `folder()`. The caption does not use it: it tests `isPair(leaf.gains) || leaf.gains.length > 1` for showdown and `leaf.gains[0]! < 0` for "J2 folds". `leaf.folder` is never read in the component. This is a second, hand-written rule that happens to agree with the engine today (a J2 fold leaf has gain -1). It would silently mislabel a leaf if the payoff structure changed (a different ante or raise size, a leaf where J1 folds with a negative J2 gain), which is the class of error the project treats as worse than no figure.
**Fix:** Drive the caption from the engine field:
```svelte
{#if leaf.folder === 0}{t('tree.showdown')}
{:else if leaf.folder === 2}{t('tree.fold.j2')}
{:else}{t('tree.fold.j1')}{/if}
```
and keep the `isPair` test only for the amount (`±`) rendering.

### WR-06: Python `em` reports `converged=True` when the log-posterior decreases

**File:** `kuhn_bayes/estimate.py:197-199`
**Issue:** The stop test is `trace[-1].log_posterior - trace[-2].log_posterior < tol` with `tol > 0`. A negative step (an actual decrease, which EM must never produce and the exporter treats as a bug at `export_fixtures.py:311`) satisfies `< tol`, so the loop breaks and returns `converged=True`. A numerical or implementation regression would be reported as success. Only `tol = 0` (the exporter's setting) avoids this, so the monotonicity invariant is enforced only where the fixtures are generated, not in the library users call.
**Fix:** Distinguish a decrease from a small gain:
```python
gain = trace[-1].log_posterior - trace[-2].log_posterior
if gain < -1e-9:
    raise ArithmeticError(f"log-posterior decreased at iteration {k}: {gain}")
if tol > 0 and gain < tol:
    converged = True
    break
```
Use a tolerance consistent with `LOGPOST_TOLERANCE`.

### WR-07: Impossible-state guard in `Rational.of` (necessity)

**File:** `web/src/core/num/rational.ts:41`
**Category:** necessity
**Issue:** `(g === 0n ? 1n : g)` guards against `gcd(num, den) === 0n`. That cannot occur: `gcd` returns 0 only when both arguments are 0, and line 38 has already thrown for `den === 0n`, so `den !== 0` and `gcd >= 1` (for `num = 0` it returns `|den|`). The expression also runs twice per construction, in the hot path of every exact operation. Evidence of impossibility: `rational.ts:38` (throw on zero denominator) plus `gcd` at `rational.ts:6-13`.
**Fix:** Drop the guard and record the invariant in a comment:
```ts
// den != 0 here, so g >= 1.
return new Rational((sign * num) / g, (sign * den) / g)
```

## Info

### IN-01: Deploy has no post-deploy verification, although a checker exists

**File:** `.github/workflows/ci.yml:54-69`, `web/scripts/check-dist.mjs:137-153`
**Issue:** `check-dist.mjs --url <base>` was written to run the same resource checks against a published site, but nothing in the workflow calls it after `deploy-pages`. A deploy that succeeds but serves a broken base path (the failure mode `check:dist` exists for) goes unnoticed; there is also no rollback step.
**Fix:** After deploy, add a step in the `deploy` job: `node web/scripts/check-dist.mjs --url ${{ steps.deployment.outputs.page_url }}` (it needs `actions/checkout` and `actions/setup-node`, or inline the fetch). Optionally upload the Playwright report as an artifact on failure.

### IN-02: `bestResponse.margin` is "max - min" in TS, "best - best of the others" in Python

**File:** `web/src/core/kuhn/calculator.ts:101-111` vs `kuhn_bayes/decision.py:316-322`
**Issue:** Python computes `best - max(others)` (gap to the runner-up, 0 on a tie); TS computes `max - min`. With the current two legal actions the two are identical and the golden test confirms it, but the definitions diverge as soon as a node has three actions, which silently breaks the "agreement with the Python reference" guarantee.
**Fix:** Mirror Python (`best - max(non-maximising evs)`, or 0 when none), or document that the two are equivalent only for exactly two actions and assert `values.length === 2`.

### IN-03: `A1` is defined twice and the types invert the layering; `Factor.sumOut` is only used by tests

**File:** `web/src/core/kuhn/network.ts:18`, `web/src/core/kuhn/calculator.ts:19`, `web/src/core/kuhn/payoff.ts:10`, `web/src/core/kuhn/tree.ts:8`, `web/src/core/bn/factor.ts:70-79`
**Issue:** `network.ts` has a private `type A1` derived from `A1_DOMAIN`; `calculator.ts` exports a separate literal `A1 = 'mise' | 'check'`; `payoff.ts` and `tree.ts` (lower layers) import the type from `calculator.ts` (a higher layer). The two definitions are only structurally equal by convention. `Factor.sumOut` has no production caller (only `network.test.ts:44`).
**Fix:** Export `A1` once from `network.ts` (next to `A1_DOMAIN`), import it everywhere, and keep `sumOut` only if the second-route test is deemed worth the API surface.

### IN-04: Spoken-value logic duplicated; negative values that round to zero lose their sign visually but not audibly

**File:** `web/src/ui/ProfilePicker.svelte:30-39`, `web/src/ui/Frac.svelte:71-86`, `web/src/ui/format.ts:46-49`
**Issue:** `ProfilePicker.valueText` re-implements the fraction/decimal spoken text of `Frac` (a second place to keep in sync with `frac.*` keys). Separately, for a negative value that rounds to 0 at 4 digits (for example -1/100000), `toDecimal` returns `"0"` with no minus, so the screen shows "≈ 0" while the screen-reader label says "minus approximately 0". The "≈" marker keeps it honest, but sighted and spoken output disagree. Not reachable with the current 1/12-grid values.
**Fix:** Extract one `spokenValue(value, display, lang, signed)` helper in `format.ts` used by both components; decide one sign convention for sub-resolution negatives.

### IN-05: `check-dist.mjs` edge cases

**File:** `web/scripts/check-dist.mjs:160, 119-124, 145`
**Issue:** (a) `listFiles(DIST).filter((f) => f.includes('fixtures'))` tests the full absolute path, so a checkout under any directory named like `.../fixtures/...` fails the build spuriously; it should test the path relative to `DIST`. (b) Only `index.html` references are checked; JS/CSS chunks it imports are fetched by the browser but never verified. (c) `fetch(baseUrl)` in `--url` mode has no timeout and can hang the job (see WR-02).
**Fix:** Use `relative(DIST, f)`; add `signal: AbortSignal.timeout(15000)` to `fetch`; optionally crawl the asset URLs found in `index.html`'s referenced JS/CSS.

### IN-06: `audit-lockfile.mjs` gaps

**File:** `web/scripts/audit-lockfile.mjs:50-55`
**Issue:** The registry check only runs for entries where `typeof entry.resolved === 'string'`; entries with no `resolved` (links, workspaces, file deps) bypass it, and `integrity` hashes are never required. Install-script packages are only printed, not compared to an allow-list.
**Fix:** Fail on any non-root entry lacking `resolved` or `integrity` (except explicit `link`), and keep an `ALLOWED_INSTALL_SCRIPTS` list so a new install-script package turns the job red instead of just appearing in the log.

### IN-07: Python reference accepts invalid inputs silently or with a traceback

**File:** `kuhn_bayes/decision.py:271-282`, `scripts/exact_probabilities.py:14`
**Issue:** `bayes_table(p1, c2, a1)` treats any `a1` other than `"mise"` as "check" (`1 - bet`) and any `c2` as valid; `action_values` raises `KeyError` only afterwards. `--alpha 1/0` makes `Fraction` raise `ZeroDivisionError`, which `argparse` does not convert (it only handles `ValueError`, `TypeError`, `ArgumentTypeError`), so the script prints a traceback instead of a clean usage error.
**Fix:** Validate `a1 in ("mise", "check")` and `c2 in CARDS` at the top of `bayes_table`; wrap the `Fraction` argument in a small `type=` function that converts `ZeroDivisionError` into `argparse.ArgumentTypeError`.

### IN-08: Byte-exact fixture check is fragile outside Python 3.11 / LF checkouts

**File:** `scripts/export_fixtures.py:381-395`, `tests/test_fixtures.py:80-81`, `README.md` ("Fixtures pour le simulateur web")
**Issue:** `check()` compares bytes. Float fixtures depend on the Python/libm version (documented), but `test_committed_fixtures_are_up_to_date` runs inside plain `python3 -m unittest` with no version guard, so any contributor on another Python gets a failing unit test whose message ("perimee") points at the wrong cause. There is also no `.gitattributes` forcing LF for `web/tests/fixtures/*.json`, so a Windows `core.autocrlf` checkout makes every fixture "stale".
**Fix:** `@unittest.skipUnless(sys.version_info[:2] == (3, 11), ...)` on that test (CI still enforces it via `--check`), and add `web/tests/fixtures/*.json text eol=lf` to `.gitattributes`.

### IN-09: Documentation drift and small formatting slip

**File:** `.claude/CLAUDE.md` (Numeric Conventions), `web/src/ui/Calculator.svelte:142`
**Issue:** The project `CLAUDE.md` still states `naive` uses `float("nan")` as the "no data" sentinel and that the library raises nothing; the code (and README) now use `None` and raise `ValueError`. Contributors following it would reintroduce NaN, which the Phase 1 design explicitly forbids. `Calculator.svelte` has a mis-indented import (`    import { t } ...`) that a formatter would flag.
**Fix:** Update the conventions section to `None` and the `ValueError` contract; fix the indentation.

---

_Reviewed: 2026-12-08_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
