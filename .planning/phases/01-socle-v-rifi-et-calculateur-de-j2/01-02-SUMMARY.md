---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 02
subsystem: engine
tags: [tracer, fixtures, bayesian-network, rational, svelte, vite, vitest]

requires:
  - phase: 01-01
    provides: "web/package.json et lockfile approuvé (npm ci)"
  - phase: 01-13
    provides: "vite.config.ts (base /kuhn-poker-bayes/), main.ts, tokens.css"
provides:
  - "scripts/export_fixtures.py : export déterministe des fixtures et contrôle --check (absentes, périmées, en trop)"
  - "web/tests/fixtures/outcomes.json : 30 probabilités jointes exactes pour 5 valeurs de α"
  - "Rational (BigInt réduit), Field<T> (RationalField, FloatField), Factor<T> immuable"
  - "Réseau de Kuhn construit des 5 CPD : kuhnNetwork, joint, folder, hiddenProbability, nashP1, NASH_P2, legalA2, legalA3, a3FromNullable"
  - "web/src/App.svelte : carte cachée calculée dans le navigateur (curseur data-testid=alpha, valeur data-testid=hidden-probability)"
  - "web/scripts/check-dist.mjs : contrôle HTTP du build sous la base (local, ou --url en ligne)"
affects: [01-03, 01-05, 01-07, 01-08, 01-09, 01-11, 01-12, 01-14, 01-16]

tech-stack:
  added: []
  patterns:
    - "Chaîne Python -> fixture JSON en chaînes « n/d » -> moteur TS exact, comparée en égalité de chaînes"
    - "Moteur générique en T : même code de réseau pour Rational et number"
    - "Le champ a3 vaut null en JSON et 'aucun' dans le domaine, converti à un seul endroit (a3FromNullable)"

key-files:
  created:
    - scripts/export_fixtures.py
    - web/tests/fixtures/outcomes.json
    - web/src/core/num/rational.ts
    - web/src/core/num/field.ts
    - web/src/core/bn/factor.ts
    - web/src/core/kuhn/network.ts
    - web/src/App.svelte
    - web/tests/golden.outcomes.test.ts
    - web/scripts/check-dist.mjs
  modified: []

key-decisions:
  - "check-dist.mjs lie vite preview sur 127.0.0.1 : sans cela vite lie localhost en IPv6 seul et le fetch de Node (IPv4) est refusé"
  - "Chaque cas de fixture porte name et alpha en plus des champs du plan, pour que le test reconstruise la page depuis alpha"

patterns-established:
  - "BUILDERS dans export_fixtures.py : un nom de fichier par fonction ; les plans suivants y ajoutent leurs fixtures"
  - "Invariant total = 1 vérifié avant toute écriture de fixture"

requirements-completed: [WEB-01, WEB-03, WEB-04, REF-05]

actuals:
  tokens: 14000
  tasks: 1
  commits: 1
plan_head_before: 66050d1bba4679a63f44f1b7afaa38329f8072fc
plan_head_after: e8d0c66

duration: 20min
completed: 2026-12-07
status: complete
---

# Phase 1 Plan 02: Traceur Python -> fixture -> moteur TS -> page Summary

**Traceur de bout en bout : outcomes() Python exporté en fixture JSON exacte, relu par un réseau de Kuhn TS en `Factor<Rational>`, et affiché par une page Svelte qui calcule la carte cachée (11/27 à α = 1/6) dans le navigateur, servie sous `/kuhn-poker-bayes/`.**

## Performance

- **Duration:** ~20 min
- **Tasks:** 1/1 (tracer)
- **Files:** 9 créés

## Accomplishments

- `python3 -m scripts.export_fixtures` écrit `outcomes.json` (5 cas : α = 0, 1/12, 1/6, 1/4, 1/3 ; 30 lignes chacun) ; `--check` sort 1 pour une fixture périmée, absente ou en trop (vérifié à la main sur les trois cas), sans horodatage ni hash.
- Le test golden compare en chaînes exactes les 30 probabilités jointes du réseau TS, le nombre d'entrées non nulles (Pitfall 3), `hidden`, `total = 1`, et vérifie que le chemin de la page (`nashP1(α)` + `NASH_P2`) redonne les CPD et la probabilité de la fixture. 22 tests passent.
- Valeurs de carte cachée : 17/54 (α = 0), 13/36 (1/12), 11/27 (1/6), 49/108 (1/4), 1/2 (1/3), toutes issues du moteur ; `App.svelte` ne contient aucune probabilité en dur.
- `check:dist` : la base répond 200, chaque `src`/`href` de `index.html` répond 200 sous la base, la racine `/` ne sert pas la page, aucun chemin de `dist/` ne contient `fixtures`.
- Référence Python inchangée : `python3 -m unittest` donne 26 tests OK.

## Task Commits

1. **Tâche 1 (traceur)** : `e8d0c66` (feat)

## Verification

`python3 -m scripts.export_fixtures --check && npm --prefix web run check && npm --prefix web test && npm --prefix web run build && npm --prefix web run check:dist` : tout vert, relancé après le commit (porte du traceur : bout en bout vérifié avant toute expansion). Les e2e Playwright ne tournent pas dans ce conteneur (libnspr4 absent) ; elles relèvent du plan 01-14.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] vite preview inaccessible par `localhost`**
- **Found during:** Tâche 1, premier `check:dist`
- **Issue:** `vite preview` lie `localhost` en IPv6 seul (`::1`) ; `fetch` de Node 24 résout `localhost` en IPv4 et reçoit ECONNREFUSED, d'où « ne répond pas 200 en 20 s ».
- **Fix:** `preview --host 127.0.0.1` et origine `http://127.0.0.1:4174` dans `check-dist.mjs` (le port et la base sont inchangés).
- **Files modified:** web/scripts/check-dist.mjs
- **Commit:** e8d0c66

Aucune autre déviation. Écarts mineurs de forme : les cas de fixture portent aussi `name` et `alpha` (le critère d'acceptation exige `"name": "nash_alpha_1_3"`), et le test ajoute une assertion sur le chemin `nashP1` de la page.

## Authentication Gates

Aucune. `npm --prefix web ci` seul (lockfile approuvé au plan 01-01), aucun paquet ajouté, mis à jour ni retiré.

## Known Stubs

Aucun. Le titre et les textes de `App.svelte` sont écrits en dur en français ; c'est voulu pour le traceur, les dictionnaires FR/EN arrivent au plan 01-05.

## Threat Flags

Aucune nouvelle surface. T-01-SC (npm ci depuis le lockfile), T-01-07 (check-dist échoue si `fixtures` apparaît dans `dist/`) et T-01-08 (total = 1 avant écriture, --check octet à octet) sont mitigées comme prévu.

## Self-Check: PASSED

- Fichiers présents : scripts/export_fixtures.py, web/tests/fixtures/outcomes.json, web/src/core/num/rational.ts, web/src/core/num/field.ts, web/src/core/bn/factor.ts, web/src/core/kuhn/network.ts, web/src/App.svelte, web/tests/golden.outcomes.test.ts, web/scripts/check-dist.mjs
- Commit e8d0c66 présent dans l'historique de la branche.
