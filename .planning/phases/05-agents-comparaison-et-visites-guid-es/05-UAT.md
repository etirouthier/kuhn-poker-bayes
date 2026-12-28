---
status: testing
phase: 05-agents-comparaison-et-visites-guid-es
source: [05-VERIFICATION.md]
started: 2026-12-28T19:45:00Z
updated: 2026-12-28T19:45:00Z
---

## Current Test

number: 1
name: Lancer la moyenne sur 30 J1 dans un vrai navigateur (ordinateur, puis téléphone) avec une partie de 200 mains, puis une partie de 100 mains
expected: |
  Le calcul tourne en tâche de fond sans geler la page, la progression avance, « Arrêter » rend les J1 terminés avec l'étiquette « par tirages », et la durée est du même ordre que la mesure Node (environ 95 s à 200 mains, 36 s à 100 mains)
awaiting: user response

## Tests

### 1. Lancer la moyenne sur 30 J1 dans un vrai navigateur (ordinateur, puis téléphone) avec une partie de 200 mains, puis une partie de 100 mains
expected: Le calcul tourne en tâche de fond sans geler la page, la progression avance, « Arrêter » rend les J1 terminés avec l'étiquette « par tirages », et la durée est du même ordre que la mesure Node (environ 95 s à 200 mains, 36 s à 100 mains)
result: [pending]

### 2. Jouer plus de 50 mains à l'étape 2, révéler J1, puis changer l'horizon VOI (10, 50, 200) et parcourir le curseur de main
expected: Les agents rattrapent les mains jouées (message « rattrape »), le VOI seul rejoue après un changement d'horizon, le curseur partagé reste cohérent entre les trois sous-sections, rien ne se fige sur une longue partie
result: [pending]

### 3. Ouvrir la page à 390 px de large (doigt, pas seulement émulation) et parcourir #agents, #agents-gain, #agents-moyenne et les trois visites
expected: Rien ne déborde, cibles tactiles utilisables, courbes et tableaux lisibles, légende des bandes claire, pictogrammes de séries distinguables sans la couleur
result: [pending]

### 4. Relire les textes FR et EN : règles des cinq agents, phrases « pourquoi cette action », bandeau plug-in contre bayésien, légendes de la moyenne, trois visites et leurs devinettes (dont la justification de answerM3 après CR-B01)
expected: Textes exacts, sans promesse que la VOI gagne ni que plug-in et bayésien diffèrent souvent, ton pédagogique, typographie française correcte
result: [pending]

### 5. Relire la section README « Module 3 du simulateur : agents, comparaison et visites guidées »
expected: Décrit fidèlement le comportement livré (règle d'information cachée, 30 J1, plafond 200 mains, durée mesurée en Node et dépendante de la machine)
result: [pending]

### 6. Sur la première visite d'un module (localStorage vierge), dérouler la visite complète avec le clavier seul, puis activer « mouvement réduit » dans le système
expected: Étapes accessibles au clavier, surbrillance d'un élément réel sans modale ni calque, aucune animation avec mouvement réduit, bouton « Revoir la visite » fonctionnel, partie en cours du module 3 non effacée
result: [pending]

## Summary

total: 6
passed: 0
issues: 0
pending: 6
skipped: 0
blocked: 0

## Gaps
