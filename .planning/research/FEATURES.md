# Feature Landscape

**Domain:** simulateur web interactif et bilingue (FR/EN) pour enseigner les réseaux bayésiens sur le Kuhn poker (explorable explanation + outil pédagogique de PGM + démo de bandit)
**Researched:** 2026-12-06
**Overall confidence:** MEDIUM. Les précédents (Seeing Theory, Distill, Nicky Case, AIspace, démos de bandits) viennent de sources web vérifiées, mais aucun n'a été utilisé en conditions réelles. Les choix par module sont ma synthèse, dérivée du réseau et des exigences de PROJECT.md. Les points marqués (dérivé) méritent une vérification en Python avant de figer les exigences.

Convention : complexité = Low (< 1 jour), Med (1 à 3 jours), High (> 3 jours ou risque technique). Les noms du domaine restent ceux du code Python (V, D, R ; mise, check, suit, couche) ; l'interface affiche J/Q/K et bet/check/call/fold en anglais.

## Ce que font les précédents (et ce qu'on en retient)

| Précédent | Ce qu'il fait | À retenir | À ne pas copier |
|-----------|---------------|-----------|-----------------|
| Seeing Theory (Brown, D3) | 6 chapitres, 3 visualisations chacun ; explication à gauche, graphique à droite ; curseurs sur prior et précision d'un test, simulation de patients, mise à jour pièce biaisée | Mise en page texte court + graphique ; paramètres en curseurs ; simulation « un tirage à la fois » puis en masse. Le site est désormais archivé : une démo se fige si on dépend de bibliothèques non maintenues | Pas de pas-à-pas algorithmique, pas de traces vérifiables |
| Distill, « Communicating with Interactive Articles » | Divulgation progressive (aperçu, puis détail à la demande), segments rejouables, prédire avant de révéler, tester sur mobile | Détail au clic (déjà dans PROJECT.md) ; prédiction avant révélation ; l'interactivité peut distraire, donc ne pas tout rendre interactif ; les technologies web vieillissent (prévoir un build figé, versionné) | Les articles à défilement (scrollytelling) : coûteux, preuves mitigées |
| Nicky Case (patterns d'explorables) | Puzzle It Out, Place Your Bets, Role Play, Sandbox ; presque toujours un bac à sable en fin de parcours ; avertit qu'un bac à sable nu écrase l'apprenant | Guidé d'abord, bac à sable ensuite ; « Place your bets » pour le posterior ; « Role play » pour le Module 3 (l'apprenant joue J2) | Le ton et la narration longue (hors périmètre : pas de contenu de cours) |
| AIspace, Belief and Decision Networks (UBC) | Éditeur de réseaux, mode « verbose query » : élimination de variables à la main, choix de l'ordre, liste des facteurs courants et éliminés, facteur ouvrable, bouton « Eliminate next ». Réseaux de décision, optimisation des nœuds de décision | Liste facteurs courants/éliminés + ouvrir un facteur : c'est exactement « tables au clic ». Le pas-à-pas d'élimination est la référence | L'éditeur de graphes arbitraires (hors périmètre) |
| Bandit Casino (Emergent Mind), pages de bandits à plusieurs bras | ε-glouton, UCB1, Thompson en course ; posterior de chaque agent dessiné en direct ; regret pseudo-cumulé en bas | Posterior en direct + courbe de regret cumulé, agents côte à côte | Les courbes d'une seule exécution : bruitées, trompeuses (voir Module 3) |
| TS-Insight (arXiv 2507.19898) | Outil d'analyse visuelle de Thompson sampling : évolution du posterior, historique des preuves, résultats d'échantillonnage. Les auteurs notent que les visualisations existantes ne montrent souvent que des métriques agrégées | Montrer l'échantillon tiré par Thompson et la décision qui en découle (voir Module 3) | Le niveau de détail destiné au débogage |
| Game Theory Explorer, applications GTO (Poker Academy) | Arbre de jeu en forme extensive ; calcul des équilibres ; grilles de stratégie par main | Tableau de stratégie 3 cartes x situations, avec fréquences mixtes colorées | Solveur CFR, entraîneur de mains aléatoires, classement |

Aucun simulateur trouvé ne combine inférence exacte visualisée, estimation avec données manquantes et apprentissage bayésien en ligne sur un jeu. La combinaison, et surtout l'exactitude vérifiable face à une référence Python, est le vrai différenciateur du projet.

## Fonctions transversales (les trois modules)

### Table Stakes

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Contrôles de lecture : lecture/pause, pas suivant, pas précédent, curseur de vitesse, remise à zéro | Standard de toute animation algorithmique (AIspace, démos de bandits). Les apprenants veulent revenir en arrière | Med | Le pas précédent est quasi gratuit si le moteur produit une **trace** (liste d'étapes immuables) et que le rendu l'indexe. Ne jamais animer en recalculant : rendre la trace |
| Graine visible et modifiable, bouton « nouvelle graine », PRNG déterministe et séparé en flux (donnes, tirage de J1, agents, MCMC) | Reproductibilité = confiance ; comparaisons équitables | Low-Med | Flux séparés : changer d'agent ne doit pas changer les donnes (voir « mêmes donnes » en Module 3). Le Python utilise `random.Random` (Mersenne Twister) ; ne pas viser l'égalité bit à bit, viser l'accord statistique et des fixtures exportées depuis Python |
| Nombres exacts en fractions avec bascule décimale | Exigence centrale « chaque nombre est juste » ; 11/27 est plus parlant que 0,407 | Med | Classe rationnelle sur BigInt (ou entiers sûrs). Les estimateurs stochastiques (EM, Gibbs) s'affichent en décimaux avec précision déclarée |
| Observation impossible gérée explicitement | Au Nash, θ_D = 0 : certains posteriors conditionnent sur un événement de probabilité nulle | Low | Message « observation impossible sous ce modèle » au lieu de NaN ou d'une division par zéro. Valider aussi α dans [0, 1/3] et les probabilités dans [0,1] (problèmes connus de la base Python) |
| Sélecteur FR/EN qui **conserve l'état** de la simulation | Exigence ; un changement de langue qui réinitialise est vécu comme un bug | Med | Identifiants internes stables (V/D/R, mise/check/suit/couche) ; libellés affichés traduits ; `lang` sur `<html>` ; format des nombres selon la langue ; notation mathématique (θ, φ) identique. Langue par défaut = `navigator.language`, surchargée par l'URL |
| État partageable par URL (hash ou paramètres de requête), versionné | GitHub Pages est statique : l'URL est le seul moyen de partager un scénario ; matière à posts LinkedIn | Med | Encoder module, graine, paramètres de CPD, prior, étape courante, langue ; `v=` pour la version du moteur. Pas de routage serveur : utiliser `#` ou `?` |
| Clavier complet, focus visible, étape annoncée dans une région `aria-live` | WCAG 2.1.1 ; une animation sans équivalent texte exclut les lecteurs d'écran | Med | Chaque étape de trace a une phrase de légende (traduite) qui sert à la fois de sous-titre et d'annonce |
| `prefers-reduced-motion` et contrôle pause/stop des animations | WCAG 2.2.2 (animation automatique > 5 s doit pouvoir être arrêtée) | Low | Si réduit : mode pas à pas par défaut, flux remplacé par transitions instantanées |
| Couleur jamais seule porteuse de sens ; palette adaptée au daltonisme ; contrastes suffisants | WCAG 1.4.1 ; probabilités souvent codées en teinte | Low-Med | Doubler par étiquettes chiffrées, motifs ou épaisseur ; tables en vrais `<table>` (équivalent texte du graphique) |
| Mise en page adaptative : tableaux au tap, pas de survol seul, cibles tactiles >= 44 px | Distill : tester sur téléphone ; le graphe a seulement 5 nœuds, il tient | Med | Cible : **utilisable** sur téléphone (pas-à-pas, lecture), **confortable** sur ordinateur/tablette (public chercheurs). Pas d'optimisation poussée |
| Parcours guidé court puis bac à sable, avec « passer la visite » | Nicky Case : guidé d'abord, bac à sable ensuite ; un public de chercheurs ne veut pas être pris par la main | Med | Une visite de 3 à 6 étapes par module, légendes minimales (pas de cours). Un lien direct avec état d'URL ouvre en bac à sable |
| Calculs lourds dans un Web Worker | Gibbs, répliques multiples, agents : ne pas figer l'interface | Med | Indicateur de progression et annulation |

### Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Panneau « Vérification » : valeurs du simulateur comparées aux valeurs de référence Python (fixtures) | Incarne la valeur centrale (exactitude) et rassure un public de chercheurs ; unique parmi les précédents | Low-Med | Fixtures générées par `kuhn_bayes/` et testées en CI JS. Afficher « 11/27 = référence » |
| Invites de prédiction (« Place your bets ») avant révélation | Auto-explication et mémorisation (Distill, Nicky Case) | Low-Med | Ex. avant le posterior : « J1 mise, vous avez la Dame : quelle probabilité que J1 ait le Roi ? ». Réponse par curseur, puis écart affiché |
| Replay d'une partie par URL (séquence d'actions encodée compacte) | Partager « ma partie » ; déterministe grâce aux flux seedés | Low | Dépend de l'URL versionnée. Une action par main tient en quelques dizaines d'octets |
| Export JSON/CSV de l'historique généré (graine, mains, résultats) | Permet de recouper avec Python ; utile aux enseignants | Low | Ne pas importer de vraies données (hors périmètre) |

### Anti-Features

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Comptes, sauvegarde de progression serveur, classement, multijoueur | Hors périmètre (site statique) ; coûte un backend | URL partageable ; au plus `localStorage` pour la langue |
| Gamification : points, badges, séries, sons, avatars, animations de jetons | « Ludique » doit venir de l'interaction et de la simulation, pas de l'habillage | Un habillage de cartes sobre ; le jeu est l'apprentissage |
| Texte de cours complet, quiz notés | Hors périmètre ; la formation viendra plus tard | Légendes courtes + prédictions non notées |
| Défilement narratif (scrollytelling) | Coûteux à construire et à tester sur mobile ; bénéfice non établi (Distill) | Mise en page deux colonnes (texte, graphique) + stepper |
| Plus de deux langues, outillage i18n lourd, traduction automatique | Deux langues se gèrent par dictionnaire plat | Dictionnaire FR/EN, clés stables |
| Rendu 3D/WebGL, moteur de particules générique | Complexité sans valeur pédagogique ; accessibilité dégradée | SVG/Canvas 2D ; flux rendu depuis la trace |
| Porter Mersenne Twister pour l'égalité bit à bit avec Python | Gros effort pour peu de gain | Fixtures exportées de Python + tests statistiques |

## Module 1 : inférence et espérance de gain

Rappel du réseau : C1 → C2, C1 → A1, (C2, A1) → A2, (C1, A1, A2) → A3. (dérivé) Après moralisation, A3 relie C1, A1, A2 et A2 relie C2, A1 ; C1–A2 est donc ajouté et {C1, C2, A1, A2} forme une clique complète. Le graphe moral se triangule alors sans arête supplémentaire en **deux cliques**, {C1, C2, A1, A2} et {C1, A1, A2, A3}, séparées par {C1, A1, A2}. Sans A3 (non observé, nœud « barren »), ce sont {C1, C2, A1} et {C2, A1, A2}. Dans les deux cas l'arbre de cliques n'a qu'**une** arête : le passage de messages est correct mais bref (un message dans chaque sens). Voir Pitfall et recommandation ci-dessous.

### Table Stakes

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Graphe du réseau à 5 nœuds, évidence posable par clic (carte de J2, action de J1, etc.), nœud requête surligné | Base de tout outil de PGM (AIspace) | Med | Évidence limitée à des combinaisons cohérentes ; sinon message d'observation impossible |
| Scénarios prédéfinis (« Dame, J1 mise », « Valet, J1 check », etc.) | Démarrage en un clic ; visite guidée | Low | Servent aussi de cas de test d'acceptation (fractions de référence) |
| Posterior sur la carte de J1 et espérance de gain de chaque coup de J2, en fractions, avec la décomposition arithmétique | C'est le résultat que l'apprenant vient chercher | Med | Montrer la somme Σ P(C1 \| e) x gain ; mettre en évidence l'argmax. Arbre des gains (ante de 1, mise +1, abattage 2 ou 4) |
| Point de vue de J2 **et** point de vue extérieur, commutables | Exigence | Med | Le point de vue extérieur exige la stratégie de J2 (CPD de A2) : prévoir un réglage (Nash par défaut, « suit toujours », etc.) |
| Tableau conjoint C1 x C2 (6 cases valides sur 9, diagonale impossible) qui se vide à mesure que l'évidence arrive | Très naturel au Kuhn ; rend la probabilité de gain de J2 lisible comme somme de cases | Med | Même objet pour posterior et P(J2 gagne) |
| Élimination de variables pas à pas : ordre d'élimination, facteurs courants et éliminés, produit puis somme, facteur résultant avec son domaine | AIspace en fait le standard | High | Chaque étape = une opération algébrique réelle de la trace. Éliminer la feuille A3 non observée donne un facteur de 1 partout : bon moment pédagogique |
| Flux de probabilités animé sur le graphe (largeur proportionnelle à la masse) | Exigence : « flux animé » ; c'est la signature visuelle | High | Rendu de la trace, jamais de valeur approximative. Se dégrade en vue statique en mouvement réduit |
| Facteurs et tables consultables au clic (nœud, arête, facteur, clique) | Exigence ; divulgation progressive | Med | Table avec lignes cohérentes avec l'évidence surlignées, fractions exactes |
| Arbre de cliques : tableau des cliques et séparateurs, messages dans les deux sens, croyances de clique calibrées | Exigence | High | Voir recommandation : afficher aussi la construction (moraliser, trianguler, cliques) |
| Preuve que les deux méthodes concordent | Exigence | Low | Égalité **exacte** en rationnels (pas « à epsilon près ») : afficher « identique » |

### Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Construction de l'arbre de cliques visible : graphe moral (arêtes de mariage en couleur), triangulation, cliques maximales | Compense la brièveté du passage de messages (2 cliques) ; c'est le contenu K&F ch. 10 | Med | Dérivé de la trace de construction. À valider contre un calcul Python |
| Vue en fréquences naturelles (« sur 1 000 donnes, N misent, parmi elles M ont le Roi ») | Relie à Seeing Theory (test médical) et réduit la barrière du posterior | Med | Fractions exactes, dénominateur 216 ou ses multiples en unités visuelles |
| Choix de l'ordre d'élimination avec taille du plus grand facteur et nombre d'opérations ; comparaison avec l'énumération de la loi jointe | Montre pourquoi l'élimination ne coûte pas la jointe (AIspace propose l'ordre) | Med | Réseau minuscule : l'écart est modeste ; à présenter honnêtement comme illustratif |
| Posterior et EV recalculés en direct quand on déplace un curseur de CPD de J1 (θ_V, θ_D, θ_R, φ) | Compréhension par sensibilité ; prépare la lecture des Modules 2 et 3 | Low-Med | Stratégie de Nash comme point de départ ; α dans [0, 1/3] |
| Hypothèse « et si J2 avait une autre carte ? » : balayage des trois cartes côte à côte | Montre comment le posterior varie avec C2 | Low | Petit multiple de trois graphiques |

### Anti-Features

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Éditeur de réseaux arbitraires, import BIF/XMLBIF | Moteur général (triangulation quelconque, parseurs) ; hors périmètre | Réseau Kuhn fixe, CPD réglables |
| Plusieurs algorithmes d'inférence (loopy BP, Hugin vs Shafer-Shenoy, likelihood weighting, MPE/MAP) | Dilue le message ; PROJECT.md exclut BP de Pearl/boucles | Élimination + arbre de cliques exact seulement |
| Requête sur n'importe quel nœud avec n'importe quelle évidence en sandbox libre | Multiplie les cas dégénérés et les tests | Deux requêtes (posterior de C1 / EV ; P(J2 gagne)) ; évidence contrainte |
| Questionnaire de d-séparation ou de structure causale | Appartient à la future formation | Hors périmètre |
| Chiffres approximatifs dans l'animation « pour la fluidité » | Viole la valeur centrale | Animer la trace exacte ; ralentir plutôt qu'approcher |

## Module 2 : préparation hors ligne (non bayésienne)

### Table Stakes

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Profils de J1 prédéfinis (Nash, bluffeur, passif, perturbation aléatoire) et CPD éditable, graine, N parties | Au Nash, la meilleure réponse n'apporte rien de plus que Nash : il faut des J1 **exploitables** pour que la préparation serve | Low-Med | J1 caché pendant l'estimation, révélé à la fin |
| Historique de parties affiché (liste/tableau) avec cartes cachées marquées « ? » quand quelqu'un se couche | On doit voir ce que J2 observe | Low-Med | Basculer avec/sans données manquantes |
| Estimations naïf vs EM vs vérité pour les 6 paramètres (θ_V, θ_D, θ_R, φ_V, φ_D, φ_R) | Exigence ; biais du naïf visible | Med | Barres/points avec vérité marquée. **Dénominateur nul** : afficher « n/a » et le nombre d'observations (φ_c n'est observé que dans check puis mise) |
| Effectif par paramètre (n observé, n manquant) | Explique l'incertitude et le biais | Low | Même table que les estimations |
| EM : itérations pas à pas, courbe de log-vraisemblance (croissante), trajectoire des paramètres, critère d'arrêt explicite | L'EM sans critère est un problème connu du code Python ; la log-vraisemblance monotone est un invariant à tester | Med | Afficher tolérance et nombre d'itérations ; option MAP avec prior Beta |
| Meilleure réponse de J2 à la CPD estimée : tableau de stratégie (cartes x situation) avec EV de chaque action | Étape 2 de l'exigence ; réutilise le moteur du Module 1 | Med | Comparer au tableau de la meilleure réponse à la vraie CPD (différences surlignées) |
| Match de M mains avec courbe du gain cumulé moyen, et lignes de référence **exactes** : Nash, oracle | Exigence ; référence exacte = pas de bruit sur la cible | Med | Valeur du jeu pour J2 au Nash : +1/18 par main (dérivé, à confirmer par le code). Les lignes exactes ne dépendent pas de la graine |
| Intervalle de confiance du gain du match | Le gain d'un match court est dominé par le hasard des donnes ; sans IC, un mauvais réglage paraît bon | Med | Erreur standard du gain moyen |

### Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| **Répétition d'expériences** : relancer 100 à 500 fois l'estimation et afficher la distribution (histogramme) des estimations naïf vs EM | Seul moyen de montrer qu'un **biais** ne disparaît pas quand N grandit alors que la variance, si. Une exécution unique ne le montre pas | Med-High | Worker ; courbe « erreur moyenne vs N » en complément. C'est le cœur pédagogique du Module 2 |
| Mêmes donnes pour Nash, meilleure réponse estimée et oracle (comparaison appariée) ; afficher la différence appariée | Réduit fortement la variance ; honnêteté sur la significativité | Low-Med | Nécessite des flux PRNG séparés (voir transversal) |
| Étape E de l'EM visualisée : une main cachée devient deux complétions pondérées (probabilités calculées par le réseau du Module 1) | Relie inférence (M1), données manquantes et estimation ; K&F ch. 19 | Med | Montre que l'EM **utilise** l'inférence exacte. Fort différenciateur de cohérence |
| Montrer le cas où la meilleure réponse estimée fait **moins bien que Nash** (échantillon petit ou biais naïf) | Leçon honnête : estimer mal coûte | Low | Se déduit des lignes de référence ; ajouter une phrase de légende |
| Éditeur de stratégie de J2 (le tableau devient modifiable) avec EV exacte immédiate, comparé à la meilleure réponse | « Puzzle it out » à faible coût, réutilise le moteur d'EV | Med | Utile aussi pour le point de vue extérieur du Module 1 |
| Balayage de la quantité de données manquantes (probabilité de masquer) ou de N avec courbe du gain espéré exact | Relie quantité de données à valeur de la décision | Med | Réponse exacte pour la stratégie, estimée par répétitions |

