---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 14
subsystem: ci-and-guards
tags: [purity, playwright, e2e, github-actions, ci, pages]

requires:
  - phase: 01-02
    provides: "tracer (App.svelte testids, outcomes.json, check-dist.mjs, export_fixtures.py --check)"
provides:
  - "web/tests/purity.test.ts : frontière pure de web/src/core (jetons et imports interdits)"
  - "web/playwright.config.ts : projets desktop et mobile (Pixel 7), vite preview sous /kuhn-poker-bayes/"
  - "web/e2e/smoke.spec.ts : smoke e2e lisant les valeurs attendues dans outcomes.json"
  - ".github/workflows/ci.yml : reference ∥ web -> deploy, actions épinglées par SHA"
affects: [01-08, 01-12, 01-16]

tech-stack:
  added: []
  patterns:
    - "Jetons interdits construits par concaténation dans le test de pureté"
    - "Smoke e2e : aucune valeur recopiée, tout vient de la fixture Python"

key-files:
  created:
    - web/tests/purity.test.ts
    - web/playwright.config.ts
    - web/e2e/smoke.spec.ts
    - .github/workflows/ci.yml
  modified: []

key-decisions:
  - "Playwright webServer sur 127.0.0.1 (--host explicite) plutôt que localhost, pour la même raison IPv6 que check-dist.mjs (01-02)"
  - "Le job web de la CI lance aussi npm run check:dist (build sous la base) avant le smoke e2e"

requirements-completed: [WEB-01, REF-05]

metrics:
  commits: 2
  plan_head_before: 76aca1ad90e29550fb1aef31ab8500d28bfe6806
  tasks: 2

actuals:
  tokens: 6000
  tasks: 2
  commits: 2
status: complete
---

# Phase 1 Plan 14: purity guard, e2e smoke, CI Summary

Test de pureté du cœur, smoke e2e Playwright sous `/kuhn-poker-bayes/` (bureau et mobile) et CI en trois jobs `reference ∥ web -> deploy` avec déploiement conditionné.

## Tasks

| Task | Name | Commit |
|------|------|--------|
| 1 | Frontière pure du cœur et smoke e2e | 8d2ed29 |
| 2 | CI reference ∥ web -> deploy | 2cb31ee |

## Verification performed

- `npm --prefix web test -- purity` : 4 tests passent (fichiers présents, jetons, imports, détecteur d'imports testé lui-même).
- Mutation : ajouter `Date.now()` dans `web/src/core/num/field.ts` fait échouer le test (`field.ts : Date.now`) ; l'ajout a été retiré, `git status` propre ensuite.
- `npm --prefix web test` : 26 tests passent. `npm --prefix web run check` : 0 erreur, 0 avertissement.
- `npm --prefix web run e2e:list` : 2 tests listés, `[desktop]` et `[mobile]` pour `smoke.spec.ts`.
- `ci.yml` : tous les grep d'acceptation passent (needs, SHA deploy-pages, export_fixtures --check, Python 3.11, id-token, cancel-in-progress, zéro tabulation).
- Étapes du job `reference` rejouées localement : `python3 -m unittest` (26 tests OK), `python3 -m scripts.export_fixtures --check` (fixtures à jour). Étapes du job `web` rejouées : `audit-lockfile.mjs` OK, build, `check:dist` OK.

## Not verified locally

- Le smoke e2e n'a pas été exécuté : Chromium ne démarre pas dans ce conteneur (libnspr4 absente, consigne : ne rien installer). Il est vérifié statiquement (typecheck via `tsc -p tsconfig.node.json`, `playwright test --list`). Sa première exécution réelle a lieu en CI.
- `ci.yml` n'a pas pu être validé par un analyseur YAML (PyYAML absent) ; relu contre le squelette de RESEARCH. Première exécution réelle au plan 01-12 (activation de Pages, D-21).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Hôte explicite 127.0.0.1 pour le serveur Playwright**
- **Found during:** Task 1
- **Issue:** le plan indique `http://localhost:4173` ; vite preview lie localhost en IPv6 seul, ce qui avait déjà cassé `check-dist.mjs` (01-02, commit e8d0c66). Le même défaut ferait expirer la détection du serveur par Playwright selon la résolution de localhost.
- **Fix:** `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort`, `url` et `baseURL` sur `http://127.0.0.1:4173/kuhn-poker-bayes/`. Port, base et `strictPort` inchangés.
- **Files modified:** web/playwright.config.ts
- **Commit:** 8d2ed29

**2. [Rule 2 - Missing critical] `npm run check:dist` ajouté au job web**
- **Issue:** le squelette de RESEARCH omet le contrôle HTTP du build, alors que la tâche 2 du plan le liste dans l'ordre des étapes ; il détecte aussi les fixtures embarquées dans dist/.
- **Fix:** étape présente entre `npm run build` et l'installation de Chromium, conformément au plan.
- **Commit:** 2cb31ee

## Known Stubs

None.

## Threat Flags

None. Mitigations T-01-SC, T-01-04, T-01-05, T-01-06 de la threat_model appliquées dans `ci.yml` (audit du lockfile après `npm ci`, cinq actions épinglées par SHA, permissions minimales, `needs` et condition push sur main, `concurrency` sans annulation).

## Self-Check: PASSED

- web/tests/purity.test.ts, web/playwright.config.ts, web/e2e/smoke.spec.ts, .github/workflows/ci.yml : présents.
- Commits 8d2ed29 et 2cb31ee : présents sur la branche de l'agent.
