---
phase: 02-module-1-inf-rence-visualis-e
reviewed: 2026-12-11T00:00:00Z
depth: standard
files_reviewed: 52
files_reviewed_list:
  - kuhn_bayes/inference.py
  - kuhn_bayes/model.py
  - kuhn_bayes/outside.py
  - scripts/export_fixtures.py
  - web/src/core/bn/trace.ts
  - web/src/core/kuhn/cliques.ts
  - web/src/core/kuhn/concordance.ts
  - web/src/core/kuhn/elimination.ts
  - web/src/core/kuhn/enumeration.ts
  - web/src/core/kuhn/frequencies.ts
  - web/src/core/kuhn/jointTable.ts
  - web/src/core/kuhn/orders.ts
  - web/src/core/kuhn/outside.ts
  - web/src/core/kuhn/presets.ts
  - web/src/state/inference.svelte.ts
  - web/src/state/motion.svelte.ts
  - web/src/state/player.svelte.ts
  - web/src/state/scenario.svelte.ts
  - web/src/ui/anim/bubble.ts
  - web/src/ui/anim/cliqueFrame.ts
  - web/src/ui/anim/frame.ts
  - web/src/ui/anim/timing.ts
  - web/src/ui/format.ts
  - web/src/ui/graphLayout.ts
  - web/src/ui/notation.ts
  - web/src/App.svelte
  - web/src/ui/BayesTable.svelte
  - web/src/ui/CliqueFigure.svelte
  - web/src/ui/ConcordancePanel.svelte
  - web/src/ui/FactorBubble.svelte
  - web/src/ui/FactorShelf.svelte
  - web/src/ui/FactorTable.svelte
  - web/src/ui/Freq.svelte
  - web/src/ui/FrequencyTree.svelte
  - web/src/ui/ImpossibleBlock.svelte
  - web/src/ui/Inference.svelte
  - web/src/ui/JointTable.svelte
  - web/src/ui/NetworkFigure.svelte
  - web/src/ui/NetworkGraph.svelte
  - web/src/ui/OrderPicker.svelte
  - web/src/ui/OutsideView.svelte
  - web/src/ui/PlayableHand.svelte
  - web/src/ui/PlayerControls.svelte
  - web/src/ui/PokerTable.svelte
  - web/src/ui/SizeTable.svelte
  - web/src/ui/StepCaption.svelte
  - README.md
  - web/e2e/inference.spec.ts
  - web/e2e/mobile.spec.ts
  - web/src/i18n/en.ts
  - web/src/i18n/fr.ts
  - web/src/styles/tokens.css
findings:
  critical: 0
  warning: 12
  info: 21
  total: 33
  necessity: 2
status: issues_found
---

# Phase 2 code review

The review was split into three parts, each with its own finding-ID prefix: A (engine, Python reference, stores), B1 (Svelte components), B2 (e2e, i18n, README, tokens). The e2e suite ran in CI on branch ci/phase-02 (run 48315970051): 264/268 passed. The 2 failures were fixed in 9f263dc, and run 48756790023 passed 268/268.

# Part A

# Phase 2 (part A): Code Review Report

**Reviewed:** 2026-12-11
**Depth:** standard
**Files Reviewed:** 25
**Status:** issues_found

## Summary

Part A covers the Python reference (`inference.py`, `outside.py`, the `slot_probability` addition to `model.py`), the fixture exporter, the TypeScript exact-inference engine, the state stores and the animation frame logic. I read every file in full. I also read `network.ts`, `factor.ts` (`normalize`) and `rational.ts` (`toDecimal`) because the engine depends on them, plus the relevant parts of `Inference.svelte`, `OutsideView.svelte`, `SizeTable.svelte` and the golden tests that bear on the two orchestrator questions.

No Critical issues found. I looked for the failure modes you listed and did not find them.

- **Impossible observations (Z = 0).** Every route returns null or an explicit `impossible` step and never divides by zero.
  - Python: `evidence_masses`, `joint_levels`, `outside_view`.
  - TS: `Factor.normalize`, `enumerationMasses`, `outsideView`, `eliminationTrace`, `cliqueTrace`.
  - No uniform or default law is substituted anywhere. The TS and Python `kinds` vocabularies differ for an impossible level (`out` against `impossible`), but `golden.joint.test.ts` pins that on purpose.
- **Float leaking into exact arithmetic.** I found none. The web engine only builds `Rational.of(k, 12)`. `roundCount` and `round_half_up` are both exact-integer half-up, and `Rational.toDecimal(0)` is half-up on the absolute value (checked).
- **Exporter invariant checks.** They do stop before any write. `write_all` calls `render_all()` first. Every builder runs all its checks, each failure is a `SystemExit`, and only then are files touched. See IN-03 for two minor points on the write phase itself.
- **Player and stores.**
  - At most one timer handle lives at a time.
  - `step` is clamped on every read.
  - `tick`, `play`, `pause`, `reset`, `goto` and `syncSituation` all cancel the pending timer.
  - `Inference.svelte` calls `syncSituation` inside `untrack`, so the effect does not loop.
  - `veSituationKey` and `ctSituationKey` cover every input of the trace (c2, a1, cursors, p2, order). I found no case where the trace changes without the key changing.