### Anti-Features

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Gibbs et inférence bayésienne dans le Module 2 | Le module est volontairement non bayésien ; le Module 3 s'en charge | Naïf et EM (ML ou MAP) seulement |
| Données réelles, import de fichiers de mains | Hors périmètre | Données simulées ; export JSON pour recoupement |
| Solveur CFR ou calcul d'équilibre dans le navigateur | Nash du Kuhn est une famille à forme close (α) | Valeurs de Nash tabulées, α dans [0, 1/3] |
| Estimateurs supplémentaires (maximum a posteriori par grille, variationnel, EM accéléré) | Dilue la comparaison naïf/EM | Deux estimateurs, un message |
| Mécanismes de manquants non MAR (MNAR) | Hors périmètre de l'EM présenté ; complexité théorique | Mentionner MAR en légende (le masquage dépend de l'action observée) |
| Adversaire qui réagit au match | Hors périmètre (stationnaire) | J1 fixe, annoncé |

## Module 3 : apprentissage bayésien en ligne

### Table Stakes

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| J1 tiré du prior et caché ; bouton « révéler J1 » ; prior affiché | Exigence ; la vérité sert au regret | Med | Prior = Bêta indépendantes par paramètre (6). Réglages : uniforme, centré Nash, mal spécifié (confiant et faux) |
| Posterior des 6 paramètres, avec prior en filigrane, moyenne et intervalle de crédibilité, mis à jour après chaque main | Exigence ; cœur visuel du module (démos de bandits, Seeing Theory) | Med-High | Petits multiples. Après révélation : vraie valeur marquée. Avec cartes cachées, le posterior n'est plus conjugué : échantillonnage de Gibbs à chaque main (voir Pitfall latence et erreur Monte Carlo) |
| Boucle de jeu de l'apprenant en J2 : voir sa carte et l'action de J1, choisir, voir le résultat, voir le posterior bouger | Exigence ; rôle de « role play » | Med | Pas d'annulation après avoir vu l'information. Raccourcis clavier ; avance rapide « jouer N mains avec la stratégie courante » |
| Les quatre agents (glouton, ε-glouton, Thompson, valeur de l'information), chacun avec une ligne d'explication et ses paramètres (ε) | Exigence | High (VOI) / Med | Glouton = meilleure réponse à la moyenne a posteriori ; Thompson = meilleure réponse à un tirage du posterior |
| Gain cumulé et **regret** de l'apprenant et des agents sur les **mêmes donnes et le même J1** | Comparaison équitable ; un J1 différent par agent rendrait la courbe illisible | Med | Flux PRNG séparés : donnes et J1 fixés par la graine |
| Regret **pseudo** (espérance exacte de la vraie CPD, action de l'oracle moins action jouée), en plus du gain réalisé | Beaucoup moins bruité que le regret réalisé ; on connaît la vraie CPD | Med | Réutilise l'EV exacte du Module 1 avec la vraie CPD |
| Moyenne sur plusieurs J1 tirés du prior (K répliques) avec bande d'incertitude pour les agents | Une seule exécution est trompeuse : l'ordre des agents dépend de J1 | Med-High | Worker ; l'apprenant humain n'a qu'une exécution, comparée aux moyennes des agents et à sa propre exécution avec les agents à J1 identique |
| Valeur de l'information expliquée par action (quel apprentissage attend-on : abattage révèle la carte de J1, observation de φ) | Le dilemme exploration/exploitation doit se voir | Med-High | Montrer, pour chaque action, le gain immédiat attendu et le gain attendu en information |

### Differentiators

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| EV de chaque action avec **intervalle de crédibilité** (EV fonction de θ, calculée sur les tirages du posterior) | Relie directement Module 1 (EV exacte) et Module 3 (décision sous incertitude) ; un point-estimate masque le dilemme | Med | Coût modéré : EV exacte × nombre de tirages. Fort différenciateur |
| Panneau « décision de l'agent » : tirage de Thompson, meilleure réponse à ce tirage, action choisie, pourquoi (ε déclenché ou non, VOI) | TS-Insight note que les outils existants montrent des agrégats ; ici on explique chaque coup | Med | Journal par main, rejouable avec le stepper transversal |
| Visualisation de la mise à jour par main : quels paramètres ont été touchés, mises à jour fractionnaires quand la carte est cachée | Rend visible l'effet des données manquantes ; cohérent avec l'étape E du Module 2 | Med-High | Dépend de l'inférence du Module 1 |
| « Passer la main à l'agent X à partir d'ici » | Compare l'agent et l'humain à partir du même état de connaissance | Low-Med | Facile si l'agent est une fonction pure de (posterior, observations) |
| Lecture de l'apprentissage en termes de poker (« fréquence de bluff de J1 avec le Valet ») plutôt qu'en θ_V seulement | Public cible = chercheurs, mais aussi curieux ; relie symboles et jeu | Low | Doublé : nom du paramètre et symbole |
| Graine partagée → rejouer la même partie, comparer à un ami | Matière à post LinkedIn | Low | Dépend de l'URL versionnée |
| Prior mal spécifié vs correct : la même main, deux priors, côte à côte | Montre le rôle du prior et la convergence | Med | Réutilise le moteur sans nouveau code d'inférence |

### Anti-Features

| Anti-Feature | Why Avoid | What to Do Instead |
|--------------|-----------|-------------------|
| Adversaire non stationnaire, J1 qui apprend J2 | Choix explicite hors périmètre | J1 stationnaire, répété dans la légende |
| Agents supplémentaires (UCB, Bayes-UCB, Gittins, MCTS, apprentissage par renforcement profond) | Tentant, mais dilue le spectre exploration/exploitation à quatre points | Quatre agents ; les autres en annexe future |
| Priors hiérarchiques ou corrélés entre paramètres | Casse la conjugaison et la lisibilité | Bêtas indépendantes |
| Diagnostics MCMC complets (R-hat, traces, autocorrélation) | Bruit pour l'apprenant ; coût d'interface | Afficher une erreur Monte Carlo ou un nombre d'échantillons ; garder les diagnostics en test |
| Inférence variationnelle, filtres particulaires, grilles | Une seule méthode de posterior (Gibbs) pour rester aligné sur la référence | Gibbs, avec conjugaison exacte quand toutes les cartes sont révélées |
| Persistance de l'historique de l'apprenant, classement, multijoueur | Pas de backend | Rejeu par URL |
| Pilotage d'un adversaire humain en direct | Hors périmètre | J1 simulé |

## Feature Dependencies

```
Moteur rationnel exact + modèle Kuhn (JS) ------> tout le reste
Trace d'étapes immuable + PRNG à flux séparés -> contrôles de lecture, pas précédent, replay, comparaisons appariées
URL d'état versionnée --------------------------> replay, partage, visite guidée sans état perdu au changement de langue
Élimination de variables (trace) ----------------> flux animé ; tables au clic
Arbre de cliques (construction + messages) ------> « méthodes concordent »
Inférence exacte du réseau (M1) ----------------> EV des actions (M1)
EV des actions (M1) -----------------------------> meilleure réponse (M2) ; éditeur de stratégie (M2)
                                                    regret pseudo (M3) ; EV avec IC (M3) ; décisions des agents (M3)
Inférence exacte (M1) ---------------------------> étape E de l'EM (M2) ; mises à jour fractionnaires (M3)
Estimation naïf/EM (M2) -------------------------> répétitions d'expériences (M2)
Gibbs avec manquants + Web Worker ---------------> posterior live (M3) ; Thompson (M3) ; répliques d'agents (M3)
Posterior live (M3) ----------------------------> agents glouton, ε-glouton, Thompson, VOI ; EV avec IC
Agents (M3) + regret pseudo --------------------> comparaison cumulée ; passage de main à un agent
```

Dépendances à surveiller : le Module 2 (meilleure réponse) et le Module 3 (regret, agents) **réutilisent** le moteur d'EV du Module 1 ; le construire d'abord comme bibliothèque indépendante de l'interface. Le Module 3 est le plus lourd en calcul (Gibbs à chaque main, répliques).

## MVP Recommendation

PROJECT.md fixe v1 = les trois modules jouables de bout en bout. Dans cette contrainte, prioriser dans chaque module le tronc exact, et reporter le reste :

Prioritize:
1. Socle transversal : moteur rationnel, trace d'étapes, PRNG à flux séparés, FR/EN qui conserve l'état, URL versionnée, clavier + `aria-live` + mouvement réduit, panneau « Vérification » contre les fixtures Python.
2. Module 1 : posterior et EV exacts, élimination de variables pas à pas avec tables au clic, tableau conjoint C1 x C2, arbre de cliques avec construction visible et messages, preuve d'égalité exacte. Le flux animé « complet » vient **après** que le pas à pas statique soit juste.
3. Module 2 : historique avec manquants, naïf vs EM vs vérité, meilleure réponse, match avec lignes exactes Nash/oracle et IC. Un différenciateur : la **répétition d'expériences** (biais vs variance).
4. Module 3 : posterior live à 6 paramètres, l'apprenant en J2, les quatre agents sur mêmes donnes et même J1, regret pseudo, moyenne sur K J1. Un différenciateur : l'**EV avec intervalle de crédibilité**.

Defer:
- Vue en fréquences naturelles, ordre d'élimination au choix, éditeur de stratégie, prior mal spécifié côte à côte, « passer la main à l'agent » : utiles, mais non bloquants ; à ordonner après la première version de bout en bout.
- Replay par URL et export JSON : peu coûteux, à insérer quand l'état d'URL est stable.
- Optimisations mobiles poussées : seulement « utilisable » en v1.

## Risques et flags pour la roadmap

- **Flag Module 1 :** l'arbre de cliques du réseau a deux cliques (dérivé). Si ce n'est pas vérifié, le passage de messages sera décevant. Faire calculer la construction par la bibliothèque Python avant de concevoir l'animation ; compenser par la construction visible (moralisation, triangulation).
- **Flag Module 3 :** le posterior en ligne avec cartes cachées exige un échantillonnage à chaque main ; budgéter la latence (Worker) et afficher l'erreur Monte Carlo. Recherche de phase conseillée (choix Gibbs vs exacte par énumération des complétions, nombre de tirages).
- **Flag méthode :** comparer agents et humain par exécution unique est trompeur ; prévoir la moyenne sur K J1 et le regret pseudo dès la conception de la trace.
- **Flag exactitude :** les problèmes connus de la base Python (crash Gibbs si burn-in >= itérations, prior nul, α hors [0, 1/3], EM sans critère) doivent être corrigés ou contournés côté JS et testés contre des fixtures.

## Sources

- Seeing Theory, Brown University (archivé) : https://seeing-theory.brown.edu/ ; chapitre Bayesian Inference : https://seeing-theory.brown.edu/bayesian-inference/index.html ; présentation Brown CS : https://blog.cs.brown.edu/2018/01/22/seeing-theory-teaching-statistics-through-interactive-web-based-visualizations/ (MEDIUM, recoupé)
- Distill, « Communicating with Interactive Articles » : https://distill.pub/2020/communicating-with-interactive-articles/ (HIGH pour les recommandations citées, lu en entier)
- Nicky Case, patterns d'explorables : https://blog.ncase.me/explorable-explanations-4-more-design-patterns/ ; https://blog.ncase.me/explorable-explanations/ (HIGH pour les patterns, MEDIUM pour le reste)
- AIspace, Belief and Decision Networks (UBC) : https://cs.ubc.ca/labs/lci/AIspace/bayes/help/general.shtml ; https://www.cs.ubc.ca/labs/lci/AIspace/bayes/help/tutorial4.shtml (MEDIUM : documentation d'aide ; vérifier avant de citer comme outil encore exécutable)
- Démos de bandits : Bandit Casino https://www.emergentmind.com/visualizations/thompson-casino ; page de bandits https://andreaisabelmontana.github.io/reinforce-interactive/bandits.html ; tutoriel Thompson https://justmj.github.io/tutorials/Thompson-Sampling/thompson_sampling.html (LOW-MEDIUM : pages non ouvertes, résumés de recherche)
- TS-Insight, arXiv 2507.19898 : https://arxiv.org/pdf/2507.19898 (MEDIUM, résumé de recherche)
- Kuhn poker et outils de jeu : https://en.wikipedia.org/wiki/Kuhn_poker ; Game Theory Explorer (cité par les résultats de recherche) ; Poker Academy (App Store) comme exemple d'entraîneur GTO généraliste (LOW-MEDIUM)
- WCAG 2.1/2.2 (1.4.1, 2.1.1, 2.2.2, cibles tactiles) : connaissance du standard, non rechargé pendant cette recherche (MEDIUM)
- PROJECT.md du projet (réseau, exigences, hors périmètre) : HIGH
