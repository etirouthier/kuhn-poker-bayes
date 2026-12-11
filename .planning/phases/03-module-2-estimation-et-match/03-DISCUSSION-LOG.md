# Phase 3: Module 2, estimation et match - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-11
**Phase:** 03-module-2-estimation-et-match
**Areas discussed:** J1 par défaut et J2 de l'historique, Réglages de l'EM et du naïf, Le match, Placement et répétitions

---

## J1 par défaut et J2 de l'historique

| Question | Options | Choix |
|---|---|---|
| Profil de J1 par défaut | Bluffeur / Trop prudent / Collant | Bluffeur |
| Stratégie de J2 de l'historique | Nash par défaut + curseurs / Nash fixe / Profils nommés | Nash par défaut + curseurs |
| État de J1 | Propre au module 2 / Partagé avec le calculateur | Propre au module 2 |

## Réglages de l'EM et du naïf

| Question | Options | Choix |
|---|---|---|
| Prior | Vraisemblance seule / Prior en option | Vraisemblance seule |
| Paramètre sans donnée | « Aucune donnée » + meilleure réponse signalée / Bloquer la meilleure réponse | « Aucune donnée » + signalement |
| Estimations préparées | EM et naïf / EM seul | EM et naïf |
| Arrêt et départ | Départ 1/2, gain < 1e-9, 200 itérations max / Départ réglable | Départ 1/2, gain < 1e-9, 200 max |

Note : la question des estimations préparées mentionnait « cinq lignes », mais elle en énumérait quatre (EM, naïf, Nash, oracle). CONTEXT.md retient ces quatre lignes.

## Le match

| Question | Options | Choix |
|---|---|---|
| Donnes | Neuves et communes à toutes les stratégies / Celles de l'historique | Neuves et communes |
| Qui joue | Simulation automatique parcourable / L'apprenant joue aussi | Simulation automatique |
| Taille et IC | Réglable 100 à 10 000 (défaut 1 000), espérance exacte, IC de la moyenne et de l'écart à Nash / Taille fixe, IC de la moyenne | Réglable, avec les deux IC |

## Placement et répétitions

| Question | Options | Choix |
|---|---|---|
| Placement | Une section #estimation en trois étapes / Deux sections #estimation et #match | **Deux sections** (contre la recommandation) |
| Graine | Champ et bouton « nouveau tirage » / Champ et URL | Champ et bouton |
| Répétitions | Nuage par taille d'historique / Une taille, histogrammes | Nuage par taille d'historique |

## Claude's Discretion
- Les tailles d'historique et le nombre de répétitions par défaut, après mesure du coût (Web Worker ou non).
- La forme de l'IC, nommée dans l'UI.
- Le rendu de l'étape E, de l'historique parcourable et de la mise en page à 390 px.

## Deferred Ideas
- La graine dans l'URL.
- Le départ de l'EM réglable.
- Le prior Bêta dans le module 2.
- L'apprenant qui joue J2 dans le match.
