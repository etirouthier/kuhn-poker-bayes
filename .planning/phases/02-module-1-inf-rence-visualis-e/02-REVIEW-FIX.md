---
phase: 02-module-1-inf-rence-visualis-e
fixed_at: 2026-12-11T00:00:00Z
review_path: .planning/phases/02-module-1-inf-rence-visualis-e/02-REVIEW.md
iteration: 1
findings_in_scope: 13
fixed: 13
skipped: 0
status: all_fixed
---

# Phase 2: Code Review Fix Report

**Fixed at:** 2026-12-11
**Source review:** `.planning/phases/02-module-1-inf-rence-visualis-e/02-REVIEW.md`
**Iteration:** 1

**Summary:**
- Findings in scope: 13 (A-WR-01, A-WR-02, B1-WR-01..04, B2 WR-01..06, plus B1-IN-01 added by the caller)
- Fixed: 13
- Skipped: 0

All fixes are committed on `main` in the main checkout (no worktree). B2 WR-01 and WR-02 share one commit because
they share the sampling helper and touch interleaved hunks of one spec; B2 WR-05 and WR-06 share one commit because
they are one README paragraph.

Verification ran in the main checkout, not in a worktree. Chromium cannot run in this environment, so the e2e
changes are validated by `e2e:list` and `svelte-check` only, and by reading the real markup. They are not executed.
They must run in CI (branch `ci/phase-02`) before they count as proven.

## Fixed Issues

### A-WR-01: The `j2_independent: true` fixture flag is backed by a check that cannot fail

**Files modified:** `scripts/export_fixtures.py`, `tests/test_fixtures.py`
**Commit:** ac4e2fd
**Applied fix:** New `_check_j2_independent`. Under each of two J2 strategies (Nash, uniform) it compares the posterior of
`evidence_masses`, which enumerates through J2's CPD, with the row totals of the joint law and with the frequency
posterior, and checks that the three routes agree on impossibility. It also keeps the comparison of the recomputed
levels and frequencies with the exported ones. The no-op comparison `f(x) == f(x)` is gone. Two new tests show it fails:
one patches `joint_levels` so a J2-dependent quantity leaks in, the other patches `evidence_masses` so the enumeration
sees J2. Both expect `SystemExit` and, for the first, that nothing is written. `python3 -m scripts.export_fixtures --check`
reports the fixtures up to date, so they are byte-identical (no real error was found).

### A-WR-02: `eliminationTrace` silently turns a malformed mass factor into an empty posterior

**Files modified:** `web/src/core/kuhn/elimination.ts`, `web/tests/elimination.test.ts`
**Commit:** 9b28d06
**Applied fix:** Throws `Error("eliminationTrace: les masses ne portent pas sur C1")` when the final factor is not over the
query alone, exactly like `cliqueTrace`, and reads the domain from that single variable. The test breaks `Factor.product`
so the final mass loses C1 and asserts the throw.

### B1-WR-01: Scope highlight stays stuck when the hovered factor chip is removed

**Files modified:** `web/src/ui/FactorShelf.svelte`, `web/src/ui/Inference.svelte`, `web/src/ui/anim/bubble.ts`, `web/tests/factor-bubble.test.ts`
**Commit:** 2ed2612
**Applied fix:** The shelf now reports the id of the hovered or focused chip (`onhover(id | null)`). `Inference` stores
`hoveredId` and derives the highlight with a new pure function `hoverScope(trace, step, hoveredId)`, which returns the
chip's scope only if the factor is alive at the current step. A consumed chip, or a trace change that keeps the id with
another scope, therefore clears or updates the halo. Mouse leave no longer clears a chip that still has keyboard focus,
and blur no longer clears a chip that is still hovered. Unit tests cover `hoverScope` on every step of the trace.
Not added: the e2e suggested by the review. After a removal, Chromium can re-target the pointer to a neighbouring chip
and fire `mouseenter` on it, which would make such a test flaky, and it cannot be run here. The derivation is covered by
unit tests instead.

### B1-WR-02: Speed pills in PlayerControls convey the selected state by colour alone

**Files modified:** `web/src/ui/PlayerControls.svelte`, `web/tests/inference-section.test.ts`
**Commit:** b37bf8e
**Applied fix:** The selected pill gets a check glyph (`aria-hidden` SVG) and `font-weight: var(--weight-semibold)`,
consistent with `OrderPicker` and `JointTable`. A test checks that exactly one speed pill, the checked one, carries the
tick. The tick was not added to the other pill families (the review mentions it as optional, and the guidance asked for
a weight or a glyph consistent with them).

### B1-WR-03: Factor chip accessible name drops the "created / used" role that is visible

**Files modified:** `web/src/ui/FactorShelf.svelte`, `web/tests/factor-shelf.test.ts`
**Commit:** e11f361
**Applied fix:** The `aria-label` now ends with the role word (`créé`, `utilisé`, `created`, `used`) when the step gives the
chip a role. The existing label test is updated, and a new test checks, at every step and in both languages, that the
label ends with the role if and only if the role is written on the chip.

### B1-WR-04: Hard-coded 11 px subscript size in CliqueFigure breaks the four-size rule and the 14 px floor

**Files modified:** `web/src/ui/CliqueFigure.svelte`, `web/tests/clique-figure.test.ts`, `web/e2e/mobile.spec.ts`
**Commit:** 9a6f238
**Applied fix:** `.sub` uses `var(--size-label)` (14 px). To keep the name legible without touching the done tick, the
message chip goes from 84 to 96 viewBox units and the name keeps the same offset from the chip's left edge (`m.x - width/2 + 28`).
The chips stay clear of the separator box (their x range is 14..110 and 250..346, the separator is 124..236) and of the
viewBox edges. By estimate the name now ends about 8 units before the tick; this is an estimate, not a measurement. A unit
test forbids any hard-coded `font-size` in the figure, and the mobile e2e now checks that each message name stays inside
its chip and does not overlap the done mark at step 6 (not run here).

