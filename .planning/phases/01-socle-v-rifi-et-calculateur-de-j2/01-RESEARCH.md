# Phase 1: Socle vérifié et calculateur de J2 - Research

**Researched:** 2026-12-06
**Domain:** référence Python exacte (Kuhn poker, Fraction) + moteur TypeScript exact (BigInt) validé par fixtures JSON + page Svelte bilingue sur GitHub Pages
**Confidence:** HIGH sur les nombres du jeu, le design Python et le design des fixtures (tous exécutés, voir « Vérifications faites ») ; HIGH sur le scaffold web (installé et construit dans un dossier scratch) ; MEDIUM sur le déploiement Pages (repo privé, Pages non activé, voir Open Questions)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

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

### Claude's Discretion
- Les valeurs exactes des quatre profils caricaturaux, chacun exploitable de façon lisible, avec une justification dans le code et la page.
- Le pas des curseurs : environ 1/12, avec une granularité compatible avec 1/6 et 1/2 ; un pas plus fin est possible pour α, par exemple 1/36.
- La présentation visuelle de la table de poker, de l'arbre et du réseau : SVG fait main, d'après la recherche STACK.
- L'organisation du dépôt : sous-dossier `web/`, chemin des fixtures, base Vite pour le sous-chemin Pages, `.nojekyll`, routage par hash.
- La liste précise des fixtures de la phase 1 : probabilités exactes, E-step, naïf, EM, espérance de gain et meilleure réponse sur une grille de situations × profils × α.
- La forme de la main jouable : distribution des cartes, saisie des actions, révélation finale et gain.

