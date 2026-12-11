---
status: testing
phase: 02-module-1-inf-rence-visualis-e
source: [02-VERIFICATION.md]
started: 2026-12-11T11:00:00Z
updated: 2026-12-11T11:00:00Z
---

## Current Test

number: 1
name: Parcours complet de #inference au clavier seul, à 390 px puis à 1280 px
expected: |
  Tab atteint chaque contrôle (lecteur, ordre, facteurs, cliques, tables, fréquences, curseurs de J2) dans un ordre logique, Entrée/Espace/Échap fonctionnent, le focus est toujours visible
awaiting: user response

## Tests

### 1. Parcours complet de #inference au clavier seul, à 390 px puis à 1280 px
expected: Tab atteint chaque contrôle (lecteur, ordre, facteurs, cliques, tables, fréquences, curseurs de J2) dans un ordre logique, Entrée/Espace/Échap fonctionnent, le focus est toujours visible
result: [pending]

### 2. « Réduire les animations » activé dans le système, à 390 px
expected: Mention affichée une fois par lecteur, lecture sans aucun mouvement (flux tiretés immobiles, pointes présentes), tous les contrôles utilisables
result: [pending]

### 3. Lisibilité sans couleur
expected: États de nœud, traits (repos, impliqué, flux), rôle créé/utilisé, cases « même carte » / « écartée », pastille de vitesse choisie : tous se distinguent en niveaux de gris par icône, mot ou épaisseur
result: [pending]

### 4. Mise en page à 390 px
expected: Barre de contrôle sur deux lignes, étagère et bulle dans le flux, comparaison des ordres en une colonne, pile clique 1 / séparateur / clique 2 lisible sans recouvrement, tables de concordance et de loi jointe qui défilent dans leur région sans défilement horizontal de la page
result: [pending]

### 5. Ergonomie au doigt
expected: Boutons « ≈ » des effectifs, curseurs de J2, jetons de A3 et pastilles utilisables au doigt sans toucher à côté
result: [pending]

### 6. Flux animés pendant la lecture
expected: Les tirets des arcs en flux bougent en lecture, restent immobiles en pause et en mouvement réduit
result: [pending]

## Summary

total: 6
passed: 0
issues: 0
pending: 6
skipped: 0

## Gaps
