# Phase 1: Socle vérifié et calculateur de J2 - Context

**Gathered:** 2026-12-06
**Status:** Ready for planning

<domain>
## Phase Boundary

La phase 1 met en ligne, sur GitHub Pages et en deux langues, la première page du simulateur. Elle contient :

1. **Les règles du Kuhn poker et le réseau bayésien**, présentés avant tout calcul (ajout demandé pendant la discussion : sans les règles, le calculateur est illisible).
2. **Le calculateur de J2** : à partir de la carte de J2, d'une CPD de J1 et de l'action observée de J1, il donne le posterior exact sur la carte de J1 et l'espérance de gain de chaque action de J2.

Derrière cette page, la phase livre aussi :
- la référence Python corrigée et étendue (gains, espérance de gain, meilleure réponse, log-vraisemblance de l'EM) ;
- le script d'export des fixtures JSON ;
- un moteur TypeScript validé contre ces fixtures en CI, avec déploiement sur Pages après des tests verts.

Exigences : REF-01, REF-02, REF-03, REF-05, WEB-01, WEB-02, WEB-03, WEB-04, WEB-07, INF-01, INF-02.

Hors phase : l'animation de l'élimination de variables et de l'arbre de cliques, et le point de vue extérieur (phase 2). La stratégie de J2 réglable, l'estimation et le match (phase 3). Le posterior exact en mélange de Bêta (REF-04, phase 4).

</domain>

<decisions>
## Implementation Decisions

### Structure de la page et règles
- **D-01 :** Le site s'ouvre sur les règles du Kuhn poker : un texte court et l'**arbre de jeu complet avec les gains nets aux feuilles**. Vient ensuite **une main jouable contre J1**, où l'apprenant joue J2 contre la CPD de J1 sélectionnée (Nash par défaut). L'information cachée tient en **une phrase** : la carte de J1 n'est vue qu'à l'abattage. Le sujet est approfondi au module 2.
- **D-02 :** Après les règles, la page présente le **réseau bayésien** : variables C1, C2, A1, A2, A3 et arcs `C1 → C2`, `C1 → A1`, `(C2, A1) → A2`, `(C1, A1, A2) → A3`. Chaque variable est reliée à une étape de la partie. La CPD de J1 y est définie : θ_c = P(mise | c), φ_c = P(suit | c, check puis mise de J2). Le schéma reste statique en phase 1 ; l'animation vient en phase 2.
- **D-03 :** Ordre de lecture : règles → main jouable → réseau → calculateur.

### Écran du calculateur
- **D-04 :** La situation se choisit sur une **table de poker stylisée**. L'apprenant clique sur la carte de J2 et sur l'action observée de J1, sous forme de jetons ou de boutons d'action. Deux situations de décision pour J2 : J1 a misé (J2 suit ou se couche), ou J1 a checké (J2 checke ou mise).
- **D-05 :** Le posterior sur la carte de J1 s'affiche sous forme de **table de Bayes**. Pour chaque carte possible de J1 (les deux cartes différentes de C2), elle donne le prior, la vraisemblance de l'action observée, leur produit, puis la normalisation, le tout en fractions exactes. Une observation impossible (vraisemblance totale nulle) affiche un message explicite, jamais NaN ni une loi uniforme de repli.
- **D-06 :** La langue d'ouverture est celle du navigateur : français si le navigateur est en français, anglais sinon. La bascule FR/EN reste visible en permanence et garde tout l'état : carte, CPD et action observée.
- **D-07 :** Les cartes s'affichent Valet/Dame/Roi (V/D/R) en français et Jack/Queen/King (J/Q/K) en anglais. Les identifiants internes restent V/D/R et mise/check/suit/couche dans les deux langues.

### Saisie de la CPD de J1
- **D-08 :** Six profils nommés, réutilisés tels quels au module 2. Les valeurs sont des fractions exactes, et Claude les fixe en les justifiant.
  - **Nash**, avec un curseur α ∈ [0, 1/3] : θ_V = α, θ_D = 0, θ_R = 3α, φ_V = 0, φ_D = α + 1/3, φ_R = 1. Le défaut est α = 1/6, comme la référence.
  - **Bluffeur** : mise souvent avec V.
  - **Passif** : mise peu, même avec R.
  - **Trop prudent** : se couche trop souvent avec D.
  - **Collant** : suit trop souvent.
  - **Libre**.

  Tous les profils autres que Nash sont exploitables.
- **D-09 :** Le profil libre se règle avec **six curseurs à pas exacts** (de l'ordre de 1/12, pas choisi par Claude), qui affichent leur valeur en fraction : θ_V, θ_D, θ_R, φ_V, φ_D, φ_R. Choisir un profil positionne les curseurs ; toucher un curseur bascule en « Libre ». Les calculs restent rationnels de bout en bout.
- **D-10 :** En phase 1, **J2 joue la stratégie de Nash, fixe** : dans la main jouable, et partout où une stratégie de J2 est nécessaire. Le calculateur ne dépend pas de la stratégie de J2, puisqu'il évalue chaque action. La stratégie de J2 devient réglable au module 2.

### Espérance de gain
- **D-11 :** Convention **gain net de J2 sur la main, ante compris**. Exemples : se coucher après une mise vaut −1, gagner après check-check vaut +1, gagner après mise et suivi vaut +2. Les gains somment à zéro sur chaque feuille, et la valeur de J1 à l'équilibre vaut −1/18 quel que soit α. Ces invariants sont testés en Python et en TS. — **Reversibility:** costly — les fixtures, les tests et tous les modules suivants (meilleure réponse, regret) en dépendent.
- **D-12 :** Le calcul de l'espérance de chaque action s'affiche sous forme de **tableau par carte de J1**, dans la continuité de la table de Bayes : posterior × gain, puis la somme. Pour « miser » après un check, le tableau inclut la réponse de J1 via φ_c (suit ou se couche), avec le gain de chaque branche.
- **D-13 :** La **meilleure action est mise en avant**, par une icône et un texte en plus de la couleur, avec l'écart d'espérance avec l'autre action. Une égalité exacte s'affiche « indifférent » ; elle est détectable car les calculs sont rationnels.
- **D-14 :** **Pas de ligne « valeur de toute la partie »** en phase 1. Le calculateur reste sur la décision courante ; la valeur d'une stratégie complète arrive avec le module 2.

### Référence Python
- **D-15 :** Les entrées invalides lèvent **`ValueError`** avec un message clair. C'est le cas pour α hors de [0, 1/3], un burn-in ≥ itérations et un prior a ≤ 0 ou b ≤ 0 dans Gibbs. Les scripts affichent ces erreurs proprement. « Pas de donnée » devient **`None`** au lieu de NaN, dans `naive` et partout où la situation se présente. Cela s'écarte de la convention actuelle (NaN, valeurs de repli), qu'il faut mettre à jour dans le code et la documentation. Les tests couvrent ces chemins.
- **D-16 :** L'arbre de jeu est **défini une seule fois en Python**, gains compris. L'énumération exacte, la simulation et les gains en dérivent, ce qui supprime le double codage de `outcomes()` et `simulate_hand()`. Les résultats existants doivent rester identiques : 11/27, 17/108, 27/108, et les tests actuels passent. Le moteur TS dérive aussi tout du réseau (WEB-04) ; la concordance des deux est vérifiée par les fixtures.
- **D-17 :** L'EM calcule la log-vraisemblance observée à chaque itération (REF-03), et s'arrête quand l'amélioration passe sous une tolérance ou au nombre maximal d'itérations. Il renvoie la trace. Une log-vraisemblance qui baisse est un bug, et un test le vérifie.
- **D-18 :** **README mis à jour.** Il explique pourquoi l'intervalle à 95 % de φ_R exclut 1 : un intervalle Bêta n'inclut jamais 0 ni 1, c'est un effet de bord et non un bug. Il documente aussi les nouvelles fonctions (gains, espérance, meilleure réponse, log-vraisemblance) et les fixtures.
- **D-19 :** **Packaging minimal** : un `pyproject.toml` sans dépendance avec `requires-python >= 3.11`, et un `.python-version` à 3.11. La CI installe Python 3.11. La référence reste stdlib uniquement.

### Décisions prises après la recherche de phase
- **D-20 :** Dans la main jouable des règles, **l'apprenant joue J2** : il choisit les actions de J2, J1 joue selon le profil choisi, la carte de J1 est révélée à l'abattage et le gain net est affiché. La stratégie de Nash de J2 (D-10) ne sert qu'à construire le réseau et, plus tard, aux comparaisons. Elle n'est pas jouée à la place de l'apprenant.
- **D-21 :** Publication sur GitHub Pages. Le dépôt `github.com/etirouthier/kuhn-poker-bayes` est privé et Pages n'y est pas activé. **Étienne rendra le dépôt public et activera Pages (Source = GitHub Actions) au moment du déploiement.** Le plan prévoit cette étape comme une action humaine (`checkpoint:human-action`) avant le premier déploiement. La CI construit et teste le site quoi qu'il arrive. — **Reversibility:** one-way — rendre le dépôt public expose tout son historique.

### Claude's Discretion
- Les valeurs exactes des quatre profils caricaturaux, chacun exploitable de façon lisible, avec une justification dans le code et la page.
- Le pas des curseurs : environ 1/12, avec une granularité compatible avec 1/6 et 1/2 ; un pas plus fin est possible pour α, par exemple 1/36.
- La présentation visuelle de la table de poker, de l'arbre et du réseau : SVG fait main, d'après la recherche STACK.
- L'organisation du dépôt : sous-dossier `web/`, chemin des fixtures, base Vite pour le sous-chemin Pages, `.nojekyll`, routage par hash.
- La liste précise des fixtures de la phase 1 : probabilités exactes, E-step, naïf, EM, espérance de gain et meilleure réponse sur une grille de situations × profils × α.
- La forme de la main jouable : distribution des cartes, saisie des actions, révélation finale et gain.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Projet et périmètre
- `.planning/PROJECT.md` — vision, contraintes (exactitude, bilingue, Pages, J1 stationnaire), décisions clés
- `.planning/REQUIREMENTS.md` — texte des exigences REF-01/02/03/05, WEB-01/02/03/04/07, INF-01/02
- `.planning/ROADMAP.md` § Phase 1 — objectif, critères de succès, research flag

### Recherche
- `.planning/research/SUMMARY.md` — synthèse et ordre de construction
- `.planning/research/STACK.md` — versions épinglées (Svelte 5, Vite 8, TS ~6.0, Vitest, fast-check, Playwright), Rational BigInt, stratégie de fixtures, CI à 3 jobs, déploiement Pages
- `.planning/research/ARCHITECTURE.md` — couches `num → bn → kuhn → infer/learn`, cœur pur, traces, réseau comme source unique, Field<T>
- `.planning/research/PITFALLS.md` — pièges 2 (arbre et gains dupliqués), 3 (conditionnement de C1), 7 (dérive Python/JS), 13 (flottants/rationnels), 16 (GitHub Pages), 17 (i18n), 20 (quantiles)

### Code existant
- `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/CONVENTIONS.md`, `.planning/codebase/CONCERNS.md` — carte du code Python, conventions, bugs connus
- `kuhn_bayes/model.py`, `kuhn_bayes/estimate.py`, `tests/test_kuhn.py` — référence à corriger et étendre
- `README.md` — résultats de référence (à mettre à jour, D-18)

### Théorie
- Koller & Friedman, *Probabilistic Graphical Models* (2009), ch. 17 et 19 — cités dans le README (pas de fichier local)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `nash_p1(alpha)` (`kuhn_bayes/model.py`) : stratégie de Nash de J1 en `Fraction`, base du profil Nash ; ajouter la validation de α (D-15).
- `NASH_P2` (`kuhn_bayes/model.py`) : stratégie de J2 fixe pour la phase 1 (D-10).
- `outcomes()` et `hidden_probability()` : valeurs or des fixtures (11/27, 17/108, 27/108).
- `p1_likelihood()`, `posterior_c1()` (`kuhn_bayes/estimate.py`) : vraisemblance et posterior sur C1 pour la table de Bayes. Remplacer le repli uniforme par un signal « impossible » (D-05).
- `em()` avec le callback `on_iteration` : point d'accroche pour la log-vraisemblance et la tolérance (D-17).

### Established Patterns
- Arithmétique exacte en `Fraction` pour l'énumération, flottants pour l'estimation. Le TS reproduit ce schéma avec `Field<T>` (Rational BigInt ou float).
- Aléa toujours injecté (`random.Random(seed)`), aucun état global.
- Identifiants du domaine en français, code et docstrings en anglais.
- Bibliothèque silencieuse ; les scripts impriment.

### Integration Points
- Nouveau `scripts/export_fixtures.py` (stdlib) → fixtures JSON versionnées → tests Vitest du moteur TS. La CI échoue si les fixtures ne sont plus à jour.
- Nouveau dossier web (`web/`) dans le même dépôt ; déploiement via GitHub Actions sur le remote existant `github.com/etirouthier/kuhn-poker-bayes`, donc sur le sous-chemin `/kuhn-poker-bayes/`.

</code_context>

<specifics>
## Specific Ideas

- L'apprenant doit comprendre les règles avant de calculer : c'est le premier écran.
- La table de Bayes de la phase 1 est le calcul que le module 1 animera en phase 2. Les deux doivent employer les mêmes notations et la même mise en page des facteurs.
- Le tableau d'espérance par carte prolonge la table de Bayes (même lignes, même ordre des cartes).

</specifics>

<deferred>
## Deferred Ideas

- Ligne « valeur de toute la partie » (gain moyen par main de Nash contre ce J1, et de la meilleure réponse) : écartée en phase 1, naturelle au module 2 (phase 3).
- Illustration détaillée des mains où la carte reste cachée (41 % à l'équilibre) : au module 2.
- Stratégie de J2 réglable : module 2 (phase 3).

</deferred>

---

*Phase: 01-socle-verifie-et-calculateur-de-j2*
*Context gathered: 2026-12-06*
