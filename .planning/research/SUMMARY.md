# Synthèse de la recherche : Kuhn poker bayésien, simulateur interactif

**Projet :** Kuhn poker bayésien : simulateur interactif (site statique, bilingue FR/EN, GitHub Pages)
**Domaine :** explorable explanation interactive sur les réseaux bayésiens (inférence exacte, estimation avec données manquantes, apprentissage bayésien en ligne), adossée à une référence Python existante
**Date de recherche :** 2026-12-06
**Confiance globale :** MEDIUM

---

## Synthèse exécutive

Le produit est un explorable explanation : un petit jeu (Kuhn poker, 3 cartes, 2 joueurs) sert de support pour montrer, pas à pas et avec des nombres exacts, comment un réseau bayésien à 5 variables se calcule. Les précédents (Seeing Theory, Distill, AIspace, démos de bandits) montrent le bon format : texte court à côté d'un graphique, un stepper qui rejoue un calcul, des paramètres en curseurs, un bac à sable après un parcours guidé. Aucun ne combine inférence exacte visualisée, estimation avec données manquantes et apprentissage en ligne sur un jeu. Le différenciateur réel est l'exactitude vérifiable : chaque nombre affiché doit concorder avec la référence Python.

**Recommandation technique : réécrire le moteur en TypeScript strict, sans Pyodide en v1.** Le moteur TS (DOM-free, testé avec Vitest) donne une page qui démarre instantanément sur mobile, des interactions synchrones et des tests de l'ordre de la milliseconde. Pyodide coûte environ 7 MB de téléchargement, un démarrage de plusieurs secondes et une gestion asynchrone de chaque clic, pour réutiliser ~265 lignes de Python. Le Python existant devient l'oracle : un script stdlib (`scripts/export_fixtures.py`) écrit des fixtures JSON versionnées, et la CI échoue si elles ne sont plus à jour. Les nombres exacts sont des rationnels (`bigint`), comparés par égalité de chaînes ; les calculs stochastiques sont comparés statistiquement, jamais bit à bit.

**Risques principaux et mitigations.** (1) Le posterior avec cartes cachées n'est pas conjugué : il faut le traiter comme un mélange fini de produits de Bêta, avec Gibbs sur statistiques suffisantes en repli, et ne jamais afficher une approximation comme exacte. (2) La référence Python n'a ni gains, ni meilleure réponse, ni élimination de variables, et contient des bugs connus (α hors de [0, 1/3] accepté, crash Gibbs, EM sans critère, NaN) : étendre et corriger la référence avant de figer les fixtures, sinon on fige les bugs. (3) La pédagogie peut mentir sur un seul tirage : Nash J1 n'est pas exploitable, les courbes d'un seul run sont trompeuses, et les intervalles de crédibilité n'incluent jamais 0 ni 1 (ce n'est pas un bogue). Il faut des réplicats, un régret pseudo-espéré avec nombres aléatoires communs, et un J1 non Nash par défaut dans le Module 2.

---

## Résultats clés

### Stack (STACK.md)
Décision : **moteur TS + oracle Python par fixtures**, pas Pyodide (confiance HIGH sur la décision).
- **Svelte 5.60.2** (runes, `Tween`/`Spring`) ; pas de SvelteKit, routage par hash, page statique.
- **Vite 8.4.1** + `@sveltejs/vite-plugin-svelte` 7.3.3 ; déploiement Pages documenté.
- **TypeScript ~6.0.3** (épingler ; `svelte-check` 4.7.9 ne déclare pas TS 7 comme pair).
- **Moteur pur TS** : `Rational` sur `bigint` (~80 lignes, rejette les flottants non entiers) ; PRNG `pure-rand` 8.4.2 (ou sfc32) ; Bêta, gamma, bêta incomplète écrits à la main, testés contre `fractions.Fraction`.
- **Graphiques** : SVG écrit à la main, avec seulement `d3-scale`, `d3-shape`, `d3-array`.
- **i18n** : dictionnaires typés `fr.ts` / `en.ts` (`satisfies`), `t()` maison, `Intl.NumberFormat` ; identifiants internes stables (V, D, R ; mise, check, suit, couche).
- **Tests** : Vitest 5.1.2, fast-check 4.11.0, Playwright 1.65.2 (smoke e2e sur `vite preview`).
- **Pipeline** : job Python (`unittest`, `export_fixtures.py`, `git diff --exit-code` sur les fixtures) → job web (`npm ci`, `svelte-check`, Vitest, build, Playwright) → déploiement sur `main` seulement.
- Pyodide reste une option tardive (bouton « Vérifier contre la référence Python », chargé à la demande). Confiance MEDIUM, non mesuré sur Pages.