Answers to the two orchestrator questions:

1. **`observedMoves()` reconciliation: it cannot make the app show a situation different from the one the learner selected.**
   - Every write in `src/` goes through `setA1`, `setA2` or `setA3`, which keep the state legal. A grep of `src/` finds no direct write to `scenario.a1`, `a2` or `a3`.
   - `OutsideView.svelte` reads `observedMoves()` for both its controls (`moves`) and the engine call (`outside()`), so controls and numbers always describe the same reconciled path.
   - Only tests write `scenario.a1` directly. In those cases the guard silently substitutes defaults (see IN-01).
   - The VE and clique animations do not depend on `a2` or `a3` at all.
2. **Orders/cost and concordance verdicts are computed from engine traces, never hard-coded.**
   - `SizeTable.svelte` calls `compareOrders(costs)`. `costs` come from `veOrderCosts()`, which runs `orderCost(eliminationTrace(...))` for each order. Ties return null.
   - `concordance()` computes `agree` and the per-row `equal` flags with `Rational.eq`. It also compares the three methods' possible/impossible verdicts and the calculator's verdict.
   - `ConcordancePanel.svelte` reads `data.agree`, `data.impossible` and `row.equal`.

## Warnings

### WR-01: The `j2_independent: true` fixture flag is backed by a check that cannot fail

**File:** `scripts/export_fixtures.py:361-363,420` and `kuhn_bayes/inference.py:69-72,82,120`
**Issue:** `_joint_situation` claims to prove that the joint law and the frequencies do not depend on J2's strategy. It does so by calling `joint_levels` and `natural_frequencies` with `NASH_P2` and with `UNIFORM_P2` and comparing the results. Neither function ever reads `p2`. `_likelihood` calls `slot_probability(TREE.cpd, c1, p1, p2)`, and `TREE.cpd` is the constant `"bet1"`, which reads only `p1.bet`. The comparison is therefore `f(x) == f(x)` for any `p2`. The fixture then freezes `"j2_independent": True` as if a check had established it. The docstring ("`p2` is only a parameter to let the exporter prove it") shows the intent. The real claim (the sum of J2's CPD over A2 is 1) is never exercised on this route. If a later change made `_likelihood` depend on `p2`, this guard would be the one that catches it, and it would also catch it only by accident.
**Fix:** Prove independence through a route that actually enumerates J2's CPD. `evidence_masses(p1, p2, ...)` already does, so compare its posterior and `z` for both J2 strategies with the joint-level `all` row totals and with `natural_frequencies(...)["posterior"]`:
```python
for p2 in (NASH_P2, UNIFORM_P2):
    ev = evidence_masses(p1, p2, c2, a1)
    if (ev.posterior is None) != last["impossible"] or (
        ev.posterior is not None and any(ev.posterior[c] != freq["posterior"][c] for c in CARDS)
    ):
        raise SystemExit(f"{where}: la loi jointe depend de la strategie de J2")
```
Then drop the no-op `p2` argument from `joint_levels` and `natural_frequencies` if nothing else needs it, or keep the flag only once a real check backs it.

### WR-02: `eliminationTrace` silently turns a malformed mass factor into an empty posterior

**File:** `web/src/core/kuhn/elimination.ts:132-143`
**Issue:** `const domain = mass.vars.find((v) => v.name === QUERY)?.domain ?? []` falls back to an empty domain if the final factor has no C1 variable.
- `masses` is then `{}`.
- If the (scalar) total is nonzero, `posterior` becomes the non-null empty object `{}`.
- `z` is the scalar total.
- `concordance` then reads `m[card]` as `undefined`.

This cannot happen for a valid permutation of A2 and A3 today. The risk is the principle in CLAUDE.md that impossible or missing data is never silently replaced. `cliqueTrace` guards the same invariant correctly (`mass.vars.length !== 1 || mass.vars[0].name !== QUERY` throws). The two siblings disagree, and the weaker one hides a bug as a plausible-looking result.
**Fix:** Throw like the clique tree does:
```ts
if (mass.vars.length !== 1 || mass.vars[0]!.name !== QUERY) {
  throw new Error(`eliminationTrace: les masses ne portent pas sur ${QUERY}`)
}
const domain = mass.vars[0]!.domain
```

## Info

### IN-01: `observedMoves()` silently substitutes defaults where the setters throw

