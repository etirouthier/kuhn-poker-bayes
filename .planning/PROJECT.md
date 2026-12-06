# Kuhn poker bayésien : simulateur interactif

## What This Is

Un simulateur interactif dans le navigateur (site statique sur GitHub Pages, bilingue
français/anglais) qui enseigne les réseaux bayésiens avec le Kuhn poker. Il sert de
brique pour une future formation à la causalité et aux modèles graphiques. Il compte trois
modules : (1) l'inférence dans un réseau connu, visualisée comme un flux de probabilités ;
(2) l'estimation hors ligne de la CPD d'un adversaire à partir de parties passées, puis un
match joué avec la stratégie préparée ; (3) l'apprentissage bayésien en ligne de la CPD
de l'adversaire, avec le dilemme exploration/exploitation.

Le code Python existant (`kuhn_bayes/`) modélise déjà le jeu, simule des donnes vues par
J2 et estime les CPD de J1 (naïf, EM, Gibbs). Il sert de base et de référence au simulateur.

## Core Value

L'apprenant **voit** le raisonnement probabiliste à l'œuvre sur un jeu concret, de
l'inférence à l'apprentissage puis à la décision, avec des calculs exacts et justes. Une
animation fausse ou approximative sans le dire serait pire que pas d'animation.

## Requirements

### Validated

<!-- Inferred from the existing code (see .planning/codebase/). -->

- ✓ Modèle du Kuhn poker vu par J2 : 3 cartes, carte de J1 révélée seulement à l'abattage — existing (`kuhn_bayes/model.py`)
- ✓ Probabilités exactes de chaque séquence d'actions en fractions (`outcomes()`, `hidden_probability()` = 11/27 à l'équilibre α = 1/6) — existing
- ✓ Simulation reproductible de donnes (graine explicite) avec J1 et J2 paramétrables — existing (`simulate()`)
- ✓ Estimateur naïf sur les donnes révélées, et démonstration de son biais — existing (`naive()`)
- ✓ EM pour les données manquantes MAR, en maximum de vraisemblance ou MAP avec prior Beta — existing (`em()`)
- ✓ Échantillonneur de Gibbs du posterior bayésien avec intervalles de crédibilité — existing (`gibbs()`, `summarize()`)
- ✓ Tests unitaires (stdlib `unittest`) sur les probabilités exactes et la précision des estimateurs — existing (`tests/test_kuhn.py`)

### Active

**Socle**
- [ ] Site statique bilingue (FR/EN, sélecteur de langue) publié sur GitHub Pages, utilisable sans installation
- [ ] Moteur de jeu et d'inférence côté navigateur dont les résultats concordent avec la référence Python (probabilités exactes, EM, Gibbs)
- [ ] J1 est toujours **stationnaire** : CPD fixe (θ_c = P(mise | c), φ_c = P(suit | c, check puis mise)), qui ne s'adapte pas à J2

**Module 1 : inférence et espérance de gain**
- [ ] Point de vue de J2 : avec sa carte (ex. une Dame), la CPD de J1 connue et l'action observée de J1 (ex. mise), calculer le posterior sur la carte de J1 et l'espérance de gain de chaque coup de J2
- [ ] Point de vue extérieur : à partir des coups observés de J1 et J2, estimer la probabilité que J2 gagne
- [ ] Élimination de variables visualisée comme un flux de probabilités animé sur le graphe, avec les facteurs et tables consultables au clic
- [ ] Passage de messages sur l'**arbre de cliques** du réseau (le réseau n'est pas un polyarbre : C1 → C2 → A2 et C1 → A1 → A2 forment une boucle), animé, tables au clic
- [ ] Les deux méthodes donnent le même résultat, et la page le montre

**Module 2 : préparation hors ligne (non bayésienne)**
- [ ] Étape 1, estimation : J2 observe un historique de parties de J1 et estime sa CPD, avec ou sans valeurs manquantes (cartes cachées quand quelqu'un se couche) ; comparaison naïf contre EM, biais du naïf rendu visible
- [ ] Étape 2, match : calculer la meilleure réponse de J2 à la CPD estimée, jouer le match et mesurer le gain, comparé à la stratégie de Nash et à l'oracle qui connaît la vraie CPD

**Module 3 : apprentissage bayésien en ligne**
- [ ] J1 est tiré au hasard (depuis un prior) et sa CPD est cachée ; on la découvre en jouant
- [ ] Posterior sur la CPD de J1, à partir d'un prior, mis à jour main après main et visualisé en direct (données manquantes comprises)
- [ ] L'apprenant joue J2 lui-même et voit son posterior évoluer
- [ ] Des agents automatiques jouent avec quatre stratégies : glouton (meilleure réponse à la moyenne a posteriori), ε-glouton, Thompson, valeur de l'information (tient compte de ce que l'action révèle : abattage, observation de φ)
- [ ] Comparaison du gain cumulé (et du regret) de l'apprenant et des agents

