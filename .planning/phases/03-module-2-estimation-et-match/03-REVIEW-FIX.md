---
phase: 03-module-2-estimation-et-match
fixed_at: 2026-12-15T00:00:00Z
review_path: .planning/phases/03-module-2-estimation-et-match/03-REVIEW.md
iteration: 1
findings_in_scope: 9
fixed: 9
skipped: 0
deferred: 5
status: all_fixed
---

# Phase 3: Code Review Fix Report

**Fixed at:** 2026-12-15
**Source review:** `.planning/phases/03-module-2-estimation-et-match/03-REVIEW.md`
**Iteration:** 1

**Summary:**
- Findings in scope: 9 (WR-01 to WR-05, plus IN-02, IN-05, IN-07 and IN-09 chosen by the caller)
- Fixed: 9
- Skipped: 0
- Deferred by the caller: 5 (IN-01, IN-03, IN-04, IN-06, IN-08)

Each fix is one commit on the agent worktree branch `worktree-agent-af8747b127910b3bb`, on top of `598c1cf`. Each one
comes with a test that fails on the previous code and passes after the fix. Every new text exists in `fr.ts` and
`en.ts` with the same placeholders and is listed in `SPEC_KEYS`. No key was removed. The French strings keep U+00A0
before `: ; ? !` and inside « ». No fixture changed.

## Fixed Issues

### WR-01: The default view says a parameter "cannot be estimated" while the EM column shows its estimate

