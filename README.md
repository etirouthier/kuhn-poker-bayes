# kuhn-poker-bayes

Simulateur interactif : https://etirouthier.github.io/kuhn-poker-bayes/ (français et anglais)

Apprendre la stratégie d'un adversaire au **Kuhn poker** avec les réseaux bayésiens,
en suivant Koller & Friedman, *Probabilistic Graphical Models* (2009) :
ch. 17 (estimation des paramètres) et ch. 19 (données partiellement observées).

Python 3.11, bibliothèque standard uniquement.

## Le problème

- 3 cartes : Valet (V) < Dame (D) < Roi (R). 2 joueurs, ante de 1 chacun.
- J1 mise ou checke. Après une mise, J2 suit ou se couche. Après un check, J2 checke
  ou mise, et J1 suit ou se couche.
- On joue **J2** et on veut apprendre les CPD de J1, supposé stationnaire :
  - θ_c = P(J1 mise | C1 = c)
  - φ_c = P(J1 suit | C1 = c, check puis mise de J2)
- La carte de J1 n'est **visible qu'à l'abattage** : si quelqu'un se couche, elle
  reste cachée (11/27 ≈ 41 % des donnes à l'équilibre).

Réseau bayésien : `C1 → C2` (tirage sans remise), `C1 → A1`, `(C2, A1) → A2`,
`(C1, A1, A2) → A3`. Données simulées avec J1 à l'équilibre de Nash de Kuhn
(α = 1/6 : θ = V 1/6, D 0, R 1/2 ; φ = V 0, D 1/2, R 1) et J2 à l'équilibre.

## Estimateurs (`kuhn_bayes/estimate.py`)

| Méthode | Principe |
|---|---|
| `naive` | Comptage sur les seules donnes révélées. **Biaisé** : θ_R estimé à 1/7 au lieu de 1/2, φ toujours 1 (on ne voit la carte que quand J1 suit). Un paramètre sans aucune observation révélée vaut `None` (« pas de donnée »), jamais `nan` ni 0. |
| `em` | Les données manquent au hasard (MAR) → maximum de vraisemblance par EM. Étape E : q_m(c) ∝ P(actions de J1 \| c). Étape M : comptages fractionnaires, `(N_oui + a) / (N + a + b)`. Avec `a = b = 0` : maximum de vraisemblance ; avec `a, b > 0` : MAP. |
| `gibbs` | Loi a posteriori bayésienne : on tire les cartes cachées selon q_m, puis chaque paramètre selon Beta(a + N₁, b + N₀). Les comptages sont **recalculés** à chaque passage, jamais cumulés. |

Le prior `(a, b)` de l'EM s'interprète en **pseudo-comptages** : `a` mises et `b` checks (ou suivis
et couchers) imaginaires s'ajoutent aux comptages, ce qui revient à un prior Bêta(a + 1, b + 1) au
sens du MAP. À chaque itération, l'EM calcule la log-vraisemblance observée et la log-posterior
(log-vraisemblance + log du prior), s'arrête quand l'amélioration de la log-posterior passe sous
`tol` (1e-9 par défaut) et renvoie sa trace (`EMResult`, une `EMStep` par itération, itération 0
comprise). C'est la log-posterior qui est monotone : avec un prior, la log-vraisemblance seule
peut baisser. `tol = 0` ne s'arrête jamais avant `iterations`, ce qui donne une trace de longueur
fixe.

## Gains, espérance et meilleure réponse (`kuhn_bayes/decision.py`)

Le gain net de J2 compte l'ante : −1 pour se coucher après une mise, +1 pour gagner après
check-check, +2 pour gagner après mise et suivi (et les opposés pour une défaite). La valeur du
jeu vaut **1/18 pour J2 (−1/18 pour J1) quel que soit α** dans la famille de Nash.

- `bayes_table(p1, c2, a1)` : table de Bayes sur la carte de J1 (a priori, vraisemblance, produit,
  a posteriori), `None` si l'observation est impossible.
- `action_values(p1, c2, a1)` : espérance de gain de chaque action de J2, décomposée par carte
  candidate de J1 et par branche. Elle ne dépend que des CPD de J1 : J2 choisit son action, sa
  propre stratégie n'entre pas dans l'espérance.
- `best_response(values)` : action(s) maximisante(s), comparées exactement ; « indifférent »
  sur égalité exacte, avec l'écart avec la meilleure suivante.
- `game_value(p1, p2)` : gain espéré de J2 par donne.
- `best_response_value(p1)` et `exploitation(p1)` : gain de J2 en répondant au mieux à J1 dans
  chaque situation, et surplus par rapport à Nash.
- `PROFILES` (`kuhn_bayes/model.py`) : quatre J1 caricaturaux sur la grille des douzièmes,
  `bluffeur`, `passif`, `trop_prudent`, `collant`. Chacun modifie un trait de Nash α = 1/6 et
  est exploitable (`exploitation > 0`).

## Erreurs et absence de données

- Une entrée invalide lève `ValueError` (par exemple `iterations < 1`, un prior négatif, ou une
  main impossible sous les paramètres courants) ; les scripts l'affichent comme une erreur propre.
- « Pas de donnée » est `None`, jamais `nan` : `naive` renvoie `None` pour un paramètre sans
  observation révélée, `posterior_c1` renvoie `None` pour une observation impossible, et les
  scripts écrivent `pas de donnee`.

## Fixtures pour le simulateur web

Le simulateur web vérifie son moteur TypeScript contre des fixtures JSON exportées par cette
référence (probabilités, gains, calculateur de J2, E-step, jeux de données, naïf et EM avec trace, posterior
bayésien du module 3).

```bash
python3 -m scripts.export_fixtures          # écrit web/tests/fixtures/*.json
python3 -m scripts.export_fixtures --check  # échoue si une fixture est périmée, absente ou en trop
```

L'export vérifie ses invariants avant d'écrire quoi que ce soit (sommes à 1, gains à somme nulle,
log-posterior monotone). Les fixtures flottantes dépendent de la version de Python : elles se
génèrent et se contrôlent sous Python 3.11 (`.python-version`), et la CI lance `--check` sous
Python 3.11.

## Module 1 du simulateur : l'inférence visualisée

Où le trouver : section `#inference` du simulateur (lien « Inférence » de la navigation), sous le
calculateur. Elle reprend la situation du calculateur (profil de J1, carte de J2, première action de J1)
et pose la question `P(C1 | C2, A1)` : quelle est la carte de J1 ?

Ce qu'elle montre, en six sous-sections reliées par une navigation interne :

- **Élimination** (`#inf-elimination`) : l'élimination de variables pas à pas sur le réseau animé
  (évidence, produit, somme, normalisation), avec la table de chaque facteur au clic, le choix de
  l'ordre d'élimination et la comparaison des tailles de table.
- **Cliques** (`#inf-cliques`) : la même question par passage de messages sur l'arbre de cliques.
  Chaque message est une table brute, non normalisée.
- **Concordance** (`#inf-concord`) : les deux méthodes exactes (élimination et arbre de cliques), un
  contrôle par énumération de la loi jointe et le calculateur donnent exactement le même posterior,
  comparés en fractions (`Rational`), jamais en flottants.
- **Loi jointe** (`#inf-joint`) : la table `C1 × C2` à trois niveaux d'évidence.
- **Fréquences** (`#inf-freq`) : les mêmes probabilités comptées sur 1 000 donnes ; un effectif non
  entier est affiché arrondi (« ≈ ») et son clic montre la fraction exacte.
- **Point de vue extérieur** (`#inf-exterieur`) : un observateur voit les coups des deux joueurs et
  aucune carte ; il estime `P(J2 gagne | coups observés)` avec la CPD de J2 réglée par six curseurs
  (stratégie de Nash par défaut). Une séquence de probabilité nulle affiche un bloc d'impossibilité,
  jamais `NaN` ni une valeur de repli.

Chaque animation a son lecteur (lecture, pause, vitesse, curseur d'étape, remise à zéro quand la
situation change). Tout se fait au clavier, sans état porté par la couleur seule, et le mouvement
réduit du système coupe les animations.

Les nombres des situations exportées concordent avec la référence Python : les profils du calculateur,
et trois stratégies de J2 (Nash, uniforme, « toujours suit ») pour le point de vue extérieur. Les six
curseurs de J2 permettent d'autres stratégies : le moteur y calcule en fractions exactes, mais les
fixtures ne les couvrent pas, donc elles ne le prouvent pas pour ces cas. La référence :

- `kuhn_bayes/inference.py` : posterior par énumération (`evidence_masses`), tables d'élimination et
  de l'arbre de cliques écrites avec un mini-facteur indépendant du moteur web (`elimination_tables`,
  `clique_tables`), niveaux de la loi jointe et fréquences naturelles.
