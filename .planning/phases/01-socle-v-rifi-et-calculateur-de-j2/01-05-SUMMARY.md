---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 05
subsystem: web-ui, web-i18n, web-state
tags: [svelte5, runes, i18n, frac, tdd]
requires:
  - phase: 01-17
    provides: Rational.toDecimal, web/src/ui/format.ts (formatFraction, formatDecimal)
  - phase: 01-13
    provides: tokens.css (spacing, colour, typography tokens)
  - phase: 01-14
    provides: Playwright config (fr-FR locale, desktop and mobile projects)
provides:
  - fr.ts / en.ts typed dictionaries (MessageKey, satisfies parity)
  - locale store (Lang, locale, setLocale, t, detectLocale)
  - scenario store (alphaK, display, c2, a1), independent of the locale store
  - Frac.svelte, the only renderer of engine numbers (props value, signed)
  - Bilingual App.svelte with sticky two-control banner and h1 below
affects: [01-06, 01-07, 01-08, 01-09, 01-10, 01-11, 01-18]
tech-stack:
  added: []
  patterns:
    - flat typed dictionary, en satisfies Record<MessageKey, string>
    - separate locale and scenario stores (no cross import)
    - Frac keeps exact engine string in data-value, display mode changes rendering only
key-files:
  created:
    - web/src/i18n/fr.ts
    - web/src/i18n/en.ts
    - web/src/state/locale.svelte.ts
    - web/src/state/scenario.svelte.ts
    - web/src/ui/Frac.svelte
    - web/tests/i18n.test.ts
    - web/tests/store.test.ts
    - web/tests/frac.test.ts
    - web/e2e/i18n.spec.ts
  modified:
    - web/src/App.svelte
key-decisions:
  - "app.hidden.sentence and alpha.label take an {alpha} parameter filled with the symbol 'α' (never a number), so every number still goes through Frac"
  - "Frac spoken label wraps in the order: absolute value, 'about', then 'minus' or 'plus' (e.g. 'moins environ 0,4074')"
  - "With signed and an inexact decimal the order is '≈ +0,4074' (marker first)"
  - "Added web/tests/frac.test.ts (server-side render) to cover the WEB-07 prohibition (no rounded value shown as exact) with a real test, since e2e cannot run here"
requirements-completed: [WEB-02, WEB-07]
status: complete
duration: 25min
completed: 2026-12-07
actuals:
  tokens: 14000
  tasks: 2
  commits: 3
plan_head_before: fa2ac2a8cc0dc2e85b0448ed0e02dc5d11cc5da5
plan_head_after: c93a382b519189697d462281e7aa0b419d2144bd
---

# Phase 1 Plan 05: Bilingual page, Frac and separate stores Summary

FR/EN dictionaries checked at compile time and in tests, a browser-language detector with a whitelist, a scenario store the language never touches, and a `Frac` component that renders exact fractions or ≈-marked decimals while keeping the engine string in `data-value`.

`plan_head_after` is HEAD before the SUMMARY commit; `commits: 3` counts the code commits only (the SUMMARY commit follows).

## Tasks

| Task | Commits |
|---|---|
| 1. Dictionaries, locale detection, separate stores (TDD) | d1972d3 (RED), 731107c (GREEN) |
| 2. Frac, sticky banner, bilingual page, e2e | c93a382 |

### TDD gate (task 1)

- RED: `i18n.test.ts` and `store.test.ts` run against placeholder stubs (empty dictionaries, constant `'en'` locale, partial scenario). 10 of 12 tests failed on assertions of the planned behaviour (detection, keys, card names, `lang.toggle`, `frac.over`, scenario defaults, locale tracking). Semantic assessment: the target tests loaded, executed and failed on their own assertions, not on import or syntax errors. The `gsd_run check tdd-red-evidence` classifier was not run; the evidence is the vitest output captured in the session.
- GREEN: dictionaries, `detectLocale`, `t`, `scenario` implemented; 12 of 12 pass, `npm run check` clean.
- REFACTOR: none needed.

## Verification

- `npm --prefix web run check`: 0 errors, 0 warnings.
- `npm --prefix web test`: 7 files, 62 tests passed (golden.outcomes included).
- `npm --prefix web run build` and `check:dist`: OK.
- `npm --prefix web run e2e:list`: 10 `i18n.spec.ts` entries (5 tests, desktop and mobile). Playwright browsers cannot run here (missing libnspr4), so the e2e specs are typechecked and listed only.
- Acceptance greps all hold (`satisfies Record<MessageKey, string>`, `typeof navigator`, `'card.R.short': 'K'`, no `from './locale` in scenario, no hex colour in App/Frac, etc.).

## Deviations from Plan

### Auto-added

**1. [Rule 2 - Missing critical functionality] Unit test of Frac rendering**
- **Found during:** Task 2
- **Issue:** The plan's prohibition "never show a rounded value as exact" (T-01-32) was verified only by e2e, which cannot run in this environment.
- **Fix:** `web/tests/frac.test.ts` renders `Frac.svelte` through `svelte/server` and asserts `data-value`, stacked fraction, `≈` only when inexact, `+` only under `signed`, and the translated `aria-label`.
- **Files modified:** web/tests/frac.test.ts
- **Commit:** c93a382

Otherwise the plan was executed as written. The e2e "banner stays visible" test uses `keyboard.press('End')` rather than `window.scrollTo` because the e2e tsconfig has no DOM lib; the page is short, so the check mostly asserts the 60 px height and the in-viewport toggle.

## Human check outstanding

The plan's `human-check` (visual check of the stacked fraction and of the banner on one line at 390 px, build then preview) was not done: Chromium cannot start in this container.

## Known Stubs

None. `app.hidden.sentence` and `alpha.label` are tracer texts the plan says 01-08 replaces with `profile.hidden` / `profile.alpha`.

## Threat Flags

None. `detectLocale` is a two-value whitelist behind a `typeof navigator` guard; dictionaries are rendered by escaped Svelte interpolation, no `{@html}`.

## Self-Check: PASSED

- Files present: fr.ts, en.ts, locale.svelte.ts, scenario.svelte.ts, Frac.svelte, App.svelte, i18n/store/frac tests, i18n.spec.ts.
- Commits present: d1972d3, 731107c, c93a382.
