# Phase 2: Module 1, inférence visualisée - Context

**Gathered:** 2026-12-08
**Status:** Ready for planning

<domain>
## Phase Boundary

L'apprenant voit comment se calculent le posterior et les espérances de la phase 1. L'élimination de variables s'anime comme un flux de probabilités sur la figure du réseau. Les messages circulent sur l'arbre de cliques ({C1, C2, A1, A2} et {C1, A1, A2, A3}, séparateur {C1, A1, A2}). La page montre que l'élimination, l'arbre de cliques et l'énumération donnent exactement la même fraction. Le module ajoute le point de vue extérieur (probabilité que J2 gagne à partir des coups observés), la loi jointe C1 × C2 et une vue en fréquences naturelles. Chaque animation se pilote (lecture/pause, pas suivant et précédent, vitesse, remise à zéro), tout se fait au clavier, la préférence « mouvement réduit » est respectée, et la couleur n'est jamais le seul signal. Exigences : INF-03 à INF-09, WEB-06, WEB-08. L'estimation (module 2) et l'apprentissage en ligne (module 3) restent hors périmètre.

</domain>

<decisions>
## Implementation Decisions

### Placement
- Le module 1 est une nouvelle section de la page unique, ancre `#inference`, placée après le calculateur, avec un lien dans la navigation. Il partage l'état du calculateur (carte de J2, profil et curseurs de J1, action observée). — **Reversibility:** costly — l'ancre fait partie du lien public partagé et l'état partagé structure les composants ; changer de page plus tard demande de transporter l'état et de maintenir deux URL.

### Requête de l'élimination de variables
- L'élimination calcule la même requête que le calculateur : P(C1 | carte de J2, action de J1), avec l'évidence reprise du calculateur (store de scénario). Les variables non observées (A2, A3) font partie du réseau éliminé, ce qui rend l'ordre d'élimination significatif.

### Point de vue extérieur
- La stratégie de J2 se règle par curseurs (même mécanique exacte que les curseurs de J1, au pas de 1/12), avec Nash comme valeur par défaut. La CPD de J2 entre visiblement dans le calcul de la probabilité que J2 gagne. Cela anticipe le module 2, où la stratégie de J2 devient réglable (D-10 de la phase 1).

### Fréquences naturelles
- La vue garde la formulation « sur 1 000 donnes ». Un effectif qui n'est pas entier s'affiche arrondi avec le drapeau ≈. La fraction exacte reste accessible en un clic, conformément à la règle de la phase 1 : aucune valeur arrondie présentée comme exacte (WEB-07).

### Affichage de l'élimination de variables
- L'élimination s'anime sur la figure du réseau existante (`NetworkFigure`) : les probabilités circulent le long des arcs, et chaque facteur s'ouvre en bulle au clic (INF-04).

### Ordre d'élimination
- Quelques ordres nommés (par exemple « bon », « mauvais », topologique), plus un mode libre. Changer d'ordre montre la taille des facteurs intermédiaires changer (INF-05).

### Concordance des méthodes
- Les trois méthodes (élimination, arbre de cliques, énumération) s'affichent côte à côte avec la même fraction exacte finale et une vérification explicite « = » (INF-07).

### Messages non normalisés
- Les messages de l'arbre de cliques s'affichent en fractions brutes, étiquetés « non normalisé », avec leur masse totale. Aucune version normalisée n'est placée à côté, pour ne pas les faire passer pour des lois (INF-06).

