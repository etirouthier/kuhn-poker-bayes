---
gsd_state_version: "1.0"
current_phase: 4
current_phase_name: Module 3, posterior en ligne et partie humaine
status: executing
stopped_at: Phase 4 UI-SPEC approved
last_updated: "2026-12-15T14:49:00.295Z"
last_activity: 2026-12-15
last_activity_desc: Phase 4 execution started
state_head: 32ace19b9697b57f20eb81274269206bf739fb74
progress:
  total_phases: 5
  completed_phases: 0
  total_plans: 68
  completed_plans: 53
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-06)

**Core value:** L'apprenant voit le raisonnement probabiliste à l'œuvre sur un jeu concret, de l'inférence à l'apprentissage puis à la décision, avec des calculs exacts et justes.
**Current focus:** Phase 4 — Module 3, posterior en ligne et partie humaine

## Current Position

Phase: 4 (Module 3, posterior en ligne et partie humaine) — EXECUTING
Plan: 1 of 15
Status: Executing Phase 4
Last activity: 2026-12-15 — Phase 4 execution started

Progress: [░░░░░░░░░░] 0%

## Performance Metrics

**Velocity:**
- Total plans completed: 0
- Average duration: -
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**
- Last 5 plans: -
- Trend: -

*Updated after each plan completion*

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Feuille de route] Mode MVP vertical : chaque phase livre moteur et interface d'une capacité utilisable ; la phase 1 met déjà en ligne le calculateur exact de J2.
- [Feuille de route] Module 1 en deux temps : calcul exact par énumération en phase 1, élimination de variables et arbre de cliques animés en phase 2.
- [Feuille de route] Bugs connus de la référence Python corrigés en phase 1, avant de figer les fixtures ; posterior exact de la référence en phase 4, avec le spike posterior.
- [Feuille de route] Visites guidées des trois modules en phase 5, une fois les modules stables.

### Pending Todos

None yet.

### Blockers/Concerns

- [Phase 1] Trancher le chemin des fixtures (`web/tests/fixtures/` ou `web/test/fixtures/`) ; tester la `base` de Vite sous le sous-chemin Pages.
- [Phase 1] Confirmer par la référence corrigée la valeur attendue au Nash pour le Module 2 (FEATURES annonce +1/18 pour J2).
- [Phase 3] Choix à trancher avec l'auteur : profil de J1 par défaut (non Nash recommandé), politique de J2 qui produit l'historique.
- [Phase 4] Spike posterior obligatoire avant l'interface (taille du mélange, seuil, repli Gibbs).
- [Phase 5] Spike de définition de la VOI (horizon) et définition du regret (base de comparaison) obligatoires avant l'interface.

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| *(none)* | | | | |

## Session Continuity

Last session: 2026-12-15T13:11:50.272Z
Stopped at: Phase 4 UI-SPEC approved
Resume file: .planning/phases/04-module-3-posterior-en-ligne-et-partie-humaine/04-UI-SPEC.md

## Deferred Verification

| Phase | State | Resume |
|-------|-------|--------|
| 02 | verification_deferred_human (6 contrôles humains en attente dans 02-UAT.md ; Étienne a choisi de continuer en phase 3 le 2026-12-11) | /gsd-verify-work 02 |
| 03 | verification_deferred_human (6 contrôles humains en attente dans 03-UAT.md ; Étienne a validé la publication de la phase 3 le 2026-12-15, contrôles à faire sur le site en ligne) | /gsd-verify-work 03 |
| 01 | verification_deferred_human (5 contrôles humains en attente dans 01-UAT.md ; Étienne a choisi de continuer en phase 2 le 2026-12-08) | /gsd-verify-work 01 |