- `kuhn_bayes/outside.py` : `outside_view`, la probabilité que J2 gagne pour des coups observés.
- Fixtures exportées dans `web/tests/fixtures/` : `elimination.json`, `joint.json`, `outside.json`.
  Le moteur TypeScript et les tests e2e en relisent les fractions. Les tests e2e écrivent en dur les
  tailles de table (36, 48, 27, 72 et 216 cases), l'échelle des curseurs de J2 (douzièmes), quelques
  positions de curseur de la stratégie de Nash et le total 1 de la loi jointe ; les tailles sont
  contrôlées par `web/tests/order.test.ts` et `web/tests/concordance.test.ts`.

```bash
python3 -m scripts.export_fixtures --check  # échoue si elimination.json, joint.json ou outside.json sont périmées
```

## Module 2 du simulateur : estimation et match

Où le trouver : sections `#estimation` et `#match` du simulateur (liens « Estimation » et « Match »
de la navigation), après l'inférence. Les deux ancres sont stables : on peut les partager. Les deux
sections ont leur propre état, séparé de celui du calculateur : changer un réglage ici ne bouge pas
la situation du calculateur ni du module 1.

La question : J1 joue une stratégie qu'on ne connaît pas. À partir d'un historique de donnes, que
peut-on en estimer, et que gagne J2 à jouer la meilleure réponse à son estimation ?

