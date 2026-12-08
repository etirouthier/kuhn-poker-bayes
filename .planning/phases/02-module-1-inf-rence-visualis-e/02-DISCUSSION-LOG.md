# Phase 2: Module 1, inférence visualisée - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-08
**Phase:** 02-module-1-inf-rence-visualis-e
**Areas discussed:** Placement, Requête, Stratégie de J2, Fréquences, Affichage de l'élimination, Ordre, Concordance, Messages

---

## Placement

| Option | Description | Selected |
|--------|-------------|----------|
| Section #inference (recommandé) | Même page, même état, un seul lien | ✓ |
| Page séparée | Deuxième page, état à transporter, deux URL | |

**User's choice:** Section #inference

## Requête

| Option | Description | Selected |
|--------|-------------|----------|
| Évidence libre | Évidence cochée sur C2, A1, A2, A3 et variable requête au choix | |
| Même que le calculateur | P(C1 \| carte de J2, action de J1) | ✓ |

**User's choice:** Même que le calculateur

## Stratégie de J2 (point de vue extérieur)

| Option | Description | Selected |
|--------|-------------|----------|
| Curseurs réglables | Anticipe le module 2, six curseurs de plus | ✓ |
| Nash fixe | Cohérent avec D-10, influence de J2 seulement racontée | |

**User's choice:** Curseurs réglables

## Fréquences naturelles

| Option | Description | Selected |
|--------|-------------|----------|
| 1 000 arrondi avec ≈ | Formulation habituelle, arrondis signalés, fraction exacte à un clic | ✓ |
| Effectif exact | Plus petit nombre de donnes donnant des effectifs entiers | |

**User's choice:** 1 000 arrondi avec ≈

## Affichage de l'élimination

| Option | Description | Selected |
|--------|-------------|----------|
| Panneau de facteurs | Tables multipliées et sommées à côté d'un graphe fixe | |
| Sur la figure du réseau | Flux le long des arcs, facteurs en bulles au clic | ✓ |
| Les deux, synchronisés | Graphe animé et panneau, plus lourd sur mobile | |

**User's choice:** Sur la figure du réseau

## Ordre d'élimination

| Option | Description | Selected |
|--------|-------------|----------|
| Liste réordonnable | Liberté totale | |
| Ordres prédéfinis et libre | Ordres nommés plus un mode libre | ✓ |

**User's choice:** Ordres prédéfinis et libre

## Concordance

| Option | Description | Selected |
|--------|-------------|----------|
| Fractions finales | Trois méthodes côte à côte, même fraction, vérification « = » | ✓ |
| Comparaison détaillée | Aligne aussi Z et les marges non normalisées | |

**User's choice:** Fractions finales

## Messages non normalisés

| Option | Description | Selected |
|--------|-------------|----------|
| Brut avec masse totale | Fractions brutes étiquetées « non normalisé », masse totale | ✓ |
| Brut et normalisé | Version normalisée à côté | |

**User's choice:** Brut avec masse totale

---

## Decided autonomously

[auto] [Moteur] — Q: "Où vivent les calculs d'inférence" → Selected: "Moteur web pur, fractions exactes, même réseau" (reversible technical — decided autonomously: code interne testé contre la référence)
[auto] [Animation] — Q: "Comment l'animation est produite" → Selected: "Trace d'étapes ; affichage fonction de (trace, étape), sans nombre en dur" (reversible technical — decided autonomously: simple couche de présentation)
[auto] [Accessibilité] — Q: "Mouvement réduit" → Selected: "Étapes instantanées, contrôles conservés" (reversible technical — decided autonomously: réglage CSS et JS)
[auto] [Référence] — Q: "Valider les nouveaux nombres" → Selected: "Fixtures Python pour P(J2 gagne) et la loi jointe ; comparaison des trois méthodes web" (reversible technical — decided autonomously: même mécanique qu'en phase 1)
[auto] [Taille des facteurs] — Q: "Ce qu'on appelle taille" → Selected: "Nombre de cases, produit des tailles des domaines" (reversible technical — decided autonomously: simple définition)

## Claude's Discretion

- Ordres nommés et libellés ; mise en page à 390 px ; rendu de la loi jointe.

## Deferred Ideas

- Requête libre (évidence et variable au choix).
