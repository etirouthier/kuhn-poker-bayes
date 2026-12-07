---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 01
subsystem: infra
tags: [npm, lockfile, supply-chain, svelte, vite, vitest, playwright]

requires: []
provides:
  - "web/package.json: manifeste npm du site, 9 devDependencies en versions exactes, 8 scripts (dev, build, preview, check, test, check:dist, e2e, e2e:list)"
  - "web/package-lock.json: arbre résolu sans installation (--package-lock-only --ignore-scripts), approuvé par Étienne"
  - "web/scripts/audit-lockfile.mjs: contrôle du lockfile (versions approuvées, registre officiel, scripts d'installation listés)"
  - "Conventions alignées : règle stdlib restreinte à la référence Python"
affects: [01-02, 01-13, 01-15]

actuals:
  tokens: 17000
  tasks: 3
  commits: 2

tech-stack:
  added: [svelte 5.60.2, vite 8.4.1, "@sveltejs/vite-plugin-svelte 7.3.3", typescript 6.0.3, svelte-check 4.7.9, "@tsconfig/svelte 5.0.9", "@types/node 26.6.11", vitest 5.1.2, "@playwright/test 1.65.2"]
  patterns:
    - "Lockfile résolu hors installation, audité par script, puis approuvé par un humain avant tout npm ci"
    - "Tous les contrôles du site se lancent par npm --prefix web run <nom>"

key-files:
  created:
    - web/package.json
    - web/package-lock.json
    - web/.gitignore
    - web/scripts/audit-lockfile.mjs
  modified:
    - .planning/codebase/CONVENTIONS.md
    - .claude/CLAUDE.md

key-decisions:
  - "fast-check non retenu : les tests de propriétés utiliseront des boucles à graine fixe, ce qui retire un paquet de la chaîne d'approvisionnement"
  - "La règle stdlib est restreinte à la référence Python (D-19), pas supprimée ; la pile web est bornée aux paquets de web/package.json"

requirements-completed: [WEB-01]

coverage:
  - id: D1
    description: "Manifeste épinglé et lockfile résolu sans installation, conforme à la table approuvée"
    requirement: "WEB-01"
    verification:
      - kind: other
        ref: "node web/scripts/audit-lockfile.mjs (sortie 0, OK lockfile conforme) ; test ! -d web/node_modules"
        status: pass
    human_judgment: false
  - id: D2
    description: "L'audit refuse un lockfile qui dérive (registre hors npmjs.org, version changée) et nomme le paquet fautif"
    requirement: "WEB-01"
    verification:
      - kind: other
        ref: "copie temporaire registry.example.invalid : sortie 1, 93 lignes ECHEC ; copie vitest 5.1.3 : ECHEC vitest : version 5.1.3 trouvée, 5.1.2 approuvée"
        status: pass
    human_judgment: false
  - id: D3
    description: "Légitimité des 9 paquets npm vérifiée par Étienne sur npmjs.com avant toute installation"
    requirement: "WEB-01"
    verification: []
    human_judgment: true
    rationale: "Vérification humaine par construction (checkpoint blocking-human) ; Étienne a répondu « approuvé » le 2026-12-07"
  - id: D4
    description: "Conventions du dépôt : stdlib réservée à la référence Python, pile web bornée aux paquets approuvés"
    requirement: "WEB-01"
    verification:
      - kind: other
        ref: "grep de la tâche 3 dans CONVENTIONS.md et CLAUDE.md ; wc -l inchangé (150 et 325)"
        status: pass
    human_judgment: false

duration: 25 min
completed: 2026-12-07
status: complete
commits: 2
plan_head_before: 3a18b22f45d323a4c1e43c831f467dba8bfa4ad3
plan_head_after: 3819d506186becc6742fac6a52258481101a2d88
---

# Phase 1 Plan 01: Lockfile npm épinglé, audité et approuvé Summary

**Manifeste npm du site épinglé en versions exactes (9 devDependencies), lockfile résolu sans rien installer, script d'audit du lockfile (versions + registre officiel), approbation humaine consignée, conventions alignées sur la pile web.**

## Accomplishments

- `web/package.json` : 9 devDependencies exactes (svelte 5.60.2, vite 8.4.1, vite-plugin-svelte 7.3.3, typescript 6.0.3, svelte-check 4.7.9, @tsconfig/svelte 5.0.9, @types/node 26.6.11, vitest 5.1.2, @playwright/test 1.65.2), aucune `dependencies`, et les 8 scripts du contrat d'interfaces.
- `web/package-lock.json` résolu avec `npm --prefix web install --package-lock-only --ignore-scripts` : 93 entrées, 0 vulnérabilité signalée, `web/node_modules` jamais créé.
- `web/scripts/audit-lockfile.mjs` : échoue (sortie 1, lignes `ECHEC`) si l'ensemble des devDependencies ou une version diffère de la table `APPROVED`, ou si un `resolved` sort de `https://registry.npmjs.org/` ; liste les paquets à `hasInstallScript` (un seul : `fsevents@2.3.3`, liaison macOS optionnelle). Les deux dérives testées sont refusées.
- Point de contrôle de légitimité (tâche 2) : Étienne a répondu « approuvé » le 2026-12-07, pour les 9 paquets et pour `fsevents`.
- `CONVENTIONS.md` et le bloc `GSD:conventions` de `CLAUDE.md` : deux puces par fichier réécrites ligne pour ligne (150 et 325 lignes, inchangées).

## Task Commits

1. Tâche 1 : manifeste épinglé, lockfile, audit : `325a5f0`
2. Tâche 2 : point de contrôle `blocking-human` : approuvé par Étienne, sans commit
3. Tâche 3 : conventions alignées : `3819d50`

## Deviations from Plan

None - plan executed exactly as written.

Note d'exécution (hors plan) : le bac à sable a refusé les commandes qui écrivaient sous `.git/worktrees/...`. Le sentinelle cwd-drift (#3097) et le registre `gsd-plan-head-before-01-01` n'ont donc pas été écrits. `commits` est mesuré par `git rev-list --count 3a18b22f45d323a4c1e43c831f467dba8bfa4ad3..HEAD`, avant le commit du SUMMARY. `actuals.tokens` est une estimation chars/4 de l'ordre de grandeur du diff (lockfile compris).

## Authentication Gates

None.

## Known Stubs

None.

## Threat Flags

None. Les menaces T-01-SC, T-01-01, T-01-02 et T-01-31 du plan sont couvertes (résolution sans installation, audit du lockfile, liste `hasInstallScript` présentée, règle stdlib restreinte et non supprimée). L'audit est relancé en CI au plan 01-02.

## Next Phase Readiness

Le plan 01-02 peut lancer `npm --prefix web ci` (jamais `npm install`) depuis ce lockfile approuvé. `web/scripts/check-dist.mjs` et les fichiers de configuration Vite/TS/Svelte viennent des plans 01-02 et 01-13.
`.planning/codebase/STACK.md` décrit encore l'état antérieur et sera rafraîchi par `/gsd-map-codebase` en fin de phase.

## Self-Check: PASSED

- FOUND: web/package.json, web/package-lock.json, web/.gitignore, web/scripts/audit-lockfile.mjs
- FOUND: commits 325a5f0 et 3819d50 (ancêtres de HEAD)
- Critères d'acceptation des tâches 1 et 3 relancés : tous PASS ; `web/node_modules` absent.