### Fonctionnalités (FEATURES.md)
**Table stakes transversales :** contrôles de lecture (lecture/pause, pas précédent et suivant, vitesse, remise à zéro) sur une trace rendue, jamais recalculée ; graine visible et PRNG à flux séparés ; nombres exacts en fractions avec bascule décimale ; observation impossible gérée explicitement ; changement de langue qui conserve l'état ; état partageable par URL (hash), versionné ; clavier, `aria-live`, `prefers-reduced-motion`, couleur jamais seule, tables réelles, cibles tactiles ; parcours guidé court puis bac à sable ; calculs lourds hors interface.

**Module 1 :** graphe à 5 nœuds avec évidence par clic ; posterior sur la carte de J1 et EV de chaque coup de J2 en fractions ; tableau conjoint C1 × C2 (6 cases valides sur 9) ; élimination pas à pas ; flux animé ; tables au clic ; arbre de cliques avec messages ; preuve d'égalité exacte entre méthodes.

**Module 2 :** profils de J1 (Nash, bluffeur, passif, aléatoire) ; historique avec cartes cachées ; naïf vs EM vs vérité avec effectifs ; EM pas à pas avec courbe de log-vraisemblance ; meilleure réponse de J2 en tableau ; match avec lignes exactes (Nash, oracle) et intervalle de confiance.

**Module 3 :** J1 tiré et caché ; posterior des 6 paramètres en direct ; l'apprenant joue J2 ; quatre agents (glouton, ε-glouton, Thompson, valeur de l'information) ; gain et regret sur mêmes donnes et même J1.

**Différenciateurs à garder en v1 :** panneau « Vérification » contre les fixtures Python ; répétition d'expériences (biais naïf vs variance) ; étape E de l'EM visualisée ; construction visible de l'arbre de cliques ; EV de chaque action avec intervalle de crédibilité.

**À reporter :** vue en fréquences naturelles, choix de l'ordre d'élimination, éditeur de stratégie de J2, prior mal spécifié côte à côte, « passer la main à l'agent », replay par URL poussé, export JSON, optimisations mobiles avancées.

**Anti-fonctionnalités :** éditeur de réseaux arbitraires ; loopy BP et autres algorithmes d'inférence ; solveur CFR ; Gibbs dans le Module 2 ; adversaire qui apprend ; UCB et autres agents supplémentaires ; priors hiérarchiques ; diagnostics MCMC complets dans l'UI ; gamification ; scrollytelling ; comptes ou classements.

### Architecture (ARCHITECTURE.md)
Couches strictement descendantes : `num` → `bn` → `kuhn` → (`infer` ‖ `learn`) → `agents` → `session` → `ui`. Le cœur `core/` est pur (pas de DOM, pas de `Math.random`, pas de `Date`), contrôlé par une règle de lint.