### B1-IN-01: The 44 px hit-area fix is applied to one of four identical pill patterns

**Files modified:** `web/src/ui/OrderPicker.svelte`, `web/src/ui/JointTable.svelte`, `web/src/App.svelte`, `web/e2e/mobile.spec.ts`
**Commit:** fa9e39d
**Applied fix:** `.segment input { inset: -2px }` with the same comment as `PlayerControls`. The mobile touch-target check
now also covers `display-fraction|decimal`, `ve-order-topo|inverse|libre` and `jt-stage-none|a1|all` (not run here). The
review's suggestion to factor the pill into one shared component was not done: it is a refactor beyond the requested fix.

### B2-WR-01 and B2-WR-02: Reduced-motion e2e assertions that cannot fail

**Files modified:** `web/e2e/inference.spec.ts`
**Commit:** 9349580
**Applied fix:**
- WR-01. The reduced-motion test now samples on the ve figure at step 3, where `A2-A3` is in the `flow` state, and on the ct
  figure at step 1, where `ct-msg-1-2` is in the `flow` state. It also samples every animation frame during a full fast
  autoplay of both figures (new helper `sampleAnimationsDuringPlayback`), and requires that a flow state was seen and that
  the maximum number of running animations was 0. The old sample taken right after clicking Play at step 0 is gone.
- Full-motion twins prove each measure can fail: a ve arc at step 3 has more than 0 animations, and the same autoplay
  sampler in full motion sees both a flow state and more than 0 animations.
- WR-02. The ct lane check moved from the `done` lane at step 6 to `ct-msg-1-2` in the `flow` state at step 1, and a
  full-motion twin asserts that `animation-name` is not `none` for the same lane and step.
- Step numbers come from `player.svelte.ts` and the traces: ve steps are start, evidence, gather A2, sum A2 (3), gather A3,
  sum A3, combine, normalise (7); ct step 1 is the first send. `getAnimations` counts paused animations, so the flow
  arc and lane count in full motion even when not playing.
- Requires human verification in CI: the new e2e code could not be run here.

### B2-WR-03: "Constant factor" sentence is false for an all-zero table

**Files modified:** `web/src/ui/FactorBubble.svelte`, `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`, `web/tests/factor-bubble.test.ts`
**Commit:** a89634c
**Applied fix:** New key `fac.bubble.allzero` (fr: "Toutes les cases valent 0 : ce facteur annule tout le produit, donc
l'observation est impossible (Z = 0)."; en equivalent). The bubble shows it when the engine's `nonZero` is 0, and keeps the
constant sentence only for non-zero constants. The engine field `constant` is unchanged (a table of zeros is still
constant), so no fixture or trace changes. Tests use the impossible (R, bet) trace and check both languages and that the
neutral sentence does not appear.

### B2-WR-04: 19 new French strings use an ordinary space before `:`, `;`, `?`

**Files modified:** `web/src/i18n/fr.ts`, `web/tests/i18n.test.ts`, `web/tests/factor-bubble.test.ts`
**Commit:** 351843a
**Applied fix:** U+00A0 replaces the ordinary space in 27 lines of `fr.ts`: the phase-2 strings and also the older ones
(`ev.best`, `profile.alpha`, `cursor.*`...) because the new i18n test checks every `fr` value. Comment lines are
untouched. The test also checks the rule can fail and that the file does carry many U+00A0. The helper `visibleText` of
the factor-bubble test no longer folds U+00A0 into a plain space. The e2e specs only compare these strings through
Playwright matchers that normalise whitespace.

### B2-WR-05: README says the e2e tests copy no number

**Files modified:** `README.md`, `web/e2e/inference.spec.ts` (header comments)
**Commit:** 094aa04
**Applied fix:** Wording only. The README now says the e2e tests re-read the fixtures' fractions and write in the code the
table sizes (36, 48, 27, 72, 216), the J2 slider scale, a few Nash slider positions and the joint total 1, with the sizes
checked by `web/tests/order.test.ts` and `web/tests/concordance.test.ts`. The two spec header comments are aligned.

### B2-WR-06: README claims every displayed number agrees with the Python reference

**Files modified:** `README.md`
**Commit:** 094aa04
**Applied fix:** Wording only. The README now says the numbers of the exported situations (calculator profiles, three J2
strategies for the outside view) agree with the reference, and that other settings of the six J2 sliders are computed
exactly by the engine but not covered by the fixtures.

## Skipped Issues

None.

## Verification

All run in the main checkout `/workspaces/monorepo/projects/kuhn-poker-bayes` after the last fix:

| Command | Result |
|---|---|
| `python3 -m unittest` | 148 tests OK |
| `python3 -m scripts.export_fixtures --check` | fixtures a jour (byte-identical) |
| `npm --prefix web run check` | 0 errors, 0 warnings (337 files) |
| `npm --prefix web test` | 39 files, 1322 tests passed |
| `npm --prefix web run build` | built |
| `npm --prefix web run check:dist` | OK |
| `npm --prefix web run e2e:list` | 274 tests in 8 files (268 before: 3 new tests, each run in 2 projects) |

No npm package was added, upgraded or removed, and the Python reference stays stdlib-only. Playwright was not run (no
Chromium here): the new and changed e2e assertions (B1-WR-04, B1-IN-01, B2-WR-01, B2-WR-02) are unexecuted.

---

_Fixed: 2026-12-11_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