**File:** `web/src/state/inference.svelte.ts:31-36` (with `web/src/state/scenario.svelte.ts:36-42,80-94`)
**Issue:** `setA2` and `setA3` throw `RangeError` on an illegal move, but the reader `observedMoves()` quietly replaces an illegal `a2` with the first legal move and an illegal `a3` with `null`. The store keeps the stale raw values (`scenario.a2`, `scenario.a3`), and `setA3` still validates against the raw stale `a2`, so the two sides can disagree. As shown above, this is unreachable through the UI (every writer goes through `setA1`, `setA2` or `setA3`, and `OutsideView.svelte` renders from the reconciled values). It is reachable from tests, which write `scenario.a1` directly (for example `tests/outside-view.test.ts:51`). There the guard also hides a stale `a2` instead of failing, so a test can pass for the wrong reason. I do not count this as a necessity finding, because the tests are a legitimate caller.
**Fix:** Make `scenario.a1` writable only through `setA1`, for example by keeping the state private and exposing getters. Alternatively, have `observedMoves()` throw on an illegal state and let tests call `setA1`. If the guard stays, resync the store (`scenario.a2 = a2; scenario.a3 = a3`) so the raw and reconciled values cannot diverge.

### IN-02: `setA2` clears the observed J1 reply even when J2's move did not change

**File:** `web/src/state/scenario.svelte.ts:80-86`
**Issue:** `setA1` returns early when the action is unchanged, but `setA2` does not. Clicking the already-selected J2 move (check then mise) resets `a3` to "not yet played". The outside view then moves from the single-branch `P(J2 wins | ... , a3)` to the summed one, with no change of selection on the learner's side. The change is visible on screen, so no wrong number is shown, but the two setters are inconsistent.
**Fix:** `if (a2 === scenario.a2) return` after the legality check.

### IN-03: `write_all` is atomic per file, not per set, and creates 0600 files

**File:** `scripts/export_fixtures.py:655-667`
**Issue:**
- All nine fixtures are validated before the first write, which is correct. The write phase then replaces them one by one. An OS error part-way (disk full, permissions) leaves a mix of new and old fixtures. `--check` would report it as stale, so it is recoverable.
- `tempfile.mkstemp` creates files with mode 0600. After `os.replace`, the fixtures keep that mode in the working tree. git does not track it, but other users or CI steps running as a different user can fail to read them.

**Fix:** Write all temporary files first, then `os.replace` them in a second loop. Call `os.chmod(tmp, 0o644)` before the replace.

### IN-04: The animation resets when alpha changes in a profile that ignores alpha

**File:** `web/src/state/inference.svelte.ts:114-123`
**Issue:** `situationBase()` includes `alphaK` and `profile`, but `setAlpha` only rewrites the cursors when the profile is `nash`. Changing `alphaK` while on a preset or free profile leaves the network, and therefore the trace, unchanged. The key still changes, so the player goes to step 0, pauses, announces `auto-reset` and closes the open bubble for no computational reason. The tables stay correct, so this is a usability wart only.
**Fix:** Derive the key from what the trace reads (`c2`, `a1`, `cursors`, `p2`, `order`) and drop `alphaK` and `profile`.

### IN-05: Duplicated validation and helpers in the Python reference

**File:** `kuhn_bayes/inference.py:38-42,61-66,308-312,374-378` and `scripts/export_fixtures.py:57-60`
**Issue:**
- The same c2/a1 validation is written four times: `evidence_masses`, `_check_evidence`, `elimination_tables` and `clique_tables`. `_check_evidence` already exists and covers all four.
- `_text` in `inference.py` duplicates `frac` in `export_fixtures.py`.
- `inference.py:141` has a stray `last =joint_levels(...)` spacing.

**Fix:** Call `_check_evidence(c2, a1)` in the four places. Have the exporter import `_text`, or move one shared helper into `model.py`. Fix the spacing.

---

_Reviewed: 2026-12-11_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

# Part B1

# Phase 2 (part B1, #inference page UI): Code Review Report

**Reviewed:** 2026-12-11
**Depth:** standard
**Files Reviewed:** 21
**Status:** issues_found

## Summary

Reviewed all 21 components. For App, BayesTable, NetworkFigure, PlayableHand and PokerTable I read the diff against
`815060b`. The commit `9f263dc` (PlayerControls `.segment input { inset: -2px }`) is included in what I reviewed.

Correctness of displayed numbers holds up. Every probability and count goes through `Frac` or `Freq`. Equality marks
come from `Rational.eq` in the engine (`concordance`, `equalToBayes`, `sameAsBayes`). The frequency-tree conclusion
uses the engine's exact posterior and is not rebuilt from the rounded counts. The size bars are driven by integers
and `scale === 0` is guarded. No NaN path exists in these components: the impossible cases (`pWin === null`,
`level.impossible`, `posterior === null`) render `ImpossibleBlock` and never a substitute value. I found no
`{@html}` anywhere in scope, so there is no XSS surface. The rune usage is sound. Both `syncSituation` and
`bubbleAfterStep` effects wrap their writes in `untrack`, no state is written inside a `$derived`, and the effect
order (situation reset, then bubble rule) is correct. Reduced motion is honoured: the `flow` and `chip-in`
animations sit under `[data-motion="reduced"]` and `prefers-reduced-motion`, both of which `tokens.css` cuts with
`animation: none !important`.

No blocker. The orchestrator's flagged hover item is confirmed (WR-01) and rated WARNING: it shows misleading
information but changes no number. The remaining issues are accessibility and contract deviations.