1. **`num/`** : `Rational` (BigInt), `Field<T>` (rationnel ou flottant, pour détecter les égalités exactes des meilleures réponses), `Rng` avec `fork(label)`, échantillonneurs.
2. **`bn/`** : `Factor<T>` immuable ; produit, somme, réduction, normalisation qui renvoie `impossible` au lieu de NaN ; graphe (moralisation, ordre d'élimination, cliques induites). Générique, sans poker.
3. **`kuhn/`** : réseau construit à partir des CPD (`kuhnNetwork(p1, p2)`), **seule source de vérité du jeu** ; énumération, échantillonnage et inférence en dérivent tous. Supprime le « arbre de jeu codé deux fois » du Python.
4. **`infer/`** : VE avec trace, arbre de cliques (build, calibrate), réconciliation (VE, arbre, énumération).
5. **`learn/`** : statistiques suffisantes (18 nombres), `naive`, `em` (trace et tolérance), `posterior` (mélange exact ou Gibbs), `decision` (table d'EV, meilleure réponse, valeur d'une politique).
6. **`agents/`, `session/`** : agents comme fonctions pures de (état, observation) ; monde à nombres aléatoires communs (`HandScript`) ; réducteur en ligne ; régret pseudo.
7. **`i18n/`, `ui/`** : le moteur émet des identifiants et des paramètres, jamais de prose ni de coordonnées ; l'interface est une fonction pure de `(trace, stepIndex)`.

**Arbre de cliques (vérifié par script) :** graphe moral déjà triangulé, deux cliques maximales `{C1, C2, A1, A2}` et `{C1, A1, A2, A3}`, séparateur `{C1, A1, A2}`, deux messages. L'animation de messages est donc courte ; la richesse vient de la construction visible, des réductions par évidence et d'un choix d'ordre d'élimination (A3 est stérile).

### Pièges critiques (PITFALLS.md)
1. **Intervalle de crédibilité qui exclut 0 ou 1 : pas un bogue.** Avec θ_D = 0, φ_V = 0, φ_R = 1 (Nash), la vérité est exclue 40/40 fois. Tester la calibration par simulation (vérité tirée du prior, centaines de répliques, bande binomiale) ; afficher la masse près de la frontière ou la densité.
2. **Arbre de jeu et comptabilité des gains dupliqués.** Une seule définition déclarative ; invariants : valeur −1/18 pour J1 quel que soit α ; somme nulle sur chaque feuille ; probabilités à 1 en rationnels.
3. **Conditionnement erroné de C1 pour J2** (normaliser sur 3 cartes au lieu de 2 ; oublier A3). Oracle par énumération sur chaque requête.
4. **Estimation réutilisée pour le point de vue extérieur.** La CPD de J2 ne s'annule pas quand C2 n'est pas observé.
5. **Posterior non conjugué traité par comptes flous.** Ce n'est ni le posterior exact, ni EM ; le résultat dépend de l'ordre des mains. Gibbs par données complétées, recalculées à chaque balayage ; Thompson fait un tirage **joint** par main.
6. **Animations qui mentent** : messages non normalisés présentés comme probabilités ; scénario écrit à la main ; ordre d'élimination caché. Animation pure fonction de la trace ; aucun nombre littéral dans la couche d'animation.
7. **Dérive Python/JS et référence incomplète.** Étendre la référence avant les fixtures (gains, EV, meilleure réponse, énumération posterior, log-vraisemblance EM) ; corriger les bugs connus (α ∈ [0, 1/3], burn-in, prior nul, tolérance EM, NaN de `naive`) ; comparer par type de quantité (égalité exacte ou 1e-12 pour les déterministes, distribution pour les stochastiques).
8. **Régret et gain trop bruités ou mal référencés.** Régret pseudo-espéré, nombres aléatoires communs, moyenne sur K valeurs de J1 et plusieurs graines, bandes.
9. **Identifiabilité de φ** selon la politique de J2 : si J2 ne bluffe jamais, φ_R reste au prior. Afficher le nombre de mains informatives par paramètre ; indicateur « apprentissage bloqué » en Module 3.
10. **Greedy plug-in et posterior-prédictif confondus** (E[(1−θ_R)φ_R] = 0,2974 contre 0,3008 pour le produit des moyennes). Garder les deux, étiqueter « équivalence de certitude ».
11. **VOI sans horizon ; Nash J1 sans rien à apprendre.** J1 non Nash par défaut en Module 2 ; règle de tie-break documentée et affichage « indifférent ».
12. **MAR et fuite d'information** : agents et interface ne lisent jamais la carte cachée (type d'observation sans champ C1 caché) ; test métamorphique.
13. **Flottants contre rationnels et cas limites de la Bêta** (shape < 1 : NaN ; log-vraisemblance par groupes).
14. **EM sans critère** : tolérance ; une courbe de log-vraisemblance qui baisse est un bogue.
15. **Pédagogie** : trop de panneaux ; un tirage lu comme une vérité ; φ désignant à la fois une CPD et un facteur. Progression, un message par écran, bandes sur réplicats, noms stables.
16. **GitHub Pages** : `base` (`/<repo>/`), Jekyll (`.nojekyll`), routage par hash, pas d'en-têtes COOP/COEP (donc pas de SharedArrayBuffer), cache des fixtures, deploy seulement après les tests.
17. **i18n** : identifiants canoniques ; mots français ~20 % plus longs ; format des nombres ; accord des articles (phrases entières, pas de concaténation).
18. **Accessibilité** : redondance des codages, navigation clavier vers les tables, mouvement réduit.
19. **Performance** : Gibbs sur 2000 mains (~12 s en Python) ; agrégation par type de main ; Worker seulement après mesure.
20. **Quantiles** : `int(p*n)` du Python ≠ quantiles interpolés ; tri numérique avec comparateur ; spécifier la définition dans la référence.