`#estimation`, en six sous-sections :

- **Réglages** (`#est-reglages`) : le profil de J1 (six curseurs, en douzièmes), la stratégie de J2
  qui produit l'historique (Nash par défaut), le nombre de donnes et la graine. Le profil par défaut
  est « trop prudent » : J1 suit trop rarement une mise de J2 avec une Dame (φ_D = 1/6 au lieu de
  1/3). Sur 30 tirages de 1 000 donnes, le naïf y fait moins bien que l'EM au match 30 fois sur 30 ;
  avec « bluffeur », il ne fait jamais moins bien, et la différence ne se voit pas.
- **Historique** (`#est-historique`) : les donnes tirées, cartes cachées comprises. La carte de J1
  n'est révélée que si la donne va à l'abattage ; l'interrupteur « vraie carte » la montre sans jamais la donner à
  l'estimateur.
- **Comparaison** (`#est-comparaison`) : la vraie CPD de J1, l'estimation naïve et l'estimation EM.
  Le naïf n'utilise que les donnes révélées (les « mains informatives ») ; un paramètre sans main
  informative s'affiche « aucune donnée », jamais un nombre.
- **Courbe EM** (`#est-em`) : la log-vraisemblance itération par itération, avec un lecteur. L'EM part
  de 1/2 pour chaque paramètre et s'arrête quand le gain de log-vraisemblance passe sous 10⁻⁹, ou
  à 200 itérations.
- **Étape E** (`#est-etape-e`) : pour une donne cachée, la carte de J1 pondérée par sa probabilité
  a posteriori, aux paramètres de l'itération affichée.
- **Répétitions** (`#est-repetitions`) : on refait l'expérience 100, 200, 300 ou 500 fois, avec des
  historiques de 100, 1 000 et 10 000 donnes. Le nuage de points montre le naïf se resserrer autour
  d'une valeur fausse et l'EM autour de la vraie. Le calcul ne part que d'un clic, il peut être
  arrêté, et un changement de réglage rend les résultats périmés sans les effacer.

`#match`, en quatre sous-sections :