## Warnings

### B1-WR-01: Scope highlight stays stuck when the hovered factor chip is removed (confirmed)

**File:** `web/src/ui/FactorShelf.svelte:526-529`, `web/src/ui/Inference.svelte:81,254`
**Issue:** The highlight state `hovered` is only cleared by `onmouseleave` or `onblur` of the chip. When the chip
disappears, no such event is dispatched.
- Removal happens on every step that consumes a factor, because `chips` is keyed by `alive`. During autoplay a
  pointer resting on a chip is the normal case.
- Browsers do not fire `mouseleave` on a node removed under the pointer. Firefox does not fire `blur` on a
  removed focused element either, and Chrome's behaviour on removal has varied.
- The halo on the figure then stays on the scope of a factor that no longer exists, until the next hover. This
  contradicts the "figure follows the trace" rule: the figure shows a variable highlight with no factor to justify it.
- Two sibling variants share the same root cause. (a) On touch screens `mouseenter` fires on tap and `mouseleave`
  only on the next tap elsewhere. (b) A trace change (for example an order change) keeps the same chip ids
  (`mass`, `post`) with different scopes, but `hovered` still holds the old vars.
- A smaller related flaw: `onmouseleave` clears the highlight even while the same chip still has keyboard focus,
  so mouse and focus overwrite each other.

**Fix:** Keep the hovered chip id, not the vars, and derive the highlight from the current step so it can never
outlive its factor.
```svelte
<!-- Inference.svelte -->
let hoveredId = $state<string | null>(null)
const hovered = $derived.by(() => {
  if (hoveredId === null) return []
  const step = trace.steps[Math.min(vePlayer.step, trace.steps.length - 1)]
  const factor = step?.alive.includes(hoveredId) ? trace.factors[hoveredId] : undefined
  return factor ? factor.vars.map((v) => v.name) : []
})
<!-- FactorShelf: onhover?: (id: string | null) => void ; pass chip.id -->
```
Then the focus and hover pairs should keep a counter or a single owner so a leave does not clear a focused chip.
Add an e2e: start playback with the pointer over a chip that is consumed by the next step, and assert that
`[data-highlight]` is absent.

### B1-WR-02: Speed pills in PlayerControls convey the selected state by colour alone

**File:** `web/src/ui/PlayerControls.svelte:235-238` (also `.segment` at 218)
**Issue:** The radio is invisible (`opacity: 0`). The selected pill differs from the others only by `border-color`
(accent vs `--border-strong`) and a light background tint. Border width stays 2 px, weight is unchanged, and there
is no mark. For a viewer with a colour-vision deficiency this is nearly indistinguishable, which violates WEB-08
and the spec rule that every colour-borne state also has a shape, stroke or text. `OrderPicker` and `JointTable`
add `font-weight: semibold` to `.segment.active`, which is a weak but real second cue. `PlayerControls` omits even that.
**Fix:** Add a non-colour cue to the active pill, for example a check icon or bold text.
```svelte
<label class="segment" class:active={player.speed === s}>
  <input ... />
  {#if player.speed === s}<svg class="tick" ... aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{/if}
  {t(`ctl.speed.${s}`)}
</label>
```
and `font-weight: var(--weight-semibold)` in `.segment.active`. Apply the same tick to the pills in `OrderPicker`,
`JointTable` and the App display toggle (pre-existing).

### B1-WR-03: Factor chip accessible name drops the "created / used" role that is visible

**File:** `web/src/ui/FactorShelf.svelte:516-521` (key `fac.chip.aria`, `web/src/i18n/fr.ts:306`)
**Issue:** The `aria-label` replaces the button content. It carries name, scope, size and kind, but not the
role text rendered at lines 533-535 ("created" or "used" at this step). Screen-reader users therefore never learn
which chips the current step created or consumed from the chip itself. The visible label is not fully contained in
the accessible name (label-in-name, WCAG 2.5.3), and voice-control users who say the visible role text cannot target
the chip.
**Fix:** Append the role to the label when it is non-null, for example
`aria-label={[t('fac.chip.aria', {...}), chip.role ? t(chip.role === 'created' ? 'fac.role.created' : 'fac.role.used') : ''].filter(Boolean).join(', ')}`,
or drop `aria-label` and let the content (name, badge, role) form the name, with the scope in `aria-describedby`.

### B1-WR-04: Hard-coded 11 px subscript size in CliqueFigure breaks the four-size rule and the 14 px floor

**File:** `web/src/ui/CliqueFigure.svelte:308-310`
**Issue:** `.sub { font-size: 11px }` introduces a fifth text size. The UI spec forbids this: subscripts take
`var(--size-label)`, and SVG text must be at least 14 px at 390 px. In the 360-unit viewBox, 11 user units is about
12 px at 390 px width, so the message names `μ_{2→1}` and `μ_{1→2}` are smaller than the rest of the figure's
text and below the floor. The value is also a magic number that bypasses the tokens.
**Fix:** Use `font-size: var(--size-label)` with a small `dy`, or `font-size: 0.85em` of the label as a relative
value. Check the chip width (84) still holds the name at the label size.