---

## Implications pour la feuille de route

Granularité grossière : **5 phases**, suivant la chaîne `num → bn → kuhn → infer/learn → agents → ui`, avec la confiance dans les chiffres avant l'interface.

### Phase 1 : Référence Python et socle web
**Pourquoi d'abord :** sans référence corrigée et fixtures, chaque phase suivante a un oracle qui peut mentir ; sans i18n et URL dès le départ, la rétro-adaptation coûte cher.
**Livre :** référence étendue (gains et invariants −1/18 et somme nulle, EV, meilleure réponse, énumération posterior `exact_posterior.py`, log-vraisemblance EM, « pas de donnée » non NaN) ; bugs connus corrigés ; `scripts/export_fixtures.py` et fixtures `outcomes`, `datasets`, `estep`, `estimators`, `module1_ref` ; squelette Vite + Svelte + TS strict, Vitest, lint de frontières, CI à 3 jobs, déploiement Pages testé dans un sous-chemin, catalogues FR/EN à parité de clés, hash-routing ; `num` (`Rational`, `Field`, `Rng`), `bn`, `kuhn` (énumération, échantillonnage, gains, présets Nash) ; test or `11/27`, `17/108` et loi jointe exacte.
**Évite :** pièges 2, 7, 13, 16, 17, 20.

### Phase 2 : Module 1, inférence et espérance de gain
**Pourquoi ensuite :** seul module sans aléa ni approximation ; fixe le vocabulaire visuel (graphe, tables, trace, stepper) et produit les EV dont dépendent les modules 2 et 3.
**Livre :** VE avec trace ; arbre de cliques (construction calculée, deux cliques attendues et testées) ; réconciliation VE = arbre = énumération ; point de vue extérieur comme requête distincte ; EV de J2 par action, posterior sur C1, P(J2 gagne) ; interface : graphe, tableau conjoint, pas à pas, tables au clic, panneau « les deux méthodes concordent », flux animé après que le pas à pas statique est juste.
**Évite :** pièges 3, 4, 6, 18.

### Phase 3 : Module 2, estimation hors ligne et match
**Livre :** naïf, EM (trace, tolérance, courbe de log-vraisemblance monotone), effectifs par paramètre, historique avec cartes cachées, meilleure réponse à l'estimation (égalités détectées) ; match sur `HandScript`s avec lignes exactes Nash et oracle et IC du gain ; **J1 par défaut non Nash** (par exemple θ_D nettement positif), Nash affiché comme cas étiqueté ; répétition d'expériences (100 à 500 répliques) en Worker si la mesure le demande.
**Évite :** pièges 9, 11, 12, 14.

### Phase 4 : Module 3, apprentissage bayésien en ligne et agents
**Pourquoi en dernier :** module le plus lourd et le plus risqué ; ne pas construire avant que le posterior soit validé contre l'énumération.
- **4a : posterior et joueur humain.** Posterior mixte (ou Gibbs en repli) validé contre l'énumération ; `session/world` à nombres aléatoires communs ; réducteur en ligne ; l'apprenant joue J2 ; posterior à 6 paramètres avec bande.
- **4b : agents et comparaison.** Glouton (plug-in) puis base bayésienne, ε-glouton, Thompson (tirage joint par main), VOI en dernier. Régret pseudo-espéré, moyenne sur K valeurs de J1 et plusieurs graines.
**Évite :** pièges 1, 5, 8, 10, 11, 12, 19.
**Spikes obligatoires :** voir ci-dessous.