- **Meilleure réponse** (`#match-reponse`) : la décision de J2 dans chacune des six situations (sa
  carte, la première action de J1), pour quatre J2 : préparé sur l'EM, préparé sur le naïf, Nash et
  l'oracle (qui connaît la vraie CPD). « Indifférent » marque une égalité exacte. « † valeur de
  départ » marque une décision qui change avec la valeur de départ d'un paramètre sans donnée.
  « ‡ repli Nash » marque une situation impossible selon l'estimation, où J2 joue Nash.
- **Match** (`#match-partie`) : les quatre J2 jouent les mêmes donnes (100 à 10 000). Le tableau donne
  l'espérance exacte de chacun, la moyenne observée avec son intervalle de confiance à 95 %
  (approximation normale) et l'écart à Nash, apparié donne par donne.
- **Courbe de gain** (`#match-courbe`) : le gain cumulé des quatre J2, avec un curseur de donne.
- **Donnes** (`#match-donnes`) : la liste des donnes, avec le détail des coups des quatre J2 sur une
  donne.

La graine est un champ visible. La même graine et les mêmes réglages rejouent la même session :
même historique, mêmes estimations, mêmes décisions, même match et mêmes premières répétitions, quel
que soit l'ordre dans lequel on fixe les réglages. La graine alimente trois flux séparés
(historique, match, répétitions) : changer la taille du match ou lancer les répétitions ne modifie
pas l'historique. Ces flux ne sont pas indépendants au sens strict : ils sortent du même générateur
(mulberry32, un seul cycle de 2³² valeurs), et pour environ 0,27 % des graines deux d'entre eux se
recouvrent en partie. Cela ne change aucun nombre exact affiché.

Ce que la référence Python prouve. Les nombres suivants concordent avec elle :

- `kuhn_bayes/estimate.py` : `informative_counts` (effectifs entiers des mains révélées, ceux que
  divise le naïf) et `expected_counts` (l'étape E de l'EM, mains cachées comprises) ;
- `kuhn_bayes/decision.py` : `prepared_strategy`, la meilleure réponse à une estimation, avec ses
  égalités exactes, ses décisions qui dépendent d'une valeur de départ et son repli sur Nash ;
- `kuhn_bayes/match.py` : le match sur des donnes communes, l'intervalle de confiance normal et
  l'écart apparié ;
- fixtures `em_stop.json` (l'EM avec son arrêt, sur quatre historiques et un cas plafonné),
  `best_response.json` (les décisions préparées) et `match.json` (deux matchs complets, avec leurs donnes). Le moteur
  TypeScript en relit les valeurs dans `web/tests/golden.*.test.ts`.

Ce que les fixtures ne prouvent pas :

- Les donnes tirées par le navigateur ne sont pas celles de Python. Les deux ont leur propre
  générateur aléatoire. La fixture du match fixe ses propres donnes (les tirages uniformes de chaque
  donne), que le moteur web rejoue : cela prouve le calcul des gains et des statistiques sur ces
  donnes, pas le tirage de celles de la page.
- Les curseurs libres (J1 et J2 hors des profils exportés) et les répétitions s'appuient sur des
  estimateurs et des décisions vérifiés, mais les statistiques qu'ils produisent (moyennes,
  écarts-types, biais, nuages de points) ne sont pas comparées à Python. Le moteur y calcule les
  décisions en fractions exactes ; il n'existe pas de fixture de référence pour ces cas.
- Ce que le navigateur dessine (disposition, lisibilité à 390 px, courbes) est vérifié par des tests
  e2e et par une relecture à la main, pas par la référence.

```bash
python3 -m scripts.export_fixtures --check  # échoue si em_stop.json, best_response.json ou match.json sont périmées
```

## Module 3 du simulateur : posterior en ligne et partie humaine

Où le trouver : sections `#apprentissage` (étape 1) et `#jouer-j2` (étape 2) du simulateur (liens
« Apprentissage » et « Jouer J2 » de la navigation), après le match. Les ancres sont stables. Les deux
sections partagent un état propre au module, séparé de celui du calculateur et des modules 1 et 2.

La question : J1 est un joueur qu'on ne connaît pas. Ses six probabilités (θ_V, θ_D, θ_R : miser avec
chaque carte ; φ_V, φ_D, φ_R : suivre une mise après un check) sont tirées au hasard et cachées. Que
sait-on de lui après n mains, et que vaut chaque action de J2 compte tenu de ce qu'on sait ?

