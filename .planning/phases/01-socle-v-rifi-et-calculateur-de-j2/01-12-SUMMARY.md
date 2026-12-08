---
phase: 01-socle-v-rifi-et-calculateur-de-j2
plan: 12
subsystem: deploy
tags: [github-pages, ci, publication, d-21, secrets-scan]
requires:
  - phase: 01-socle-v-rifi-et-calculateur-de-j2
    provides: "Full site (plans 01-02 to 01-11), CI workflow with reference/web/deploy jobs (01-14), check-dist.mjs --url (01-02)"
provides:
  - "Finished host page: favicon (card with K), bilingual noscript, README link to the site"
  - "Public repository with GitHub Pages (source: GitHub Actions)"
  - "Live site at https://etirouthier.github.io/kuhn-poker-bayes/"
affects: [phase-2, phase-3, phase-4, phase-5]
tech-stack:
  added: []
  patterns:
    - "Publication is a blocking-human gate (D-21); push to origin only after the owner's « publié »"
key-files:
  created:
    - web/public/favicon.svg
  modified:
    - web/index.html
    - README.md
key-decisions:
  - "Étienne published the repository with its history as-is: commit author email, tracked .claude/ (GSD tooling, settings.local.json without secrets) and .planning/ are public"
requirements-completed: [WEB-01]
duration: ~20 min
commits: 1
plan_head_before: 792a476d302494af376e2df8b7d3352a27412c2b
---

# Plan 01-12 : mise en ligne du simulateur

Le simulateur est en ligne sous https://etirouthier.github.io/kuhn-poker-bayes/, déployé par la CI depuis `main`.

## Tâche 1 : page hôte, suite locale, crible des secrets (1b28937)

- `web/public/favicon.svg` : carte blanche, contour `#1B2430`, « K » tracé en `#1D5FD1`, sans police ni ressource externe.
- `web/index.html` : icône `/favicon.svg` (réécrite sous la base au build), `<noscript>` bilingue recopié du contrat UI.
- `README.md` : lien vers le site sous le titre.
- Suite locale verte dans l'ordre de la CI : audit du lockfile, 67 tests Python, fixtures à jour, svelte-check et tsc sans erreur, 291 tests web, build, `check:dist`, `e2e:list` (116 tests).
- Crible des secrets sur 114 commits et 1 030 fichiers suivis : aucun vrai secret. Seule occurrence de forme sensible : `sk-` dans un nom de fichier de documentation GSD (faux positif). Les six occurrences dans le code produit et la CI sont des classes CSS `token`, des design tokens, une variable de test et la permission OIDC `id-token: write`. Aucun fichier `.env`, clé privée ou fichier d'identifiants n'a jamais été suivi.

## Tâche 2 : point de contrôle D-21

Étienne a lu le crible et les trois points exposés par la publication (adresse e-mail d'auteur, `.claude/`, `.planning/`), puis a rendu le dépôt public, activé Pages avec GitHub Actions comme source et répondu « publié » le 2026-12-08. Vérifié par `gh api` avant toute poussée : `visibility = public`, `pages.build_type = workflow`, `html_url = https://etirouthier.github.io/kuhn-poker-bayes/` (identique au lien du README).

## Tâche 3 : poussée, CI, contrôle en ligne

- `git push origin main` (e09cbaa..3a81c36), avance rapide, sans forcer.
- CI : https://github.com/etirouthier/kuhn-poker-bayes/actions/runs/48033426389, verte au premier passage. Jobs `reference`, `web` (Playwright sous Chromium compris : premiers e2e réellement exécutés) et `deploy`.
- `node web/scripts/check-dist.mjs --url https://etirouthier.github.io/kuhn-poker-bayes/` : « OK dist sous /kuhn-poker-bayes/ ».

La tâche 3 a été menée par l'orchestrateur : l'exécuteur relancé a refusé de pousser sur la foi d'un « publié » relayé par un agent. C'était le comportement attendu d'un sous-agent. Le « publié » d'Étienne avait été reçu directement par l'orchestrateur.

## Deviations from Plan

- La tâche 3 a été exécutée par l'orchestrateur et non par un agent de continuation (voir ci-dessus).

## Reste à faire par un humain

Ouvrir le site sur un vrai téléphone (navigateur en français) puis sur un ordinateur (navigateur en anglais) ; parcourir règles, main jouable, réseau et calculateur ; basculer la langue. Attendu : langue du navigateur, aucun défilement horizontal sur le téléphone, main jouable au doigt, « indifférent » pour (D, mise) à α = 1/6.

## Self-Check: PASSED
