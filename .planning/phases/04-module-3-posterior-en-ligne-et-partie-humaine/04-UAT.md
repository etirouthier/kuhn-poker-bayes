---
status: testing
phase: 04-module-3-posterior-en-ligne-et-partie-humaine
source: [04-VERIFICATION.md]
started: 2026-12-18T15:00:00Z
updated: 2026-12-18T15:00:00Z
---

## Current Test

number: 1
name: Histogramme Gibbs près des bords
expected: |
  Au-delà de la main 395 (graine par défaut), les densités de φ_R (proche de 1) et de θ_D (proche de 0) restent lisibles
awaiting: user response

## Tests

### 1. Histogramme Gibbs près des bords
expected: Au-delà de la bascule (main 395 avec la graine par défaut), l'escalier de 40 classes de φ_R près de 1 et de θ_D près de 0 se lit sans barre écrasée ni coupée
result: [pending]

### 2. Rapport de révélation sous les trois priors, FR et EN
expected: Après « Révéler J1 », chaque phrase du rapport (couverture, attente selon le prior) est juste et compréhensible avec le prior de la spec, le prior plat et le prior faux
result: [pending]

### 3. Indicateur LIVE-10 à l'étape 2
expected: Après 10 mains sans jamais miser après un check, les φ concernés disent clairement « pas encore d'occasion » ou « non appris avec votre stratégie » ; « alimenté » n'apparaît que si le paramètre a reçu des données
result: [pending]

### 4. Les deux sections à 390 px, au doigt
expected: #apprentissage et #jouer-j2 : tables, six cartes (douze graphiques) et cartes d'action lisibles et utilisables au doigt, sans défilement horizontal de la page
result: [pending]

### 5. Section « Module 3 » du README
expected: Elle ne promet rien que les tests ne montrent (couvertures citées = ligne [04-07] du test de calibration ; Nash après révélation)
result: [pending]

### 6. Pastilles de méthode et neutralité des actions
expected: Les bordures exact / Gibbs se voient sur la vraie page ; aucune action ne semble recommandée (pas de surlignage, pas de tri par valeur)
result: [pending]

### 7. Comportements changés par la revue
expected: Pendant un saut de 100, les cartes d'action de l'étape 2 refusent le geste ; « Arrêter » met fin à la lecture automatique ; avant révélation, aucun nombre de Nash n'apparaît dans #jouer-j2 (DOM compris) ; une partie longue reste réactive
result: [pending]

## Summary

total: 7
passed: 0
issues: 0
pending: 7
skipped: 0
blocked: 0

## Gaps
