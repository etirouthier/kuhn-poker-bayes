# Phase 5: Agents, comparaison et visites guidées - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-26
**Phase:** 05-agents-comparaison-et-visites-guidées
**Areas discussed:** Où jouent les agents, Regret et moyenne sur J1, Horizon de l'agent VOI, Forme des visites guidées

Every answer below chose the recommended option.

---

## Où jouent les agents

| Question | Options | Selected |
|---|---|---|
| Départ | Posterior de l'étape 1 / Prior dès la main 0 | Posterior de l'étape 1 |
| Mains | Les vôtres en parallèle / Partie de longueur fixe | Les vôtres en parallèle |
| Placement | Section #agents après #jouer-j2 / Dans #jouer-j2 | Section #agents |
| Explication | Chiffres et une phrase / Une phrase seulement | Chiffres et une phrase |

## Regret et moyenne sur J1

| Question | Options | Selected |
|---|---|---|
| Base du regret | Meilleure réponse au vrai J1 / Nash | Meilleure réponse au vrai J1 |
| Votre jeu dans la moyenne | Agents seuls, vous en courbe / Rejouer votre stratégie figée | Agents seuls |
| Déroulé des J1 | Même déroulé que la vôtre / Partie courte fixe | Même déroulé |
| Bandes | Les deux distinguées / Incertitude sur la moyenne / Dispersion entre J1 | Les deux |

**Notes:** Claude a précisé ensuite que les J1 sont tirés de la loi de génération (la vérité), les agents utilisant le prior choisi ; l'option présentée disait « tiré du prior choisi ».

## Horizon de l'agent VOI

| Question | Options | Selected |
|---|---|---|
| Horizon | Réglable, quelques valeurs / Fixe affiché / Myope | Réglable |
| ε | Fixe et affiché / Réglable | Fixe et affiché |
| Calcul trop coûteux | Tirages avec marque / Exact seulement | Tirages avec marque |

## Forme des visites guidées

| Question | Options | Selected |
|---|---|---|
| Forme | Encart en tête de module / Bulles sur la page | Encart |
| Devinette | Choix multiple / Curseur | Choix multiple |
| Mémoire | Ouverte la 1re fois puis repliée / Toujours ouverte / Toujours repliée | 1re fois puis repliée |
| État | Prépare puis rend la main / Texte seul | Prépare puis rend la main |

## Claude's Discretion

ε exact, valeurs de l'horizon VOI, nombre de J1 de la moyenne, mise en page de #agents, texte des visites et devinettes, flux aléatoires des agents, fixtures. D-06 (rien dans #agents ne fuit la carte cachée ; regret après la révélation) a été déduit par Claude de l'amendement de D-15 de la phase 4.

## Deferred Ideas

None.