- **J1 caché et prior.** J1 est tiré de la loi de génération : une Bêta par paramètre (Bêta(1, 3),
  Bêta(2, 2) et Bêta(3, 1) pour le Valet, la Dame et le Roi, pour θ comme pour φ). Trois priors au choix,
  tous des Bêta à paramètres entiers ≥ 1, donc aucune main n'est impossible : la loi de génération (le prior
  « bien spécifié »), l'uniforme et un prior « trop confiant et décalé » (vingt mains imaginaires par
  paramètre). Les valeurs sont dans `web/src/core/posterior/priors.ts` et dans la référence Python, que
  la fixture compare. La graine est un champ visible : même graine, même J1, mêmes mains.
- **Étape 1 : observer** (`#apprentissage`). J2 joue Nash contre J1 ; on observe jusqu'à 500 mains avec un
  lecteur (pas à pas, sauts de 10 et de 100, calcul interruptible). À chaque main, le posterior des six
  paramètres est mis à jour, cartes cachées comprises : la carte de J1 n'est vue que si la main va à
  l'abattage, et une main cachée entre dans le posterior par ses seules actions. « Révéler J1 » montre la
  vraie CPD sur les graphiques et dit, paramètre par paramètre, si sa vraie valeur est dans l'intervalle.
- **Étape 2 : jouer J2** (`#jouer-j2`). On joue J2 contre le même J1, à partir du posterior de la
  position du lecteur. Pour chaque action : sa valeur moyenne et un intervalle à 95 % sous le posterior
  (aucune action n'est mise en avant), puis le gain de la main (un entier) et votre gain cumulé. Le gain cumulé de Nash sur les mêmes
  donnes n'apparaît qu'après « Révéler J1 » : main par main, il trahirait la carte cachée de J1. Un indicateur d'apprentissage dit si un paramètre φ a eu l'occasion d'être appris
  et si votre stratégie l'a nourri. Le posterior garde ce que l'étape 1 a appris.

**Exact puis Gibbs.** Le posterior est un mélange de produits de Bêta, à poids rationnels exacts : tant que
le mélange tient dans `EXACT_BUDGET` états agrégés (`web/src/core/posterior/constants.ts`), moyennes et
bornes sont exactes (badge « exact »). Au-delà, le moteur bascule vers un échantillonneur de Gibbs
(badge « approché (Gibbs) », diagnostic R-hat affiché), et chaque nombre porte la marque de sa méthode.
À la main 400 de la graine par défaut, le badge dit « approché (Gibbs) » (`web/e2e/live-long.spec.ts`).
Les valeurs d'action qui dépendent de J1 sont des moyennes sur des tirages de CPD pris dans le posterior
(marque « par tirages ») ; une action dont la valeur ne dépend pas de J1 affiche une valeur fixe.

Ce que la référence Python prouve :

- `kuhn_bayes/posterior.py` : le posterior exact par force brute (toutes les complétions des mains
  cachées, poids en `Fraction`), ses moyennes, sa fonction de répartition et ses quantiles ; c'est
  l'oracle indépendant du moteur TypeScript, qui calcule la même chose par convolution de deux tables ;
- la fixture `web/tests/fixtures/posterior.json`, régénérée par `python3 -m scripts.export_fixtures` et
  vérifiée en CI par `python3 -m scripts.export_fixtures --check` : le moteur en relit les composantes, les
  moyennes exactes, les fonctions de répartition et les quantiles (`web/tests/golden.posterior.test.ts`) et
  les valeurs d'action (`web/tests/golden.actionvalue.test.ts`) ;
- Gibbs est comparé à l'exact sur les jeux de la fixture, avec une tolérance de 0,02 sur les moyennes et de
  0,03 sur les bornes (`web/tests/posterior-gibbs.test.ts`).

**Ce qu'un intervalle à 95 % promet.** C'est un intervalle à queues égales (2,5 % et 97,5 %). Quand J1
est tiré de la loi de génération et que le prior choisi est cette loi, la vraie valeur est dans
l'intervalle 95 fois sur 100 en moyenne sur les J1 tirés, pas pour chaque J1 pris un à un. Le test
`web/tests/posterior-calibration.test.ts` mesure cette couverture par simulation et la garde dans des
bandes étroites autour de 0,95. Sa dernière mesure (plan 04-07) : 0,949 avec le posterior exact à 30
mains (1 000 J1), 0,947 avec l'exact à 100 mains (400 J1) et 0,948 avec Gibbs forcé à 100 mains (300 J1).
Ce que cela ne promet pas :

- une vraie valeur très proche d'un bord (par exemple φ_R > 0,98) sort bien plus souvent de l'intervalle :
  il la manque 0,433 des fois à 30 mains dans la mesure, et le test exige au moins 0,25 ;
- avec le prior « trop confiant et décalé », la couverture mesurée à 30 mains est de 0,363, et le test
  exige au plus 0,80 : l'intervalle y est trompeur ;
- avec le prior uniforme, aucune couverture n'est mesurée, donc rien n'est promis ;
- un intervalle qui exclut 0 ou 1 n'est pas un bogue : tout prior du module est une Bêta à paramètres
  ≥ 1, de support ]0 ; 1[.

Ce que ni la référence ni les fixtures ne prouvent : les mains tirées par le navigateur ne sont pas celles
de Python (générateurs différents) ; les valeurs d'action sous le posterior sont des moyennes sur
tirages dans les deux langages, comparées à quatre erreurs types et non bit à bit ; ce que le navigateur
dessine (disposition à 390 px, lisibilité, clavier, mouvement réduit) est vérifié par des tests e2e
(`web/e2e/mobile.spec.ts`, `web/e2e/live-a11y.spec.ts`, `web/e2e/live-long.spec.ts`) et par une relecture
à la main, pas par la référence.

```bash
python3 -m scripts.export_fixtures --check  # échoue si posterior.json est périmée, absente ou en trop
```

## Module 3 du simulateur : agents, comparaison et visites guidées

Où le trouver : section `#agents` (lien « Agents » de la navigation), juste après `#jouer-j2`, avec ses trois
sous-sections `#agents-why`, `#agents-gain` et `#agents-moyenne`. Les visites guidées sont un encart repliable
en tête de chacun des trois modules. Les ancres sont stables.

La question : face au même J1 caché et aux mêmes donnes que vous, que font des joueurs qui apprennent selon
une règle fixe, et où se situe votre partie par rapport à eux ?

- **Cinq agents, dans cet ordre fixe, jamais triés par gain ni par regret.** Chacun joue J2 à chaque main que
  vous terminez à l'étape 2 :
  1. *glouton plug-in* : remplace J1 par sa CPD moyenne a posteriori, comme si elle était certaine
     (« équivalence de certitude »), puis joue l'action de plus grande valeur ;
  2. *glouton bayésien (prédictif)* : pèse chaque carte possible de J1 sous tout son posterior (espérance
     prédictive), puis joue l'action de plus grand gain attendu ;
  3. *ε-glouton* : avec la probabilité ε = 0,1, fixe et affichée, joue une action au hasard ; sinon joue
     comme le glouton bayésien ;
  4. *Thompson* : tire une CPD complète de J1 dans son posterior, une seule fois par main, et joue comme si
     ce tirage était la vérité ;
  5. *valeur de l'information* : ajoute à la valeur prédictive de chaque action un bonus, ce que la main lui
     apprendrait compté sur les 10, 50 ou 200 mains (au choix, 50 par défaut) qu'il croit lui rester. L'horizon
     est toujours affiché à côté de l'agent.
- **Même départ, mêmes donnes, propres observations.** Chaque agent part du posterior de l'étape 1 à la
  position où vous l'avez gelé, avec votre prior, et joue exactement les mêmes donnes que vous (nombres
  aléatoires communs). Il a ensuite son propre posterior : ses actions décident de ce qu'il observe (une carte
  reste cachée s'il se couche). Les cinq agents n'ont jamais accès à la carte cachée de J1.
