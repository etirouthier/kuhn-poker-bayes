# Phase 1: Socle vérifié et calculateur de J2 - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-06
**Phase:** 1-Socle vérifié et calculateur de J2
**Areas discussed:** Écran du calculateur, Saisie de la CPD de J1, Espérance de gain, Référence Python

---

## Écran du calculateur

| Option | Description | Selected |
|--------|-------------|----------|
| Table de poker | Cartes et jetons cliquables, comme en partie | ✓ |
| Arbre de jeu cliquable | Clic sur le nœud de décision de J2 | |
| Formulaire simple | Deux sélecteurs | |

| Option | Description | Selected |
|--------|-------------|----------|
| Table de Bayes | Prior × vraisemblance → normalisation, en fractions | ✓ |
| Résultat seul | Barres par carte | |

| Option | Description | Selected |
|--------|-------------|----------|
| Langue du navigateur | FR si navigateur FR, sinon EN ; bascule visible | ✓ |
| Français toujours | | |

| Option | Description | Selected |
|--------|-------------|----------|
| J / Q / K en anglais | Ids internes V/D/R | ✓ |
| Symboles neutres | | |

**Remarque libre de l'utilisateur :** « Il faut expliquer les règles avant le module 1. »

| Option | Description | Selected |
|--------|-------------|----------|
| Arbre + main jouable | Texte court, arbre avec gains, une main jouée contre J1 | ✓ |
| Texte + arbre | Page statique | |
| Pas à pas illustré | Écrans successifs sur une main exemple | |

| Option | Description | Selected |
|--------|-------------|----------|
| Réseau après les règles | Variables, arcs, définition de θ et φ | ✓ |
| Réseau au module 1 | | |

| Option | Description | Selected |
|--------|-------------|----------|
| Montrer les deux cas | Main révélée et main cachée | |
| Une phrase suffit | Approfondi au module 2 | ✓ |

---

## Saisie de la CPD de J1

| Option | Description | Selected |
|--------|-------------|----------|
| Nash + 4 caricatures | Nash, Bluffeur, Passif, Trop prudent, Collant | ✓ |
| Nash + 2 profils | Nash, Agressif, Passif | |
| À toi de voir | | |

| Option | Description | Selected |
|--------|-------------|----------|
| Curseurs en fractions | Pas exacts (~1/12) | ✓ |
| Curseurs + saisie | Fraction quelconque | |
| Curseurs décimaux | Pas de 0,01 | |

| Option | Description | Selected |
|--------|-------------|----------|
| Curseur α | α ∈ [0, 1/3] | ✓ |
| α = 1/6 fixé | | |

| Option | Description | Selected |
|--------|-------------|----------|
| J2 Nash fixe en phase 1 | Réglable au module 2 | ✓ |
| J2 réglable dès maintenant | | |

---

## Espérance de gain

| Option | Description | Selected |
|--------|-------------|----------|
| Gain net | Ante compris, somme nulle | ✓ |
| Pot gagné | | |

| Option | Description | Selected |
|--------|-------------|----------|
| Tableau par carte | Posterior × gain, réponse de J1 via φ | ✓ |
| Résultat seul | | |

| Option | Description | Selected |
|--------|-------------|----------|
| Mise en avant + écart | Icône et texte, « indifférent » si égalité | ✓ |
| Neutre | | |

| Option | Description | Selected |
|--------|-------------|----------|
| Ligne valeur de la partie | Gain moyen par main | |
| Non | Rester sur la décision courante | ✓ |

---

## Référence Python

| Option | Description | Selected |
|--------|-------------|----------|
| ValueError | « Pas de donnée » = None | ✓ |
| Sentinelles | | |

| Option | Description | Selected |
|--------|-------------|----------|
| Unifier l'arbre | Une seule définition avec gains | ✓ |
| Garder + tester | | |

| Option | Description | Selected |
|--------|-------------|----------|
| Expliquer l'effet de bord dans le README | | ✓ |
| Ne pas toucher | | |

| Option | Description | Selected |
|--------|-------------|----------|
| Packaging minimal | pyproject, .python-version 3.11 | ✓ |
| Non | | |

---

## Claude's Discretion

- Valeurs des quatre profils caricaturaux ; pas des curseurs.
- Présentation visuelle (table, arbre, réseau) ; organisation du dépôt web ; liste des fixtures ; forme de la main jouable.

## Deferred Ideas

- Ligne « valeur de toute la partie » → module 2.
- Illustration des mains à carte cachée → module 2.
- Stratégie de J2 réglable → module 2.