## Info

### B1-IN-01: The 44 px hit-area fix of 9f263dc is applied to one of four identical pill patterns

**File:** `web/src/ui/OrderPicker.svelte:159-165`, `web/src/ui/JointTable.svelte:232-238`, `web/src/App.svelte:112-118`
**Issue:** The same `.segment input { inset: 0 }` pattern is still present in three other components. The radio's
own box is 40 px there too, because the border is 2 px. This is a measurement or tool issue, not a user defect:
a click on the label border still reaches the label and activates the radio, so the real click target is the
full pill. The e2e checks that measured the speed pills did not cover these. The pill CSS is also duplicated four
times, which is how the fix missed three of them.
**Fix:** Factor the pill (`.segment`, `.segment.active`, `.segment input`, the focus ring) into one shared
component or a global class in `styles/`, then fix it once.

### B1-IN-02: Live regions are inserted with their content or fire on every slider step

**File:** `web/src/ui/ImpossibleBlock.svelte:12`, `web/src/ui/OutsideView.svelte:161`
**Issue:**
- `ImpossibleBlock` is a `role="status"` node created together with its text, as the `{#if}` branch is entered.
  Many screen readers do not announce a live region that is inserted already filled. Entering the impossible state is
  the one state the project says must never pass silently.
- The `.result` block in `OutsideView` has `role="status"` plus `aria-live="polite"` (redundant) and contains the
  `Frac` of the win probability. Dragging one of the six sliders re-announces it on every input event, queueing
  speech.
**Fix:** Keep a persistent empty `role="status"` container and put the text inside it. For the result, announce
on `change` (not `input`) or debounce, or drop the live region and rely on the focal value being re-read on demand.

### B1-IN-03: CliqueFigure uses the success colours for the "calibrated" state beyond the spec's reserved uses

**File:** `web/src/ui/CliqueFigure.svelte:621-628,640-642`
**Issue:** The UI spec reserves `--success` / `--success-soft` for three uses: the `best` block, the successful
concordance verdict, and the "most economical" pill. A calibrated clique box (and its icon and label) is none of
these. The state is still also written in text with an icon, so it is not colour-only, but the accent palette
rules are drifting.
**Fix:** Either use `--accent` or `--text` with the existing border change for `calibrated`, or extend the spec's
list explicitly.

### B1-IN-04: Invariant violations throw inside `$derived`, which would blank the whole app

**File:** `web/src/ui/FactorShelf.svelte:488`, `web/src/ui/CliqueFigure.svelte:430`
**Category:** necessity
**Issue:** `chips` and `messages` throw when the trace is missing a factor. In Svelte 5 an uncaught error in a
derived during render, with no `<svelte:boundary>`, unmounts the entire page, including the unrelated phase 1 sections.
The throw guards an engine invariant: every id in `alive` and `created` is in `trace.factors`. `buildTrace` already
guarantees it and the engine tests cover it, so the branch cannot occur with traces built by this code, and it
brings an app-wide failure mode with it.
**Fix:** Either remove the dead guard (use `trace.factors[id]!`), or keep the check but skip the entry and wrap
the `Inference` subtree in a `<svelte:boundary>` with a visible error message.

### B1-IN-05: `aria-controls` on every chip points at an id that usually does not exist

**File:** `web/src/ui/FactorShelf.svelte:515`
**Issue:** `aria-controls="{prefix}-bubble"` is set on all chips although the bubble exists only for the single
open one. When no bubble is open, the reference dangles, and when one is open, all chips claim to control it.
**Fix:** Set `aria-controls` only on the chip with `open === chip.id`
(`aria-controls={open === chip.id ? \`${prefix}-bubble\` : undefined}`).

### B1-IN-06: Duplicated snippets and styles

**File:** `web/src/ui/ConcordancePanel.svelte:32-46`, `web/src/ui/JointTable.svelte:63-77`, `web/src/ui/FrequencyTree.svelte:92-104`;
`.visually-hidden` repeated in App, Inference, OrderPicker, PlayerControls, Freq and SizeTable
**Issue:** The "equal or not equal" mark (symbol, icon, text) exists as two identical `equalMark` snippets plus an
inline third copy. `.visually-hidden` is defined six times with the same body. Each copy has to be fixed
separately, and the equality marks carry the "never mask a discrepancy" guarantee, so they should not drift.
**Fix:** Extract an `EqualMark.svelte` component and put `.visually-hidden` in `styles/` once.

---

_Reviewed: 2026-12-11_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

# Part B2

# Phase 2 (part B2): Code Review Report

**Reviewed:** 2026-12-11
**Depth:** standard
**Files Reviewed:** 6
**Status:** issues_found

## Summary

Reviewed the two Playwright specs against the live component markup (`Inference.svelte`, `PlayerControls`, `StepCaption`,
`FactorShelf`, `FactorBubble`, `NetworkGraph`, `CliqueFigure`, `OrderPicker`, `player.svelte.ts`), the FR/EN dictionaries (key and
placeholder parity checked by script), the typography of the new French strings, `tokens.css`, and the README claims.

