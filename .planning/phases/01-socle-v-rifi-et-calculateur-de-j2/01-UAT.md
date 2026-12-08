---
status: testing
phase: 01-socle-v-rifi-et-calculateur-de-j2
source: [01-VERIFICATION.md]
started: 2026-12-08T11:00:00Z
updated: 2026-12-08T11:00:00Z
---

## Current Test

number: 1
name: Passage téléphone réel et ordinateur sur le site en ligne (https://etirouthier.github.io/kuhn-poker-bayes/), en français puis en anglais
expected: |
  La page s'ouvre sans installation, la bascule FR/EN garde carte, CPD et action, aucun défilement horizontal, les contrôles se manipulent au pouce
awaiting: user response

## Tests

### 1. Passage téléphone réel et ordinateur sur le site en ligne (https://etirouthier.github.io/kuhn-poker-bayes/), en français puis en anglais
expected: La page s'ouvre sans installation, la bascule FR/EN garde carte, CPD et action, aucun défilement horizontal, les contrôles se manipulent au pouce ; le calculateur affiche « indifférent » pour (D, mise) à α = 1/6
result: [pending]

### 2. Lisibilité des fractions empilées (composant Frac) dans la table de Bayes et le tableau d'espérance, à 390 px et sur ordinateur
expected: Numérateur et dénominateur se lisent sans effort, le signe moins et le drapeau ≈ en mode décimal sont distincts
result: [pending]

### 3. Bandeau sticky à 390 px : bascule fraction/décimal et bascule de langue sur une seule ligne
expected: Une ligne de 60 px, aucune coupure de libellé en français comme en anglais
result: [pending]

### 4. Table de poker et figures à 390 px, dont le libellé « J2 se couche » dans l'arbre de jeu (WR-05)
expected: Aucun libellé tronqué ni chevauché ; le libellé de feuille suit le champ folder du moteur (0 abattage, 2 J2 se couche, 1 J1 se couche)
result: [pending]

### 5. Ergonomie des curseurs (alpha et six curseurs au pas de 1/12) sur écran tactile et au clavier
expected: Cibles assez grandes, valeur exacte annoncée (aria-valuetext), bascule en « Libre » dès qu'on touche un curseur
result: [pending]

### 6. Arbitrer l'écart avec UI-SPEC sur l'ordre de tabulation de PokerTable
expected: Décision : garder l'ordre actuel du DOM ou suivre 01-UI-SPEC.md
result: pass
source: Étienne, 2026-12-08 : ordre de lecture conservé (siège de J1, jetons de J1, puis cartes de J2) ; 01-UI-SPEC.md mis à jour (12f044e)

### 7. Relancer l'e2e Playwright sur HEAD après les correctifs de revue WR-01 à WR-06
expected: 116 tests verts sur HEAD ; le site en ligne est rebuild avec les correctifs
result: pass
source: poussé avec l'accord d'Étienne ; run CI 48037310797 sur 12f044e, jobs reference, web (Playwright compris) et deploy verts ; check-dist --url OK

## Summary

total: 7
passed: 2
issues: 0
pending: 5
skipped: 0
blocked: 0

## Gaps
