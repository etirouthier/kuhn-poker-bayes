---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 11
subsystem: web-engine-and-ui
tags: [sampling, mulberry32, playable-hand, svelte, e2e, mobile]
requires:
  - phase: 01-socle-v-rifi-et-calculateur-de-j2
    provides: "kuhnNetwork, joint, legalA2/legalA3, payoffs, leafSummaries, scenario store, Frac, PokerTable styles, Rules/NetworkFigure/Calculator sections (plans 01-02 to 01-10)"
provides:
  - "Rng interface and mulberry32 (injected, pure core)"
  - "deal, observeA1, respondA3, resolve, sampleHand: ancestral sampling on the network CPDs"
  - "PlayableHand section #main-jouable (learner plays J2, D-20)"
  - "Reading order rules -> playable hand -> network -> calculator (D-03)"
  - "e2e specs for the hand and for 390 px usage (WEB-01)"
affects: [phase-3-seeded-replay, phase-4-estimation-match, phase-5-online-learning, 01-12]
tech-stack:
  added: []
  patterns:
    - "Core stays pure: RNG injected, CPDs flattened once per network behind a WeakMap memo"
    - "Hidden information is absent from the DOM until the engine's resolve() reveals it"
key-files:
  created:
    - web/src/core/rng.ts
    - web/src/core/kuhn/sample.ts
    - web/tests/sample.test.ts
    - web/src/ui/PlayableHand.svelte
    - web/e2e/hand.spec.ts
    - web/e2e/mobile.spec.ts
  modified:
    - web/src/App.svelte
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
key-decisions:
  - "The hand is re-dealt when J1's cursors change, so the hand shown always matches the profile shown; the network used for J1's reply is frozen at the deal"
  - "Analyser cette situation is a native <a href=#calculateur> styled as the primary button (anchor navigation, no script scroll)"
  - "After the learner's choice the A2 buttons stay focusable (aria-disabled, aria-pressed on the chosen one) so keyboard focus is not lost; focus moves to the first A2 button on Nouvelle main"
patterns-established:
  - "Statistical engine tests: 100000 hands at a fixed seed, every outcome within 4 sigma of joint(net), explicit 60 s timeout"
requirements-completed: [WEB-04, WEB-01]
duration: ~35 min
completed: 2026-12-07
status: complete
commits: 4
plan_head_before: 36aeb7e3036a67f0cc470bc04dddf5d6b9a15675
plan_head_after: aa6a1b5b49fa9d3cd201ab6f71008a1a510093f8
actuals:
  tokens: 14000
  tasks: 3
  commits: 4
---

# Phase 1 Plan 11: Playable hand and 390 px usage Summary

**mulberry32-driven ancestral sampling on the Kuhn network (validated to 4 sigma against the exact joint) and a `#main-jouable` section where the learner plays J2 against the selected J1 profile, J1's card revealed only at showdown.**

## What was built

- `web/src/core/rng.ts`: `Rng` interface, `mulberry32(seed)` (32-bit, `Math.imul`). No global generator; the seed belongs to the caller.
- `web/src/core/kuhn/sample.ts`: `deal`, `observeA1`, `respondA3` (returns `'aucun'` without a draw when `legalA3` is empty), `resolve` (`folder`, `j2 = payoffs(...).j2`, `revealedC1` null unless showdown), `sampleHand` (J2 drawn from its own CPD). Every probability and legal move is read from the CPDs; no hand-written probability or move. CPDs are flattened once per network (WeakMap memo) so a draw is a table lookup.
- `web/src/ui/PlayableHand.svelte`: the learner plays J2. Felt identical to `PokerTable`, J1 card face down (`data-face="hidden"`, no `data-card` in the DOM), J1 action chip, J2 card face up. One button per `legalA2(a1)`, none preselected. Result block `role="status"` with `data-folder` / `data-j2`, outcome phrase, then the net gain as `<Frac signed>`; J1's card flips to `data-face="shown"` only at showdown, otherwise `hand.hidden` is shown. Primary `hand-analyse` copies `c2` and `a1` into `scenario` and links to `#calculateur`; secondary `hand-new` deals again. Seed from `crypto.getRandomValues` at mount, not displayed (WEB-05 is phase 3).
- `App.svelte`: `<PlayableHand />` between Rules and NetworkFigure; `#main-jouable` link after `#regles` in the nav.
- `fr.ts` / `en.ts`: `hand.*`, `nav.hand`, `player.j1.long`, `player.j2.long` (catalogue of 01-UI-SPEC, typographic apostrophes and U+00A0 as in the existing dictionaries).
- `web/e2e/hand.spec.ts` and `web/e2e/mobile.spec.ts` (listed by `e2e:list`, 116 tests over 7 files; Chromium cannot run here, so they run in CI).

## TDD record (Task 1)