- **Règle d'information cachée.** Avant « Révéler J1 », `#agents` ne montre que les règles des agents, leurs
  réglages (ε, horizon) et la moyenne sur de nombreux J1, qui ne dépend pas de votre J1. Aucun choix, aucune
  valeur, aucun gain ni regret d'agent sur votre partie n'y figure : un agent qui suit montre la carte de J1 à
  l'abattage, ce que vous n'avez peut-être pas vu. Les agents calculent quand même main par main en arrière-plan.
  La section ne se dévoile qu'à la révélation, qui se fait depuis `#apprentissage`, `#jouer-j2` ou `#agents-gain`
  (un seul état). Le test `web/tests/agents-leak.test.ts` en fait la preuve sur le HTML rendu : remplacer la carte
  cachée de J1 dans une main que vous n'avez pas vue ne change pas un octet de `#agents`, moyenne comprise, alors
  que la même transformation est visible après la révélation.
- **Après la révélation.** Pour chaque agent, à la main choisie par le curseur : la donne, l'action jouée, les
  valeurs calculées selon sa règle (avec la marque de leur méthode) et une phrase qui dit pourquoi, puis son gain
  réalisé. Le gain et le regret cumulés des agents et de votre partie sont tracés et tabulés. Quand les deux
  gloutons jouent la même action (c'est le cas sur la plupart des mains), la page le dit ; elle signale le
  désaccord quand il arrive.
- **Le regret est pseudo-espéré.** À chaque main, c'est l'espérance de gain de la meilleure réponse au vrai
  J1 (sachant la carte de J2 et le coup de J1) moins l'espérance de gain de l'action jouée, sur les mêmes
  donnes, sans tirage de plus. Il n'est jamais négatif et le regret cumulé ne décroît jamais. La base de
  comparaison s'appelle « meilleure réponse au vrai J1 (oracle) » et n'apparaît qu'après la révélation.
- **La moyenne sur de nombreux J1** (`#agents-moyenne`) répond à « et sur un autre J1 ? ». Elle porte sur les
  cinq agents seulement : 30 J1 tirés de la loi de génération, chacun avec une étape 1 sous Nash de la même
  longueur que la vôtre, puis autant de mains d'étape 2 que vous en avez jouées, 200 au plus (au-delà, la page
  le dit et la moyenne porte sur les 200 premières). Le calcul utilise un Gibbs léger (4 chaînes de 300
  balayages), tourne en tâche de fond par lots, ne gèle pas la page et s'interrompt (les J1 terminés restent
  affichés). Durée mesurée sur un ordinateur de bureau, en Node : environ 95 s pour 30 J1 de 200 mains
  chacun ; elle dépend de la machine et n'a pas été mesurée dans un navigateur. Il ne démarre jamais seul. **Tous ses nombres sont « par
  tirages »**, jamais exacts : la moyenne et deux bandes, une claire pour la dispersion entre J1 (centiles 5 et
  95, interpolation linéaire de type 7) et une foncée pour l'incertitude sur la moyenne (intervalle de Student à
  95 %), « aucune donnée » quand un seul J1 est terminé. Votre courbe est une seule courbe parmi les bandes. La
  moyenne dit son réglage (J1, mains, prior, horizon) et signale qu'elle est périmée quand vous changez
  l'horizon ou jouez de nouvelles mains ; elle n'est ni effacée ni recalculée seule.
