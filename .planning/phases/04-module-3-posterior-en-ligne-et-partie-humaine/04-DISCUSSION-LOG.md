# Phase 4: Module 3, posterior en ligne et partie humaine - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in 04-CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-15
**Phase:** 04-module-3-posterior-en-ligne-et-partie-humaine
**Areas discussed:** Loi de génération et priors, Étape 1 : observation, Affichage du posterior, Étape 2 : partie humaine

---

## Loi de génération et priors

| Question | Options | Choix |
|---|---|---|
| Loi de génération | Bêta plausible par paramètre (recommandé) ; uniforme Bêta(1, 1) ; réglable par l'apprenant | Bêta plausible par paramètre |
| Priors proposés | loi de génération ; uniforme ; trop confiant et décalé ; libre par curseurs | d'abord « loi de génération » seule |
| Relance (LIVE-02 exige un prior mal spécifié) | un seul prior mal spécifié (recommandé) ; ajouter aussi l'uniforme ; retirer LIVE-02 | ajouter aussi l'uniforme → trois priors |
| Révélation | vérité sur le posterior (recommandé) ; table vérité/estimation ; les deux | vérité sur le posterior |

## Étape 1 : observation

| Question | Options | Choix |
|---|---|---|
| Stratégie fixe de J2 | Nash réglable par curseurs (recommandé) ; Nash seulement ; profils nommés | Nash seulement |
| Rythme | lecteur avec pas à pas (recommandé) ; bouton « main suivante » | lecteur |
| Durée maximale | 500 (recommandé) ; 200 ; 1 000 | 500 |
| Exact / Gibbs | exact tant que possible (recommandé) ; exact et Gibbs à côté | exact tant que possible |

## Affichage du posterior

| Question | Options | Choix |
|---|---|---|
| Graphique | densités + bandes (recommandé) ; densités ; bandes | densités + bandes |
| Intervalle | équiqueue 95 % (recommandé) ; HPD 95 % ; niveau réglable | équiqueue 95 % |
| Badge | sur chaque nombre et graphique (recommandé) ; un par section | sur chaque nombre et graphique |
| Main cachée | répartition sur les cartes (recommandé) ; mention seulement | mention seulement |

## Étape 2 : partie humaine

| Question | Options | Choix |
|---|---|---|
| Aide | espérances + intervalles sans conseil (recommandé) ; + action conseillée ; aide masquable | sans conseil |
| Durée | libre, révélation à la demande (recommandé) ; 30 mains ; 100 mains | libre |
| Enchaînement | nouveau J1 (recommandé) ; même J1, posterior continu ; au choix | même J1, posterior continu |
| Gain | cumulé + Nash (recommandé) ; cumulé seulement | cumulé + Nash |

## Claude's Discretion

- Placement dans la page, paramètres (a, b) exacts des Bêta, seuil de bascule exact → Gibbs (spike), flux de la graine.

## Deferred Ideas

- Prior libre par curseurs ; curseurs de J2 à l'étape 1 ; détail de la répartition d'une main cachée ; Gibbs à côté de l'exact.

## Correction après discussion

- D-04 corrigé par Claude : φ_c est indexé par la carte de J1 ; sous Nash, J2 mise après un check avec le Valet et le Roi, donc les 6 paramètres sont apprenables à l'étape 1.
