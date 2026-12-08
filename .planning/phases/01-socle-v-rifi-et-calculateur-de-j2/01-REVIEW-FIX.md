---
phase: 01-socle-v-rifi-et-calculateur-de-j2
fixed_at: 2026-12-08T10:05:00Z
review_path: .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-REVIEW.md
iteration: 1
findings_in_scope: 6
fixed: 6
skipped: 0
status: all_fixed
---

# Phase 1: Code Review Fix Report

**Fixed at:** 2026-12-08
**Source review:** .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 6 (WR-01 to WR-06; there is no Critical finding)
- Fixed: 6
- Skipped: 0
- Out of scope: 1 (WR-07, a necessity finding, see below)

## Fixed Issues

### WR-01: Lockfile audit runs after `npm ci`, defeating its stated purpose

**Files modified:** `.github/workflows/ci.yml`
**Commit:** e147ba9
**Applied fix:** In the `web` job, `node scripts/audit-lockfile.mjs` now runs before the install, and the install is `npm ci --ignore-scripts`. Actions stay pinned by SHA. The only package of the lockfile with an install script is `fsevents` (optional, macOS). Checked in the isolated worktree with `npm --prefix web ci --ignore-scripts` (66 packages, 0 vulnerabilities) followed by `check` (0 errors), `test` (all green), `build` and `check:dist` (OK). The Playwright browser install is a separate `npx playwright install` step and is unaffected. The e2e run itself was not executed here (not part of the requested gates).

### WR-02: No `timeout-minutes` on any job

**Files modified:** `.github/workflows/ci.yml`
**Commit:** 3eaeab4
**Applied fix:** `timeout-minutes` added: `reference` 10, `web` 20, `deploy` 10.

### WR-03: `Rational.toNumber()` silently returns `NaN`/imprecise values for large operands

**Files modified:** `web/src/core/num/rational.ts`, `web/tests/rational.test.ts`
**Commit:** d2e104e
**Applied fix:** Ordinary values keep the exact previous path (`Number(n) / Number(d)`, identical results). When an operand is beyond the float range, the quotient is computed in BigInt (about 64 significant bits) and rescaled by a power of two, so a representable ratio such as `10^400 / (10^400 + 1)` is returned instead of `NaN`. A quotient that does not fit a finite float throws `RangeError`. Underflow rounds to 0, as Python's `float()` does. Four new tests cover ordinary values, out-of-range operands, no false throw near the limit, and the `RangeError` cases. No numeric engine value changes.

### WR-04: `posteriorC1` reports an illegal observation as "impossible under theta/phi"

**Files modified:** `kuhn_bayes/estimate.py`, `tests/test_kuhn.py`, `web/src/core/kuhn/estep.ts`, `web/tests/golden.estep.test.ts`
**Commit:** 981fe04
**Status:** fixed: requires human verification (new validation logic)
**Applied fix:** Python: new `check_legal(hand)` raises `ValueError` for an unknown card, an unknown or illegal `a1`/`a2`, an `a3` incoherent with the action path, or a revealed `c1` equal to `c2`; `posterior_c1` calls it first. TS: new `assertLegalHand` (same rules) throws `Error`, called first in `posteriorC1`. `None`/`null` stays reserved for "impossible under theta/phi". Tests: 9 illegal hands in Python, 8 in TS, plus the 5 legal paths in TS and a check that all simulated hands are legal in Python. Fixtures are unchanged (`--check` passes), so the TS engine and the Python reference still agree.

### WR-05: `GameTree` infers who folded from the sign of the gain instead of the engine's `folder`

**Files modified:** `web/src/ui/GameTree.svelte`
**Commit:** aa17cb5
**Status:** fixed: requires human verification (UI rule, no component test exists for the caption)
**Applied fix:** The leaf caption now follows `leaf.folder` (0 showdown, 2 "J2 se couche", 1 "J1 se couche"). `isPair` is kept only for the amount (`±`) rendering. The header comment was updated. Same output as before on the current five leaves; type check, unit tests and build pass. The Playwright e2e was not run.

### WR-06: Python `em` reports `converged=True` when the log-posterior decreases

**Files modified:** `kuhn_bayes/estimate.py`, `tests/test_kuhn.py`
**Commit:** a7b9549
**Status:** fixed: requires human verification (stop condition changed)
**Applied fix:** `converged` is now true only when `0 <= gain < tol`. A decrease larger than the new `LOGPOST_DECREASE_TOLERANCE` (1e-9, the exporter's value) raises `ArithmeticError("log-posterior decreased at iteration k: ...")`. A decrease within float noise is not convergence either: the iteration goes on. The docstring and the `converged` field comment were updated. Four new tests with a scripted log-likelihood: real drop raises, noise drop is not converged, small non-negative gain converges, zero gain converges. The fixtures use `tol = 0` and are unchanged.

## Out of Scope

### WR-07: Impossible-state guard in `Rational.of` (necessity)

**File:** `web/src/core/num/rational.ts:41`
**Reason:** WR-07 carries `**Category:** necessity`. With `fix_scope: critical_warning`, necessity findings are excluded (removing code is a scope decision for the human), even though the prefix is WR. No edit was applied. It can be applied with `fix_scope: all` or by hand: drop the `g === 0n ? 1n : g` guard, since `den !== 0` already guarantees `g >= 1`.

## Verification

Run in the main checkout after the fast-forward of `main` to the fix branch (the isolated worktree has no `node_modules`; its own `npm ci --ignore-scripts` run is described under WR-01):

| Gate | Result |
|---|---|
| `python3 -m unittest` | 73 tests, OK (67 before, 6 new) |
| `python3 -m scripts.export_fixtures --check` | fixtures a jour |
| `npm --prefix web run check` | 277 files, 0 errors, 0 warnings |
| `npm --prefix web test` | 15 files, 297 tests passed (291 before) |
| `npm --prefix web run build` | built |
| `npm --prefix web run check:dist` | OK dist sous /kuhn-poker-bayes/ |

No npm package was added, upgraded or removed. Nothing was pushed. `STATE.md` and `ROADMAP.md` were not touched.

---

_Fixed: 2026-12-08_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