- **Visites guidées.** Un encart par module, de quatre à cinq étapes, avec Précédent et Suivant. Chaque étape
  met en évidence un élément réel de la page, sans fenêtre modale ni calque ; Échap replie la visite. Elle
  s'ouvre à la première venue, puis reste repliée (bouton « Revoir la visite »). Le navigateur ne retient qu'un
  booléen par module : une clé `localStorage` `kuhn.tour.{module}.v1` (`m1`, `m2`, `m3`) de valeur `"1"`, rien
  d'autre, rien n'est envoyé ; sans stockage, la visite s'ouvre à chaque venue. Une visite règle la page pour que
  l'étape soit visible puis rend la main (bouton « Rétablir mon réglage d’avant la visite »). Sur une partie en cours (étape 2 verrouillée),
  la visite du module 3 ne touche à rien : elle le dit et lit la page telle qu'elle est. Chaque visite pose une
  question à choix multiple avant de montrer le calcul ; la bonne réponse est calculée sur la page, jamais écrite
  d'avance.

Ce que la section ne promet pas : aucun agent n'est garanti meilleur sur une partie donnée, la valeur de
l'information ne gagne pas à coup sûr (elle explore davantage quand l'horizon s'allonge, sans battre nettement
les gloutons sur ce jeu), et le contraste entre plug-in et bayésien est rare (ils ne diffèrent que pour miser
après un check). Votre courbe et les bandes viennent de J1 différents : les comparer dit si votre partie
ressemble à la moyenne, pas quel agent est le plus fort.