**Files modified:** `web/src/ui/EstimateTable.svelte`, `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`, `web/tests/estimation-section.test.ts`, `web/tests/i18n.test.ts`
**Commit:** a5a65d6
**Applied fix:** The table now writes one note per column, and each note names its column.
- The naive note `est.nodata.naive` ("Naïf, « aucune donnée » : aucune carte de J1 n'a été révélée pour ce paramètre,
  donc le naïf ne peut pas l'estimer.") appears when a naive cell is null.
- It adds `est.nodata.naive.em` ("L'EM l'estime quand même, avec les mains où la carte de J1 reste cachée.") only when
  the EM is `ok` and gives a number for every parameter with no naive data. Otherwise that sentence would be false
  for one of them.
- `est.nodata.long` is reworded to name the EM column ("EM, « aucune donnée » : aucune main, même cachée, ne renseigne
  ce paramètre ; …"). It appears only when an EM cell is null.

Tests, all with the store's own settings:
- The default store (trop prudent, phi_V) shows the naive note and the EM sentence, and not `est.nodata.long`.
- With a J2 that never bets after a check, both columns are empty: the EM note appears and the EM sentence does not.
- The collant profile has no null cell and shows neither note.

The old assertion at `estimation-section.test.ts:120`, which expected `est.nodata.long` in the default view, is
replaced.

### WR-02: "‡ … mais la vraie CPD de J1 peut l'atteindre" is shown when the true CPD cannot reach the situation

**Files modified:** `web/src/core/match/prepared.ts`, `web/src/state/match.svelte.ts`, `web/src/ui/BestResponseTable.svelte`, `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`, `web/tests/prepared.test.ts`, `web/tests/match-section.test.ts`, `web/tests/i18n.test.ts`
**Commit:** 65855d2
**Applied fix:**
- New exact function `situationProbability(p1, c2, a1)`. It returns the sum over c1 ≠ c2 of 1/6 · P(a1 | c1), as a
  `Rational`. J2's CPD does not enter.
- `prepared()` computes it once on the true CPD and stores `truthReaches[i]` (probability ≠ 0) for each situation.
- A "‡" cell reads `mt.br.fallback` only when the true CPD reaches the situation. Otherwise it reads
  `mt.br.unreachable` ("situation que ce J1 n'atteint jamais, J2 y joue Nash").
- Each text has its own note under the table. The new one is `mt.br.unreachable.note`: J2 plays Nash there, with no
  effect on the expectation, which stays exact.
- The oracle column can only get the second text, because its "impossible" flag is exactly `truthReaches === false`.
- The `td` carries `data-unreachable`.

Tests:
- Exact values (Nash α = 1/6: (R, mise) = 1/36 and (V, check) = 1/4), and the twelve situations of a J1 sum to 1.
- Zero probability matches the oracle's impossible flag on the whole 13³ grid of θ in twelfths.
- A free profile with θ_V = θ_D = 0 (fr and en): unreachable text in the oracle column and in any impossible EM or
  naive cell, the unreachable note, and no fallback note.
- A free profile with θ_V = 1/12, θ_D = 0 on 100 deals, with a seed among the first 200 where the naive estimate rules
  out (R, mise) but the truth reaches it: fallback text and fallback note.

The existing D-16 test used θ_V = θ_D = 0 and asserted the false text. It now uses θ_V = 1/12.

Not done: the Python fixture case suggested by the review (a true J1 with θ_V = θ_D = 0 in `best_response.json`).
The fix only changes which text is shown. The decision is still `decide()`, and the 13³ grid test ties the new
function to it. Adding a profile to `TRUE_PROFILES` would also add a column to the `values` of every case.

### WR-03: Every seed change announces that the repetitions are recomputed; they are not

**Files modified:** `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`, `web/tests/i18n.test.ts`
**Commit:** 07e245f
**Applied fix:** `est.seed.changed` now reads "Nouvelle graine : {seed}. L'historique, les estimations et le match sont
recalculés ; les répétitions déjà calculées sont périmées." The English is the same: "… repetitions already computed are
out of date". The i18n test checks that the part before the semicolon (what is recomputed) does not name the
repetitions, and that the rest says they are stale. The e2e specs read the string from the dictionary.
`03-UI-SPEC.md:228` still quotes the old text. Planning docs were not edited.

### WR-04: The non-convergence count does not say which history size it refers to

**Files modified:** `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`, `web/src/ui/RepetitionPlot.svelte`, `web/tests/i18n.test.ts`, `web/tests/repetition-plot.test.ts`
**Commit:** 4865309
**Applied fix:** `est.rep.notconverged` starts with "Pour {size} donnes," ("For {size} deals,"), like `est.rep.emfailed`.
RepetitionPlot passes `size: formatCount(size, lang)`. The pinned placeholder list is now `['k', 'max', 'n', 'size']` in
both languages. A render test runs 8 repetitions and checks, in fr and en, that each `est-rep-notconverged-{size}`
sentence is the full text with its own size and contains that size's group label.

### WR-05: Every Nash cell is labelled "stratégie mixte", including the four situations where Nash plays a pure action

**Files modified:** `web/src/ui/BestResponseTable.svelte`, `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`, `web/tests/match-section.test.ts`, `web/tests/i18n.test.ts`, `web/e2e/match.spec.ts`
**Commit:** d9e91fa
**Applied fix:** The Nash cell is read from `NASH_P2` through `nashCell(c2, a1)`.
- When 0 < p < 1, the cell keeps the first move, its probability and `mt.br.mixed`. The label is unchanged and still
  pinned to "stratégie mixte".
- Otherwise the cell names the pure action with probability 1, under the new label `mt.br.pure` ("action pure" / "pure
  action"). The action is the first move when p = 1, and the other legal action (from `legalA2`) when p = 0.
- The `td` carries `data-mixed`, and `data-action` is the action shown.

The unit test derives the expected cells from `NASH_P2`: two mixed cells, (D, mise) and (V, check), and four pure ones.
The e2e reads them from `data-mixed` and `data-value` and writes no decision in its code.

### IN-02: The failed-EM cells of EstimateTable are a bare "—", with no accessible text and no render test

**Files modified:** `web/src/ui/EstimateTable.svelte`, `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`, `web/tests/estimation-section.test.ts`, `web/tests/i18n.test.ts`
**Commit:** e05f097
**Applied fix:** The dash is `aria-hidden` and is followed by a visually hidden `est.em.failed.cell` ("l'EM n'a pas
abouti, aucune estimation" / "EM did not finish, no estimate"). `.scroll` gets `position: relative`, following 5cee604,
and the component defines its own `.visually-hidden`. A render test mocks `estimation()` with an `impossible` EM result.
In fr and en, it checks every EM and weight cell, the error block, and that neither the EM "no data" note nor the
WR-01 EM sentence appears.

### IN-05: When there is "nothing to exploit", a negative EM-prepared value is demoted to the small style

**Files modified:** `web/src/ui/MatchTable.svelte`, `web/tests/match-table.test.ts`
**Commit:** 8a2e159
**Applied fix:** Under "Rien à exploiter", the value uses `.focal-small` only when it is exactly zero, and `.focal-value`
otherwise.
- The first test uses a real case, not a mock: a Nash J1 on 100 deals, with a seed among the first 200 where the EM
  preparation loses to Nash. The loss is rendered as `focal-value`.
- The second test uses the default Nash case, where the focal value is zero and stays `focal-small`.

### IN-07: A rejected repetitions run leaves an unhandled rejection and the focus unmanaged

**Files modified:** `web/src/state/repetitions.svelte.ts`, `web/src/ui/RepetitionPlot.svelte`, `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`, `web/tests/repetition-plot.test.ts`, `web/tests/i18n.test.ts`, `web/e2e/repetitions.spec.ts`
**Commit:** 4af6952
**Applied fix:**
- The store announces `est.rep.error` ("Le calcul s'est arrêté sur une erreur : {k} répétitions sur {n} sont
  affichées.") before rethrowing. It already announced the start, the end and a cancellation.
- `start()` attaches `.catch(console.error)` to the run promise, so the click never leaves a rejected promise, and the
  focus restoration after the run still happens.

Tests:
- A store test uses a batch IO that throws after two repetitions. It checks the rejection, `cancelled`, the two kept
  records and the announcement.
- An e2e makes the batch clock (`performance.now`, read only by the batches) throw 300 ms after its first read, during a
  500-repetition run. It checks the announcement, that "Arrêter" is gone, that the focus is on "Répéter", and that no
  `pageerror` was raised.
- Against the previous component, this e2e fails on the focus assertion. It was run that way locally, then the fix was
  restored and rebuilt.

### IN-09: The repetition plot's "± un écart-type" bar is clamped to [0, 1] without saying so

**Files modified:** `web/src/ui/RepetitionPlot.svelte`, `web/src/i18n/fr.ts`, `web/src/i18n/en.ts`, `web/tests/repetition-plot.test.ts`, `web/tests/i18n.test.ts`
**Commit:** 7689ec6
**Applied fix:**
- A clamped end of the bar has no end cap. The bar group carries `data-lo-open` and `data-hi-open`.
- When any bar is cut, `est.rep.sd.clamped` ("Une barre sans butée à un bout est coupée à la borne 0 ou 1 : l'écart-type
  va au-delà, la barre n'est plus symétrique.") is shown after the legend and appended to the chart's text alternative.

Tests:
- θ_D after 100 repetitions: each band's cap count matches mean ± sd against 0 and 1, at least one bar is cut, and the
  note and the alt text are present.
- θ_R: no bar is cut, and there is no note and no open end.

## Deferred Issues

The caller left these out of scope. They remain in `03-REVIEW.md`.

- **IN-01:** the three seed streams share one mulberry32 cycle (overlap for about 0.27 % of seeds).
- **IN-03** (necessity): the EM `impossible` / `bug` branches cannot be reached from the UI, and the match does not honour
  them.
- **IN-04:** `eStepDetail` explains a revealed showdown with `c1 = null` as hidden.
- **IN-06:** `near` hides exact oracle margins, and the "précision d'affichage" wording is approximate.
- **IN-08:** the scroll-containment guard does not follow child components.

## Verification

All commands ran in the agent worktree `/workspaces/monorepo/projects/kuhn-poker-bayes/.claude/worktrees/agent-af8747b127910b3bb`
after the last fix, with `node_modules` installed by `npm --prefix web ci` (no package added, upgraded or removed).

| Command | Result |
|---|---|
| `python3 -m unittest` | 192 tests OK |
| `python3 -m scripts.export_fixtures --check` | fixtures a jour (byte-identical) |
| `npm --prefix web run check` | 0 errors, 0 warnings (398 files) |
| `npm --prefix web test` | 64 files, 1908 tests passed |
| `npm --prefix web run build` | built |
| `npm --prefix web run check:dist` | OK dist sous /kuhn-poker-bayes/ |
| Playwright, full suite (`npx playwright test`, local Chromium) | 398 passed in 5.4 min (desktop and mobile projects), no flaky test |

Port 4173 was free before the run. Playwright started and stopped its own preview server.

---

_Fixed: 2026-12-15_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