### Deferred Ideas (OUT OF SCOPE)
- Ligne « valeur de toute la partie » (gain moyen par main de Nash contre ce J1, et de la meilleure réponse) : écartée en phase 1, naturelle au module 2 (phase 3).
- Illustration détaillée des mains où la carte reste cachée (41 % à l'équilibre) : au module 2.
- Stratégie de J2 réglable : module 2 (phase 3).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| REF-01 | Bugs connus corrigés : α hors [0, 1/3] refusé, Gibbs refuse burn-in ≥ itérations et prior non positif, naïf signale « pas de donnée » | § Refactor Python : `nash_p1` valide α, `gibbs` valide, `naive` renvoie `None` (prototype exécuté, messages d'erreur vérifiés) |
| REF-02 | Gains de chaque feuille, EV de chaque action de J2, meilleure réponse, invariants (somme nulle, −1/18) | § Chiffres exacts : table des 30 feuilles, −1/18 pour α ∈ {0, 1/12, 1/6, 1/4, 1/3}, tables EV et ex æquo ; module `decision.py` prototypé |
| REF-03 | EM : log-vraisemblance observée à chaque itération, arrêt par tolérance | § Refactor Python : `EMResult`/`EMStep`, piège MAP (la loglik seule peut baisser, la log-posterior non) vérifié |
| REF-05 | Script d'export de fixtures JSON versionnées, CI échoue si périmées | § Fixtures : schéma, fichiers, mode `--check`, pièges (méta, fichiers non suivis, Python 3.12) |
| WEB-01 | Lien GitHub Pages sans installation, desktop et téléphone | § Scaffold web, CI, déploiement ; alerte repo privé / Pages non activé |
| WEB-02 | Bascule FR/EN sans perdre l'état | § i18n et état : store indépendant de la langue, pas de `{#key locale}` |
| WEB-03 | Moteur web concordant avec les fixtures en CI | § Moteur TS : prototype Vitest, 11 profils × 6 situations égaux au Python en chaînes exactes |
| WEB-04 | Jeu défini une fois (réseau construit des CPD), énumération/simulation/inférence en dérivent | § Moteur TS : `kuhnNetwork` → `joint`, `bayesTable`, `actionValues`, échantillonnage ancestral |
| WEB-07 | Fractions avec bascule décimale ; observation impossible signalée | § Affichage des rationnels : `toDecimal` BigInt, `Intl` pour le séparateur ; `normalize()` renvoie un résultat explicite |
| INF-01 | Posterior sur C1 selon carte de J2, CPD de J1, action observée | § Table de Bayes dérivée des facteurs ; profils et curseurs |
| INF-02 | EV exacte de chaque action de J2 ; égalité « indifférent » | § Chiffres exacts (ex æquo), `bestResponse` par égalité exacte de Rational |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

Extraits de `./.claude/CLAUDE.md` (généré depuis PROJECT.md et `.planning/codebase/*`), à traiter comme des décisions verrouillées :
- **Python stdlib uniquement** (« Do not add third-party dependencies »), Python ≥ 3.11 ; `Optional[X]` dans les signatures ; `@dataclass(frozen=True)` pour les objets-valeurs ; `Fraction` pour l'exact, `float` pour l'estimation ; bibliothèque silencieuse (pas de `print`), crochets de type callback (`on_iteration`) ; aucun état global, aléa via `random.Random(seed)` explicite ; `outcomes` reste un générateur.
- Identifiants et docstrings en anglais ; vocabulaire du domaine (V/D/R, `mise`/`check`/`suit`/`couche`) et sortie des scripts en français ; réutiliser `CARDS` et les littéraux d'actions existants (pas d'énumération).
- Scripts : docstring de module = `description` argparse, `main()`, garde `__main__`, lancés par `python3 -m scripts.<nom>` ; pas de `try/except` autour d'une entrée validée par argparse (voir la résolution pour D-15 plus bas).
- Layering : `model.py` ne dépend de rien d'interne ; `estimate.py` dépend de `model.py` ; le nouveau `decision.py` dépend de `model.py` ; pas de réexport dans `__init__.py`.
- Contraintes projet : site statique GitHub Pages, exactitude (chaque nombre égal à la référence Python), bilingue FR/EN, J1 stationnaire, moteur TypeScript strict (Svelte + Vite) validé par fixtures.
- Workflow GSD : pas de modification de dépôt hors d'une commande GSD.

## Summary

Tout ce dont la phase dépend a été **exécuté**, pas seulement lu. Un prototype Python (copie scratch du dépôt) montre que l'arbre de jeu déclaratif unique (D-16) reproduit à l'identique `outcomes()` (même ordre, mêmes valeurs), `simulate()` (mêmes mains pour les graines 0, 1, 7) et passe les 8 tests existants. Un prototype TypeScript (Vite 8.4.1, Svelte 5.60.2, TS 6.0.3, Vitest 5.1.2, installés et construits) reproduit en **chaînes exactes** la table de Bayes, les EV par carte, les branches φ et la meilleure réponse du Python, pour 11 profils × 6 situations, plus les 30 gains de feuilles, la valeur −1/18 pour 5 valeurs de α et 11/27 à α = 1/6.

Quatre faits à connaître pour planifier. (1) Aux α de la grille, il y a des **ex æquo exacts** : à α = 1/6, J2 est indifférent pour (mise, D) (suit = couche = −1) et pour (check, V) (check = mise = −1) ; à α = 0 toute observation « mise » est **impossible** (θ = 0 partout), ce qui donne un cas de test naturel pour le message d'impossibilité. (2) Pour un EM avec prior (MAP), **la log-vraisemblance seule peut baisser** (mesuré : −10,8 sur 50 mains avec a=20, b=2) ; seule la log-posterior est monotone. Le test « une loglik qui baisse est un bug » (D-17) doit donc viser l'objectif monotone, sinon il est faux. (3) Le dépôt GitHub est **privé** et Pages n'y est pas activé (`gh api` : `visibility: private`, `/pages` → 404) : étape humaine obligatoire avant le premier déploiement. (4) Playwright ne peut pas lancer Chromium dans ce conteneur (`libnspr4.so` absent) : le smoke test navigateur est un contrôle CI, pas local ; prévoir un contrôle HTTP Node qui tourne partout.

**Primary recommendation:** construire d'abord un squelette marchant de bout en bout (Python corrigé + fixture `outcomes.json` → moteur TS Rational/Factor → une page FR/EN qui affiche « 11/27 » calculé → CI en 3 jobs → Pages), puis ajouter par tranches verticales : calculateur (table de Bayes, EV, meilleure action), profils/curseurs, règles + arbre, réseau statique, main jouable. Grille des curseurs : **1/12 partout** (α inclus, 5 positions), tous les profils nommés tombent sur cette grille.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Règles du jeu, gains, énumération exacte | Moteur pur TS (`core/`) | — | Les nombres de la page doivent dériver d'une seule définition du jeu ; aucun calcul dans l'UI |
| Posterior, EV, meilleure réponse, ex æquo | Moteur pur TS (`core/kuhn`) | — | Calcul exact en Rational ; l'UI ne fait que formater |
| Référence de vérité (nombres attendus) | Python (`kuhn_bayes/`) | Fixtures JSON | Le Python est l'oracle ; le TS n'est correct que s'il égale les fixtures |
| Génération des fixtures + contrôle de péremption | Python (`scripts/export_fixtures.py`) | CI | Les fixtures sont committées ; la CI les régénère et compare |
| Langue, formatage (fraction, décimale, séparateur) | UI / i18n | — | Le cœur n'émet que des identifiants et des Rational ; la langue ne touche jamais le calcul |
| État du scénario (carte, profil, action, bascule décimale) | UI (store) | — | Doit survivre au changement de langue : store séparé du store de langue |
| Main jouable | UI (orchestration) | Moteur (échantillonnage ancestral avec RNG injecté) | Aléa injecté, aucune dépendance à `Math.random` dans le cœur |
| Hébergement, base `/kuhn-poker-bayes/`, déploiement | CI / GitHub Pages | — | Site statique, aucun serveur |
| Schémas SVG (arbre, réseau, table de poker) | UI (composants Svelte) | Moteur (valeurs des feuilles) | Les gains affichés à l'arbre viennent de `payoffs()`, pas de littéraux dans l'UI |

## Chiffres exacts du jeu (vérifiés par exécution)

Source : exécution des scripts scratch `ev.py`, `prof.py`, `final.py` et du prototype `pyproto/` sur le code existant `kuhn_bayes/model.py` lu cette session. `[VERIFIED: exécution locale]`.

### Gains nets de J2, ante comprise, feuille par feuille (D-11)

Comptabilité : chaque joueur paie l'ante 1 ; `mise` et `suit` ajoutent 1 à leur auteur ; `check` et `couche` ajoutent 0. Se coucher perd sa propre mise totale ; au showdown le gagnant empoche la contribution du perdant.

| Feuille (a1, a2, a3) | J2 gagne au showdown | J2 perd au showdown | Pas de showdown |
|---|---|---|---|
| (mise, suit) | +2 | −2 | |
| (mise, couche) | | | −1 (J2 se couche) |
| (check, check) | +1 | −1 | |
| (check, mise, suit) | +2 | −2 | |
| (check, mise, couche) | | | +1 (J1 se couche) |

30 lignes au total (6 paires (c1, c2) × 5 feuilles), valeurs observées : `[-2, -1, 1, 2]`. « J2 gagne » ⇔ `RANK[c2] > RANK[c1]` avec `RANK = {"V": 0, "D": 1, "R": 2}` (`kuhn_bayes/model.py:21`, lu cette session). Le gain de J1 est l'opposé ; la somme nulle est **tautologique** si on calcule le gain de J1 comme `-j2`. Pour que le test soit réel, calculer `(j1, j2)` chacun depuis ses propres contributions (voir Code Examples, `payoffs` TS).

### Valeur de J1 contre J2 Nash : −1/18 pour tout α

Valeur de J2 (donc +1/18) mesurée sur `outcomes()` × gains pour α ∈ {0, 1/12, 1/6, 1/4, 1/3} : **1/18 à chaque fois** (J1 : −1/18). La **meilleure réponse** de J2 contre ces Nash J1 vaut aussi exactement 1/18 (gain d'exploitation 0). Cela lève le blocage de STATE.md (« valeur attendue au Nash pour le Module 2 : +1/18 pour J2 ») : **confirmé**. `[VERIFIED: exécution locale]`

La probabilité que la carte de J1 reste cachée, elle, **dépend de α** : 17/54 (α=0), 13/36 (1/12), **11/27 (1/6)**, 49/108 (1/4), 1/2 (1/3). Le texte de la page ne doit donc pas dire « 41 % à l'équilibre » en général : c'est vrai à α = 1/6 seulement. Si la page affiche ce nombre, il doit être calculé par le moteur pour le profil sélectionné.

### Posterior et EV de J2 contre Nash J1, α = 1/6 (6 situations)

Valeurs des paramètres, copiées du code lu : `nash_p1` (`kuhn_bayes/model.py:42-47`) : `bet={"V": alpha, "D": Fraction(0), "R": 3 * alpha}`, `call={"V": Fraction(0), "D": alpha + Fraction(1, 3), "R": Fraction(1)}`. Donc à α = 1/6 : θ = (1/6, 0, 1/2), φ = (0, 1/2, 1).

| Situation (a1, C2) | Posterior sur C1 | EV action 1 | EV action 2 | Résultat |
|---|---|---|---|---|
| mise, V | D 0 · R 1 | suit −2 | couche −1 | couche, écart 1 |
| mise, D | V 1/4 · R 3/4 | suit −1 | couche −1 | **ex æquo** |
| mise, R | V 1 · D 0 | suit 2 | couche −1 | suit, écart 3 |
| check, V | D 2/3 · R 1/3 | check −1 | mise −1 | **ex æquo** |
| check, D | V 5/8 · R 3/8 | check 1/4 | mise −1/8 | check, écart 3/8 |
| check, R | V 5/11 · D 6/11 | check 1 | mise 14/11 | mise, écart 3/11 |

J2 de Nash, lu dans `kuhn_bayes/model.py:50-53` : `call={"V": Fraction(0), "D": Fraction(1, 3), "R": Fraction(1)}`, `bet={"V": Fraction(1, 3), "D": Fraction(0), "R": Fraction(1)}`.

EV de « mise » après check (dépend de φ) : par carte c, `post(c) × [φ_c × (±2) + (1 − φ_c) × (+1)]`. Exemple vérifié (check, R, α = 1/6) : V (posterior 5/11, φ_V = 0) → 1 × (+1) ; D (posterior 6/11, φ_D = 1/2) → 1/2 × (+2) + 1/2 × (+1) = 3/2 ; EV = 5/11 + 9/11 = **14/11**, contre check = 1. Le détail par branche (probabilité conditionnelle et gain) est exporté dans `calculator.json`.

### Ex æquo et observations impossibles sur la grille Nash (meilleure réponse exacte)

| α | mise V | mise D | mise R | check V | check D | check R |
|---|---|---|---|---|---|---|
| 0 | **impossible** | **impossible** | **impossible** | ex æquo | check | mise |
| 1/12, 1/6, 1/4 | couche | **ex æquo** | suit | **ex æquo** | check | mise |
| 1/3 | couche | **ex æquo** | suit | **ex æquo** | **ex æquo** | mise |

À α = 0, θ_V = θ_D = θ_R = 0 : J1 ne mise jamais, toute observation « mise » a une vraisemblance totale nulle → `bayes_table` renvoie `None` (D-05). Autre cas d'impossibilité hors Nash : curseurs libres θ = (0, 0, 1/4) avec C2 = R et « mise » (candidats V et D, tous deux θ = 0), ou θ_D = θ_R = 1 avec C2 = V et « check ».

### Profils caricaturaux de D-08 (valeurs proposées, grille 1/12)

Choix : chaque profil ne change que **un trait** par rapport au Nash α = 1/6 (θ = (1/6, 0, 1/2), φ = (0, 1/2, 1)), ce qui le rend lisible et réutilisable au module 2. Gain d'exploitation = valeur de la meilleure réponse de J2 − valeur de Nash J2, contre ce J1, en jetons par main. `[VERIFIED: exécution locale]`

| Profil | θ = (V, D, R) | φ = (V, D, R) | Valeur Nash J2 | Valeur meilleure réponse | **Gain d'exploitation** | Situations où la meilleure action diffère de Nash |
|---|---|---|---|---|---|---|
| Nash (α=1/6) | 1/6, 0, 1/2 | 0, 1/2, 1 | 1/18 | 1/18 | 0 | — |
| **Bluffeur** | **1/2**, 0, 1/2 | 0, 1/2, 1 | 1/18 | 1/6 | **1/9** (0,111) | mise D : suit strictement meilleur (+1) au lieu de l'ex æquo de Nash |
| **Passif** | **1/12**, 0, **1/6** | 0, 1/2, 1 | 1/18 | 1/12 | **1/36** (0,028) | mise D : suit (+1/3) ; check V : check (+2/11) au lieu du bluff 1/3 de Nash |
| **Trop prudent** | 1/6, 0, 1/2 | 0, **1/6**, 1 | 1/18 | 1/6 | **1/9** (0,111) | check V : **mise** strictement meilleur (+2/3) |
| **Collant** | 1/6, 0, 1/2 | **1/3**, **1**, 1 | 11/108 | 5/27 | **1/12** (0,083) | check V : check (+1) au lieu du bluff de Nash |

Justifications : Bluffeur mise avec V une fois sur 2 (hors de la famille Nash, où θ_V ≤ 1/3) ; la carte moyenne D doit suivre (EV 0 contre −1). Passif ne mise presque jamais, R deux fois plus que V ; D doit suivre (EV −2/3 contre −1). Trop prudent se couche avec D 5 fois sur 6 (φ_D = 1/6 < 1/3, le minimum de la famille Nash) ; bluffer avec V devient strictement rentable (EV −1/3 contre −1). Collant suit avec V un tiers du temps et toujours avec D ; le bluff de V est puni (EV −2). Passif a le plus petit gain : une limite structurelle (un adversaire passif donne peu de prise), pas un défaut de choix ; les alternatives testées donnent 1/72, 1/36 ou 1/24. Aucune observation impossible dans ces quatre profils (les 6 situations sont définies). Contrôle Python à écrire : `gain > 0` pour les quatre, `gain == 0` pour Nash sur la grille α.

Grille des curseurs : **pas 1/12 pour les six curseurs libres et pour α** (entier k ∈ [0, 12] pour θ/φ, k ∈ [0, 4] pour α ; valeur = k/12). Avec α au pas 1/12, θ_V = α, θ_R = 3α et φ_D = α + 1/3 tombent tous sur la grille 1/12, donc passer de « Nash » à « Libre » ne déplace aucun curseur. Un pas de 1/36 pour α briserait cette propriété (θ_V = 1/36 n'est pas représentable au pas 1/12 ; un `<input type="range">` arrondirait silencieusement). Coût : 5 positions pour α, acceptable. `[ASSUMED]` que 5 positions suffisent pédagogiquement (voir Assumptions Log).

## Standard Stack

### Core (web)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| svelte | 5.60.2 | UI, runes `$state` | `[VERIFIED: npm registry, 2026-12-06 via npm view]` ; template officiel `create-vite 9.4.0 --template svelte-ts` |
| vite | 8.4.1 | bundler, `base`, preview | `[VERIFIED: npm view]`, Node `^20.19.0 \|\| >=22.12.0` |
| @sveltejs/vite-plugin-svelte | 7.3.3 | plugin Svelte | `[VERIFIED: npm view]` |
| typescript | **~6.0.3** (épingler) | typage | `npm view typescript version` renvoie 7.0.2 (latest) ; le template officiel épingle `~6.0.3` ; `svelte-check` 4.7.9 déclare le peer `typescript ^5.0.0 \|\| ^6.0.0` `[VERIFIED: npm view svelte-check peerDependencies]` |
| svelte-check | 4.7.9 | typage .svelte | `[VERIFIED: npm view]` |
| vitest | 5.1.2 | tests moteur + fixtures | `[VERIFIED: npm view + exécuté]`, Node `^22.12.0 \|\| ^24.0.0 \|\| >=26.0.0` |
| @tsconfig/svelte, @types/node | 5.0.9 / 26.6.11 | config TS, types | installés par le template `[VERIFIED: npm ls dans le prototype]` |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @playwright/test | 1.65.2 | smoke e2e sous le sous-chemin, bascule FR/EN | CI uniquement (Chromium ne se lance pas dans ce conteneur) |
| fast-check | 4.11.0 | propriétés de `Rational` et des facteurs | recommandé, optionnel : on peut le remplacer par une boucle à graine fixe |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| RNG `pure-rand` (STACK.md) | `mulberry32`/`sfc32` maison (10 lignes) derrière une interface `Rng` | `pure-rand` 8.4.2 a un point d'entrée par sous-chemins (`import "pure-rand"` échoue avec `ERR_PACKAGE_PATH_NOT_EXPORTED`, vérifié) et exige de fabriquer des flottants [0,1) ; en phase 1 seule la main jouable tire au sort. Interface `Rng` stable, implémentation maison, échange possible en phase 3 |
| Routeur par hash | ancres natives `#regles`, `#reseau`, `#calculateur` | Page unique en phase 1 : aucun routeur nécessaire ; le routeur (`#/inference`…) arrive avec la phase 2 |
| `base: './'` (STACK.md) | `base: '/kuhn-poker-bayes/'` (via `VITE_BASE`) | La base explicite est testable par `vite preview` (qui sert sous la base : `/` → 302, `/assets/...` hors base → 404, vérifié) ; `./` ne prouve rien sur le sous-chemin |

**Installation (dans `web/`) :**
```bash
npm create vite@latest web -- --template svelte-ts --no-interactive   # génère svelte-ts, typescript ~6.0.3
cd web && npm install
npm install -D vitest@5.1.2 @playwright/test@1.65.2 fast-check@4.11.0
```
**Version verification :** `npm view <pkg> version` exécuté pour chaque paquet le 2026-12-06 : svelte 5.60.2, vite 8.4.1, plugin-svelte 7.3.3, svelte-check 4.7.9, vitest 5.1.2, fast-check 4.11.0, @playwright/test 1.65.2, @types/node 26.6.11. Aucun `scripts.postinstall` (sortie vide pour les 10 paquets). `[VERIFIED: npm registry]`

## Package Legitimacy Audit

Commande : `gsd_run query package-legitimacy check --ecosystem npm svelte vite @sveltejs/vite-plugin-svelte typescript svelte-check vitest fast-check pure-rand @playwright/test @types/node`.

| Package | Registry | Dernière publication | Téléchargements/sem. | Dépôt source | Verdict | Disposition |
|---------|----------|------|-----------|--------------|---------|-------------|
| typescript | npm | 2026-07-08 | 470 M | microsoft/TypeScript | OK | Approuvé (épingler ~6.0.3) |
| svelte | npm | 2026-12-04 | 11 M | sveltejs/svelte | SUS (`too-new`) | Approuvé avec point de contrôle groupé, voir note |
| vite | npm | 2026-12-02 | 305 M | vitejs/vite | SUS (`too-new`) | idem |
| @sveltejs/vite-plugin-svelte | npm | 2026-12-03 | 7 M | sveltejs/vite-plugin-svelte | SUS (`too-new`) | idem |
| svelte-check | npm | 2026-11-30 | 5,5 M | sveltejs/language-tools | SUS (`too-new`) | idem |
| vitest | npm | 2026-11-25 | 202 M | vitest-dev/vitest (dépôt non rappelé par la sonde) | SUS (`too-new`) | idem |
| fast-check | npm | 2026-11-21 | 71 M | dubzzz/fast-check | SUS (`too-new`) | idem, optionnel |
| @playwright/test | npm | 2026-12-01 | 146 M | microsoft/playwright | SUS (`too-new`) | idem |
| @types/node | npm | 2026-11-26 | 714 M | DefinitelyTyped | SUS (`too-new`) | idem (installé par le template) |
| pure-rand | npm | 2026-07-10 | 123 M | dubzzz/pure-rand | OK | **Non retenu** (voir Alternatives) |

**Packages removed due to SLOP verdict:** aucun.
**Packages flagged as suspicious [SUS]:** les neuf ci-dessus, **tous pour la seule raison `too-new`** (la dernière version date de moins de deux semaines). Ce sont les paquets officiels de leurs écosystèmes (millions de téléchargements hebdomadaires, dépôts officiels, aucun `postinstall`), donc le signal est un artefact de fraîcheur des versions et non un indice de squat. **Le planner insère une seule tâche `checkpoint:human-verify` groupée avant le premier `npm install`** (vérifier le lockfile généré : mêmes noms, mêmes versions que ce tableau), plutôt qu'une par paquet. Les noms de svelte, vite, @sveltejs/vite-plugin-svelte, svelte-check, typescript et @types/node proviennent du **template officiel** `create-vite` exécuté cette session ; vitest, @playwright/test et fast-check viennent de STACK.md (recherche projet) et sont `[ASSUMED]` quant à leur nom jusqu'à ce point de contrôle.

## Architecture Patterns

### System Architecture Diagram

```
 Python (oracle, stdlib)                               Web (build + navigateur)
 ┌─────────────────────────┐   export_fixtures.py     ┌───────────────────────────────────────────┐
 │ model.py  TREE (1 seul) │   (--check en CI)        │ web/tests/fixtures/*.json  (committées)   │
 │  ├ outcomes()           │ ───────────────────────▶ │   payoffs outcomes calculator estep ...   │
 │  ├ simulate_hand()      │                          └───────────────┬───────────────────────────┘
 │  └ payoff()             │                                          │ lues par Vitest (égalité de chaînes "n/d")
 │ decision.py             │                                          ▼
 │  bayes_table/EV/BR      │                          ┌───────────────────────────────┐
 │ estimate.py  None/ValueError, EM loglik+tol        │ core/ (pur TS, sans DOM, sans  │
 └─────────────────────────┘                          │  Math.random)                  │
                                                      │ num: Rational · Field<T> · Rng │
   Utilisateur (navigateur)                           │ bn:  Factor (product/sumOut/   │
   ┌────────────────────┐   scénario (état)           │       reduce/normalize)        │
   │ UI Svelte          │ ──────────────────────────▶ │ kuhn: kuhnNetwork(CPD) → joint │
   │  Règles + arbre    │   {c2, a1, profil, k/12}    │       bayesTable · actionValues│
   │  Main jouable      │ ◀────────────────────────── │       bestResponse · sample    │
   │  Réseau (statique) │   résultats Rational        └───────────────────────────────┘
   │  Calculateur       │
   │ i18n (fr/en, t())  │   langue = store séparé ; formatage Frac / décimal / "indifférent" à la bordure
   └────────────────────┘
 CI : [reference: unittest + export --check] ∥ [web: check + vitest + build + e2e] ─▶ [deploy (main)] ─▶ Pages
```

### Recommended Project Structure
```
kuhn-poker-bayes/
├── pyproject.toml            # NEW: requires-python >=3.11, aucune dépendance (D-19)
├── .python-version           # NEW: 3.11
├── kuhn_bayes/
│   ├── model.py              # arbre unique TREE, stratégies, outcomes, simulate, payoff(s), validation
│   ├── decision.py           # NEW: bayes_table, action_values, best_response, game_value
│   └── estimate.py           # None/ValueError, EM (EMResult, loglik, tol), naive -> None
├── scripts/export_fixtures.py   # NEW: python3 -m scripts.export_fixtures [--check]
├── tests/                    # test_kuhn.py (adapté) + test_decision.py + test_fixtures.py
├── .github/workflows/ci.yml  # NEW: reference ∥ web -> deploy
└── web/
    ├── package.json  package-lock.json  .nvmrc(24)  vite.config.ts  tsconfig.*.json  index.html
    ├── public/.nojekyll
    ├── src/core/{num/{rational,field,rng}.ts, bn/factor.ts, kuhn/{network,payoff,calculator,presets,sample}.ts}
    ├── src/i18n/{fr,en,t,labels,format}.ts
    ├── src/state/{scenario,locale}.svelte.ts
    ├── src/ui/…              # Rules, GameTree, PlayableHand, NetworkFigure, PokerTable, ProfilePicker, BayesTable, EvTable, Frac
    ├── tests/{*.test.ts, fixtures/*.json}
    └── e2e/smoke.spec.ts
```

### Pattern 1 : arbre de jeu déclaratif unique en Python (D-16)

**What:** un `TREE` de `Decision(player, cpd, first, branches)` et `Leaf(folder)` ; les CPD sont lues par nom de slot (`bet1` = θ, `call1` = φ, `call2`, `bet2`). Tout en dérive : chemins/feuilles, probabilités (`outcomes`), tirage (`simulate_hand`), gains (`payoff` depuis `ACTION_COST`), EV (`decision.py`).
**Prototype exécuté** (copie scratch) : 8 tests existants verts ; `outcomes()` égal à l'original sur la liste ordonnée complète pour α ∈ {0, 1/6, 1/3} ; `simulate()` identique pour 3 graines × 3000 mains. Contraintes qui rendent cela possible : (a) pour garder le flux aléatoire identique, chaque `Decision` porte `first` = l'action dont la CPD donne la probabilité (`mise`, `suit`, `mise`, `suit`) et un seul `rng.random()` est tiré par décision, dans l'ordre racine → feuille ; (b) l'ordre d'itération des branches reproduit l'ordre historique de `outcomes()` (mise: suit, couche ; check: check, mise: suit, couche) ; (c) `_prob` ne doit pas évaluer toutes les CPD d'un dictionnaire littéral (échec observé : `p2` est `None` dans les EV, où J2 est forcé).

### Pattern 2 : réseau comme source unique côté TS (WEB-04)

`kuhnNetwork(field, p1, p2)` construit 5 facteurs CPD (C1, C2|C1, A1|C1, A2|C2,A1, A3|C1,A1,A2). Domaines avec zéros structurels : A2 ∈ {suit, couche, check, mise} (2 valeurs valides par A1), A3 ∈ {suit, couche, **aucun**}. `joint = produit des 5 facteurs` (216 entrées, 30 non nulles pour un jeu non dégénéré). La table de Bayes se **dérive** : prior = `normalize(reduce(C1·C2, C2=c2))`, vraisemblance = `reduce(A1, A1=a1)`, produit, `normalize()`. Un test de propriété doit vérifier la **seconde route** : `normalize(sumOut(A2, A3)(reduce(joint, C2, A1)))` égale la table de Bayes pour des CPD rationnelles aléatoires (piège 3 de PITFALLS.md : pas de CPD partagée entre le chemin testé et l'oracle ; ici l'oracle indépendant est en plus le Python via fixtures).

### Pattern 3 : résultats explicites, jamais de NaN ni de repli

`Factor.normalize()` renvoie `{ok:true, factor, z}` ou `{ok:false, impossible:true}`. `bayesTable` et `actionValues` renvoient `null` pour une observation impossible ; l'UI affiche le message. En Python : `posterior_c1` → `None`, `bayes_table` → `None`, `naive` → `None` par paramètre, `best_response` → `None`.

### Anti-Patterns to Avoid
- **Gain de J1 défini comme `-j2`** : rend « somme nulle » tautologique ; calculer chaque camp depuis ses contributions.
- **Littéraux de gains dans l'UI** (arbre des règles) : appeler `payoffs()` du moteur avec des cartes d'exemple.
- **`{#key locale}` autour de l'application** : remonte les composants et perd les curseurs ; le scénario vit dans un store, la langue dans un autre.
- **`toFixed`/`Intl` sur un `number` pour afficher des rationnels** : arrondi sur le double ; utiliser `Rational.toDecimal` (BigInt) puis ne localiser que le séparateur.

## Refactor Python : design et ondes de choc

Prototype complet exécuté dans `/tmp/claude-1000/s/865106507081/scratchpad/pyproto` (hors dépôt). Changements d'API à répercuter :

| Fonction | Avant | Après | Répercussion |
|---|---|---|---|
| `nash_p1(alpha)` | accepte tout α | `ValueError("alpha must be in [0, 1/3], got …")` si hors de [0, 1/3] ; `0.34` refusé, `Fraction(1,3)` accepté | `scripts/exact_probabilities.py` (`--alpha`) : message propre |
| `outcomes`, `hidden_probability`, `simulate*` | codées à la main | dérivées de `TREE`, mêmes résultats | aucune pour les appelants |
| `payoff(c1, c2, path)` / `payoffs` | absent | nouveau (J2 net, ante comprise) | fixtures `payoffs.json` |
| `posterior_c1` | repli uniforme si `z == 0` | `Optional[dict]` : **`None`** si impossible | `em` et `gibbs` : lever `ValueError` explicite si `None` (EM monotone ⇒ impossible hors sous-dépassement ; Gibbs avec Bêta tirée à 0/1 si a < 1) ; CONCERNS.md l. 28 résolu |
| `naive` | `float("nan")` | `None` par paramètre (`MaybeParams`) | `scripts/compare_estimators.py` : `fmt` doit afficher « pas de donnée » ; README l. 57 (`phi: V=nan`) |
| `em` | `tuple[Params, Params]`, 200 itérations fixes | `EMResult(theta, phi, trace: list[EMStep], converged)`, `tol` (défaut 1e-9), `on_iteration` conservé | `tests/test_kuhn.py` l. 44 (`theta, phi = em(...)`) ; `scripts/compare_estimators.py` ignore le retour |
| `gibbs` | accepte tout | `ValueError` si `iterations < 1`, `burn_in < 0`, `burn_in >= iterations`, `a <= 0` ou `b <= 0` | `scripts/gibbs_posterior.py` |
| `em` prior | accepte a, b quelconques | `ValueError` si `a < 0` ou `b < 0`, `iterations < 1`, `tol < 0` | — |

Comportements actuels à remplacer, lus cette session : `kuhn_bayes/estimate.py:43` `if z == 0:  # observation impossible under current params: fall back to uniform` ; `:72` `nan = float("nan")` ; `model.py:42-47` `nash_p1` sans validation.

**EM : log-vraisemblance (REF-03/D-17).** Valeur tracée par itération : `loglik = Σ_m log Z_m` avec `Z_m = Σ_{c candidats} p1_likelihood(m, c, θ, φ)` (la partie de P(main) qui dépend de θ, φ ; le reste, `P(C2) P(A2|C2,A1)/2`, est constant) `[VERIFIED: dérivation + exécution]`. Avec prior en pseudo-comptages (a, b : l'itération M est `(N_yes + a) / (N + a + b)`, donc un prior Bêta(a+1, b+1) au sens MAP), l'objectif monotone est `log_posterior = loglik + Σ_params a·log θ + b·log(1−θ)`. **Mesure** : EM-ML (10 000 mains, graine 0, 200 itérations, `tol=0`) : loglik monotone, de −6815,0 à −3426,3 ; EM-MAP : `min Δ loglik` = −10,83 (a=20, b=2, 50 mains) alors que `min Δ log_posterior` ≥ −7e-13. Donc : **test de monotonie sur `log_posterior`** (qui égale `loglik` quand a = b = 0), avec une marge flottante (−1e-9). Arrêt : `trace[-1].log_posterior − trace[-2].log_posterior < tol` ; tolérances mesurées sur 10 000 mains : 1e-6 → 127 itérations, 1e-9 → 199 itérations, 1e-12 → 200 (non convergé). Pour les **fixtures** de trace, lancer avec `tol=0` et un nombre d'itérations fixe, jamais avec la tolérance par défaut.

**Quantité conservée par la dérivation de `Z_m`** : l'E-step de Python néglige P(C1), P(C2|C1) et la CPD de J2 parce que C2 est observé ; c'est exact ici (pièges 3 et 4 de PITFALLS.md). Un test TS peut le prouver : la postérieure de C1 dans le **réseau complet** avec preuve (C2, A1, A2, A3) égale `posterior_c1`.

**Scripts.** Conformément au CLAUDE.md projet (pas de `try/except` autour d'une entrée validée par argparse) : valider α par un `type=` argparse qui lève `argparse.ArgumentTypeError`, et pour les `ValueError` de la bibliothèque (burn-in, prior) envelopper l'appel dans `try/except ValueError as e: parser.error(str(e))` (sortie 2, message sur stderr) ; c'est un `try/except` autour de la **bibliothèque**, pas d'une entrée argparse.

**Documentation à mettre à jour (D-15, D-18).** Les cartes du codebase décrivent encore NaN et le repli uniforme : `.planning/codebase/CONVENTIONS.md` l. 81-87 (« No custom exception classes… NaN… uniform »), `.planning/codebase/ARCHITECTURE.md` l. 177-188, `.planning/codebase/TESTING.md` l. 121-122 et 172, `.planning/codebase/CONCERNS.md` l. 27-30, et le bloc `<!-- GSD:conventions -->` du CLAUDE.md projet qui en est issu. Le plus sûr : relancer `/gsd-map-codebase` après la phase, ou éditer ces lignes. README : voir D-18 ; ajouter que `a`, `b` de l'EM sont des **pseudo-comptages** (la docstring actuelle « Beta(a, b) prior: MAP » est imprécise).

**Packaging (D-19).** `pyproject.toml` minimal : `[project] name = "kuhn-bayes"`, `version = "0.1.0"`, `requires-python = ">=3.11"`, `dependencies = []`, plus `[tool.setuptools] packages = ["kuhn_bayes"]` (sans cela, une installation `pip install .` échoue sur la découverte « flat layout » avec `scripts/` et `tests/`). `.python-version` contient `3.11`. La CI lance `python -m unittest` depuis la racine (Python local : 3.11.2 `[VERIFIED: python3 --version]`).

## Fixtures : design

**Chemin tranché : `web/tests/fixtures/`** (STACK.md et la commande CI y pointent ; ARCHITECTURE.md écrit `web/test/` par erreur ; `tests/` répond à `tests/` Python). Hors de `public/` : jamais servies.

| Fichier | Contenu (phase 1) | Consommateur TS en phase 1 | Tolérance |
|---|---|---|---|
| `payoffs.json` | 30 feuilles `{c1,c2,a1,a2,a3,j2}` ; valeur de J2 pour α ∈ {0, 1/12, 1/6, 1/4, 1/3} | oui | exacte (chaînes) |
| `outcomes.json` | pour des (p1, p2) (Nash α grille, 4 profils, un J2 non Nash) : les 30 `{c1,c2,a1,a2,a3,p}` **y compris p = "0"**, `hidden`, somme | oui | exacte |
| `calculator.json` | grille 11 profils × 6 situations : table de Bayes (prior, vraisemblance, produit, posterior, total), actions avec termes par carte et branches φ (probabilité conditionnelle, gain), meilleure réponse (`actions`, `tie`, `margin`), `impossible: true` sinon ; valeur Nash J2 | oui (cœur de WEB-03) | exacte |
| `estep.json` | `posterior_c1` pour (θ, φ) et mains variées, `null` pour l'impossible | oui (via `FloatField`) | 1e-12 |
| `datasets.json` | mains simulées (entrées : n = 50, 500) sous forme de tableaux `[c2,a1,a2,a3,c1]` | non (phase 3) | — |
| `estimators.json` | `naive` (`null` = pas de donnée) et EM (`tol=0`, 50 itérations avec loglik, log_posterior, θ, φ ; plus un run à tolérance par défaut : `converged`, nb d'itérations) | non (phase 3) ; seulement validé par un test de schéma | 1e-12 plus tard |

Le posterior exact (REF-04) rejoint en phase 4.

**Encodage** : Fraction → `"n/d"` (`"0"` et `"1"` sans dénominateur), flottants → nombres JSON (repr aller-retour), « pas de donnée » → `null` (le JSON n'a pas de NaN), `a3` absent → `null` côté fixture et `'aucun'` dans les domaines du réseau TS (une fonction de bordure unique fait la conversion). Chaque fichier : `{"schema": 1, "generator": "scripts/export_fixtures.py", …}`.

**Sérialisation déterministe** : `json.dumps(obj, sort_keys=True, indent=1, ensure_ascii=False) + "\n"`, écriture binaire LF. Taille mesurée : `calculator.json` (11 profils) = 132 350 octets en `indent=1` (59 131 compact) : acceptable. **Interdit dans `meta`** : horodatage, hash de commit, version de Python (chaque commit ou runner rendrait la fixture « périmée »).

**Contrôle de péremption** : implémenter `python3 -m scripts.export_fixtures --check` (rend les fichiers en mémoire, compare octet à octet avec le disque, signale fichiers absents **et** en trop, sortie 1). Pourquoi pas seulement `git diff --exit-code web/tests/fixtures` (STACK.md) : `git diff` **ignore les fichiers non suivis** ; une nouvelle fixture oubliée passerait. Si on garde `git diff`, ajouter `git status --porcelain web/tests/fixtures` vide. Python épinglé à 3.11 : CPython 3.12 a changé `sum()` des flottants (sommation compensée), ce qui modifie les derniers chiffres des fixtures flottantes (`estep`, `estimators`) ; régénérer **avec 3.11** (`.python-version`), tolérance 1e-12 côté TS.

**Tests Python associés** (`tests/test_fixtures.py`) : l'export est idempotent ; les invariants (somme nulle, −1/18 pour toutes les α, gain d'exploitation > 0 pour les quatre profils et = 0 pour Nash, loglik/log_posterior monotones) tiennent **avant** l'écriture (une fixture ne doit jamais figer un bug, PITFALLS 7).

## Scaffold web, CI, déploiement

**Vérifié dans un prototype** (`/tmp/claude-1000/s/865106507081/scratchpad/proto/web`) : `npm create vite@latest web -- --template svelte-ts` (create-vite 9.4.0), `npm install`, `npm install -D vitest@5.1.2`, puis `vitest run` (OK), `svelte-check` (0 erreur, 0 avertissement), `vite build` avec `base: '/kuhn-poker-bayes/'` (le `index.html` généré réécrit `/favicon.svg` en `/kuhn-poker-bayes/favicon.svg` ; assets sous `/kuhn-poker-bayes/assets/`), `vite preview` (200 sous `/kuhn-poker-bayes/`, `/` → 302, `/assets/…` hors base → 404), `.nojekyll` placé dans `public/` copié dans `dist/`, un store runes `.svelte.ts` testable sous Vitest sans configuration supplémentaire.

`vite.config.ts` (import depuis `vitest/config`) :
```ts
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'
export default defineConfig({
  base: process.env.VITE_BASE ?? '/kuhn-poker-bayes/',
  plugins: [svelte()],
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
})
```
Scripts `package.json` : `check` (`svelte-check --tsconfig ./tsconfig.app.json && tsc -p tsconfig.node.json`, fourni par le template), `test` (`vitest run`), `build`, `e2e` (`npm run build && playwright test`). `tsconfig.app.json` du template n'inclut que `src/**` : ajouter `tests/**/*.ts` (types `node`) pour que les tests soient typés par `check`.

**Workflow** `.github/workflows/ci.yml` (squelette ; SHA résolues via `gh api repos/<r>/git/ref/tags/<tag>` le 2026-12-06 `[VERIFIED: gh api]`) :
```yaml
name: ci
on: { push: { branches: [main] }, pull_request: {}, workflow_dispatch: {} }
permissions: { contents: read }
jobs:
  reference:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: actions/setup-python@6d4fd22b20465ccc0f7354476588e8df7c9ca0e0 # v7.1.0
        with: { python-version: '3.11' }
      - run: python -m unittest
      - run: python -m scripts.export_fixtures --check
  web:
    runs-on: ubuntu-latest
    defaults: { run: { working-directory: web } }
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with: { node-version: 24, cache: npm, cache-dependency-path: web/package-lock.json }
      - run: npm ci
      - run: npm run check
      - run: npm test
      - run: npm run build
      - run: npx playwright install --with-deps chromium
      - run: npx playwright test          # webServer = vite preview sur dist déjà construit
      - if: github.ref == 'refs/heads/main' && github.event_name == 'push'
        uses: actions/upload-pages-artifact@fc324d3547104276b827a68afc52ff2a11cc49c9 # v5.0.0
        with: { path: web/dist }
  deploy:
    needs: [reference, web]
    if: github.ref == 'refs/heads/main' && github.event_name == 'push'
    runs-on: ubuntu-latest
    permissions: { pages: write, id-token: write }
    environment: { name: github-pages, url: '${{ steps.deployment.outputs.page_url }}' }
    steps:
      - id: deployment
        uses: actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346 # v5.0.1
```
`[CITED: vite.dev/guide/static-deploy via STACK.md]` pour la forme (permissions, environnement) ; non exécuté localement (pas de runner). Ajouter `concurrency: { group: pages, cancel-in-progress: false }` sur le job `deploy`.

**Smoke test sous le sous-chemin** : (1) Playwright (CI) : `baseURL: 'http://localhost:4173/kuhn-poker-bayes/'`, `webServer: vite preview --port 4173 --strictPort`, test qui charge `./`, échoue sur toute réponse ≥ 400 ou erreur console, vérifie « 11/27 » à l'écran, fait la bascule FR/EN et vérifie que la carte, le profil et l'action sélectionnés sont conservés. (2) Contrôle HTTP Node (sans navigateur, local et CI) : lancer `vite preview`, lire `index.html`, extraire chaque `src`/`href` et exiger HTTP 200 sous la base. Nécessaire car Chromium ne démarre pas ici : `error while loading shared libraries: libnspr4.so` (vérifié : le téléchargement `playwright install chromium` réussit, le lancement échoue ; `--with-deps` demande root).

**Routage** : page unique en phase 1, ancres natives ; aucun routeur ni `history.pushState` (pas de 404 au rechargement sur Pages). `.nojekyll` : inutile avec un déploiement par Actions mais inoffensif (PITFALLS 16) ; sortie Vite sans dossier préfixé par `_`.

## Moteur TS (phase 1 seulement)

Prototype exécuté (`/tmp/claude-1000/s/865106507081/scratchpad/proto/web/src/core/`, 18 tests verts, `svelte-check` propre). Éléments :

- **`Rational`** : `bigint` n/d réduit, d > 0 ; `of(n, d)` n'accepte que `bigint` ou entier sûr (**refuse** `0.5`), `parse("n/d")` strict (regex), `add/sub/mul/div/neg/cmp/eq`, `toString` (`"11/27"`, `"3"`), `toNumber` (exact au sens IEEE tant que |n|,|d| < 2^53, vrai pour toutes les CPD ici), **`toDecimal(digits)`** par division BigInt (arrondi demi-écart-vers-l'infini, aucun flottant : `11/27 → "0.4074"`, `-1/18 → "-0.056"`).
- **`Field<T>`** (`zero, one, add, sub, mul, div, eq, isZero, fromRational`) avec `RationalField` et `FloatField` : sert à calculer l'E-step flottant du fixture `estep.json` avec le **même** code de réseau.
- **`Factor<T>`** immuable (`vars`, table row-major) : `fromFn`, `get`, `entries`, `product`, `sumOut`, `reduce` (preuve), `total`, `normalize()` (résultat explicite).
- **Réseau et dérivations** : `kuhnNetwork`, `joint`, `payoffs(c1,c2,a1,a2,a3) → {j1,j2}`, `bayesTable`, `actionValues` (termes par carte + branches φ non nulles), `bestResponse(f, vals, cmp)` (égalité **exacte** : ex æquo si ≥ 2 maximisants, `margin` = écart avec l'autre action).
- **Contrat de fixture** découvert par le prototype : (a) Python liste les 30 `outcomes` y compris `p = 0` ; le TS compare tout par recherche directe ou compare les supports non nuls (compter les non-nuls des deux côtés) ; (b) les branches de `action_values` **excluent** les probabilités nulles des deux côtés (sinon désaccord, observé) ; (c) `path` Python de longueur 2 ⇔ `a3 = 'aucun'` TS.
- **Main jouable** : `Rng { next(): number /* [0,1) */ }` injecté ; implémentation `mulberry32(seed)` ; échantillonnage **ancestral** à partir des CPD du réseau (C1 puis C2|C1, A1|C1 ; A2 imposé par l'apprenant = intervention ; A3|C1,A1,A2 tiré seulement si J1 doit répondre ; gain via `payoffs`). L'interface expose les étapes (`deal`, `observeA1`, `chooseA2`, `resolve`) pour que l'UI n'ait aucun calcul. Test : fréquences simulées (graine fixe, 100 000 mains, J2 tiré aussi depuis son CPD Nash) contre l'énumération exacte, tolérance 4σ.
- **Frontière pure** : test Vitest qui échoue si `src/core/**` contient `Math.random`, `Date.now`, `window`, `document`, `localStorage` (remplace une règle ESLint non installée).
- **Affichage** : `Frac` (n/d empilé, `aria-label` traduit), bascule « fraction / décimal » qui ne change que le rendu ; décimal **exact** (`=`) si le dénominateur réduit n'a que des facteurs 2 et 5, sinon approché (`≈`) ; séparateur par langue (`Intl.NumberFormat(lang).formatToParts(1.1)` pour le caractère décimal) appliqué à la chaîne BigInt. « Indifférent » est décidé sur l'égalité exacte, jamais sur les décimales.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Arithmétique exacte côté Python | classe de fractions | `fractions.Fraction` (stdlib) | déjà utilisée ; les fixtures en dépendent |
| Détection d'égalité de probabilités | comparaison de flottants avec epsilon | `Rational.eq` / `Fraction ==` | les ex æquo de Nash sont exacts et significatifs |
| Quantification du `<input type=range>` | `0.1 + 0.2` | entier k, valeur `Rational.of(k, 12)` | évite toute entrée non rationnelle |
| Détection de langue | analyseur maison de `Accept-Language` | `navigator.languages[0]` + liste blanche `['fr','en']` | suffisant pour deux langues |
| Formatage des nombres localisés | concaténation de séparateurs | `Intl.NumberFormat(lang)` pour le caractère décimal seulement | cas limites régionaux |
| Péremption de fixtures | script shell `diff` | `--check` dans l'exporteur | détecte absents/en trop, indépendant de git |
| Typage du store de langue | bibliothèque i18n | dictionnaires typés `fr.ts` / `en.ts satisfies Record<keyof typeof fr, string>` (STACK.md) | la parité des clés devient une erreur de compilation |

**Key insight :** l'exactitude est un produit ici ; tout raccourci en flottant ou en littéral dans l'UI crée une seconde source de vérité que les fixtures ne couvrent pas.

## Common Pitfalls

### Pitfall 1 : la log-vraisemblance MAP n'est pas monotone
**What goes wrong :** le test « une loglik qui baisse est un bug » échoue (ou est affaibli) dès qu'un prior a, b > 0 est utilisé.
**Why :** EM-MAP maximise log-vraisemblance + log-prior ; mesuré −10,83 sur la loglik seule (a=20, b=2, 50 mains).
**How to avoid :** tracer `loglik` et `log_posterior` ; le test porte sur `log_posterior` ; marge flottante −1e-9.
**Warning signs :** test rouge seulement avec prior non nul.

### Pitfall 2 : fixtures « périmées » à cause des métadonnées ou de fichiers non suivis
**What goes wrong :** `meta` avec hash de commit/date/version Python : la CI échoue à chaque commit ; inversement `git diff --exit-code` laisse passer une fixture nouvelle non ajoutée.
**How to avoid :** pas de méta variable ; `--check` octet à octet ; Python 3.11 épinglé.

### Pitfall 3 : zéros structurels et conversions `None` ↔ `'aucun'`
**What goes wrong :** comparer 16 entrées non nulles à 30 lignes ; oublier que `a3` vaut `null` côté Python ; lister des branches de probabilité nulle d'un seul côté.
**How to avoid :** une fonction de bordure `a3FromFixture`, test de comptage des supports, contrat « branches non nulles seulement » écrit dans les deux implémentations.

### Pitfall 4 : la langue détruit l'état
**What goes wrong :** `{#key locale}`, ou un composant qui garde les curseurs dans son état local et se remonte.
**How to avoid :** `scenario.svelte.ts` et `locale.svelte.ts` distincts ; `setLocale` ne touche jamais le scénario (test unitaire vérifié sur un prototype `$state`) ; e2e : sélectionner (D, mise, Bluffeur), basculer, vérifier la même sélection.

### Pitfall 5 : environnements sans `localStorage`/`navigator`
**What goes wrong :** exceptions sous Vitest (Node) ou en navigation privée.
**How to avoid :** `try/catch` autour de `localStorage`, `typeof navigator !== 'undefined'`, liste blanche stricte de `?lang=` et de la valeur stockée.

### Pitfall 6 : « 41 % à l'équilibre » présenté comme universel
**What goes wrong :** 11/27 n'est vrai qu'à α = 1/6 (17/54 à α = 0, 1/2 à α = 1/3).
**How to avoid :** nombre calculé par le moteur pour le profil actif, ou mention explicite « à α = 1/6 ».

### Pitfall 7 : TypeScript 7 par défaut, `base` par défaut, Pages privé
**What goes wrong :** `npm i typescript` installe 7.0.2 (non pris en charge par svelte-check 4.7.9) ; `base` absent casse les assets sous `/kuhn-poker-bayes/` ; déploiement impossible sur un dépôt privé sans plan adapté.
**How to avoid :** `~6.0.3` ; `base` explicite avec smoke test ; point de contrôle humain (activer Pages, visibilité).

### Pitfall 8 : Python 3.12+ change la dernière décimale des flottants
**How to avoid :** régénérer avec 3.11 ; `--check` dans la CI 3.11 ; 1e-12 côté TS.

### Pitfall 9 : arrondi des décimales via `number`
**How to avoid :** `toDecimal` BigInt ; tests `0.4074`, `-0.056`, `1` (demi arrondi vers l'infini).

### Pitfall 10 : le calculateur ne dépend pas de J2, mais le réseau en a besoin
**What goes wrong :** confondre « J2 joue Nash » (D-10) avec « le calcul d'EV dépend de Nash ». `actionValues` n'utilise que φ ; la CPD de J2 ne sert qu'à construire le réseau complet (énumération, 11/27, main jouable). Documenter dans le code ; un test change la CPD de J2 et vérifie que `calculator` ne bouge pas.

## Code Examples

### Arbre de jeu Python (vérifié par exécution)
```python
# Source: prototype scratch pyproto/kuhn_bayes/model.py (8 tests existants verts)
@dataclass(frozen=True)
class Leaf:
    folder: Optional[int]  # 1 | 2 | None (showdown)

@dataclass(frozen=True)
class Decision:
    player: int
    cpd: str    # "bet1" (theta) | "call2" | "bet2" | "call1" (phi)
    first: str  # action whose probability the CPD slot gives
    branches: tuple[tuple[str, "Node"], ...]

TREE = Decision(1, "bet1", "mise", (
    ("mise", Decision(2, "call2", "suit", (("suit", Leaf(None)), ("couche", Leaf(2))))),
    ("check", Decision(2, "bet2", "mise", (
        ("check", Leaf(None)),
        ("mise", Decision(1, "call1", "suit", (("suit", Leaf(None)), ("couche", Leaf(1))))),
    ))),
))
ACTION_COST = {"mise": 1, "suit": 1, "check": 0, "couche": 0}  # chips added by an action; ante paid before
```

### Gains calculés depuis les contributions de chaque camp (TS, vérifié)
```ts
export function payoffs(c1: Card, c2: Card, a1: string, a2: string, a3: string): { j1: number; j2: number } {
  let p1 = 1, p2 = 1 // antes
  const faces = a1 === 'check' && a2 === 'mise'
  if (a1 === 'mise') { p1 += 1; if (a2 === 'suit') p2 += 1 }
  else if (faces) { p2 += 1; if (a3 === 'suit') p1 += 1 }
  const folder = a1 === 'mise' && a2 === 'couche' ? 2 : faces && a3 === 'couche' ? 1 : 0
  if (folder === 2) return { j1: p2, j2: -p2 }
  if (folder === 1) return { j1: -p1, j2: p1 }
  return RANK[c2] > RANK[c1] ? { j1: -p1, j2: p1 } : { j1: p2, j2: -p2 }
}
```

### Table de Bayes dérivée des facteurs (TS, vérifié contre 66 situations du Python)
```ts
const priorF = n.cpds.C1.product(n.cpds.C2).reduce('C2', c2).normalize()      // P(C1 | C2) = 1/2, 1/2
const like = n.cpds.A1.reduce('A1', a1)                                       // P(a1 | C1)
const prod = priorF.factor.product(like)                                      // prior × vraisemblance
const post = prod.normalize()                                                 // {ok:false, impossible:true} si Z = 0
```

### Extrait de fixture (`calculator.json`, forme exportée)
```json
{"c2": "D", "a1": "mise", "impossible": false,
 "table": {"rows": [{"card": "V", "prior": "1/2", "likelihood": "1/6", "product": "1/12", "posterior": "1/4"},
                    {"card": "R", "prior": "1/2", "likelihood": "1/2", "product": "1/4", "posterior": "3/4"}], "total": "1/3"},
 "best": {"actions": ["suit", "couche"], "tie": true, "margin": "0"}}
```
(les `actions[].terms[].branches[]` portent `path`, `prob`, `gain`).

## State of the Art

| Old Approach | Current Approach | Impact |
|--------------|------------------|--------|
| TypeScript « latest » | épingler `~6.0.3` (latest = 7.0.2) | svelte-check 4.7.9 ne déclare que `^5 \|\| ^6` |
| `tweened`/`spring` stores | `Tween`/`Spring` classes (Svelte ≥ 5.8) | hors phase 1 (animations en phase 2) |
| Jekyll/`.nojekyll` pour branche `gh-pages` | déploiement par Actions (`deploy-pages`) | `.nojekyll` devient inoffensif, pas nécessaire |

**Deprecated/outdated :** `web/test/fixtures/` d'ARCHITECTURE.md (remplacé par `web/tests/fixtures/`) ; « git diff seul » pour la péremption (STACK.md/ARCHITECTURE.md) ; « Python reference accepte α hors de [0, 1/3] » (corrigé par REF-01).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Cinq positions pour α (pas 1/12) suffisent pédagogiquement ; la valeur 1/36 est écartée | Chiffres exacts | Faible : changer le pas ne touche que l'UI, mais les profils libres devraient alors passer à 1/36 |
| A2 | Un dépôt privé dont le propriétaire a un plan donné peut publier Pages ; ou le dépôt peut devenir public | Environnement, Open Questions | Élevé pour WEB-01 : le déploiement échoue tant que Pages n'est pas activé/autorisé |
| A3 | Noms `vitest`, `@playwright/test`, `fast-check` (STACK.md) | Package Legitimacy | Faible : paquets bien connus, point de contrôle groupé prévu |
| A4 | Dans la main jouable, l'apprenant choisit les actions de J2 ; le Nash fixe (D-10) ne sert qu'à construire le réseau et à un éventuel conseil « Nash jouerait… » | Moteur TS | Moyen : si D-10 voulait que J2 joue automatiquement, la « main jouable » deviendrait une simple animation |
| A5 | Tolérance EM par défaut 1e-9 (199 itérations sur 10 000 mains Nash) | Refactor Python | Faible : valeur de confort, modifiable sans impact sur les fixtures (`tol=0`) |
| A6 | Les structures de GitHub Actions ci-dessus fonctionnent telles quelles (non exécutées localement) | CI | Moyen : première exécution CI = premier vrai test |
| A7 | `Intl.NumberFormat(lang).formatToParts(1.1)` donne le séparateur décimal attendu en `fr`/`en` | Moteur TS | Faible |

## Open Questions (RESOLVED)

Les quatre questions ont été tranchées après la recherche : les trois premières par les décisions ajoutées à `01-CONTEXT.md` (« Décisions prises après la recherche de phase » et D-15), la quatrième par le contrat UI approuvé.

1. **Pages sur un dépôt privé** — RESOLVED : D-21. Étienne rend le dépôt public et active Pages (Source = GitHub Actions) au moment du déploiement ; le plan 01-12 en fait une action humaine bloquante (`checkpoint:human-action`) précédée d'un crible des secrets de l'historique. La CI construit et teste le site quoi qu'il arrive.
   - What we know : `gh api repos/etirouthier/kuhn-poker-bayes` → `visibility: private`, `has_pages: false`, `/pages` → 404 ; le plan du compte n'est pas lisible (`plan: null`). Une recherche web donne des résultats contradictoires sur Pages pour dépôts privés (aucune source officielle confirmée).
   - What was unclear : si le plan actuel autorise Pages en privé, et si l'auteur veut rendre le dépôt public. La seconde option est retenue (D-21), ce qui rend la première sans objet.
2. **Rôle de J2 Nash dans la main jouable (A4)** — RESOLVED : D-20. L'apprenant joue J2 et choisit ses actions ; J1 joue selon le profil choisi ; la stratégie de Nash de J2 (D-10) ne sert qu'à construire le réseau et aux comparaisons, jamais à jouer à la place de l'apprenant (plan 01-11). Le lien « Analyser cette situation » vers le calculateur est retenu.
3. **Gestion d'une main impossible dans EM/Gibbs** — RESOLVED : D-15. `ValueError` avec un message clair qui nomme la main fautive (`RuntimeError` écarté) ; « pas de donnée » et « observation impossible » valent `None` (plans 01-03 et 01-15).
4. **UI design** — RESOLVED : `01-UI-SPEC.md`, contrat visuel et d'interaction de la phase, approuvé le 2026-12-07 (gsd-ui-checker 7/7). Ses alignements avec les plans sont intégrés aux plans 01-05 à 01-13.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Python 3 | référence, export, tests | ✓ | 3.11.2 | — |
| Node.js | web, Vitest | ✓ | 24.22.3 (Vitest 5 : ≥ 22.12) | — |
| npm | web | ✓ | 11.19.1 | — |
| git, gh (authentifié) | CI, vérifications | ✓ | gh répond sur l'API du dépôt | — |
| Chromium de Playwright | e2e local | ✗ (téléchargé mais `libnspr4.so` absent) | 1255 | e2e en CI (`--with-deps`) + contrôle HTTP Node en local |
| GitHub Pages sur ce dépôt | WEB-01 | ✗ (dépôt privé, Pages non activé) | — | rendre public / confirmer le plan ; activer la source « GitHub Actions » |
| Registre npm | installation | ✓ | — | — |

**Missing dependencies with no fallback :** Pages activé (action humaine).
**Missing dependencies with fallback :** Chromium local (CI et contrôle HTTP).

## Validation Architecture

> `workflow.nyquist_validation` est `false` dans `.planning/config.json`, donc la section standard serait omise ; elle est incluse parce que l'orchestrateur la demande explicitement.

### Test Framework
| Property | Value |
|----------|-------|
| Framework Python | `unittest` (stdlib), découverte depuis la racine |
| Framework web | Vitest 5.1.2 (Node), Playwright 1.65.2 (CI) |
| Config | `web/vite.config.ts` (`test.include: ['tests/**/*.test.ts']`), `web/playwright.config.ts` |
| Quick run | `python3 -m unittest tests.test_decision tests.test_fixtures` ; `cd web && npx vitest run` |
| Full suite | `python3 -m unittest && python3 -m scripts.export_fixtures --check && cd web && npm run check && npm test && npm run build && npx playwright test` |

(`python3 -m unittest` seul dure ~16-20 s à cause de Gibbs et de 10 000 mains simulées.)

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| REF-01 | α hors [0, 1/3], burn-in ≥ itérations, prior ≤ 0 → `ValueError` ; `naive` → `None` | unit | `python3 -m unittest tests.test_kuhn.Validation` | ❌ Wave 0 |
| REF-02 | 30 gains, somme nulle réelle, −1/18 sur la grille α, EV et meilleure réponse (6 situations Nash α=1/6, ex æquo), gain d'exploitation > 0 pour les 4 profils | unit | `python3 -m unittest tests.test_decision` | ❌ Wave 0 |
| REF-03 | `log_posterior` monotone, arrêt à tolérance, `converged` | unit | `python3 -m unittest tests.test_kuhn.EMTrace` | ❌ Wave 0 |
| REF-05 | export idempotent, `--check` échoue sur fixture modifiée/absente/en trop | unit + CI | `python3 -m scripts.export_fixtures --check` | ❌ Wave 0 |
| WEB-03 | égalité exacte TS = fixtures (`payoffs`, `outcomes`, `calculator`), E-step 1e-12 | golden | `cd web && npx vitest run tests/golden` | ❌ Wave 0 |
| WEB-04 | enumération, EV et table de Bayes dérivées du réseau ; seconde route (`sumOut`) ; simulation vs exact (4σ) ; frontière pure | unit/property | `cd web && npx vitest run tests/network tests/sample tests/purity` | ❌ Wave 0 |
| WEB-07 | `toDecimal`, `=`/`≈`, séparateur par langue, impossible ≠ NaN | unit | `cd web && npx vitest run tests/format tests/rational` | ❌ Wave 0 |
| WEB-02 | parité FR/EN des clés et des placeholders, `setLocale` conserve le scénario ; e2e bascule | unit + e2e | `cd web && npx vitest run tests/i18n tests/store` ; `npx playwright test` | ❌ Wave 0 |
| WEB-01 | assets 200 sous `/kuhn-poker-bayes/`, aucun 404/erreur console, rendu mobile (viewport 390 px) | e2e + HTTP | `cd web && npx playwright test` ; `node scripts/check-dist.mjs` | ❌ Wave 0 |
| INF-01 / INF-02 | situation → table de Bayes → EV → « indifférent » / meilleure action ; message d'impossibilité à α = 0 + « mise » | e2e | `cd web && npx playwright test e2e/calculator.spec.ts` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit :** tests rapides du sous-système touché (Python `unittest` ciblé ou `vitest run <fichier>`).
- **Per wave merge :** suite Python complète + `--check` + `npm run check` + `npm test`.
- **Phase gate :** suite complète verte (CI) avant `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `tests/test_decision.py`, `tests/test_fixtures.py`, classes `Validation` et `EMTrace` dans `tests/test_kuhn.py`
- [ ] `web/tests/{rational,network,golden.payoffs,golden.calculator,golden.estep,sample,purity,format,i18n,store,fixtures.schema}.test.ts`
- [ ] `web/e2e/{smoke,calculator}.spec.ts`, `web/scripts/check-dist.mjs`
- [ ] Installation : `cd web && npm ci` ; `npx playwright install --with-deps chromium` (CI seulement)

## Security Domain

`security_enforcement` est actif (ASVS niveau 1, blocage à « high »). Site statique sans backend ni compte.

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | non | aucun compte |
| V3 Session Management | non | aucune session |
| V4 Access Control | non | site public |
| V5 Input Validation | oui | liste blanche `?lang=` et `localStorage` (`fr`/`en`) ; curseurs entiers bornés ; parseur `Rational.parse` strict ; aucun `{@html}` sur des chaînes de traduction ou d'URL |
| V6 Cryptography | non | pas de secret ; `crypto.getRandomValues` seulement pour la graine de la main jouable |
| V14 Config / chaîne d'approvisionnement | oui | `npm ci` + lockfile committé, versions épinglées, actions GitHub épinglées par SHA, `permissions: contents: read` par défaut, `pages: write`/`id-token: write` limités au job de déploiement, aucun secret, déploiement seulement sur `main` après tests verts |

### Known Threat Patterns for ce stack
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| XSS par `{@html}` ou paramètre d'URL injecté dans `document.documentElement.lang`/`title` | Tampering | Svelte échappe par défaut ; interdire `{@html}` ; valider `lang` contre la liste blanche |
| Paquet npm malveillant (squat, `postinstall`) | Tampering | aucun `postinstall` (vérifié), point de contrôle humain sur le lockfile, `npm ci` |
| Action GitHub compromise | Tampering | SHA épinglées (ci-dessus) |
| Déploiement d'un build non testé | Tampering | `needs: [reference, web]`, `if: main` |
| `localStorage` altéré | Tampering | valeur relue contre la liste blanche, défaut = navigateur |

CSP : Pages ne permet pas d'en-têtes personnalisés ; une `<meta http-equiv="Content-Security-Policy">` est possible mais non requise en phase 1 (aucun script tiers, aucune ressource externe).

## Découpage suggéré (mode MVP, squelette marchant)

Suggestion pour le planner, non contraignante :
1. **Squelette de bout en bout** : `pyproject`/`.python-version`, arbre unique + validations (`model.py`), `export_fixtures.py` avec `payoffs.json` et `outcomes.json` + `--check`, `web/` (Vite/Svelte/Vitest), `Rational`, `Factor`, `kuhnNetwork`, `joint`, test golden `11/27` et −1/18, page FR/EN minimale qui affiche « 11/27 » calculé, i18n + store, CI en 3 jobs, smoke test sous la base. Point de contrôle humain : Pages (Open Question 1) et lockfile.
2. **Calculateur** : `decision.py` + `calculator.json` ; TS `bayesTable`/`actionValues`/`bestResponse` ; UI table de poker, table de Bayes, tableau d'EV, meilleure action / « indifférent » / impossible.
3. **Profils et curseurs** : presets exacts (Nash α, quatre caricatures, Libre), six curseurs au pas 1/12, bascule fraction/décimal.
4. **Python estimation** : `estimate.py` (None, ValueError, EM + loglik + tol), fixtures `estep`/`datasets`/`estimators`, README, mise à jour des cartes du codebase.
5. **Règles et réseau** : texte, arbre SVG alimenté par `payoffs()`, schéma du réseau statique, main jouable.
Les tranches 1 (Python) et 1 (web) sont indépendantes jusqu'au premier fichier de fixture.

## Vérifications faites (reproductibles)

Tous les scripts sont dans `/tmp/claude-1000/s/865106507081/scratchpad/` (hors dépôt, aucun fichier du dépôt modifié hormis ce document) :
- `ev.py`, `prof.py`, `prof2.py`, `final.py` : valeurs de jeu, EV, ex æquo, profils.
- `pyproto/` : refactor Python complet (arbre, `decision.py`, `estimate.py`), 8 tests existants verts, `outcomes`/`simulate` identiques à l'original, `export_proto.py` (fixtures d'essai).
- `proto/web/` : scaffold Vite + Svelte + TS + Vitest, `src/core/{rational,field,factor,kuhn,calculator}.ts`, `tests/golden.test.ts` (18 tests verts, 11 profils × 6 situations égaux au Python).
Les extraits de code ci-dessus sont ceux qui ont tourné ; les copier plutôt que les réécrire.

## Sources

### Primary (HIGH confidence)
- Code lu et exécuté : `kuhn_bayes/model.py` (l. 20-21, 42-47, 50-53, 84-98, 105-113), `kuhn_bayes/estimate.py` (l. 43-44, 72-75, 79-103), `tests/test_kuhn.py`, `scripts/*.py`, README, `.planning/**`.
- Prototypes d'exécution (scratch, hors dépôt) : `/tmp/claude-1000/s/865106507081/scratchpad/{ev,prof,prof2,final}.py`, `pyproto/` (refactor Python complet + `export_proto.py`), `proto/web/` (Vite 8.4.1 / Svelte 5.60.2 / TS 6.0.3 / Vitest 5.1.2 / Playwright ; 18 tests verts).
- npm registry via `npm view` (2026-12-06) et sonde `gsd_run query package-legitimacy check`.
- `gh api` : dernières versions et SHA de `actions/{checkout,setup-node,setup-python,configure-pages,upload-pages-artifact,deploy-pages}` ; visibilité et Pages du dépôt.
- Template officiel `create-vite 9.4.0 --template svelte-ts` (version de TypeScript épinglée `~6.0.3`).

### Secondary (MEDIUM confidence)
- `.planning/research/STACK.md`, `ARCHITECTURE.md`, `PITFALLS.md` (recherche projet, prise comme base ; points re-vérifiés ci-dessus).
- vite.dev/guide/static-deploy (forme du workflow, via STACK.md).

### Tertiary (LOW confidence)
- Recherche web sur la disponibilité de GitHub Pages pour les dépôts privés (extraits contradictoires, aucune page officielle confirmée).

## Metadata

**Confidence breakdown:**
- Nombres du jeu, profils, design Python, schéma de fixtures : HIGH (exécutés et croisés Python/TS)
- Scaffold web, Vitest, Vite sous base : HIGH (installés et construits)
- CI/Pages : MEDIUM (structure non exécutée ; dépôt privé, Pages non activé)
- Pièges : HIGH pour ceux mesurés (MAP, fixtures, zéros structurels), MEDIUM pour les autres

**Research date:** 2026-12-06
**Valid until:** 2026-12-20 pour les versions npm (ces paquets publient chaque semaine : relire `npm view` avant l'installation) ; indéfini pour les nombres du jeu.