Ce que la référence Python prouve : `kuhn_bayes/agents.py` calcule en fractions exactes les valeurs plug-in et
prédictive, la fonction F et le gradient de connaissance de la valeur de l'information, le regret et l'agrégat
(moyenne, écart type, centiles de type 7). La fixture `web/tests/fixtures/agents.json`, régénérée par
`python3 -m scripts.export_fixtures` et vérifiée par `--check`, est relue par `web/tests/golden.agents.test.ts` ;
le moteur est dans `web/src/core/agents/`. Ce qu'elle ne prouve pas : les tirages de Thompson, d'ε et de la moyenne
(générateurs différents de ceux de Python) ne sont pas comparés bit à bit, et ce que le navigateur dessine
(390 px, focus, durée de la moyenne) est vérifié par les e2e `web/e2e/agents.spec.ts`, `web/e2e/tour.spec.ts` et
`web/e2e/mobile.spec.ts` et par une relecture à la main.

## Lancer

```bash
python3 -m unittest -v                 # tests (modèle, estimateurs, décision, match, fixtures)
python3 -m scripts.exact_probabilities # probabilités exactes de chaque situation (fractions)
python3 -m scripts.compare_estimators  # naïf vs EM, trace de convergence
python3 -m scripts.gibbs_posterior     # moyennes et intervalles de crédibilité à 95 %
python3 -m scripts.export_fixtures     # fixtures du simulateur web (voir plus bas)
```

Chaque script accepte `--help` (nombre de donnes, graine, prior…).

## Résultats de référence

Probabilités exactes (α = 1/6) :

```
P(mise -> couche)          = 17/108
P(check -> mise -> couche) = 27/108
P(carte J1 cachée)         = 11/27 ≈ 0,407
```

Naïf vs EM, 10 000 donnes :

```
10000 donnes, carte J1 cachee : 4098
vrai   theta: V=0.167  D=0.000  R=0.500   phi: V=0.000  D=0.500  R=1.000
naif   theta: V=0.215  D=0.000  R=0.142   phi: V=pas de donnee  D=1.000  R=1.000
EM   1 theta: V=0.225  D=0.108  R=0.370   phi: V=0.000  D=0.459  R=0.681
EM   2 theta: V=0.188  D=0.055  R=0.442   phi: V=0.000  D=0.503  R=0.784
EM   3 theta: V=0.173  D=0.028  R=0.472   phi: V=0.000  D=0.506  R=0.839
EM   6 theta: V=0.166  D=0.004  R=0.495   phi: V=0.000  D=0.495  R=0.922
EM  21 theta: V=0.166  D=0.000  R=0.500   phi: V=0.000  D=0.487  R=0.991
EM : 198 iterations, converge : oui, log-vraisemblance finale : -3426.285
```

Gibbs, 2 000 donnes, prior Beta(1, 1) :

```
param      vrai  moyenne   IC 95%
theta_V   0.167    0.187   [0.154 ; 0.221]
theta_R   0.500    0.469   [0.429 ; 0.510]
phi_R     1.000    0.887   [0.718 ; 0.994]   ← situation rare : forte incertitude
```

L'intervalle à 95 % de φ_R exclut 1 alors que la vraie valeur vaut 1. Ce n'est pas un bug mais
un effet de bord : les tirages d'une loi Bêta sont dans l'intervalle ouvert ]0, 1[, donc un
intervalle de quantiles de ces tirages ne contient jamais 0 ni 1, même quand la vraie valeur
est à la frontière. (Pour la même raison, θ_D et φ_V, vrais à 0, s'affichent avec une moyenne
légèrement positive.)