### Out of Scope

- Adversaire non stationnaire ou adaptatif (qui apprend J2) — choix explicite : J1 reste stationnaire pour isoler l'apprentissage des paramètres
- Propagation de croyances de Pearl / boucles (loopy BP) — on montre l'arbre de cliques, exact sur ce réseau
- Variantes du jeu (plus de 3 cartes, plus de 2 joueurs, Leduc) — le Kuhn suffit au propos pédagogique
- Backend, comptes utilisateurs, sauvegarde de progression — site statique sans serveur
- Contenu de cours complet (textes, exercices notés) — le simulateur est une brique ; la formation viendra plus tard
- Données de vraies parties — on travaille sur des données simulées

## Context

- **Projet existant** : bibliothèque Python 3.11 stdlib (`kuhn_bayes/model.py`, `kuhn_bayes/estimate.py`), trois scripts CLI, tests `unittest`. Carte détaillée dans `.planning/codebase/`.
- **Référence théorique** : Koller & Friedman, *Probabilistic Graphical Models* (2009) : ch. 9 (élimination de variables), ch. 10 (arbres de cliques), ch. 17 (estimation des paramètres), ch. 19 (données partiellement observées).
- **Réseau** : `C1 → C2`, `C1 → A1`, `(C2, A1) → A2`, `(C1, A1, A2) → A3`. Équilibre de Nash avec α = 1/6 : θ = V 1/6, D 0, R 1/2 ; φ = V 0, D 1/2, R 1.
- **Workspace** : le projet sert l'axe causalité / LinkedIn (projet Linear P-ETI-3, réseaux bayésiens) et préfigure les formations ludiques visées à terme (simulations interactives, jeux). Un module abouti peut servir d'accroche à un post.
- **Problèmes connus du code** (voir `.planning/codebase/CONCERNS.md`) : crash Gibbs si burn-in ≥ itérations ou prior nul ; α hors de [0, 1/3] accepté ; EM sans critère de convergence ; IC à 95 % de φ_R qui exclut la vraie valeur dans le résultat de référence ; arbre de jeu codé deux fois.
- **Public** : chercheurs, étudiants et data scientists ; ils acceptent la difficulté si le calcul est rigoureux.

## Constraints

- **Hébergement** : site statique sur GitHub Pages — lien partageable, aucun serveur
- **Exactitude** : chaque nombre affiché doit être juste et concorder avec la référence Python — le premier critère de décision du workspace est l'exactitude
- **Langue** : interface bilingue FR/EN ; le code et les noms du domaine Python existants restent en français (V, D, R ; mise, check, suit, couche)
- **Modèle** : J1 stationnaire dans les trois modules
- **Technologie web** : moteur TypeScript strict (Svelte + Vite), validé contre des fixtures exportées par la référence Python

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Page web autonome plutôt que notebook | Formation ludique, sans installation, partageable | — Pending |
| GitHub Pages | Lien public stable, gratuit, sans serveur | — Pending |
| J1 stationnaire | Isoler l'apprentissage des paramètres ; l'adversaire adaptatif est un autre sujet | — Pending |
| Passage de messages sur arbre de cliques | Le réseau a une boucle ; l'arbre de cliques reste exact (K&F ch. 10) | — Pending |
| Module 1 en flux animé, tables au clic | Visuel d'abord, détail disponible sans encombrer | — Pending |
| Module 2 en deux étapes (estimation, puis match) | Relier l'estimation à la décision et au gain | — Pending |
| Module 3 : J1 tiré au hasard et caché | L'apprenant doit vraiment découvrir l'adversaire | — Pending |
| Module 3 : l'apprenant joue et des agents jouent | Comparer l'intuition humaine aux stratégies formelles | — Pending |
| Quatre agents : glouton, ε-glouton, Thompson, valeur de l'info | Couvrir le spectre exploration/exploitation | — Pending |
| Interface bilingue FR/EN | Toucher aussi un public international | — Pending |
| Moteur web réécrit en TypeScript, Python comme oracle par fixtures (pas de Pyodide en v1) | Pyodide ~7 MB et démarrage lent ; VE, arbre de cliques et agents sont du code neuf de toute façon (recherche) | — Pending |
| Module 2 : J1 exploitable par défaut, Nash comme cas étiqueté | À Nash, la meilleure réponse ne gagne rien de plus que Nash | — Pending |
| Module 3 : l'apprenant choisit son prior (bien ou mal spécifié) | Montrer l'effet d'un prior mal spécifié | — Pending |
| Égalités d'espérance : « indifférent » et tirage au hasard | Rendre l'indifférence visible sans biais de règle | — Pending |
| Module 3 commence sans exploration (stratégie fixe) | Séparer apprentissage passif et choix exploration/exploitation | — Pending |
| v1 = les trois modules jouables de bout en bout | La progression complète compte plus que la finition | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-06 after requirements definition*
