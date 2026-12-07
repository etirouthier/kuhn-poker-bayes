---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 13
subsystem: web-scaffold
tags: [vite, svelte, typescript, vitest, css-tokens, github-pages]

requires:
  - phase: 01-socle-v-rifi-et-calculateur-de-j2
    provides: "contrat de scripts de web/package.json (plan 01-01, même vague, recopié dans <interfaces>)"
provides:
  - "Base Vite /kuhn-poker-bayes/ (surchargeable par VITE_BASE) pour le sous-chemin GitHub Pages"
  - "Configuration TypeScript stricte (ES2022, tests/** typés) et Vitest (tests/**/*.test.ts, environnement node)"
  - "Page hôte sans ressource externe, point d'entrée main.ts, .nojekyll"
  - "Jetons du contrat UI en propriétés CSS (web/src/styles/tokens.css), importés une fois depuis main.ts"
affects: [01-02, 01-05, 01-06, 01-07, 01-08, 01-10, 01-11, 01-12]

actuals:
  tokens: 1200
  tasks: 2
  commits: 2
plan_head_before: 3a18b22f45d323a4c1e43c831f467dba8bfa4ad3
plan_head_after: dbc092e6a1a87cad18e3b9c7e32e44e2c4525c8d

tech-stack:
  added: []
  patterns:
    - "Jetons CSS uniques lus par var(...) ; aucun composant ne code couleur ni espacement"
    - "Aucune ressource externe : pile de polices système, favicon data:"

key-files:
  created:
    - web/vite.config.ts
    - web/svelte.config.js
    - web/tsconfig.json
    - web/tsconfig.app.json
    - web/tsconfig.node.json
    - web/index.html
    - web/src/main.ts
    - web/public/.nojekyll
    - web/src/styles/tokens.css
  modified: []

key-decisions:
  - "Les règles de base de tokens.css limitent les transitions à background-color et border-color sur 120 ms via une liste de sélecteurs d'éléments de contrôle (button, a, input, label, select, textarea), annulées sous prefers-reduced-motion, sans sélecteur de composant"
  - "Aucune commande npm lancée : la validation de la configuration est laissée au traceur 01-02"

requirements-completed: [WEB-01]

coverage:
  - id: D1
    description: "Base Vite /kuhn-poker-bayes/ surchargeable par VITE_BASE, plugin Svelte, config Vitest"
    requirement: WEB-01
    verification:
      - kind: other
        ref: "grep kuhn-poker-bayes/ et VITE_BASE dans web/vite.config.ts ; tsconfig en JSON strict (python3 -m json.tool)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Page hôte et jetons UI sans ressource externe (grep négatifs sur https?:// et @import/url()"
    requirement: WEB-01
    verification:
      - kind: other
        ref: "commande <automated> de la tâche 2 et critères d'acceptation (grep)"
        status: pass
    human_judgment: false
  - id: D3
    description: "La configuration tient au build réel (npm run check, npm run build, check:dist) et la page s'ouvre sous le sous-chemin Pages"
    requirement: WEB-01
    verification: []
    human_judgment: true
    rationale: "Rien n'est installé dans ce plan ; la validation de bout en bout revient au traceur 01-02 (npm ci, check, build, check:dist)"

duration: 8min
completed: 2026-12-07
status: complete
---

# Phase 1 Plan 13: Configuration web et jetons UI Summary

**Configuration Vite/Svelte/TypeScript écrite à la main avec la base `/kuhn-poker-bayes/`, page hôte sans ressource externe et jetons CSS du contrat UI importés une seule fois depuis `main.ts`.**

## Performance

- **Duration:** 8 min
- **Started:** 2026-12-07T10:33:00Z
- **Completed:** 2026-12-07T10:41:00Z
- **Tasks:** 2
- **Files modified:** 9 (tous créés)

