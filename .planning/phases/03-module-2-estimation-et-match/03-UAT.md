---
status: testing
phase: 03-module-2-estimation-et-match
source: [03-VERIFICATION.md]
started: 2026-12-15T12:00:00Z
updated: 2026-12-15T12:00:00Z
---

## Current Test

number: 1
name: Mise en page du module 2 à 390 px, en français puis en anglais
expected: |
  Aucune section ne fait défiler la page horizontalement ; chaque table et chaque graphique tient dans sa région ou y défile
awaiting: user response

## Tests

### 1. Mise en page du module 2 à 390 px, en français puis en anglais
expected: Réglages (#est-reglages, aussi à 1280 px), table de meilleure réponse (défile, première colonne fixe), table du match, courbe EM et graphique des estimations (aussi à 1280 px), historique (colonne fixe), courbe des gains (étiquettes sans chevauchement), table des donnes et répétitions (aussi à 960 px) tiennent sans défilement horizontal de la page
result: [pending]

### 2. Lisibilité sans couleur
expected: †, ‡, « indifférent », carte cachée de l'historique, barre de l'étape E, quatre séries de la courbe des gains et marqueurs naïf / EM / vrai se distinguent en niveaux de gris par forme, mot ou motif
result: [pending]

### 3. Parcours au clavier seul
expected: Tab atteint chaque contrôle du module dans un ordre logique, le lecteur EM se pilote au clavier, Échap ferme une donne et rend le focus, le focus est toujours visible
result: [pending]

### 4. 500 répétitions sur un ordinateur de bureau
expected: La page reste utilisable pendant le calcul (défilement, liens, Arrêter) et le calcul finit en 5 s environ ou moins
result: [pending]

### 5. Relecture de la section « Module 2 » du README
expected: Le texte dit exactement ce que le module montre et ce que la référence Python prouve, y compris la phrase sur les trois flux de la graine
result: [pending]

### 6. Ergonomie au doigt sur téléphone
expected: Curseurs des profils, pastilles, curseur de la courbe des gains et boutons du lecteur utilisables au doigt sans toucher à côté
result: [pending]

## Summary

total: 6
passed: 0
issues: 0
pending: 6
skipped: 0

## Gaps