- **RED** (`60603ec`): `web/tests/sample.test.ts` (12 tests: mulberry32 determinism and range, four `resolve` cases including "never reveals J1's card after a fold", `respondA3` draw accounting, theta_R = 1 and theta_D = 0 edge cases, two 100000-hand frequency tests). `rng.ts` / `sample.ts` committed as throwing stubs so the tests fail on the module's behaviour and not on an import error. Run: 12 of 12 failed with `Error: <fn>: not implemented`, 0 import/collection failures. Semantic assessment: the failures are from the target tests executing the stubbed functions, not from syntax or load faults. Caveat: the failures are the stub's thrown error and not an assertion on the planned value, and `workflow.tdd_mode` is not enabled, so `gsd_run check tdd-red-evidence` was not run and no evidence record was written.
- **GREEN** (`08b12b1`): real `mulberry32` and sampler; 12 of 12 pass, purity test passes. Two details caught on the way: `respondA3` must test `legalA3` (not "single possible value"), so that a forced J1 answer such as phi_R = 1 still consumes a draw.
- **REFACTOR**: none needed.

**Statistical test duration:** `npm --prefix web test -- sample` takes 1.14 s for the whole file (both 100000-hand tests included), far below the 30 s threshold and the explicit 60 s timeout.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Vitest 5 refuses test options as a third argument**
- **Found during:** Task 1 RED
- **Issue:** the plan prescribes `{ timeout: 60_000 }` as the third argument of `it`; this Vitest (5.1.2) throws `Signature "test(name, fn, { ... })" was removed`.
- **Fix:** options passed as the second argument, `it(name, { timeout: 60_000 }, fn)`; explanatory comment in the test. Acceptance grep `timeout: ?60_?000` still matches twice.
- **Files modified:** `web/tests/sample.test.ts`
- **Commit:** `60603ec`

**2. [Rule 1 - Bug] Plan's expected showdown gain would be wrong after check, mise, suit**
- **Found during:** Task 3
- **Issue:** the plan computes the showdown gain with `payoffs(c1, c2, a1, a2, 'aucun')`. After check then J2 mise then J1 suit, the third action is `'suit'` (pot of 4), so `'aucun'` gives the wrong gain.
- **Fix:** `hand.spec.ts` uses `'suit'` for that path and `'aucun'` otherwise.
- **Files modified:** `web/e2e/hand.spec.ts`
- **Commit:** `aa6a1b5`

**3. [Rule 3 - Blocking] e2e typing project has no DOM lib**
- **Found during:** Task 3 (`npm run check`)
- **Issue:** `document` / `window` in `page.evaluate` fail `tsc -p tsconfig.node.json`.
- **Fix:** read `scrollWidth` and `defaultView.innerWidth` from the `html` element handle.
- **Files modified:** `web/e2e/mobile.spec.ts`
- **Commit:** `aa6a1b5`

**4. [Design choice within plan discretion] Hand cap raised from 40 to 80**
- The 40-hand loop misses any bet with probability (7/9)^40, about 4e-5 per run; 80 hands brings it to about 2e-9. Same intent ("play until a fold and a showdown are observed"), loop stops as soon as a fold, a showdown and a positive gain have all been seen.

### Added beyond the plan (UX, same files)
- The hand is re-dealt when J1's cursors change, so the profile line and the hand never disagree (not specified in the plan; D-20 says J1 plays the chosen profile).
- Focus moves to the first A2 button on "Nouvelle main" (the result block and its buttons unmount, which would otherwise drop focus to the page).

## Verification

- `npm --prefix web run check`: 0 errors, 0 warnings.
- `npm --prefix web test`: 15 files, 291 tests pass (purity test included; the seed is drawn in the UI, not in `src/core`).
- `npm --prefix web run build` and `npm --prefix web run check:dist`: OK.
- `npm --prefix web run e2e:list`: `hand.spec.ts` and `mobile.spec.ts` listed for both projects (desktop, mobile).
- Not run (Chromium cannot start here): the e2e specs and the human check (play a dozen hands on `npm --prefix web run preview`, click "Analyser cette situation", repeat at 390 px). Both remain to do in CI / by a human; the UI itself was only type-checked and built, not rendered in a browser.

## Known Stubs

None. The only stubs were the RED-phase throwing placeholders, replaced in `08b12b1`.

## Threat Flags

None beyond the plan's register. T-01-26 (J1's card disclosure): `revealedC1` is null outside showdown, the DOM never carries `data-card` on `hand-c1` before then; covered by unit tests (`resolve`) and by `hand.spec.ts`. T-01-27 accepted as planned. T-01-SC: no package added; `npm --prefix web ci` only.

## Issues Encountered

- `web/node_modules` was missing in the fresh worktree; installed with `npm --prefix web ci` as instructed.
- Writes under the shared `.git/worktrees` directory are refused in this sandbox, so the per-plan commit ledger file could not be written; `commits` was measured against the base SHA given in the prompt (`36aeb7e`).

## Self-Check: PASSED

- FOUND: web/src/core/rng.ts, web/src/core/kuhn/sample.ts, web/tests/sample.test.ts, web/src/ui/PlayableHand.svelte, web/e2e/hand.spec.ts, web/e2e/mobile.spec.ts
- FOUND commits: 60603ec (test), 08b12b1 (feat), d8b6967 (feat), aa6a1b5 (test)