## Accomplishments
- `vite.config.ts` fixe `base: process.env.VITE_BASE ?? '/kuhn-poker-bayes/'`, le plugin Svelte et Vitest (`tests/**/*.test.ts`, environnement `node`) ; `svelte.config.js` active `vitePreprocess`.
- Trois tsconfig en JSON strict : l'application cible ES2022 (BigInt natif) en mode strict et type aussi `tests/**` ; le config Node couvre `vite.config.ts`, `playwright.config.ts` et `e2e/**`.
- `index.html` n'a aucune URL externe (favicon `data:,` pour éviter un 404 hors base) ; `main.ts` importe `./styles/tokens.css` puis monte `App` sur `#app` ; `.nojekyll` vide.
- `tokens.css` définit tous les jetons du bloc `<interfaces>` (espacements, couleurs, typographie, formes) avec les valeurs exactes de 01-UI-SPEC, plus les règles de base : `color-scheme: light`, `tabular-nums`, anneau de focus 2 px, `scroll-margin-top: 76px`, mouvement réduit.

## Task Commits

1. **Task 1: configuration Vite, Svelte et TypeScript strict** - `f8247de` (feat)
2. **Task 2: page hôte, point d'entrée et jetons du contrat UI** - `dbc092e` (feat)

**Plan metadata:** commit docs du SUMMARY (voir historique de la branche)

## Files Created/Modified
- `web/vite.config.ts` - base Pages, plugin Svelte, config Vitest
- `web/svelte.config.js` - préprocesseur Vite
- `web/tsconfig.json` - références vers les configs app et node
- `web/tsconfig.app.json` - TypeScript strict, ES2022, tests inclus
- `web/tsconfig.node.json` - TypeScript pour les fichiers de configuration et e2e
- `web/index.html` - page hôte sans ressource externe
- `web/src/main.ts` - point d'entrée : jetons puis montage de `App`
- `web/public/.nojekyll` - fichier vide copié dans `dist/`
- `web/src/styles/tokens.css` - jetons et règles de base du contrat UI

## Decisions Made
- Transitions limitées à `background-color` et `border-color` (120 ms) posées sur les éléments de contrôle natifs plutôt que sur un sélecteur universel, puis annulées par `prefers-reduced-motion` ; aucune animation ni `scroll-behavior: smooth`.
- Aucune commande npm : conformément au plan, la validation est laissée au traceur 01-02.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- Le garde du harnais a refusé les commandes git écrivant dans `.git/worktrees/...` ; le registre de base (ledger) a été remplacé par la valeur connue du SHA de base (`3a18b22`), vérifiée par `git rev-list --count` (2 commits).

## Known Stubs
- `web/src/main.ts` importe `./App.svelte`, qui n'existe pas encore : c'est prévu, le composant arrive au plan 01-02 (traceur). Ce n'est pas un stub de données ; `npm run check` et `npm run build` échoueront d'ici là, par construction.

## Threat Flags
None - aucune surface réseau, authentification ou fichier nouvelle ; T-01-03 mitigé (grep négatifs sur `https?://`, `@import`, `url(` à 0 occurrence).

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Le traceur 01-02 peut installer (`npm ci`), créer `App.svelte`, puis lancer `check`, `build` et `check:dist` pour valider cette configuration avec le `package.json` de 01-01.
- Les plans d'interface peuvent lire les jetons par `var(--…)`.

## Self-Check: PASSED

- web/vite.config.ts, web/svelte.config.js, web/tsconfig.json, web/tsconfig.app.json, web/tsconfig.node.json, web/index.html, web/src/main.ts, web/public/.nojekyll, web/src/styles/tokens.css : FOUND
- Commits f8247de et dbc092e : FOUND
- Tous les critères d'acceptation des deux tâches : PASS
- `test ! -d web/node_modules` : PASS (aucune installation)

---
*Phase: 01-socle-v-rifi-et-calculateur-de-j2*
*Completed: 2026-12-07*