### Decided autonomously
- [Moteur] Q: 'Où vivent les calculs d'inférence' → Selected: 'Dans le moteur web pur (src/core), en fractions exactes, à partir du même réseau que la phase 1' — code interne, testé contre la référence.
- [Animation] Q: 'Comment l'animation est produite' → Selected: 'Le moteur produit une trace d'étapes ; l'affichage est une fonction de (trace, numéro d'étape), sans aucun nombre écrit en dur dans la couche d'animation' — simple couche de présentation.
- [Accessibilité] Q: 'Préférence mouvement réduit' → Selected: 'Les étapes s'affichent d'un coup, sans transition ; les contrôles restent tous disponibles' — simple réglage CSS et JS.
- [Référence] Q: 'Valider les nouveaux nombres' → Selected: 'La référence Python ajoute la probabilité que J2 gagne et la loi jointe à ses fixtures ; l'élimination, l'arbre de cliques et l'énumération côté web sont comparés à ces fixtures' — même mécanique de fixtures qu'en phase 1.
- [Taille des facteurs] Q: 'Ce qu'on appelle taille' → Selected: 'Le nombre de cases du facteur, produit des tailles des domaines de ses variables, affiché avec la formule' — simple définition.

### Claude's Discretion
- Les ordres nommés exacts et leurs libellés.
- La mise en page à 390 px de la figure animée et des bulles de facteurs.
- Le rendu de la loi jointe C1 × C2 (tableau 3 × 3 avec les cases impossibles visibles).

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `web/src/core/kuhn/network.ts` : `kuhnNetwork`, `PARENTS`, les cinq CPD, `joint`, `hiddenProbability`.
- `web/src/core/bn/factor.ts` : `Factor` avec `sumOut`, qui n'était utilisé que par les tests jusqu'ici.
- `web/src/core/num/rational.ts` et `field.ts` : `Rational` exact sur BigInt, `RationalField` et `FloatField`.
- `web/src/core/kuhn/calculator.ts` : `bayesTable`, `actionValues`, `bestResponse`. `payoff.ts` : `payoffs`, `gameValue`, `leafPaths`. `tree.ts` : `leafSummaries`.
- `web/src/core/kuhn/presets.ts` : curseurs au pas de 1/12 et `assertGridValue`, réutilisables pour les curseurs de J2.
- `web/src/ui/NetworkFigure.svelte` : figure SVG du réseau, une arête `data-edge` par paire de `PARENTS`, à animer.
- `web/src/ui/Frac.svelte` : seul composant qui affiche les nombres du moteur (`signed`, drapeau ≈, `data-value`). `format.ts` pour les décimales localisées.
- `web/src/state/scenario.svelte.ts` : état partagé (profil, curseurs, c2, a1, affichage).
- La référence Python `kuhn_bayes/` et `scripts/export_fixtures.py`, avec des invariants vérifiés avant toute écriture.

### Established Patterns
- Le moteur est pur (`purity.test.ts` : aucun global du navigateur, ni `Date.now`, ni hasard global).
- Les nombres sont rationnels de bout en bout et comparés aux fixtures Python sous forme de chaînes exactes.
- Les dictionnaires FR/EN sont typés et vérifiés clé par clé ; l'anglais utilise P1/P2.
- Tests : Vitest pour le moteur et le rendu, Playwright e2e en CI uniquement (Chromium ne tourne pas dans le conteneur).

### Integration Points
- `App.svelte` : la navigation par ancres natives (`#regles`, `#main-jouable`, `#reseau`, `#calculateur`) reçoit `#inference`.
- Le store de scénario fournit l'évidence et la CPD de J1 ; la CPD de J2 réglable vient s'y ajouter.
- La CI déploie sur Pages après les jobs `reference` et `web`.

</code_context>

<specifics>
## Specific Ideas

- La recherche de phase est d'ordre UI et non algorithmique : animer un flux de probabilités sur deux cliques, et rendre des messages non normalisés sans les faire passer pour des probabilités. `/gsd-ui-phase` est recommandé avant la planification.
- Les nombres doivent rester exacts et cohérents avec ce qu'affiche le calculateur : le posterior obtenu par élimination doit être la fraction même de la table de Bayes.

</specifics>

<deferred>
## Deferred Ideas

- Les cinq contrôles humains de la phase 1 restent en attente dans `01-UAT.md` (`/gsd-verify-work 01`).
- Requête libre (évidence et variable cochées par l'apprenant) : écartée pour cette phase au profit de la requête du calculateur.

</deferred>