### Phase 5 : Publication, accessibilité et finitions
**Livre :** e2e Playwright sur build sous sous-chemin ; accessibilité complète (clavier, `aria-live`, mouvement réduit, contrastes, daltonisme) ; relecture FR/EN ; mise en page téléphone ; visite guidée et bac à sable ; replay par URL et export JSON s'ils sont peu coûteux ; section « Vérification » ; badge « exact / approché » sur toutes les sorties stochastiques.
**Évite :** pièges 15, 16, 17, 18.

### Ordre et justification
- La référence (phase 1) passe avant tout code de jeu : sinon on fige des bugs.
- Le moteur d'EV (phase 2) passe avant les modules 2 et 3, qui le réutilisent (meilleure réponse, régret, agents).
- Le posterior (4a) passe avant les agents (4b).
- L'interface suit le moteur à chaque phase : aucune animation sans trace testée.

### Flags de recherche
- **Phase 2 (animation du graphe) : conception UI, pas recherche d'algorithme.** Animer un flux de probabilités sur deux cliques ; rendre des messages non normalisés sans les faire passer pour des probabilités ; ne pas animer les lignes de pli.
- **Phase 4a (posterior) : spike obligatoire.** Taille du mélange, produit des (n_t+1) selon le nombre de mains cachées ; agrégation par paires (u, v) ; budget de composantes (seuil ~1e5 à mesurer) ; comportement de Gibbs près des bords (φ_R = 1, θ_D = 0) ; plusieurs chaînes et R-hat ; choix Gibbs ou énumération.
- **Phase 4b (VOI) : spike de définition obligatoire.** Knowledge gradient myope (nul quand une observation ne change pas la décision) ou horizon fini ; définir V* et l'horizon affiché ; coût des mises à jour hypothétiques (posterior immuable). Ne pas lancer VOI sans horizon explicite.
- **Phase 4b (régret) : valider la définition avant l'interface.** Régret pseudo-espéré avec nombres aléatoires communs ; base de comparaison (oracle, Nash ou meilleure fixe a posteriori) à choisir et étiqueter.
- **Phase 3 : pas de recherche, mais choix de prior et de J1 par défaut** à trancher avec l'auteur.
- **Phases 1 et 5 : patrons standards.** Seulement vérifier `base` et les versions à l'installation.

---

## Évaluation de la confiance

| Domaine | Confiance | Notes |
|---------|-----------|-------|
| Stack | HIGH | Versions lues dans le registre npm et l'API GitHub, pairs vérifiés ; choix motivé par la mesure de Pyodide (~7 MB). Incertain : taille du bundle TS non mesurée ; TS 7 non testé. |
| Fonctionnalités | MEDIUM | Précédents vérifiés pour la plupart, synthèse de l'auteur de la recherche ; WCAG non rechargé ; aucun test avec des apprenants. Points « dérivé » à confirmer par Python. |
| Architecture | HIGH (structure, numérique) / MEDIUM (Worker, i18n) | Structure vérifiée contre le code Python ; Worker et tooling i18n non exercés. |
| Pièges | HIGH (statistique, théorie des jeux) / MEDIUM (déploiement, i18n) | Plusieurs pièges reproduits en exécutant `kuhn_bayes/` ; Pages et Jekyll vérifiés par recherche web seulement. |

**Confiance globale : MEDIUM.** Confiance élevée dans le choix technique et les mathématiques ; modérée dans l'UX pédagogique et les estimations d'effort, non prototypées.

