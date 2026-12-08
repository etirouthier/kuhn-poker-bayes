# Phase 2 : Module 1, inférence visualisée - Research

**Researched:** 2026-12-08
**Domain:** moteur exact d'inférence (élimination de variables, arbre de cliques, énumération) produisant des traces pures en `Rational`, animations pilotées par des fonctions pures de la trace, fixtures Python étendues, Svelte 5 sans nouveau paquet
**Confidence:** HIGH sur les chiffres et le moteur (tous exécutés cette session) ; MEDIUM sur les choix de conception marqués `[ASSUMED]`

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **Placement** : le module 1 est une nouvelle section de la page unique, ancre `#inference`, placée après le calculateur, avec un lien dans la navigation. Il partage l'état du calculateur (carte de J2, profil et curseurs de J1, action observée). — Reversibility: costly.
- **Requête de l'élimination de variables** : l'élimination calcule la même requête que le calculateur : P(C1 | carte de J2, action de J1), avec l'évidence reprise du calculateur (store de scénario). Les variables non observées (A2, A3) font partie du réseau éliminé, ce qui rend l'ordre d'élimination significatif.
- **Point de vue extérieur** : la stratégie de J2 se règle par curseurs (même mécanique exacte que les curseurs de J1, au pas de 1/12), avec Nash comme valeur par défaut. La CPD de J2 entre visiblement dans le calcul de la probabilité que J2 gagne. Cela anticipe le module 2 (D-10 de la phase 1).
- **Fréquences naturelles** : la vue garde la formulation « sur 1 000 donnes ». Un effectif qui n'est pas entier s'affiche arrondi avec le drapeau ≈. La fraction exacte reste accessible en un clic (WEB-07).
- **Affichage de l'élimination de variables** : l'élimination s'anime sur la figure du réseau existante (`NetworkFigure`) : les probabilités circulent le long des arcs, et chaque facteur s'ouvre en bulle au clic (INF-04).
- **Ordre d'élimination** : quelques ordres nommés (par exemple « bon », « mauvais », topologique), plus un mode libre. Changer d'ordre montre la taille des facteurs intermédiaires changer (INF-05).
- **Concordance des méthodes** : les trois méthodes (élimination, arbre de cliques, énumération) s'affichent côte à côte avec la même fraction exacte finale et une vérification explicite « = » (INF-07).
- **Messages non normalisés** : les messages de l'arbre de cliques s'affichent en fractions brutes, étiquetés « non normalisé », avec leur masse totale. Aucune version normalisée n'est placée à côté (INF-06).
- **Decided autonomously** : (Moteur) calculs dans le moteur web pur `src/core`, en fractions exactes, à partir du même réseau que la phase 1 ; (Animation) le moteur produit une trace d'étapes, l'affichage est une fonction de (trace, numéro d'étape), sans aucun nombre écrit en dur dans la couche d'animation ; (Accessibilité) mouvement réduit : les étapes s'affichent d'un coup, sans transition, tous les contrôles restent disponibles ; (Référence) la référence Python ajoute la probabilité que J2 gagne et la loi jointe à ses fixtures, l'élimination, l'arbre de cliques et l'énumération côté web sont comparés à ces fixtures ; (Taille des facteurs) nombre de cases du facteur, produit des tailles des domaines de ses variables, affiché avec la formule.

### Claude's Discretion

- Les ordres nommés exacts et leurs libellés.
- La mise en page à 390 px de la figure animée et des bulles de facteurs.
- Le rendu de la loi jointe C1 × C2 (tableau 3 × 3 avec les cases impossibles visibles).

### Deferred Ideas (OUT OF SCOPE)

- Les cinq contrôles humains de la phase 1 restent en attente dans `01-UAT.md` (`/gsd-verify-work 01`).
- Requête libre (évidence et variable cochées par l'apprenant) : écartée pour cette phase au profit de la requête du calculateur.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| INF-03 | Point de vue extérieur : probabilité que J2 gagne à partir des coups observés, la CPD de J2 entre dans le calcul | § Point de vue extérieur : définition de « gagne », formules, API Python et TS, chiffres exacts, fixture `outside.json` |
| INF-04 | Élimination de variables animée comme flux de probabilités, facteur consultable au clic | § Trace d'élimination, § Frame et arcs, § Pitfall 8 (`arcPath` non symétrique) |
| INF-05 | L'apprenant choisit l'ordre et voit la taille des facteurs intermédiaires changer | § Chiffres exacts (tailles), **Corrections 1 et 2** (fill-in inexistant, métrique de total) |
| INF-06 | Messages sur l'arbre de cliques, étiquetés non normalisés | § Arbre de cliques (Shafer-Shenoy), masses 24 et Z, calibration |
| INF-07 | Élimination, cliques, énumération : même résultat | § Concordance, invariant Z, comparaison des posteriors à `bayesTable` |
| INF-08 | Loi jointe C1 × C2 mise à jour avec l'évidence | § Loi jointe : trois niveaux, chiffres à α = 1/6 |
| INF-09 | Fréquences naturelles « sur 1 000 donnes » | § Fréquences naturelles : effectifs, arrondi demi-supérieur, piège Python |
| WEB-06 | Lecture/pause, pas suivant/précédent, vitesse, remise à zéro | § Lecteur (`player.svelte.ts`), timer testable sans DOM |
| WEB-08 | Clavier, mouvement réduit, couleur jamais seule | § Mouvement (`prefersReducedMotion` de Svelte), § Validation Architecture |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

Source : `.claude/CLAUDE.md` du projet et `CLAUDE.md` du workspace.

- **Exactitude d'abord** : chaque nombre affiché est juste et concorde avec la référence Python ; une animation fausse sans le dire est pire que pas d'animation.
- **Référence Python stdlib seule** (D-19) : aucune dépendance tierce dans `kuhn_bayes/`, `scripts/`, `tests/`. `Fraction` pour l'exact, `random.Random(seed)` explicite, jamais le `random` global, jamais d'état global mutable.
- **`None` et non `NaN`** pour « pas de donnée » et « observation impossible » ; jamais de loi uniforme de repli ; `ValueError` pour une entrée invalide, convertie en `parser.error` dans les scripts.
- **Vocabulaire du domaine en français** : cartes `V`, `D`, `R` ; actions `"mise"`, `"check"`, `"suit"`, `"couche"` ; ne jamais coder en dur une liste de cartes ou d'actions dans du code nouveau (réutiliser `CARDS` et les littéraux).
- **Couches Python à sens unique** : `model.py` n'importe rien d'interne ; `estimate.py` et `decision.py` importent `model.py`.
- **Web** : TypeScript strict, Svelte 5 + Vite ; **aucun nouveau paquet npm** (ensemble verrouillé, `web/scripts/audit-lockfile.mjs`, tout ajout exige un point de contrôle d'approbation humaine) ; type-check par `npm --prefix web run check`.
- **GSD** : toute modification passe par un workflow GSD ; interface bilingue FR/EN ; J1 stationnaire.

## Summary

La phase est surtout de la conception d'interface, mais **le moteur qu'elle réclame est petit et déjà presque là** : `Factor` (`product`, `sumOut`, `reduce`, `normalize`, `total`) suffit à produire les traces d'élimination, d'arbre de cliques et d'énumération. Tout a été exécuté cette session sur le vrai code TS (bundle rolldown) et sur la référence Python : un calcul coûte environ 2 ms (réseau plus loi jointe de 216 cases), donc tout se recalcule de façon synchrone dans des `$derived`.

**Le contrat d'interface (02-UI-SPEC.md) est exact sur presque tous les chiffres** (éliminables {A2, A3}, produits 36, tailles 9 et 12, cliques 72 et séparateur 24, énumération 216, Z = P(C2, A1) différent du total P(A1 | C2) d'un facteur P(C2) = 1/3) mais **contient deux erreurs de fond qui rendraient l'animation fausse** : (1) l'élimination ne crée **aucun lien** (fill-in) dans l'un ou l'autre ordre : C1 et A2 sont déjà dans le même facteur `f_A3(C1, A2, A3)` ; (2) la métrique « total des cases créées » (57 contre 63) additionne des « produits » qui ne sont pas créés quand un seul facteur contient la variable ; avec les seules tables réellement créées, le total est **48 contre 27 et le classement s'inverse** (l'ordre « enfants d'abord » devient le plus économe). Ces deux points, plus quelques lacunes du contrat de trace, sont détaillés dans « Corrections au UI-SPEC » ; le planificateur doit les trancher avant d'écrire les plans.

Le reste est du plan de fixtures (`outside.json`, `joint.json`, `elimination.json` exportés par un `kuhn_bayes/inference.py` et un `kuhn_bayes/outside.py` stdlib), des tests dorés TS à égalité exacte de chaînes, un lecteur dont le timer vit dans un store testable sans DOM, `prefersReducedMotion` fourni par Svelte 5.60.2 (aucun code `matchMedia` à écrire), et un test statique par l'API du compilateur TypeScript (déjà en devDependency) qui interdit tout littéral numérique hors 0 et 1 dans `web/src/ui/anim/`.

**Primary recommendation :** écrire d'abord le moteur et les fixtures (Python puis TS, tests dorés), figer le contrat de trace avec les corrections ci-dessous, puis seulement construire `frame.ts`, le lecteur et les composants ; ne rien animer qui ne soit lu dans la trace.

## Corrections au UI-SPEC (à trancher avant la planification)

Confirmées par exécution cette session `[VERIFIED: exécution du moteur TS de web/src/core par rolldown, et de kuhn_bayes en Python 3.11.2]`.

| # | Affirmation du UI-SPEC | Constat exact | Action recommandée |
|---|------------------------|---------------|--------------------|
| C1 | « avec l'ordre A3 puis A2, la somme sur A3 crée un lien entre C1 et A2 » ; `ve.s.sum.fill` : « ils sont maintenant dans un même facteur » | **Faux.** Après l'évidence, `f_A3` est sur (C1, A2, A3) : C1 et A2 sont déjà dans un même facteur avant la somme (mariage des co-parents de A3 dans le graphe moral). Le fill-in, défini comme « paire de la portée du résultat qui n'était dans aucun facteur vivant avant l'étape », vaut `[]` **pour les deux ordres et pour les quatre étapes** (calculé : `fillin []` partout). | Garder le champ `fillIn` dans la trace, calculé génériquement par ce critère (il sera vide ici), ne **jamais** le fixer à la main, et retirer du UI-SPEC l'attente d'un lien créé (`τ_k` en pointillés, `ve.s.sum.fill`, boîtes englobantes du lien). Le test attendu devient `fillIn` vide dans les deux ordres. Ce qui change vraiment avec l'ordre : tailles des produits et résultats (36/9 contre 36/12), et quelle étape est « un seul facteur ». |
| C2 | `ve.sizes.total` « Total des cases créées » = 57 (A2→A3) contre 63 (A3→A2) ; l'ordre au plus petit couple (maximum, total) est « plus économe » | 57 = 36+9+9+3 compte comme « produit » l'étape où **un seul facteur** contient la variable (pas de produit calculé : `ve.s.gather.one`). En ne comptant que les tables réellement matérialisées (produits multi-facteurs et résultats de somme) : A2→A3 = 36+9+3 = **48** ; A3→A2 = 12+12+3 = **27**. Le classement **s'inverse**. En nombre d'opérations (multiplications plus additions) l'ordre A3→A2 est aussi le moins cher (≈ 60 contre ≈ 81, estimation de cette session `[ASSUMED]` sur le décompte exact). Le maximum vaut 36 dans les deux cas. | Définir la métrique dans le moteur : `maxSize` (36 des deux côtés) puis `createdTotal` = somme des tailles des tables créées (produit seulement s'il y a ≥ 2 facteurs, plus chaque résultat de somme). Mettre à jour les entiers de test (48 et 27, pas 57 et 63) et le libellé `ve.sizes.total`, ou le renommer « Total des tailles créées ». Dans le `SizeTable`, la cellule produit d'une étape « un seul facteur » affiche « — (un seul facteur) » ou la taille du facteur avec la mention, jamais comme table créée. Verdict honnête : « plus économe » = ordre « enfants d'abord ». |
| C3 | Contrat de trace : `Trace = { steps, factors, order?, eliminable }` | Insuffisant pour la couche d'animation sans nombre en dur : `frameAt` doit savoir **quelles variables sont observées et à quelle valeur** (nœud « = Dame »), quelle est la **requête**, et la `CliqueFigure` lit des **cliques** (variables, taille 72) et un **séparateur** (variables, taille 24). | Ajouter à la trace d'élimination `evidence: Record<string, string>` et `query: string` ; à la trace de cliques `cliques: {id, vars, size}[]` et `separator: {vars, size}`. |
| C4 | « le texte sur fond `--accent-soft` reste en `--text` (14,9:1) » | Contraste calculé depuis `tokens.css` : `--text` sur `--accent-soft` = **13,3:1** (pas 14,9). `--accent` sur `--panel` = 5,2:1 et `--accent` sur `--accent-soft` = 4,9:1 (spec : 5,1 et 5,0, exact à l'arrondi). `--border-strong` sur `--panel` = 3,9:1 (tracé tireté ≥ 3:1 respecté). Aucun seuil n'est violé. | Corriger le chiffre dans le UI-SPEC ; ajouter un test Vitest qui lit `tokens.css` et calcule les contrastes (voir Validation). |
| C5 | « `a2` / `a3` repris à leur défaut quand `a1` change » dans `scenario.svelte.ts` | `a1` est assigné **directement** à deux endroits : `web/src/ui/PokerTable.svelte:38` `onclick={() => (scenario.a1 = action)}` et `web/src/ui/PlayableHand.svelte:81` `scenario.a1 = hand.a1`. Un store ne peut pas intercepter une assignation directe. De plus `web/tests/store.test.ts:34` compare `{ ...scenario }` à un objet exact : ajouter des champs au store **casse ce test** tant qu'il n'est pas mis à jour (et son `resetScenario`). | Ajouter `setA1(a1)` dans le store qui remet `a2`/`a3` à leur défaut, et remplacer les deux assignations directes. Mettre à jour `store.test.ts` (champs de J2, `a2`, `a3`). |
| C6 | `motion.svelte.ts` avec `matchMedia` et écoute des changements | Svelte 5.60.2 fournit déjà `prefersReducedMotion` dans `svelte/motion` (classe `MediaQuery` réactive, repli `false` côté serveur ou sans `window`). | Utiliser `prefersReducedMotion.current` ; `motion.svelte.ts` se réduit à un export mince. Voir § Mouvement. |

Confirmations (aucune correction) `[VERIFIED: exécution]` : éliminables = {A2, A3} (C2 et A1 observés, C1 requête) ; produits de l'ordre A2→A3 = 36 puis 9, résultats 9 puis 3 ; ordre A3→A2 = 36 puis 12, résultats 12 puis 3 ; maximum 36 dans les deux ordres ; cliques 72 et 72, séparateur 24 ; énumération 216 ; Z = P(C2, A1) et total du calculateur = P(A1 | C2) avec Z × 3 = total ; les facteurs sont **tous des uns** après « A3 puis A2 » (τ_1 sur (C1, A2) = 12 uns, τ_2 = 3 uns) ; pour « A2 puis A3 », τ_1 sur (C1, A3) n'est **pas** constant, seul τ_2 l'est.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Calcul exact (traces VE, cliques, énumération, loi jointe, fréquences, P(J2 gagne)) | Moteur pur `web/src/core` (navigateur, aucun DOM) | Référence Python (CI) | Règle WEB-04 : tout dérive du réseau ; le moteur est testé contre les fixtures Python |
| Validation des nombres | Référence Python stdlib + fixtures JSON versionnées | Vitest (tests dorés) | Égalité exacte de chaînes de `Rational` ; la CI échoue si une fixture est périmée |
| Fonction (trace, étape) → image | `web/src/ui/anim/frame.ts` (pur, sans store ni DOM) | — | Contrat « fonction pure », testable en nœud |
| Minuterie, étape, vitesse | Store `web/src/state/player.svelte.ts` | Composant `PlayerControls` | Un timer dans un store se teste sans DOM avec de faux timers |
| Situation partagée (carte, action, CPD de J1 et J2, a2, a3) | `web/src/state/scenario.svelte.ts` | Store local `inference.svelte.ts` (ordre, niveau d'évidence, bulle) | La langue ne doit jamais toucher la situation (Pitfall 4 de la phase 1) |
| Rendu des nombres | `Frac.svelte` (et `Freq.svelte`) seuls | — | WEB-07 : aucune valeur arrondie présentée comme exacte |
| Mouvement réduit | CSS (`@media`, `[data-motion]`) et `prefersReducedMotion` | e2e `emulateMedia` | Pas de `transition:`/`animate:` Svelte (API Web Animations, vérifié ci-dessous) |
| Hébergement | GitHub Pages statique | CI (`reference`, `web`) | Aucun serveur |

## Chiffres exacts (vérifiés par exécution)

Source : exécution cette session du moteur `web/src/core` (bundle rolldown, `Factor` réel) et de `kuhn_bayes` (Python 3.11.2) ; Nash α = 1/6 pour J1, J2 Nash, sauf mention. `[VERIFIED: exécution locale, scripts dans le scratchpad de session]`

**Domaines.** `[VERIFIED: web/src/core/kuhn/network.ts:14-16]`
```
export const A1_DOMAIN = ['mise', 'check'] as const
export const A2_DOMAIN = ['suit', 'couche', 'check', 'mise'] as const
export const A3_DOMAIN = ['suit', 'couche', 'aucun'] as const
```
Tailles : C1 3, C2 3, A1 2, A2 **4** (coups illégaux compris), A3 **3**. Les tailles 36, 72, 216 découlent de ces domaines complets ; elles seraient autres avec des domaines « légaux seulement » (convention déjà fixée par la décision « Taille des facteurs » du contexte : cases impossibles comprises).

**Arcs.** `[VERIFIED: web/src/core/kuhn/network.ts:27-32]` `PARENTS` = `C1: []`, `C2: ['C1']`, `A1: ['C1']`, `A2: ['C2', 'A1']`, `A3: ['C1', 'A1', 'A2']`.

**Cellules des cinq CPD au départ** : f_C1 3, f_C2 9, f_A1 6, f_A2 24, f_A3 72 (joint : 216 = 3·3·2·4·3).

**Élimination de P(C1 | C2 = D, A1 = mise)** (évidence par `reduce`, après quoi : f_C1 {C1} 3 ; f_C2 {C1} 3 ; f_A1 {C1} 3 ; f_A2 {A2} 4 ; f_A3 {C1, A2, A3} 36) :

| Ordre | Étape | Facteurs multipliés | Produit (portée, taille) | Résultat après somme (portée, taille) | Fill-in |
|-------|-------|--------------------|---------------------------|----------------------------------------|---------|
| A2 puis A3 | élimine A2 | f_A2, f_A3 (2) | (A2, C1, A3), **36** | τ_1 (C1, A3), **9**, cases `0 0 1` pour chaque carte (non constant) | aucun |
| | élimine A3 | τ_1 seul (« un seul facteur ») | = τ_1, 9 (non créé) | τ_2 (C1), **3** = 1, 1, 1 | aucun |
| A3 puis A2 | élimine A3 | f_A3 seul (« un seul facteur ») | = f_A3, 36 (non créé) | τ_1 (C1, A2), **12**, douze uns | aucun |
| | élimine A2 | f_A2, τ_1 (2) | (A2, C1), **12** | τ_2 (C1), **3** = 1, 1, 1 | aucun |

Maximum 36 dans les deux ordres ; total produits + résultats (convention UI-SPEC) 57 contre 63 ; **total des tables créées 48 contre 27** (voir C2). Masses finales (produit de f_C1, f_C2, f_A1, τ_2) : V 1/36, D 0, R 1/12 ; **Z = 1/9** ; total du calculateur `bayesTable` = **1/3** (= 3 × Z) ; posterior V 1/4, R 3/4 (identique à `bayesTable`). Autre situation (R, check) : masses V 5/36, D 1/6, R 0 ; Z = 11/36 ; total du calculateur 11/12.

**Arbre de cliques** (évidence par indicateur multiplié dans Ψ_1, pas par `reduce`, donc les tailles ne changent pas) :

| Objet | Portée | Taille | Masse totale (D, mise) | Masse totale (R, check) |
|-------|--------|--------|------------------------|-------------------------|
| Ψ_1 = f_C1·f_C2·f_A1·f_A2·indicateur(C2 = c2, A1 = a1) | C1, C2, A1, A2 | 72 | Z = 1/9 | Z = 11/36 |
| Ψ_2 = f_A3 | C1, A1, A2, A3 | 72 | **24** | **24** |
| μ_{1→2} = Σ_{C2} Ψ_1 | C1, A1, A2 (séparateur) | 24 | Z | Z |
| μ_{2→1} = Σ_{A3} Ψ_2 | C1, A1, A2 | 24, **vingt-quatre uns** | **24** | **24** |
| Croyance β_1 = Ψ_1 · μ_{2→1} ; β_2 = Ψ_2 · μ_{1→2} | | 72 | Z ; Z | Z ; Z |

Les marginales sur le séparateur déduites de β_1 (somme sur C2) et de β_2 (somme sur A3) sont **égales** (`Rational.eq`, calibration). Sommer β_1 sur (C2, A1, A2) ou β_2 sur (A1, A2, A3) redonne les mêmes masses par carte que l'élimination (V 1/36, D 0, R 1/12). Énumération (216 cases, filtre C2 = D et A1 = mise, somme sur A2, A3) : mêmes masses. Un message dont la masse vaut **24** montre sans artifice pourquoi il n'est pas une loi de probabilité.

**Loi jointe C1 × C2** `[VERIFIED: exécution Python Fraction]`, J1 Nash α = 1/6 (θ = 1/6, 0, 1/2) :

| Situation | Niveau | Lignes C1 = V, D, R ; colonnes C2 = V, D, R ; case = P renormalisée | Normaliseur |
|-----------|--------|----------------------------------------------------------------------|-------------|
| (D, mise) | aucune évidence | V : 0, 1/6, 1/6 ; D : 1/6, 0, 1/6 ; R : 1/6, 1/6, 0 | 1 |
| (D, mise) | action de J1 | V : 0, 1/8, 1/8 ; D : 0, 0, 0 ; R : 3/8, 3/8, 0 | P(mise) = 2/9 |
| (D, mise) | action de J1 et carte de J2 | colonne D seule : V 1/4, R 3/4 ; D : 0 | P(D, mise) = 1/9 |
| (R, check) | action de J1 | V : 0, 5/28, 5/28 ; D : 3/14, 0, 3/14 ; R : 3/28, 3/28, 0 | P(check) = 7/9 |
| (R, check) | action de J1 et carte de J2 | colonne R seule : V 5/11, D 6/11 ; R : 0 | P(R, check) = 11/36 |

La loi jointe avec évidence **ne dépend pas de la CPD de J2** (la somme de f_A2 sur A2 vaut 1 pour toute valeur de la grille), donc elle ne change pas quand on déplace les curseurs de J2.

**Fréquences naturelles, n = 1 000** (Python, effectifs exacts puis arrondi demi-supérieur) :

| Situation | donnes où J2 a c2 | donnes où J1 a chaque carte | donnes où J1 joue l'action observée | Posterior exact |
|-----------|-------------------|-----------------------------|-------------------------------------|-----------------|
| (D, mise) | 1000/3 ≈ 333 | V : 500/3 ≈ 167 ; R : 500/3 ≈ 167 | V : 250/9 ≈ **28** ; R : 250/3 ≈ **83** | V 1/4 ; R 3/4 |
| (R, check) | 1000/3 ≈ 333 | V, D : 500/3 ≈ 167 chacun | V : 1250/9 ≈ **139** ; D : 500/3 ≈ 167 | V 5/11 ; D 6/11 |

Recalculer la proportion à partir des effectifs arrondis donne 28/111 ≈ 0,2523 au lieu de 1/4, et 139/306 ≈ 0,4542 au lieu de 5/11 : c'est la preuve chiffrée de la règle du contexte (« jamais recalculée sur les arrondis »). Avec le pas de 1/12 et un prior 1/3, presque tous les effectifs sont non entiers : le drapeau ≈ sera la règle, pas l'exception (voir Open Question 3).

## Standard Stack

### Core (déjà en place, aucune installation)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| svelte | 5.60.2 `[VERIFIED: web/package.json]` | composants, runes, `svelte/motion` (`prefersReducedMotion`), `svelte/server` pour les tests de rendu | seule pile approuvée |
| vite | 8.4.1 `[VERIFIED: web/package.json]` | build, Vitest | idem |
| typescript | 6.0.3 `[VERIFIED: web/package.json]` | strict ; **API du compilateur utilisable dans un test** (test statique des littéraux) | déjà devDependency |
| vitest | 5.1.2 `[VERIFIED: web/package.json]` | tests moteur et rendu SSR (`environment: 'node'`) | idem |
| @playwright/test | 1.65.2 `[VERIFIED: web/package.json]` | e2e (CI seulement), `emulateMedia({ reducedMotion })` | idem |
| Python | 3.11 stdlib (`fractions`, `unittest`, `dataclasses`) | référence et fixtures | D-19 |

**Aucun nouveau paquet** : `web/scripts/audit-lockfile.mjs` refuse toute devDependency hors de ses neuf noms approuvés et toute `dependencies` non vide `[VERIFIED: web/scripts/audit-lockfile.mjs:12-37 (APPROUVE, controle dependencies vide)]`.

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `matchMedia` maison (`motion.svelte.ts`) | `prefersReducedMotion` de `svelte/motion` | Fournie par Svelte, réactive, repli `false` sans `window` : à préférer (C6) |
| Regex pour le test « aucun littéral numérique » | API `ts.createSourceFile` (déjà installée) | Insensible aux commentaires et aux gabarits ; à préférer |
| Message de cliques par division (Hugin) | Shafer-Shenoy (somme-produit sans division) | Hugin exige une division avec convention 0/0 ; Shafer-Shenoy n'en a pas besoin : voir Pitfall 3 |
| `Factor` TS seul comme vérité | `kuhn_bayes/inference.py` avec mini-facteur dict indépendant | Coût ≈ 70 lignes, gain : les tables τ et μ **affichées** concordent avec la référence (valeur centrale) |

**Installation :** aucune. **Version verification :** sans objet (aucun paquet ajouté ; versions lues dans `web/package.json`).

## Package Legitimacy Audit

Aucun paquet externe n'est installé par cette phase : le contrôle `package-legitimacy` ne s'applique pas.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (aucun) | — | — | — | — | — | Aucune installation |

**Packages removed due to [SLOP] verdict :** none
**Packages flagged as suspicious [SUS] :** none

## Architecture Patterns

### System Architecture Diagram

```
 Calculateur (phase 1)                         Module Inférence (phase 2)
 ──────────────────────                        ───────────────────────────────────────────
 scenario.svelte.ts  ──(c2, a1, curseurs J1)──▶ inference: net = kuhnNetwork(RationalField, currentP1(), currentP2())
   + curseurs J2 (nouveau)                        │
   + a2, a3 (nouveau, setA1 remet les défauts)    ├─▶ core/kuhn/elimination.ts ─▶ VeTrace (par ordre) ─┐
                                                  ├─▶ core/kuhn/cliques.ts     ─▶ CliqueTrace ──────────┤  pur, Rational
                                                  ├─▶ core/kuhn/enumeration.ts ─▶ masses, Z ────────────┤
                                                  ├─▶ core/kuhn/concordance.ts ─▶ agree par ligne ◀─────┘
                                                  ├─▶ core/kuhn/jointTable.ts / frequencies.ts / outside.ts
                                                  ▼
   player.svelte.ts (étape, vitesse, timer) ─▶ ui/anim/frame.ts : frameAt(trace, step) ─▶ Frame (pur)
                                                  ▼
   NetworkGraph / CliqueFigure / FactorShelf / FactorBubble / SizeTable / ConcordancePanel /
   JointTable / FrequencyTree / OutsideView  ──▶ nombres rendus par Frac et Freq uniquement

 Référence Python (stdlib) ─▶ scripts/export_fixtures.py ─▶ web/tests/fixtures/*.json ─▶ tests dorés Vitest
```

### Recommended Project Structure

```
kuhn_bayes/
├── inference.py        # NOUVEAU : énumération + masses, loi jointe par niveau, fréquences, mini-facteur, traces VE/cliques
└── outside.py          # NOUVEAU : outside_view (P(J2 gagne | coups observés))
web/src/core/
├── bn/trace.ts         # NOUVEAU : types (FactorKind, TraceFactor, VeTrace, CliqueTrace)
├── kuhn/elimination.ts # NOUVEAU : eliminationTrace(net, c2, a1, order), orders nommés, sizeSummary
├── kuhn/cliques.ts     # NOUVEAU : cliqueTrace(net, c2, a1) (Shafer-Shenoy, 2 cliques)
├── kuhn/enumeration.ts # NOUVEAU : énumération filtrée de joint(net)
├── kuhn/concordance.ts # NOUVEAU : agree par Rational.eq, comparaison à bayesTable
├── kuhn/jointTable.ts  # NOUVEAU : trois niveaux d'évidence, marges
├── kuhn/frequencies.ts # NOUVEAU : NATURAL_BASE, effectifs exacts, arrondi demi-supérieur
├── kuhn/outside.ts     # NOUVEAU : outsideView(net, a1, a2, a3 | null)
└── kuhn/presets.ts     # ÉTENDU : P2 en curseurs (NASH_P2_CURSORS, toP2Cpd, isNashP2)
web/src/ui/anim/        # NOUVEAU : frame.ts, notation.ts, timing.ts (seul fichier autorisé à porter des nombres)
web/src/state/          # player.svelte.ts, inference.svelte.ts (nouveaux) ; scenario.svelte.ts (étendu)
web/tests/              # golden.elimination/cliques/joint/outside.test.ts, anim-static.test.ts, player.test.ts, ...
```

### Pattern 1 : trace pure en `Rational`

**What :** le moteur renvoie une donnée sérialisable ; l'interface lit, ne recalcule rien. Indicatif (le planificateur peut renommer, voir C3 pour les ajouts obligatoires) :

```ts
export type FactorKind = 'cpd' | 'raw' | 'posterior'
export type TraceFactor = {
  id: string; name: string; kind: FactorKind
  vars: { name: string; domain: readonly string[] }[]
  cells: Rational[]            // ordre ligne-majeure de Factor (la dernière variable varie le plus vite)
  size: number; nonZero: number; constant: boolean; total: Rational
}
export type VeStep = {
  kind: 'start' | 'evidence' | 'gather' | 'sum' | 'combine' | 'normalise' | 'impossible'
  focus?: string; involved: string[]; created?: string; single?: boolean
  fillIn: [string, string][]; alive: string[]
}
export type VeTrace = {
  evidence: Record<string, string>; query: string; eliminable: string[]; order: string[]
  steps: VeStep[]; factors: Record<string, TraceFactor>
  z: Rational; posterior: Rational[] | null      // null si Z = 0
}
```

**Règles de construction** (toutes vérifiées dans l'exécution) :
- `evidence` : pour chaque facteur, `reduce` seulement les variables d'évidence **présentes dans sa portée** (`Factor.reduce` lève une erreur si la variable est absente : f_C1 n'a ni C2 ni A1). Les facteurs changés deviennent `raw` (nouvel id, même nom d'affichage) ; f_C1 reste `cpd`.
- `gather` : facteurs de `alive` dont la portée contient la variable ; `single = hit.length === 1` ; si `single`, **aucun** facteur π n'est créé (`created` absent) : le « produit » est le facteur lui-même.
- `sum` : `sumOut(v)` du produit ; `created` = τ_k ; `alive` = reste + τ_k ; `fillIn` calculé par le critère de C1.
- `combine` : produit des facteurs restants (tous sur C1) → masses par carte, `raw`, total Z.
- `normalise` : `Factor.normalize()` ; `{ok:false}` produit une étape `impossible` à la place, jamais de division.
- `constant` : `Rational.eq` entre toutes les cases. Au départ f_C1 = (1/3, 1/3, 1/3) est constant (vrai : multiplier par une constante ne change pas le posterior normalisé) ; la note `fac.bubble.constant` s'affichera donc aussi sur f_C1, à assumer ou à restreindre aux facteurs non `cpd`.
- **Ordre des variables d'un produit** : `Factor.product` met d'abord les variables du premier facteur (`(A2, C1, A3)` pour π_1). Pour l'affichage, réindexer dans l'ordre canonique C1, C2, A1, A2, A3 par un `Factor.fromFn` qui ne fait que relire (aucun changement de valeur).

### Pattern 2 : arbre de cliques par Shafer-Shenoy, évidence par indicateur

**What :** deux cliques `{C1, C2, A1, A2}` et `{C1, A1, A2, A3}` ; séparateur = intersection `{C1, A1, A2}` (vérifier par code : chaque CPD rangée dans la première clique qui contient sa portée, séparateur = intersection, propriété d'intersection courante triviale à deux cliques). Les cliques sont une constante structurelle (comme `POS` dans `NetworkFigure`) validée par `assertJunctionTree` à la construction.

Séquence recommandée (7 étapes) : `start` (Ψ_1 avec l'indicateur, Ψ_2) ; `send` 1→2 ; `absorb` en 2 (β_2 = Ψ_2 · μ_{1→2}) ; `send` 2→1 ; `absorb` en 1 (β_1 = Ψ_1 · μ_{2→1}, avec `calibrated` calculé : marginales du séparateur égales) ; `read` ; `normalise` ou `impossible`. Message Shafer-Shenoy : μ_{i→j} = somme, sur les variables hors séparateur, du potentiel de i multiplié par les messages **reçus des autres voisins** (ici aucun, donc Ψ_i seul) ; **pas de division**.

`kind` : μ et β sont `raw`, toujours, même quand la masse vaut 1 par hasard. Ψ_1 est `raw` (indicateur multiplié). Ψ_2 est **exactement la CPD f_A3** : le type `cpd` est vrai pour lui au départ (`[ASSUMED]` : choix de conception, alternative : `raw` uniformément).

### Pattern 3 : énumération indépendante

`joint(net)` (déjà dans `network.ts`) donne les 216 cases ; filtrer `C2 = c2` et `A1 = a1`, sommer par carte de C1. N'utilise ni `reduce` ni `sumOut` : troisième route, indépendante du chemin d'élimination.

### Pattern 4 : lecteur à timer testable

Logique pure (`clamp`, suivant, précédent, aller à, fin de course) dans des fonctions ; store `.svelte.ts` avec getters et `setTimeout` chaîné, lisant la vitesse à chaque tick (un changement de vitesse en lecture est pris en compte au tick suivant) ; `pause()` annule le timer ; atteindre la dernière étape arrête la lecture ; `toggle()` à la fin remet à 0 puis lit (« Rejouer »). Tests Vitest avec `vi.useFakeTimers()` `[ASSUMED : API Vitest 5 non revérifiée cette session]`, sans DOM, sans `$effect` de composant.

### Pattern 5 : `frameAt(trace, step)` pur

Dérive tout de la trace et de `PARENTS` : états de nœuds (`observed` ← `trace.evidence`, `query` ← `trace.query`, `active` ← `focus`, `eliminated` ← variables dont l'étape `sum` est passée, sinon `idle`) ; arcs selon la règle du UI-SPEC (impliqué, flux, sens `forward`/`backward` calculé en comparant au couple (parent, enfant) de `PARENTS`) ; légende `{ key, params }`. Aucun littéral numérique hors 0 et 1, aucune chaîne `'1/3'`, aucun nom de variable en dur (tout vient de `PARENTS` et de la trace).

### Point de vue extérieur (INF-03) : définition exacte

**Observation de l'observateur** : le chemin d'actions `A1, A2` et, quand il est légal (A1 = check puis A2 = mise), éventuellement `A3`. Aucune carte. **Évidence de la requête** = le chemin ; la carte de J2 du calculateur n'entre pas (la note `out.note.c2` est correcte).

**« J2 gagne » à une feuille** = le gain net de J2 est strictement positif, c'est-à-dire :
- J1 se couche après check, mise de J2 (`folder = 1`) : J2 gagne ;
- J2 se couche après la mise de J1 (`folder = 2`) : J2 ne gagne pas (probabilité 0, **pas une erreur**, `out.fold.note`) ;
- abattage : J2 gagne ssi `RANK[c2] > RANK[c1]`.

Pas de match nul possible (cartes distinctes) : vérifié, `j1 + j2 = 0` et `j1 ≠ 0` sur toutes les cases `[VERIFIED: exécution Python sur outcomes() de nash_p1() et NASH_P2]`. Côté TS, `payoffs(c1, c2, a1, a2, a3).j2 > 0` `[VERIFIED: web/src/core/kuhn/payoff.ts:33-43, calcule j1Wins avec folder() et RANK]` ; côté Python `payoff(c1, c2, path)[1] > 0` `[VERIFIED: kuhn_bayes/model.py:153]`. **Ne pas dupliquer la règle** : le signe du gain net de J2, via les fonctions existantes, est la seule définition.

**Formule.** Pour un chemin observé `h` (avec ou sans A3) :
```
masse(c1, c2, a3) = P(C1=c1) P(C2=c2 | c1) P(a1 | c1) P(a2 | c2, a1) P(a3 | c1, a1, a2)      (= outcomes() de Python / joint(net) en TS)
Z                 = somme des masses compatibles avec h
masse_gagne       = somme des masses dont le gain net de J2 est > 0
P(J2 gagne | h)   = masse_gagne / Z        (None / null si Z = 0 : observation impossible)
```
La CPD de J2 entre par le facteur P(A2 | C2, A1) dans chaque masse. Quand A3 est légale et non observée, on somme les deux sous-lignes `suit` et `couche`.

Chiffres exacts à α = 1/6 (J1 Nash α = 1/6, J2 Nash) `[VERIFIED: exécution Python Fraction]` :

| Chemin observé | Masse où J2 gagne | Z | P(J2 gagne) |
|----------------|-------------------|---|-------------|
| mise, suit | 1/27 | 7/108 | **4/7** |
| mise, couche | 0 | 17/108 | **0** (J2 s'est couché) |
| check, check | 5/36 | 7/18 | **5/14** |
| check, mise (A3 non jouée) | 1/3 | 7/18 | **6/7** |
| check, mise, suit | 1/12 | 5/36 | **3/5** |
| check, mise, couche | 1/4 | 1/4 | **1** |

Invariants (vérifiés) : la somme des Z sur les cinq feuilles vaut 1 ; la somme des masses gagnantes vaut P(J2 gagne, a priori) = 55/108 ; Z(check, mise) = Z(check, mise, suit) + Z(check, mise, couche) = 5/36 + 1/4 = 7/18 ; avec J2 « indifférent partout » (tous les 1/2) : (mise, suit) → 1/4, (check, mise) → 19/28, (check, check) → 4/7 ; J2 qui ne se couche jamais (call = 1 partout) rend (mise, couche) impossible (Z = 0 → `None`, jamais NaN). Contrairement au posterior du calculateur, **l'impossibilité ici dépend de la CPD de J2**.

**API Python proposée** (`kuhn_bayes/outside.py`, stdlib) :
```python
@dataclass(frozen=True)
class OutsideRow:
    c1: str; c2: str; a3: Optional[str]; mass: Prob; winner: int   # winner : 1 ou 2

@dataclass(frozen=True)
class OutsideView:
    rows: tuple[OutsideRow, ...]; win_mass: Prob; total: Prob; p_win: Optional[Prob]   # p_win None si total == 0

def outside_view(p1: P1Strategy, p2: P2Strategy, a1: str, a2: str, a3: Optional[str] = None) -> OutsideView: ...
```
Implémentation : filtrer `outcomes(p1, p2)` sur (a1, a2[, a3]) ; `winner = 2 if payoff(c1, c2, path)[1] > 0 else 1` avec assertion `j1 + j2 == 0 and j1 != 0` ; chemin = `tuple(x for x in (a1, a2, a3) if x)`.

### Curseurs de J2 (grille de 1/12)

`NASH_P2` `[VERIFIED: web/src/core/kuhn/network.ts:74-77]` : `call: { V: 0, D: 1/3, R: 1 }`, `bet: { V: 1/3, D: 0, R: 1 }`, donc en douzièmes : call (0, 4, 12), bet (4, 0, 12). Tout est sur la grille. Réutiliser `CURSOR_DEN = 12` `[VERIFIED: web/src/core/kuhn/presets.ts:15]` et `assertGridValue` `[VERIFIED: web/src/core/kuhn/presets.ts:32]` ; ajouter à `presets.ts` : `NASH_P2_CURSORS`, `toP2Cpd(cursors)` (`Rational.of(k, CURSOR_DEN)` après `assertGridValue`), `isNashP2(cursors)` (comparaison exacte par `Rational.eq`). Dans le store : `scenario.p2 = { call, bet }` (curseurs entiers), `setP2Cursor(kind, card, k)` (lève `RangeError` avant toute écriture, comme `setCursor`), `resetP2Nash()`, `currentP2()`, plus `a2`, `a3` et `setA1` (C5). Le calculateur de phase 1 garde `NASH_P2` : il ne lit jamais la CPD de J2.

### Mouvement réduit

`[VERIFIED: web/node_modules/svelte/src/motion/index.js:30-32]` : `export const prefersReducedMotion = /*@__PURE__*/ new MediaQuery('(prefers-reduced-motion: reduce)')`. `[VERIFIED: web/node_modules/svelte/src/reactivity/media-query.js:49-53]` : sans `window`, la classe se comporte « comme sur le serveur » (valeur de repli `false`), donc sûre en Vitest. `[VERIFIED: web/node_modules/svelte/src/internal/client/dom/elements/transitions.js:418,469,502]` : les transitions Svelte appellent `element.animate(...)` (API Web Animations), ce que la règle CSS globale `animation: none !important` ne neutralise pas : l'interdit de `transition:`/`animate:` du UI-SPEC est fondé. Le CSS agit sur `@media (prefers-reduced-motion: reduce)` (règle de `web/src/styles/tokens.css` déjà présente, qui pose `animation: none !important`, ce qui rend les tirets statiques avec leur pointe) et sur `[data-motion="reduced"]` posé par un export de `motion.svelte.ts` lisant `prefersReducedMotion.current`. Playwright : `reducedMotion?: null|"reduce"|"no-preference"` `[VERIFIED: web/node_modules/playwright-core/types/types.d.ts:2821]`.

### Anti-Patterns to Avoid

- **Hugin avec division** : 0/0 quand une case est nulle ; Shafer-Shenoy n'en a pas besoin.
- **Évidence par `reduce` dans les cliques** : les cliques perdraient C2 et A1, donc 72 deviendrait 24 ; utiliser un indicateur multiplié.
- **Fill-in écrit à la main** (C1) ou classement « plus économe » décidé à la main (C2).
- **Timer dans un `$effect` de composant** : intestable sans DOM ; garder le timer dans le store.
- **Comparer Z du VE au total du calculateur** : comparer les **posteriors** (et Z seulement entre les trois méthodes).
- **`Rational.toNumber()` pour l'affichage ou l'arrondi** : utiliser `toDecimal(0)` (BigInt).

## Fixtures : conception

Suivre exactement le patron de phase 1 : `scripts/export_fixtures.py` (`BUILDERS`, `dump` canonique, invariants vérifiés **avant** toute écriture via `SystemExit`, `--check` octet par octet), `tests/test_fixtures.py`, `web/tests/fixtures.schema.test.ts`, `web/tests/golden.*.test.ts`.

**Points d'accroche à mettre à jour (liste en dur à deux endroits)** `[VERIFIED: web/tests/fixtures.schema.test.ts:8]` : `const EXPECTED_FILES = ['calculator.json', 'datasets.json', 'estep.json', 'estimators.json', 'outcomes.json', 'payoffs.json']` ; `[VERIFIED: scripts/export_fixtures.py:352]` `BUILDERS: dict[str, Callable[[], dict]] = {` ; `tests/test_fixtures.py` (`test_every_builder_is_rendered`, comptes). Le contrat commun impose : `schema = 1`, `generator = 'scripts/export_fixtures.py'`, aucune clé `timestamp`, `date`, `commit`, `python`, toute chaîne en forme de fraction **réduite** (donc les entiers de taille sont des nombres JSON, pas des chaînes).

**Fichiers proposés :**

| Fichier | Contenu | Invariants vérifiés avant écriture |
|---------|---------|-------------------------------------|
| `outside.json` | pour les 11 profils de J1 du calculateur × 3 stratégies de J2 (Nash, indifférente, une asymétrique) × les 6 chemins (5 feuilles plus `check, mise` non jouée) : `win_mass`, `total`, `p_win` (`null` si impossible) ; lignes de cartes détaillées pour quelques cas (dont un impossible et un chemin avec A3 en attente) | Σ Z des cinq feuilles = 1 ; Z(check, mise) = Z(suit) + Z(couche) ; Σ masses gagnantes = P(J2 gagne a priori) ; `j1 + j2 = 0` ; `p_win` dans [0, 1] |
| `joint.json` | pour les 66 situations (11 profils × 3 cartes × 2 actions) : les trois niveaux de loi jointe (cases en chaînes de fractions, `null` si Z = 0), normaliseur, marges, **fréquences naturelles** (base 1000, effectifs exacts, effectifs arrondis demi-supérieur), posterior, Z et masses par carte | chaque niveau somme à 1 ; la colonne c2 du niveau « tout » = posterior de `decision.bayes_table` ; Z × 3 = total du calculateur ; arrondi demi-supérieur `(2n + d) // (2d)` (pas `round()`) |
| `elimination.json` | grille 66 situations : Z, masses par carte (énumération) ; **quelques cas complets** (≈ 6 : Nash 1/6 (D, mise) et (R, check), un profil libre impossible, un J2 non Nash) avec toutes les tables de VE (les deux ordres) et de cliques (Ψ, μ, β) produites par le mini-facteur Python | tailles structurelles ; τ final = uns ; μ_{2→1} = uns de masse 24 ; masse de μ_{1→2} = Z ; calibration ; masses VE = cliques = énumération |

**Mini-facteur Python indépendant** (recommandé, ≈ 70 lignes, essayé et validé cette session : Z = 1/9, τ_1 = `0 0 1` ×3, masses 1/36, 0, 1/12, identiques au TS). Il construit les CPD **à partir de `TREE`** (pas de seconde table de légalité) : `f_A2` nul pour un coup absent de `dict(TREE.branches)[a1].branches` ; `f_A3` vaut `aucun = 1` quand A2 est illégal ou sans décision de J1 (même convention que `network.ts:97`, `[VERIFIED: web/src/core/kuhn/network.ts:97]` `if (legal.length === 0) return a.A3 === 'aucun' ? one : zero`). Il lui faut `_slot`, privé dans `model.py` : ajouter un alias public (`slot_probability`) plutôt que d'importer un nom privé. Invariant à tester côté Python : chaque tranche de chaque CPD (même pour les parents illégaux) somme à 1.

**Tests dorés TS** : même forme que `golden.calculator.test.ts` : lire la fixture, vérifier d'abord le nombre de cas (une fixture tronquée ne passe pas), reconstruire le réseau avec `parseCpd`, comparer **les chaînes** `toString()` aux chaînes de la fixture avec `toEqual`, compter les comparaisons effectuées.

**Frontière `null` ↔ `'aucun'`** : la fixture note `a3: null` ; le moteur note `'aucun'` ; la seule conversion autorisée est `a3FromNullable` `[VERIFIED: web/src/core/kuhn/network.ts:57-61]`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Table, produit, somme, restriction, normalisation exactes | un second moteur de facteurs en TS | `Factor` de `web/src/core/bn/factor.ts` (`product`, `sumOut`, `reduce`, `normalize`, `total`, `entries`) | déjà testé ; générique en `Field` |
| Règle de victoire de J2 | une table « qui gagne » à la main | signe de `payoffs(...).j2` (TS), de `payoff(...)[1]` (Python) | une seule définition du jeu (WEB-04, D-16) |
| Arrondi d'un effectif | `Math.round`, `toNumber()`, `round()` de Python | `Rational.toDecimal(0)` en TS ; `(2n + d) // (2d)` en Python | BigInt exact, demi-supérieur identique des deux côtés |
| Détection du mouvement réduit | écouteur `matchMedia` | `prefersReducedMotion` de `svelte/motion` | déjà réactif et sûr sans `window` |
| Détection de littéraux numériques | regex sur le source | `ts.createSourceFile` (typescript est installé) | ignore commentaires et gabarits |
| Légalité des coups | listes à la main | `legalA2`, `legalA3`, `leafPaths` (TS) ; `TREE`, `leaves()` (Python) | une seule définition |
| Affichage de nombres | `toFixed`, texte brut | `Frac` (fraction, décimale, `≈`, lecteur d'écran) | WEB-07 |
| Interpolation de chaînes localisées | concaténation | `t(key, params)` avec parité FR/EN testée | WEB-02 |

**Key insight :** le seul calcul nouveau du moteur est l'orchestration (quel facteur multiplier, quand sommer) ; toute l'arithmétique est déjà exacte et testée. L'effort est dans le contrat de trace et dans la preuve que ce qui s'affiche est ce que la référence calcule.

## Common Pitfalls

### Pitfall 1 : un fill-in annoncé qui n'existe pas
**What goes wrong :** la légende dit « un lien apparaît entre C1 et A2 » alors que C1 et A2 étaient déjà dans f_A3. L'animation est fausse sans le dire (contre la valeur centrale).
**Why :** on confond « absent de la liste des arcs du DAG » et « absent de tout facteur » ; le graphe pertinent est le graphe moral.
**How to avoid :** calculer `fillIn` par le critère « paire de la portée du résultat qui n'était dans aucun facteur vivant avant l'étape » ; tester qu'il est vide pour les deux ordres ; retirer le texte du UI-SPEC (C1).
**Warning signs :** un lien dessiné dans `NetworkGraph` ; un test `fillIn` écrit avec un tableau non vide.

### Pitfall 2 : une métrique de coût qui inverse le verdict
**What goes wrong :** « plus économe » affiché sur l'ordre qui crée en réalité plus de tables.
**How to avoid :** voir C2 ; compter les tables créées (48 contre 27) ou dire « tailles produits et résultats » (57 contre 63) sans le mot « créées » et sans verdict ; ne jamais afficher un verdict que la définition ne justifie pas.

### Pitfall 3 : Hugin, division et zéros
**What goes wrong :** une case nulle donne 0/0 dans la mise à jour de séparateur.
**How to avoid :** Shafer-Shenoy (somme-produit, pas de division) ; messages = Σ du potentiel multiplié par les messages des **autres** voisins.

### Pitfall 4 : `reduce` sur une variable absente, ou à la place de l'indicateur
**What goes wrong :** `Factor.reduce` lève `variable inconnue` pour f_C1 (pas de C2 ni A1) ; en cliques, `reduce` change les tailles (72 devient 24 ou moins).
**How to avoid :** `reduce` gardé par un test de portée en élimination ; indicateur `Factor.fromFn` multiplié par `product` en cliques.

### Pitfall 5 : comparer Z au total du calculateur
**What goes wrong :** `1/9` contre `1/3` « ne concordent pas ».
**How to avoid :** comparer les posteriors à `bayesTable`, et Z seulement entre les trois méthodes ; `cc.z.note` explique le facteur P(C2) = 1/3 (Z × 3 = total).

### Pitfall 6 : l'ordre des variables d'un produit
**What goes wrong :** π_1 affiche « A2, C1, A3 » ; les tables paraissent désordonnées et les tests deviennent fragiles.
**How to avoid :** réindexer en ordre canonique avant de stocker dans la trace ; documenter l'ordre des cases (ligne-majeure, dernière variable la plus rapide) `[VERIFIED: web/src/core/bn/factor.ts:8]`.

### Pitfall 7 : Python arrondit au pair
**What goes wrong :** `round(Fraction(5, 2))` vaut 2 (arrondi bancaire) ; le TS `toDecimal(0)` arrondit au demi-supérieur (3). Les fixtures divergeraient sur les cas à moitié entier.
**How to avoid :** `(2 * n + d) // (2 * d)` en Python ; test des deux côtés sur un effectif à moitié entier.

### Pitfall 8 : `arcPath` n'est pas réversible
**What goes wrong :** le flux `backward` (de l'enfant vers le parent) exige un tracé dans le sens du flux, mais `arcPath(enfant, parent)` produit un chemin faux : `[VERIFIED: web/src/ui/NetworkFigure.svelte:30-47]` la branche verticale suppose `b.y - a.y === ROW_GAP` (enfant sous le parent), et la branche en L (A2 vers A3) part du bas du premier nœud.
**How to avoid :** calculer les points du tracé dans le sens parent vers enfant puis les **inverser** pour un flux `backward` (ou écrire `pathPoints` et en tirer `d` dans les deux sens) ; test géométrique sur les sept arcs (début et fin sur les bords des deux nœuds, aucune traversée de boîte).

### Pitfall 9 : store et appels directs
**What goes wrong :** `scenario.a1 = ...` direct à deux endroits ; `store.test.ts` compare le store à un objet exact (C5).
**How to avoid :** `setA1`, mise à jour du test, et un test que `a2`/`a3` reviennent à leur défaut.

### Pitfall 10 : réinitialisation à l'ouverture
**What goes wrong :** un `$effect` « situation changée » s'exécute aussi au montage et annonce `ctl.reset.auto` sans changement.
**How to avoid :** comparer à la clé précédente et ne rien annoncer à la première exécution ; clé = chaîne dérivée de (c2, a1, curseurs J1, curseurs J2, ordre).

### Pitfall 11 : identifiants et `data-testid` en double
**What goes wrong :** deux figures SVG dans la page (réseau de phase 1, réseau animé) : ids de marqueurs dupliqués, `getByTestId` en mode strict qui échoue.
**How to avoid :** préfixes du UI-SPEC (`ve-`, `ct-`, `factor-`, `p2-`…) ; test e2e/SSR qui vérifie l'unicité des ids ; `calculator.spec.ts` et `i18n.spec.ts` comptent `[data-testid^="bayes-row-"]` etc. sur toute la page : aucun préfixe du module ne doit les croiser.

### Pitfall 12 : le « 24 » d'un message
**What goes wrong :** un relecteur croit à un bogue devant « Masse totale 24 » (μ_{2→1}).
**How to avoid :** c'est voulu (somme de 24 uns, un par (C1, A1, A2)) : l'ajouter aux tests comme valeur attendue et à la note `fac.kind.raw.note`.

### Pitfall 13 : impossibilité et J2
**What goes wrong :** supposer que Z du VE dépend de J2. `Σ_{A2} f_A2 = 1`, donc masses et Z **ne dépendent pas de J2**, et l'impossibilité du VE coïncide avec celle du calculateur. En revanche l'impossibilité du **point de vue extérieur** dépend de J2.
**How to avoid :** tests de propriété sur une grille de curseurs de J2 : posterior VE = posterior `bayesTable` pour toute CPD de J2.

### Pitfall 14 : catalogue de textes et chiffres
**What goes wrong :** une valeur de dictionnaire contient un nombre du jeu (le UI-SPEC l'interdit).
**How to avoid :** test sur les préfixes nouveaux (`inf.`, `ctl.`, `fig.`, `fac.`, `ve.`, `ct.`, `cc.`, `jt.`, `fq.`, `out.`) : après retrait des paramètres `{x}`, des noms de variables (`C1`, `A1`, `A2`, `A3`) et, en anglais, de `P1`/`P2`, aucun chiffre ne reste. Parité de clés et de paramètres déjà testée par `web/tests/i18n.test.ts`.

## Code Examples

### Élimination d'une variable (vérifié par exécution, esquisse de la boucle)

```ts
// Source : exécution cette session sur web/src/core (Factor réel, RationalField)
const reduceIfPresent = (f: Factor<Rational>, ev: Record<string, string>) =>
  Object.entries(ev).reduce((g, [name, value]) => (g.vars.some((v) => v.name === name) ? g.reduce(name, value) : g), f)

for (const v of order) {
  const hit = alive.filter((x) => x.f.vars.some((w) => w.name === v))      // gather
  const rest = alive.filter((x) => !hit.includes(x))
  const product = hit.slice(1).reduce((acc, x) => acc.product(x.f), hit[0].f)  // un seul facteur : le produit est lui-même
  const tau = product.sumOut(v)                                                 // sum
  // fillIn : paires de tau.vars qui ne cohabitent dans aucun facteur de `alive` avant l'étape
  alive = [...rest, { id: nextTauId(), f: tau }]
}
const mass = alive.slice(1).reduce((acc, x) => acc.product(x.f), alive[0].f)  // combine : tout est sur C1
const posterior = mass.normalize()                                              // { ok:false } si Z = 0
```

### Cliques, Shafer-Shenoy avec indicateur (vérifié par exécution)

```ts
const { C1, C2, A1, A2, A3 } = net.cpds
const ind = Factor.fromFn(field, [varC2, varA1], (a) => (a.C2 === c2 && a.A1 === a1 ? field.one : field.zero))
const psi1 = C1.product(C2).product(A1).product(A2).product(ind)   // C1, C2, A1, A2 : 72 cases, masse Z
const psi2 = A3                                                      // C1, A1, A2, A3 : 72 cases, masse 24
const mu12 = psi1.sumOut('C2')                                       // séparateur C1, A1, A2 : 24 cases, masse Z
const mu21 = psi2.sumOut('A3')                                       // 24 uns, masse 24
const beta1 = psi1.product(mu21), beta2 = psi2.product(mu12)         // masses Z et Z
// calibration : beta1.sumOut('C2') et beta2.sumOut('A3') égaux case à case par field.eq
// lecture : beta1.sumOut('C2').sumOut('A1').sumOut('A2') -> masses par carte
```

### Test statique « aucun littéral numérique » (API du compilateur ; essai de l'API effectué cette session)

```ts
import ts from 'typescript'
// Pour chaque fichier .ts de web/src/ui/anim/ sauf timing.ts :
const sf = ts.createSourceFile(path, source, ts.ScriptTarget.ES2022, true)
const hits: string[] = []
const walk = (n: ts.Node): void => {
  if (ts.isNumericLiteral(n) && n.text !== '0' && n.text !== '1') hits.push(`${path} : ${n.text}`)
  if (ts.isStringLiteral(n) && /^-?\d+([./]\d+)?$/.test(n.text)) hits.push(`${path} : '${n.text}'`)
  ts.forEachChild(n, walk)
}
walk(sf)
expect(hits).toEqual([])
// (et tester le détecteur lui-même sur un source contenant « 2 » et « '1/3' », comme purity.test.ts)
```
Les noms de variables (`'C1'`, `'A3'`) ne sont pas des chaînes numériques : le motif ne les attrape pas, et ils ne doivent de toute façon pas être écrits en dur (ils viennent de `PARENTS` et de la trace).

### Outside view Python (calcul vérifié cette session)

```python
def outside_view(p1, p2, a1, a2, a3=None):
    rows = []
    for c1, c2, x1, x2, x3, p in outcomes(p1, p2):
        if x1 != a1 or x2 != a2 or (a3 is not None and x3 != a3):
            continue
        path = tuple(x for x in (x1, x2, x3) if x)
        j1, j2 = payoff(c1, c2, path)
        assert j1 + j2 == 0 and j1 != 0          # pas de match nul
        rows.append(OutsideRow(c1, c2, x3, p, 2 if j2 > 0 else 1))
    total = sum((r.mass for r in rows), Fraction(0))
    win = sum((r.mass for r in rows if r.winner == 2), Fraction(0))
    return OutsideView(tuple(rows), win, total, None if total == 0 else win / total)
```

### Lecteur : store avec timer (esquisse)

```ts
// web/src/state/player.svelte.ts : un store par animation, timer dans le store
export function createPlayer(total: () => number, delayOf: (speed: Speed) => number) {
  let step = $state(0), playing = $state(false), speed = $state<Speed>('normal')
  let timer: ReturnType<typeof setTimeout> | undefined
  const stop = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; playing = false }
  const tick = () => {
    if (step >= total() - 1) { stop(); return }
    step += 1
    if (step >= total() - 1) { stop(); return }
    timer = setTimeout(tick, delayOf(speed))
  }
  return {
    get step() { return step }, get playing() { return playing }, get speed() { return speed },
    set speed(s: Speed) { speed = s },
    next() { stop(); step = Math.min(step + 1, total() - 1) }, prev() { stop(); step = Math.max(step - 1, 0) },
    reset() { stop(); step = 0 }, goto(k: number) { stop(); step = Math.min(Math.max(k, 0), total() - 1) },
    toggle() { if (playing) { stop(); return } if (step >= total() - 1) step = 0; playing = true; timer = setTimeout(tick, delayOf(speed)) },
  }
}
```
Les littéraux (0, 1) restent dans les deux seuls usages autorisés ; les délais vivent dans `timing.ts`. Ce store est dans `web/src/state/`, hors du périmètre du test statique de `ui/anim/`.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `matchMedia` écrit à la main | `prefersReducedMotion` dans `svelte/motion` | Svelte 5.7 (`@since 5.7.0`, lu dans les sources) | supprime du code et un test |
| Transitions Svelte pour l'animation | CSS et attributs SVG seulement | contrat de la phase | seul moyen que la règle CSS globale neutralise |
| Message de cliques « Hugin » avec division | Shafer-Shenoy (somme-produit) | classique | pas de 0/0 |

**Deprecated/outdated :** aucun élément de la pile n'est obsolète ; `net.soon` est remplacé par `net.more`.

## Runtime State Inventory

Sans objet : phase de construction, pas de renommage ni de migration. Stored data : aucune (rien n'est persisté, aucune URL de paramètre). Services externes, état de l'OS, secrets, artefacts de build : aucun concerné.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Ψ_2 porte `kind = 'cpd'` au départ (c'est exactement f_A3) plutôt que `raw` | Pattern 2 | Faible : un badge différent ; les deux sont véridiques |
| A2 | Shafer-Shenoy est le bon choix pédagogique (théorie standard, non revérifiée dans un manuel cette session) | Pattern 2, Pitfall 3 | Faible : l'exactitude de la concordance ne dépend pas du schéma |
| A3 | Le décompte « ≈ 60 contre ≈ 81 opérations » (multiplications plus additions) est approximatif | Corrections, C2 | Faible : n'est pas utilisé comme chiffre de test ; la métrique recommandée est les tailles créées (48, 27) |
| A4 | `vi.useFakeTimers()` est disponible et fonctionne avec `setTimeout` en Vitest 5.1.2 | Pattern 4, Validation | Moyen : sinon, injecter un planificateur dans `createPlayer` |
| A5 | Le motif store à getters (`get step() { return step }`) fonctionne tel quel en `.svelte.ts` (motif Svelte 5 courant, non revérifié dans la doc cette session) | Code Examples | Faible : l'objet `$state` à champs, déjà utilisé dans `scenario.svelte.ts`, est l'alternative |
| A6 | Chromium ne démarre pas dans ce conteneur (affirmé par 01-VERIFICATION ; non retesté ici) ; le binaire est présent dans `~/.cache/ms-playwright/chromium-1255` | Environment, Validation | Faible : l'e2e reste CI seulement |
| A7 | Estimation « ≈ 70 lignes » pour le mini-facteur Python | Fixtures | Faible |

Aucune affirmation de conformité, de rétention ou de sécurité n'est supposée.

## Open Questions (RESOLVED)

Toutes tranchées par l'orchestrateur le 2026-12-08, selon la recommandation ; 02-UI-SPEC.md est aligné.

1. **Métrique et verdict de l'ordre (C2)** — RESOLVED : tables créées, 48 contre 27, « plus économe » = Inverse (enfants d'abord).
   - Known : 57/63 (UI-SPEC) contre 48/27 (tables créées) ; le classement s'inverse.
   - Unclear : laquelle afficher.
   - Recommendation : tables créées (48 contre 27), verdict « plus économe » = enfants d'abord ; mettre à jour le UI-SPEC et `ve.sizes.total` avant les plans.
2. **Fill-in (C1)** — RESOLVED : aucun lien ajouté ; `fillIn` calculé génériquement et testé vide.
   - Known : vide dans les deux ordres.
   - Unclear : si l'auteur veut quand même montrer l'arête morale C1 — A2 (créée par le mariage des co-parents de A3) comme concept.
   - Recommendation : ne pas l'ajouter ; garder `fillIn` générique (vide).
3. **Fréquences non entières presque partout** — RESOLVED : règle ≈ conservée, fraction exacte au clic.
   - Known : base 1 000 et prior 1/3 donnent des effectifs entiers très rarement.
   - Unclear : si cela gêne la pédagogie des fréquences naturelles (la décision « sur 1 000 donnes » est verrouillée).
   - Recommendation : garder, signaler dans la synthèse de phase ; le drapeau ≈ et le clic exact tiennent le rôle.
4. **Mini-facteur Python : maintenant ou plus tard** — RESOLVED : mini-facteur Python construit dans cette phase (plan 02-04).
   - Recommendation : maintenant (valeur centrale), sinon les tables τ et μ ne sont validées que par invariants internes.
5. **Ordre libre et deux éliminables** — RESOLVED : interface conservée ; l'ordre libre n'ajoute une ligne de comparaison que s'il diffère des ordres nommés.
   - Known : avec {A2, A3}, il n'y a que deux permutations ; l'ordre libre redonne toujours l'un des deux ordres nommés, donc la ligne « libre » du tableau de comparaison n'apparaît jamais.
   - Recommendation : garder l'interface (le UI-SPEC l'impose), tester qu'elle est cohérente ; ne pas inventer de variables supplémentaires.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | build, Vitest | ✓ | v24.22.3 (`engines` : >=22.12.0) | — |
| npm / node_modules | tests | ✓ (`vitest run` : 15 fichiers, 297 tests verts) | vitest 5.1.2 | — |
| Python | référence, fixtures | ✓ | 3.11.2 (`python3 -m unittest` : 73 tests verts, ≈ 21 s) | — |
| rolldown (dans node_modules) | scripts d'essai hors dépôt | ✓ | 1.3.4 | — |
| Chromium pour Playwright | e2e | binaire présent dans le cache, **non démarrable ici** selon 01-VERIFICATION | chromium-1255 | e2e en CI seulement ; contrôles humains |
| Graphify | contexte de graphe | ✗ (désactivé dans la config) | — | sans objet |

**Missing dependencies with no fallback :** aucune.
**Missing dependencies with fallback :** Chromium local (CI).

## Validation Architecture

> `workflow.nyquist_validation` vaut `false` dans `.planning/config.json`, mais la demande de l'orchestrateur réclame explicitement cette section : incluse.

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.2 (`environment: 'node'`, SSR via `svelte/server`) ; `unittest` (Python) ; Playwright 1.65.2 (CI) |
| Config file | `web/vite.config.ts` (`include: ['tests/**/*.test.ts']`) ; `web/playwright.config.ts` |
| Quick run command | `cd web && npx vitest run tests/<fichier>.test.ts` ; `python3 -m unittest tests.test_inference` |
| Full suite command | `cd web && npm run check && npm test` ; `python3 -m unittest && python3 -m scripts.export_fixtures --check` ; e2e : `npx playwright test` en CI |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| INF-03 | P(J2 gagne) exact, CPD de J2 dans le calcul, impossible → `null` | unit Python + doré TS + rendu SSR | `python3 -m unittest tests.test_outside` ; `npx vitest run tests/golden.outside.test.ts` | ❌ Wave 0 |
| INF-03 | `out-win` porte `data-value` = fixture ; curseurs de J2 sur la grille, `RangeError` hors grille | store + SSR + e2e | `npx vitest run tests/store.test.ts tests/outside-view.test.ts` | ❌ Wave 0 |
| INF-04 | traces VE : `alive`, `created`, `single`, masses, `constant`, `fillIn` vide ; `frameAt` pur (états de nœuds, arcs, sens) | unit | `npx vitest run tests/elimination.test.ts tests/frame.test.ts` | ❌ Wave 0 |
| INF-04 | aucun littéral numérique hors 0/1 dans `ui/anim/**` ; aucun nombre dans le SVG rendu | statique + SSR | `npx vitest run tests/anim-static.test.ts tests/network-graph.test.ts` | ❌ Wave 0 |
| INF-04 | lecture, pas, clic sur une puce de facteur ouvre la bulle, Échap la ferme | e2e (CI) | `npx playwright test e2e/inference.spec.ts` | ❌ Wave 0 |
| INF-05 | tailles structurelles (36, 9, 12, 3 ; max 36 ; total créé 48 et 27) écrites en entiers dans le test ; changer l'ordre change les tailles ; classement calculé | unit | `npx vitest run tests/elimination.test.ts` | ❌ Wave 0 |
| INF-06 | cliques 72/72, séparateur 24, μ étiquetés `raw`, masses Z et 24, calibration, aucune colonne normalisée voisine | unit + SSR | `npx vitest run tests/cliques.test.ts tests/factor-bubble.test.ts` | ❌ Wave 0 |
| INF-07 | `agree` vrai pour les 66 situations × plusieurs CPD de J2 ; posterior VE = cliques = énumération = `bayesTable` ; impossible : Z = 0 partout | doré + propriété | `npx vitest run tests/golden.elimination.test.ts tests/concordance.test.ts` | ❌ Wave 0 |
| INF-08 | trois niveaux de loi jointe égaux à la fixture ; colonne c2 du niveau « tout » = posterior ; cases `same` / `out` / `live` | doré + SSR | `npx vitest run tests/golden.joint.test.ts` | ❌ Wave 0 |
| INF-09 | effectifs exacts et arrondis (demi-supérieur) égaux à la fixture ; `Freq` rend `data-value` exact et ≈ ; la proportion est le posterior, pas le quotient des arrondis (28/111 ≠ 1/4) | doré + SSR | `npx vitest run tests/golden.joint.test.ts tests/freq.test.ts` | ❌ Wave 0 |
| WEB-06 | `createPlayer` : suivant/précédent aux bornes, reset, aller à, fin de course arrête la lecture, « Rejouer », vitesse prise au tick suivant | unit avec faux timers | `npx vitest run tests/player.test.ts` | ❌ Wave 0 |
| WEB-06 | contrôles opérants et `aria-disabled` aux bornes sans perte de focus | e2e (CI) | `npx playwright test e2e/inference.spec.ts` | ❌ Wave 0 |
| WEB-08 | parcours au clavier dans l'ordre de lecture ; flèches, Début/Fin, Échap ; aucun `tabindex` positif | e2e + SSR (grep du balisage) | `npx playwright test e2e/inference.spec.ts` | ❌ Wave 0 |
| WEB-08 | mouvement réduit : `emulateMedia({ reducedMotion: 'reduce' })` donne `animation-name: none` sur un arc en flux, contrôles inchangés | e2e (CI) | idem | ❌ Wave 0 |
| WEB-08 | couleur jamais seule : chaque état de nœud porte icône et texte (`<title>`), badges `raw` ont le tireté et Σ ; contrastes des jetons | SSR + unit | `npx vitest run tests/network-graph.test.ts tests/contrast.test.ts` | ❌ Wave 0 |
| (transverse) | 390 px : `scrollWidth ≤ innerWidth` pour chaque `#inf-*` | e2e (CI) | extension de `e2e/mobile.spec.ts` | ✅ à étendre |
| (transverse) | fixtures à jour, contrat commun, liste de fichiers | Python + Vitest | `python3 -m scripts.export_fixtures --check` ; `npx vitest run tests/fixtures.schema.test.ts` | ✅ à étendre |
| (transverse) | pureté du moteur (`src/core` sans navigateur, horloge, hasard) | Vitest | `npx vitest run tests/purity.test.ts` | ✅ couvre les nouveaux modules |
| (transverse) | parité FR/EN et absence de chiffres dans les nouvelles clés | Vitest | `npx vitest run tests/i18n.test.ts` | ✅ à étendre |

### Sampling Rate

- **Per task commit :** le test du module touché (`npx vitest run tests/<x>.test.ts`) et, côté Python, `python3 -m unittest tests.test_inference`.
- **Per wave merge :** `npm run check && npm test` et `python3 -m unittest && python3 -m scripts.export_fixtures --check`.
- **Phase gate :** tout vert, e2e verts en CI sur HEAD, puis `/gsd-verify-work 02`.

### Wave 0 Gaps

- [ ] `tests/test_inference.py`, `tests/test_outside.py` (Python) : invariants et cas chiffrés de ce document.
- [ ] `kuhn_bayes/inference.py`, `kuhn_bayes/outside.py` ; entrées `BUILDERS` (`outside.json`, `joint.json`, `elimination.json`) ; mise à jour de `EXPECTED_FILES` et de `tests/test_fixtures.py`.
- [ ] `web/tests/golden.{outside,joint,elimination}.test.ts`, `elimination.test.ts`, `cliques.test.ts`, `concordance.test.ts`, `frame.test.ts`, `anim-static.test.ts`, `player.test.ts`, `contrast.test.ts`, `freq.test.ts`, `network-graph.test.ts`.
- [ ] `web/e2e/inference.spec.ts` (lecture, pas, vitesse, reset, ordre, bulle, clavier, mouvement réduit, FR/EN) ; extension de `mobile.spec.ts`.
- [ ] Framework : aucune installation.

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | site statique, aucun compte |
| V3 Session Management | no | rien n'est persisté |
| V4 Access Control | no | aucun serveur ni ressource protégée |
| V5 Input Validation | yes | curseurs : `assertGridValue` (entier de 0 à 12, `RangeError` avant écriture) ; `a2`/`a3` bornés par `legalA2`/`legalA3` ; aucune entrée libre |
| V6 Cryptography | no | aucune |
| V14 Configuration / chaîne d'approvisionnement | yes | aucun nouveau paquet ; `audit-lockfile.mjs` en CI |

### Known Threat Patterns for Svelte statique

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Injection de balisage par un texte localisé ou un paramètre | Tampering | pas de `{@html}` ; les paramètres de `t()` viennent du moteur ou du dictionnaire |
| Pollution de prototype via des tables indexées par nom de variable | Tampering | clés fixes issues de `PARENTS`/trace ; préférer `Map` ou objets à clés connues |
| Paquet malveillant | Elevation | aucun ajout ; ensemble verrouillé |
| Déni de service local par calcul coûteux | DoS | ≈ 2 ms par réseau, tailles bornées (≤ 216 cases) |

## Découpage suggéré (mode MVP, vertical)

1. **Référence et fixtures** : `outside.py`, `inference.py` (énumération, loi jointe, fréquences, mini-facteur), fixtures, tests Python, mise à jour des listes de fichiers.
2. **Moteur TS** : types de trace, `elimination.ts`, `cliques.ts`, `enumeration.ts`, `concordance.ts`, `jointTable.ts`, `frequencies.ts`, `outside.ts`, P2 dans `presets.ts`, `Factor` (au besoin `size`) ; tests dorés. Rend déjà le calculateur démontrable : point de livraison possible.
3. **Store et couche d'animation** : `scenario` étendu (`setA1`, P2), `player`, `motion`, `frame.ts`, `notation.ts`, `timing.ts` + tests statiques.
4. **Composants et page** : `NetworkGraph`, `PlayerControls`, `FactorShelf/Bubble/Table`, `OrderPicker`, `SizeTable`, `CliqueFigure`, `ConcordancePanel`, `JointTable`, `FrequencyTree`, `OutsideView`, `Inference.svelte`, navigation, i18n.
5. **e2e, mobile, README, CI** (aucun changement de CI attendu).

## Sources

### Primary (HIGH confidence)
- Exécution locale cette session : moteur TS (`web/src/core/bn/factor.ts`, `kuhn/network.ts`, `kuhn/calculator.ts`) bundlé par rolldown et exécuté sous Node 24.22.3 ; référence Python (`kuhn_bayes/model.py`, `decision.py`) sous Python 3.11.2 ; calculs de contraste depuis `web/src/styles/tokens.css`.
- Code du dépôt lu : `web/src/core/bn/factor.ts`, `kuhn/network.ts`, `kuhn/calculator.ts`, `kuhn/payoff.ts`, `kuhn/tree.ts`, `kuhn/presets.ts`, `kuhn/estep.ts`, `num/rational.ts`, `num/field.ts`, `web/src/ui/NetworkFigure.svelte`, `Frac.svelte`, `format.ts`, `ProfilePicker.svelte`, `Calculator.svelte`, `web/src/state/scenario.svelte.ts`, `locale.svelte.ts`, `web/src/App.svelte`, `web/tests/*` (fixtures.schema, golden.calculator, purity, store, i18n, frac, network), `web/e2e/*`, `scripts/export_fixtures.py`, `tests/test_fixtures.py`, `.github/workflows/ci.yml`, `web/scripts/audit-lockfile.mjs`.
- Sources de dépendances installées : `web/node_modules/svelte/src/motion/index.js`, `reactivity/media-query.js`, `internal/client/dom/elements/transitions.js` (Svelte 5.60.2) ; `web/node_modules/playwright-core/types/types.d.ts` (`reducedMotion`).
- Documents du projet : `02-CONTEXT.md`, `02-UI-SPEC.md`, `01-VERIFICATION.md`, `REQUIREMENTS.md`, `STATE.md`, `ROADMAP.md`, `.claude/CLAUDE.md`.

### Secondary (MEDIUM confidence)
- Aucune recherche web : aucune question de la phase ne dépendait d'une source externe (aucun fournisseur de recherche activé dans la config).

### Tertiary (LOW confidence)
- Connaissances d'entraînement signalées `[ASSUMED]` dans l'Assumptions Log (A1 à A7).

## Metadata

**Confidence breakdown :**
- Standard stack : HIGH, aucune installation, versions lues dans `package.json`.
- Architecture et moteur : HIGH, algorithmes exécutés sur le vrai code, chiffres reproduits en Python.
- Corrections au UI-SPEC : HIGH (C1, C2, C3, C5, C6), MEDIUM sur la préférence de métrique (décision de conception).
- Pitfalls : HIGH pour ceux observés dans le code ; MEDIUM pour A4 et A5.

**Research date :** 2026-12-08
**Valid until :** 30 jours (pile verrouillée) ; à revoir si le contrat de trace du UI-SPEC change.
