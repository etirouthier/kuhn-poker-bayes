---
gsd_state_version: "1.0"
current_phase: 1
current_phase_name: Socle vérifié et calculateur de J2
status: executing
stopped_at: Phase 1 UI-SPEC approved
last_updated: "2026-12-07T10:31:43.238Z"
last_activity: 2026-12-06
last_activity_desc: Feuille de route créée (5 phases, 41/41 exigences v1 rattachées)
state_head: cdfeed4ed97c71e1974538f29cc2d53c50d9c045
progress:
  total_phases: 5
  completed_phases: 0
  total_plans: 18
  completed_plans: 0
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-06)

**Core value:** L'apprenant voit le raisonnement probabiliste à l'œuvre sur un jeu concret, de l'inférence à l'apprentissage puis à la décision, avec des calculs exacts et justes.
**Current focus:** Phase 1, Socle vérifié et calculateur de J2

## Current Position

Phase: 1 (Socle vérifié et calculateur de J2) — READY TO EXECUTE
Plan: 0 of TBD in current phase
Status: Ready to execute
Last activity: 2026-12-06 — Feuille de route créée (5 phases, 41/41 exigences v1 rattachées)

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

Last session: 2026-12-07T09:45:11.959Z
Stopped at: Phase 1 UI-SPEC approved
Resume file: .planning/phases/01-socle-v-rifi-et-calculateur-de-j2/01-UI-SPEC.md