### Lacunes à traiter
- **`base` GitHub Pages** (`./` ou `/<repo>/`) non testé avec workers modules : smoke test sur build sous sous-chemin en phase 1.
- **Chemin des fixtures incohérent entre documents** : STACK `web/tests/fixtures/`, ARCHITECTURE `web/test/fixtures/`. Trancher en phase 1.
- **Seuil du posterior exact et agrégation** : spike en phase 4a.
- **Définition de la VOI et de l'horizon** : spike en phase 4b.
- **Choix pédagogiques à trancher avec l'auteur :** prior de l'apprenant identique à la loi de génération de J1 (recommandé, pour éviter que l'apprentissage se réduise à un décalage de prior) ou mal spécifié ; J1 par défaut non Nash (recommandé) ; politique de J2 générant l'historique visible et modifiable (identifiabilité de φ_R).
- **Cohérence du chiffre du Module 2** : FEATURES écrit « +1/18 pour J2 au Nash (dérivé) » ; PITFALLS donne −1/18 pour J1, cohérent. À confirmer par la référence corrigée.
- **Périmètre de l'extension Python** (gains, meilleure réponse, énumération posterior, log-vraisemblance EM) : à lister en phase 1.
- **Base de comparaison du régret** : à choisir et étiqueter.
- **Intervalles aux bords** : intervalle à queues égales ou à densité postérieure maximale pour φ_R et θ_D ; PITFALLS suggère la seconde option ou l'affichage de la densité.
- **`PROJECT.md`** : la décision « moteur web : réécriture ou Pyodide » est tranchée ici (réécriture TS, Pyodide reporté) ; la mettre à jour dans le tableau des décisions.

---

## Sources

**Primaires (HIGH)**
- Registre npm, 2026-12-06 : vite 8.4.1, svelte 5.60.2, @sveltejs/vite-plugin-svelte 7.3.3, svelte-check 4.7.9, vitest 5.1.2, fast-check 4.11.0, @playwright/test 1.65.2, pure-rand 8.4.2, d3-* (`STACK.md`).
- API GitHub Releases : actions/checkout v7, setup-node v7, setup-python v7, configure-pages v6, upload-pages-artifact v5, deploy-pages v5 (`STACK.md`).
- Mesure des fichiers Pyodide 314.0.8 sur jsDelivr (`STACK.md`).
- Exécution de `kuhn_bayes/` : valeur −1/18 pour α ∈ {0, 1/6, 1/3} ; 40 réplicats de 2000 mains (couverture au bord) ; comptages informatifs ; EM vers φ_R ≈ 0,92 (`PITFALLS.md`, `ARCHITECTURE.md`).
- Vérification par script de la forme du graphe moral ; mélange exact de Bêta contre Gibbs, accord à ~1e-3 (`ARCHITECTURE.md`).
- Fichiers du projet : `PROJECT.md`, `.planning/codebase/CONCERNS.md`, `kuhn_bayes/model.py`, `kuhn_bayes/estimate.py`, `tests/test_kuhn.py`.
- Documentation Vite, déploiement statique : https://vite.dev/guide/static-deploy.html

**Secondaires (MEDIUM)**
- Seeing Theory (Brown) : https://seeing-theory.brown.edu/
- Distill, « Communicating with Interactive Articles » : https://distill.pub/2020/communicating-with-interactive-articles/
- Nicky Case, patterns d'explorables : https://blog.ncase.me/explorable-explanations-4-more-design-patterns/
- AIspace, Belief and Decision Networks (UBC) : https://cs.ubc.ca/labs/lci/AIspace/bayes/help/general.shtml
- TS-Insight, arXiv 2507.19898 : https://arxiv.org/pdf/2507.19898
- Koller & Friedman, *Probabilistic Graphical Models* (2009), ch. 9, 10, 17, 19 : cités, non relus.
- GitHub Pages (pas d'en-têtes personnalisés ; `.nojekyll`) : https://github.com/orgs/community/discussions/13309 ; https://github.blog/news-insights/bypassing-jekyll-on-github-pages/
- WCAG 2.1 / 2.2 : connaissance du standard, non rechargé.

**Tertiaires (LOW, à valider)**
- Taille et démarrage de Pyodide hors GitHub Pages (discussions en ligne) : non utilisés pour la décision.
- Démos de bandits (Bandit Casino, tutoriel Thompson) : résumés de recherche, pages non ouvertes.
- Poker Academy, Game Theory Explorer : exemples non vérifiés.

---
*Recherche terminée : 2026-12-06*
*Prêt pour la feuille de route : oui (5 phases proposées ; spikes obligatoires en phases 4a et 4b)*