Spec status. Test ids, roles and counts match the markup: the `ve`/`ct` prefixes keep the two `PlayerControls` apart, and every
count query is scoped to a sub-section or an id. I found no selector that does not exist. I looked for `aria-disabled` clicks without
`force` in both specs and found none beyond the two the coordinator already listed (fixed in 9f263dc). All other `*-next`/`*-prev`
clicks are issued from a state where the button is enabled; I traced the step counts against `player.svelte.ts`
(`PRESSES_TO_NORMALISE` = 7, `CT_PRESSES_TO_END` = 6). The only fixed wait is the negative "no autoplay" check at line 155, which is
acceptable.

The main spec weaknesses are two WEB-08 reduced-motion assertions that cannot fail (WR-01, WR-02). i18n has full key and placeholder
parity (342/342, no placeholder mismatch). Two content defects: a French typography rule broken by 19 new strings (WR-04) and a
"constant factor" sentence that is wrong for an all-zero table (WR-03). The README makes two claims the repo does not support
(WR-05, WR-06).

Note on typography: the dictionary header and the strings use U+00A0 (no-break space), not U+202F as the review brief said. The
findings below follow the actual file.

## Warnings

### WR-01: "No CSS animation during playback in reduced motion" is sampled once at step 0 and never sees a flow arc

**File:** `web/e2e/inference.spec.ts:1415-1428`
**Issue:** The loop clicks Play and calls `runningAnimations(page)` immediately, before the first 750 ms tick. At step 0 neither
figure has an arc or message in the `flow` state, so the only animations that could exist (`.arc[data-state='flow']` in
`NetworkGraph.svelte:265`, `[data-state='flow'] .lane` in `CliqueFigure.svelte:277`, `.chip[data-role='created']` in
`FactorShelf.svelte:173`) are not present. The assertion would also hold if the `tokens.css` reduced-motion rules were deleted. The
final `toBe(0)` at line 1428 runs after playback, when `data-playing` is `false` and the last step has no flow arc either. The only
sample taken on a flow state is the `ct` one at line 1411, so the `ve` figure's flow arcs are never checked under reduced motion.
The positive control at 1386 (`toBeGreaterThan(0)`) is also `ct` only, so it never shows the measurement sees `ve` arcs.
**Fix:** Sample on the states that animate, for both figures, and add a `ve` positive control.
```ts
// ve, reduced: step 3 = sum of A2, the A2-A3 arc is in the flow state
await page.getByTestId('ve-scrub').fill('3')
await expect(page.getByTestId('ve-figure').locator('[data-edge="A2-A3"]')).toHaveAttribute('data-state', 'flow')
expect(await runningAnimations(page)).toBe(0)
// and the same step in the full-motion project must give > 0 (positive control)
```
Alternatively poll during playback with `expect.poll(() => runningAnimations(page)).toBe(0)` while stepping.

### WR-02: Reduced-motion `animation-name: none` on the ct lane passes in full motion too

**File:** `web/e2e/inference.spec.ts:834-835`
**Issue:** The check runs after fast playback has reached step 6 (`data-step` = `CT_PRESSES_TO_END`). At that step `ct-msg-2-1` is in
the `done` state (asserted for the same message at line 697 for step 4 onward). The animation is declared only under
`[data-state='flow'] .lane` (`CliqueFigure.svelte:277`), so `animation-name` is `none` for a `done` lane whatever the motion mode.
The comment says "meme en lecture", but nothing is asserted during playback or on a flow lane.
**Fix:** Drop it, or assert on a lane that is in the flow state, then compare with the full-motion case:
```ts
await page.getByTestId('ct-scrub').fill('1')               // ct-msg-1-2 in the flow state
await expect(page.getByTestId('ct-msg-1-2')).toHaveAttribute('data-state', 'flow')
await expect(page.getByTestId('ct-msg-1-2').locator('.lane')).toHaveCSS('animation-name', 'none')
```

### WR-03: "Constant factor" sentence is false for an all-zero table

**File:** `web/src/i18n/fr.ts:321-322` and `web/src/i18n/en.ts:309-310` (value comes from `web/src/core/bn/trace.ts:131`)
**Issue:** `factor.constant` is `cells.every((x) => x.eq(cells[0]))`, so a table of zeros is "constant". The bubble then says
"Toutes les cases ont la même valeur : ce facteur n'apporte aucune information sur la requête." For an impossible observation
(the case tested at line 109: J1 never bets V or D, J2 holds R, J1 bets) the combined mass over C1 is `[0, 0, 0]`. That table is not
neutral: it makes Z = 0, and the page's own caption says the observation is impossible. The two texts contradict each other. A
non-zero constant factor does leave the posterior unchanged, so the sentence is only right for a non-zero constant.
**Fix:** Distinguish the zero case in the engine (`constant: cells.every(eq) && !cells[0].isZero()`, plus a separate `allZero`) and add
a message such as `fac.bubble.zero` ("Toutes les cases valent 0 : l'observation est impossible"). Or reword the existing one so it
does not claim neutrality for zeros.

### WR-04: 19 new French strings use an ordinary space before `:`, `;`, `?`, against the dictionary's own rule

**File:** `web/src/i18n/fr.ts` lines 213, 287, 293, 294, 295, 296, 307-313, 324, 388, 390, 393, 406, 410, 417, 418
**Issue:** The header (line 6) and the comment above the new block state "U+00A0 devant « : » et « ? »". By script on the added
lines: 42 colons and 2 semicolons use U+00A0, but 17 colons, 1 semicolon (`out.table.caption`) and 1 question mark
(`out.col.winner`, "Qui gagne ?") use U+0020. Examples: `fig.node.aria` ("{v} : {state}"), `ve.figure.alt`, `fac.bubble.scope`,
`fac.bubble.size`, `out.a1`. With an ordinary space the colon can wrap to the start of a line and be read apart from its word. The
unlabelled groups are `ve.sizes.def`, `fig.*`, `fac.*` and `out.*`. There is no test that enforces the rule.
**Fix:** Replace the space with U+00A0 in those strings and add a unit test over `fr`:
```ts
for (const [k, v] of Object.entries(fr)) expect(v, k).not.toMatch(/[^ \s][ ][:;?!]/)
```
(The 9 older strings with the same defect, such as `ev.best` and `profile.alpha`, are outside this phase's diff but would be caught
by the same test.)

### WR-05: README says the e2e tests copy no number; the spec hard-codes several

**File:** `README.md:120-121` (claim) versus `web/e2e/inference.spec.ts:531-534, 556, 875`
**Issue:** The README states "Le moteur TypeScript et les tests e2e les relisent ; ils ne recopient aucun nombre." The spec hard-codes
the table sizes `36`, `48`, `27` (order comparison, lines 531-534, 556) and `'36', '72', '216'` (concordance, line 875). It also
hard-codes the slider scale and Nash values (`fill('12')` line 1214, `'0'`/`'4'` lines 1234-1235, `fill('6')`) and `'1'` for the
joint total (line 1000). The spec's own comment (line 514) admits the sizes are only cross-checked by `tests/order.test.ts`, not read
from a fixture. The `inference.spec.ts` header ("le test ne recopie aucune phrase" / "aucun nombre") shares the overstatement.
**Fix:** Either read the sizes from `elimination.json` (the cliques and tables carry `size`), or change the README to "les tests e2e
relisent les fractions des fixtures ; les tailles de table (36, 48, 27, 72, 216) sont écrites en dur et contrôlées par
`tests/order.test.ts`".

### WR-06: README claims every displayed number agrees with the Python reference; the fixtures cover only part of the reachable space

**File:** `README.md:114`
**Issue:** "chaque nombre affiché concorde avec elle". The outside view lets the learner set six J2 sliders at 13 positions each
(13^6 strategies). `outside.json` covers three J2 strategies (`nash`, `uniforme`, `toujours_suit`; 198 cases over the J1 profiles).
Elimination tables are exported for a short list of cases (`ELIMINATION_CASES`, one with a non-Nash J2). The project constraint is that
every displayed number matches the reference, so a README that asserts it for all inputs sets an expectation the fixtures do not
establish (the engine may well be right, but that is not what the cited fixtures prove).
**Fix:** Reword to "les nombres des situations exportées (profils du calculateur, trois stratégies de J2) concordent avec la
référence", or add a property test that compares the engine with a TypeScript port of `outside_view` over random slider values.

## Info

### IN-01: Unanchored regex on the rounded count

**File:** `web/e2e/inference.spec.ts:1060, 1070`
**Issue:** `new RegExp(\`≈\\s*${valet.rounded}\`)` is a substring test. With `rounded` = 28, a displayed "≈ 280" or "≈ 28.5" would pass. The exact value is checked separately via `data-value` (line 1062), so the damage is limited to the visible text.
**Fix:** `new RegExp(\`^≈\\s*${valet.rounded}$\`)`.

### IN-02: `:focus` locator in the Tab loop can wait 30 s instead of failing

**File:** `web/e2e/inference.spec.ts:475-478`
**Issue:** `page.locator(':focus').getAttribute(...)` auto-waits for an element. If focus ever lands on `<body>`, the call blocks until the test timeout. The later helper `focusedId` (line 1280) exists precisely to read the focus without waiting; this older test does not use it.
**Fix:** Reuse `focusedId`/`tabTo` here: `const chip = await tabTo(page, /^ve-chip-/)`.

### IN-03: `[data-motion="reduced"]` block in tokens.css is redundant (necessity)

**File:** `web/src/styles/tokens.css:112-120`
**Category:** necessity
**Issue:** `motionMode()` is `prefersReducedMotion.current` (`web/src/state/motion.svelte.ts`), i.e. exactly the `prefers-reduced-motion: reduce` media query already handled at `tokens.css:103-110` with the same `*, *::before, *::after { transition: none !important; animation: none !important }`. `data-motion="reduced"` is therefore set only when that media query matches, and the new rule disables what is already disabled. Both use `!important`, so specificity does not distinguish them. I found no other source of `data-motion="reduced"`. The comment ("y compris les tirets animes") describes a gap that the media rule does not have.
**Fix:** Delete the block, or, if the intention is a manual override later, say so in the comment and keep it until that override exists. (Judgment: kept at Info because a future manual toggle would make it live.)

### IN-04: Duplicate `satisfies` clause

**File:** `web/src/i18n/en.ts:406`
**Issue:** `} satisfies Record<MessageKey, string> satisfies Record<MessageKey, string>`. Introduced in this phase (the base had one clause). Harmless, but it is a merge artefact.
**Fix:** Keep a single `satisfies Record<MessageKey, string>`.

### IN-05: Touch-target check measures the hidden radio, and the same pattern is left unchecked elsewhere

**File:** `web/e2e/mobile.spec.ts:126-136` (helper `expectTouchTargets`); `web/src/ui/OrderPicker.svelte:159-165`, `web/src/ui/JointTable.svelte:232-238`
**Issue:** The speed-pill failure was the `opacity: 0` input (`inset: 0`) measuring 40 px inside a 44 px label; the label itself was always a 44 px click target. The fix (9f263dc) changes the geometry of an invisible element to satisfy the measurement. `OrderPicker` and `JointTable` use the identical `.segment input { inset: 0 }` pattern and their pills (`ve-order-*`, `jt-stage-*`), the factor chips (`ve-chip-*`, `ct-chip-*`), the order move buttons, the bubble close/zero buttons and the `out-a3-*` tokens are not in any touch-target list, so the check is not exhaustive for the module it claims to guard.
**Fix:** Measure the visible element (`locator('label').filter({ has: input })`) and extend the id list; apply the same `inset: -2px` (or measure labels) in the two other components for consistency.

### IN-06: Overlap checks on SVG node rectangles do not depend on the viewport

**File:** `web/e2e/mobile.spec.ts:191-227`
**Issue:** `ve-node-*` `.box`, `ct-clique-*` `.box` and `ct-msg-*` `.chip` are SVG shapes inside a `viewBox`; scaling is uniform, so rectangle overlap is the same at 390 px and 1280 px. The test therefore verifies fixed layout constants, and cannot see the real mobile risk (text such as the state word or the size label overflowing its box, since the font scales with the figure).
**Fix:** Keep as a layout regression guard, but also compare `text` bounding boxes with their parent `.box` (`text.boundingBox()` inside `box.boundingBox()`).

### IN-07: README counts two methods, the UI says three

**File:** `README.md:98-101` versus `web/src/i18n/fr.ts:331-336` (`cc.title` "Trois méthodes, une seule réponse", `inf.lead`)
**Issue:** README: "les deux méthodes exactes (élimination et arbre de cliques), un contrôle par énumération". The page presents elimination, clique tree and enumeration as three exact methods.
**Fix:** Align the README wording with the UI ("trois méthodes exactes ... comparées au calculateur").

### IN-08: No plural handling for "cases" / "cells"

**File:** `web/src/i18n/fr.ts:318` (`'{count} cases à 0 masquées'`), `fr.ts:219`, `fr.ts:313`; `web/src/i18n/en.ts:306`
**Issue:** `fac.bubble.zeros` renders "1 cases à 0 masquées" / "1 cells at 0 hidden" if exactly one cell is zero; `ve.sizes.cells` and `fac.bubble.size` would do the same for a one-cell scalar factor. I could not show a one-zero factor on the default situation, so this depends on the profile and on the order chosen.
**Fix:** Use a small `plural(count, one, other)` in `t()` or two keys.

### IN-09: French wording and notation in three strings

**File:** `web/src/i18n/fr.ts:307, 361, 398`
**Issue:** (a) `fac.kind.cpd.note`: "à valeurs des parents fixées" is ungrammatical; use "les valeurs des parents étant fixées". (b) `jt.caption.all`: `P(C1, C2 | A1 = {a1}, C2 = {c2})` conditions on a variable that also appears on the left; the first table level shows the whole joint, the last is really `P(C1 | A1, C2 = c2)` placed in one column. Not wrong, but a learner will ask. (c) `out.p2.lead` hard-codes "au douzième" while the sliders' step lives in code (the e2e fills `12`), so the text and the step can drift.
**Fix:** Reword (a); add a short clause to (b) or write the caption as `P(C1 | A1 = {a1}, C2 = {c2})`; build (c) from the slider step or drop the number.

### IN-10: `elimination.json` is parsed twice in the spec

**File:** `web/e2e/inference.spec.ts:14-16, 841-847`
**Issue:** The same fixture is read and cast once as `eliminationFixture` and again (different type) for `situations`. Two casts of one file can diverge silently.
**Fix:** Type `eliminationFixture` with both `cases` and `situations` and read it once.

---

_Reviewed: 2026-12-11_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
