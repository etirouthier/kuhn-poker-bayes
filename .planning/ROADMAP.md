# Roadmap: Kuhn poker bayésien, simulateur interactif

## Overview

Le parcours part d'une référence Python corrigée et d'un premier calculateur exact en ligne, puis ajoute un module par phase. Chaque phase livre moteur et interface ensemble, et le résultat est utilisable dès la fin de la phase. La phase 1 met en ligne, sur GitHub Pages et en deux langues, le point de vue de J2 : posterior sur la carte de J1 et espérance de gain de chaque coup. Ces nombres viennent d'un moteur TypeScript validé contre les fixtures de la référence Python. La phase 2 montre comment ce calcul se fait (élimination de variables, arbre de cliques). La phase 3 relie l'estimation hors ligne à la décision et au gain. Les phases 4 et 5 couvrent l'apprentissage bayésien en ligne : d'abord le posterior et la partie humaine, puis les agents, le regret et les visites guidées. À la fin de la phase 5, les trois modules sont jouables de bout en bout.

**Ordre.** La référence est corrigée avant de figer les fixtures, sinon on fige ses bugs. Le moteur d'espérance de gain (phase 1) précède les modules 2 et 3, qui le réutilisent (meilleure réponse, regret, agents). Le posterior (phase 4) précède les agents (phase 5). Aucune animation ne précède une trace testée.

**Contraintes transversales.** Une exigence transversale est rattachée à la phase qui la livre en premier ; les phases suivantes la respectent sur chaque nouvel écran. Dès la phase 1 : bilinguisme sans perte d'état (WEB-02), concordance avec les fixtures Python en CI (WEB-03), fractions exactes et observations impossibles signalées (WEB-07). Dès la phase 2 : contrôles de lecture des calculs animés (WEB-06) ; clavier, mouvement réduit et couleur jamais seule (WEB-08). Dès la phase 3 : graine visible et rejouable (WEB-05).

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [ ] **Phase 1: Socle vérifié et calculateur de J2** - Référence Python corrigée, moteur TS validé par fixtures, première page bilingue en ligne : posterior et espérances de gain de J2
- [ ] **Phase 2: Module 1, inférence visualisée** - Élimination de variables et arbre de cliques animés, concordance des méthodes, point de vue extérieur
- [ ] **Phase 3: Module 2, estimation et match** - Naïf contre EM sur un historique à cartes cachées, meilleure réponse, match contre Nash et l'oracle
- [ ] **Phase 4: Module 3, posterior en ligne et partie humaine** - J1 caché, prior au choix, posterior à 6 paramètres en direct, l'apprenant joue J2
- [ ] **Phase 5: Agents, comparaison et visites guidées** - Cinq agents, explication de leurs choix, gain et regret comparés, visite guidée de chaque module

## Phase Details

### Phase 1: Socle vérifié et calculateur de J2
**Goal**: As a learner, I want to get J2's exact posterior and expected gains in my browser, so that I can trust every number I see.
**Mode:** mvp
**Objectif**: L'apprenant ouvre un lien GitHub Pages, en français ou en anglais, et obtient du point de vue de J2 le posterior exact sur la carte de J1 et l'espérance de gain de chaque coup, calculés par un moteur web validé contre la référence Python corrigée.
**Depends on**: Nothing (first phase)
**Requirements**: REF-01, REF-02, REF-03, REF-05, WEB-01, WEB-02, WEB-03, WEB-04, WEB-07, INF-01, INF-02
**Success Criteria** (what must be TRUE):
  1. L'apprenant ouvre le simulateur par un lien GitHub Pages, sur ordinateur ou téléphone et sans installation, et passe du français à l'anglais à tout moment sans perdre sa carte, la CPD de J1 ni l'action observée.
  2. Avec la carte de J2, une CPD de J1 (Nash, profils, curseurs) et l'action observée de J1, l'apprenant lit le posterior exact sur la carte de J1 et l'espérance de gain de chaque action de J2, en fractions avec bascule décimale ; une égalité s'affiche « indifférent », et une observation impossible (ex. une mise alors qu'aucune carte possible de J1 ne mise) est signalée explicitement, jamais par un NaN.
  3. Les nombres de la page dérivent d'une seule définition du jeu (réseau construit à partir des CPD) et concordent en CI avec les fixtures Python : 11/27 pour la probabilité que la carte de J1 reste cachée à l'équilibre (α = 1/6), valeur −1/18 pour J1 à l'équilibre quel que soit α, somme nulle sur chaque feuille.
  4. La référence Python refuse α hors de [0, 1/3], un burn-in ≥ itérations et un prior non positif, répond « pas de donnée » au lieu de NaN, et son EM trace la log-vraisemblance observée à chaque itération et s'arrête selon une tolérance.
  5. Le script d'export écrit les fixtures JSON versionnées (probabilités exactes, étape E, naïf, EM, EV, meilleure réponse) ; une fixture périmée fait échouer la CI, et le déploiement sur Pages n'a lieu qu'après des tests verts. Le posterior exact rejoindra ce script en phase 4.
**Plans**: 18/18 plans executed

Plans:
**Wave 1**
- [x] 01-01-PLAN.md — Manifeste npm épinglé et lockfile résolu sans installation, conventions « stdlib » limitées à la référence Python, porte humaine de légitimité des paquets (vague 1)
- [x] 01-03-PLAN.md — Estimation Python corrigée (None, ValueError, EM avec log-vraisemblance et tolérance) et packaging (vague 1)
- [x] 01-13-PLAN.md — Configuration Vite/TS/Svelte écrite à la main, page hôte et jetons du contrat UI (vague 1)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 01-02-PLAN.md — Traceur : référence Python → fixture → moteur TS exact → page sous /kuhn-poker-bayes/ (vague 2)
- [x] 01-15-PLAN.md — Documentation des conventions au niveau de D-15 et D-17 (vague 2)

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 01-04-PLAN.md — Arbre de jeu unique, gains nets, décision de J2, profils de J1, validation d'α dans la référence Python (vague 3)
- [x] 01-14-PLAN.md — Test de pureté du cœur, smoke e2e sous le sous-chemin, CI reference ∥ web → deploy (vague 3)
- [x] 01-17-PLAN.md — Décimales exactes : `toDecimal`, formatage localisé et drapeau ≈ (vague 3)

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 01-05-PLAN.md — Bilinguisme FR/EN sans perte d'état, composant Frac, bandeau et structure du contrat UI (vague 4)
- [x] 01-16-PLAN.md — Fixtures payoffs, outcomes et calculator, puis `bayesTable` TS égale aux 66 situations Python (vague 4)

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 01-06-PLAN.md — Calculateur I : table de poker et table de Bayes, observation impossible (vague 5)
- [x] 01-09-PLAN.md — Fixtures d'estimation, E-step TS flottant, contrat commun des fixtures, README (vague 5)
- [x] 01-18-PLAN.md — Profils et curseurs exacts dans le store de scénario, égalité avec la référence Python (vague 5)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 01-07-PLAN.md — Calculateur II : gains, espérance par carte, meilleure action ou « indifférent » (vague 6)

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 01-08-PLAN.md — Profils de J1 et curseurs exacts au pas de 1/12 à l'écran (vague 7)

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 01-10-PLAN.md — Règles, arbre de jeu avec gains, réseau bayésien, navigation et ordre de lecture (vague 8)

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 01-11-PLAN.md — Main jouable en J2, tirage ancestral validé à 4σ, usage à 390 px (vague 9)

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 01-12-PLAN.md — Page hôte finie (favicon, noscript bilingue) et publication sur GitHub Pages après l'action humaine D-21 (vague 10)

**UI hint**: yes
**Research flag**: Patrons standards, pas de recherche. À l'installation : vérifier la `base` de Vite sous le sous-chemin Pages (smoke test sur le build), `.nojekyll`, routage par hash, versions épinglées (TypeScript ~6.0). Trancher le chemin des fixtures (`web/tests/fixtures/` ou `web/test/fixtures/`). Confirmer par la référence corrigée la valeur attendue au Nash pour le Module 2.

### Phase 2: Module 1, inférence visualisée
**Goal**: As a learner, I want to watch variable elimination and clique-tree message passing reach the same result, so that I see how exact inference works.
**Mode:** mvp
**Objectif**: L'apprenant voit comment le posterior et les espérances de la phase 1 se calculent : élimination de variables animée comme un flux de probabilités, messages sur l'arbre de cliques, preuve que les méthodes concordent ; il dispose aussi du point de vue extérieur.
**Depends on**: Phase 1
**Requirements**: INF-03, INF-04, INF-05, INF-06, INF-07, INF-08, INF-09, WEB-06, WEB-08
**Success Criteria** (what must be TRUE):
  1. L'apprenant regarde l'élimination de variables s'animer comme un flux de probabilités sur le graphe et la pilote (lecture/pause, pas suivant et précédent, vitesse, remise à zéro) ; il ouvre chaque facteur au clic, et voit la taille des facteurs intermédiaires changer quand il choisit un autre ordre d'élimination.
  2. L'apprenant suit le passage de messages sur l'arbre de cliques ({C1, C2, A1, A2} et {C1, A1, A2, A3}, séparateur {C1, A1, A2}), avec des messages étiquetés « non normalisés », et la page montre que l'élimination, l'arbre de cliques et l'énumération donnent exactement la même fraction.
  3. Point de vue extérieur : à partir des coups observés de J1 et J2, l'apprenant lit la probabilité que J2 gagne, calculée avec la CPD de J2.
  4. Le tableau de la loi jointe C1 × C2 et la vue « sur 1 000 donnes » se mettent à jour avec l'évidence et montrent les mêmes probabilités que le posterior.
  5. Tout le module se parcourt au clavier, les animations respectent la préférence « mouvement réduit », et aucune information ne passe par la couleur seule.
**Plans**: 18/18 plans executed

Plans:
**Wave 1**
- [x] 02-01-PLAN.md — Traceur moteur : evidence_masses Python → elimination.json → trace d'élimination TS, cas limites (vague 1)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 02-02-PLAN.md — Traceur écran : frameAt, renderMsg, section #inference pas à pas, rendu SSR et e2e (vague 2)
- [x] 02-03-PLAN.md — Mini-facteur Python indépendant et comparaison case par case de chaque table de la trace (vague 2)

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 02-04-PLAN.md — Lecteur complet : lecture, pause, vitesse, curseur, remise à zéro automatique (vague 3)
- [x] 02-05-PLAN.md — Moteur de l'arbre de cliques (Shafer-Shenoy), référence Python et ShelfTrace (vague 3)

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 02-06-PLAN.md — Mouvement réduit, contrastes et gardes statiques du module (vague 4)
- [x] 02-07-PLAN.md — Moteur et référence de la loi jointe et des fréquences naturelles (vague 4)

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 02-08-PLAN.md — NetworkGraph extrait de la phase 1, états des nœuds sur la figure animée (vague 5)
- [x] 02-09-PLAN.md — Moteur et référence du point de vue extérieur, préréglages des curseurs de J2 (vague 5)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 02-10-PLAN.md — Flux de probabilités orientés le long des arcs (vague 6)

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 02-11-PLAN.md — Étagère des facteurs vivants et notation des indices (vague 7)

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 02-12-PLAN.md — Bulle de facteur consultable au clic, table et type de chaque facteur (vague 8)

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 02-13-PLAN.md — Choix de l'ordre d'élimination et tailles des facteurs, comparaison calculée (vague 9)

**Wave 10** *(blocked on Wave 9 completion)*
- [x] 02-14-PLAN.md — Sous-section #inf-cliques animée, messages non normalisés (vague 10)

**Wave 11** *(blocked on Wave 10 completion)*
- [x] 02-15-PLAN.md — Concordance de l'élimination, de l'arbre de cliques et de l'énumération (vague 11)

**Wave 12** *(blocked on Wave 11 completion)*
- [x] 02-16-PLAN.md — Loi jointe C1 × C2 à trois niveaux et fréquences naturelles sur 1 000 donnes (vague 12)

**Wave 13** *(blocked on Wave 12 completion)*
- [x] 02-17-PLAN.md — Stratégie de J2 dans le store et sous-section #inf-exterieur (vague 13)

**Wave 14** *(blocked on Wave 13 completion)*
- [x] 02-18-PLAN.md — Clôture : e2e du point de vue extérieur, clavier, mouvement réduit, 390 px, README (vague 14)
**UI hint**: yes
**Research flag**: Conception UI, pas d'algorithme. Animer un flux de probabilités sur deux cliques ; rendre des messages non normalisés sans les faire passer pour des probabilités ; animation fonction pure de la trace, sans nombre littéral dans la couche d'animation. `/gsd-ui-phase` recommandé.

### Phase 3: Module 2, estimation et match
**Goal**: As a learner, I want to estimate J1's strategy from a hand history and play a match with the prepared response, so that I see what good estimation earns.
**Mode:** mvp
**Objectif**: L'apprenant estime la CPD d'un J1 exploitable à partir d'un historique simulé (naïf contre EM, cartes cachées comprises), calcule la meilleure réponse de J2 et la joue en match, comparée à Nash et à l'oracle.
**Depends on**: Phase 2
**Requirements**: EST-01, EST-02, EST-03, EST-04, EST-05, EST-06, EST-07, EST-08, WEB-05
**Success Criteria** (what must be TRUE):
  1. L'apprenant choisit un profil de J1 (exploitable par défaut, Nash étiqueté « rien à exploiter »), le nombre de donnes, la stratégie de J2 qui a produit l'historique et la graine ; il parcourt l'historique, cartes cachées comprises, et la même graine rejoue le même historique.
  2. L'apprenant compare naïf, EM et vraie CPD avec le nombre de mains informatives par paramètre ; il voit une main cachée se découper en complétions pondérées à l'étape E, et suit la courbe de log-vraisemblance de l'EM, croissante jusqu'au critère d'arrêt.
  3. En répétant l'expérience 100 à 500 fois, l'apprenant voit le biais du naïf persister alors que la variance baisse.
  4. L'apprenant voit la meilleure réponse de J2 à la CPD estimée (« indifférent » et tirage au hasard entre actions égales), joue le match sur les mêmes donnes, et compare le gain de la stratégie préparée à Nash et à l'oracle, avec lignes d'espérance exactes et intervalle de confiance.
**Plans**: 17/17 plans executed

Plans:
**Wave 1**
- [x] 03-01-PLAN.md — Référence Python : comptes informatifs et attendus, arrêt de l'EM, stratégie préparée, match ; fixtures em_stop, best_response, match (vague 1)
- [x] 03-15-PLAN.md — Rendu des flottants : formatFloat, formatSci, Flt, FltInterval, garde statique exact contre flottant (vague 1)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 03-02-PLAN.md — Moteur d'apprentissage TS : motifs, naïf, EM, étape E, historique, flux de la graine (vague 2)
- [x] 03-03-PLAN.md — Moteur de meilleure réponse : conversion exacte, marges, égalités, valeur de départ, repli Nash (vague 2)
- [x] 03-04-PLAN.md — Moteur du match : scripts de donnes communs, jeu des quatre J2, statistiques et IC (vague 2)

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 03-05-PLAN.md — Traceur écran : section #estimation, table de comparaison, catalogue i18n complet du module (vague 3)
- [x] 03-06-PLAN.md — Moteur des répétitions et calcul par lots interruptibles (vague 3)

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 03-07-PLAN.md — Réglages : profils et curseurs de J1 et J2, taille, graine (vague 4)
- [x] 03-08-PLAN.md — Section #match et table de meilleure réponse des quatre J2 (vague 4)

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 03-09-PLAN.md — Courbe EM pilotée par le lecteur, graphique de comparaison, vocabulaire des graphiques (vague 5)
- [x] 03-10-PLAN.md — Table du match, IC, écart apparié à Nash, valeur focale (vague 5)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 03-11-PLAN.md — Historique paginé et panneau de l'étape E (vague 6)
- [x] 03-12-PLAN.md — Courbe du gain cumulé, parcours et détail des donnes (vague 6)
- [x] 03-16-PLAN.md — E2e de la courbe EM et du graphique de comparaison (vague 6)

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 03-13-PLAN.md — Répétitions : nuage de points, table, annulation, état périmé (vague 7)

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 03-14-PLAN.md — Clôture : rejeu par la graine, 390 px, clavier, mouvement réduit, README (vague 8)
- [x] 03-17-PLAN.md — E2e des répétitions : non-gel, annulation, langue, périmé, durée mesurée (vague 8)
**UI hint**: yes
**Research flag**: Pas de recherche d'algorithme. Choix pédagogiques à trancher en discussion : profil de J1 par défaut (non Nash, ex. θ_D nettement positif), politique de J2 qui produit l'historique (identifiabilité de φ_R). Mesurer le coût des 100 à 500 répliques avant de recourir à un Web Worker.

### Phase 4: Module 3, posterior en ligne et partie humaine
**Goal**: As a learner, I want to play J2 against a hidden J1 while my posterior updates after every hand, so that I see Bayesian learning at work.
**Mode:** mvp
**Objectif**: Face à un J1 tiré au hasard et caché, l'apprenant choisit son prior, regarde d'abord le posterior évoluer sous une stratégie fixe, puis joue J2 main par main en voyant son posterior et ses espérances de gain avec intervalles de crédibilité.
**Depends on**: Phase 3
**Requirements**: REF-04, LIVE-01, LIVE-02, LIVE-03, LIVE-04, LIVE-05, LIVE-06, LIVE-10
**Success Criteria** (what must be TRUE):
  1. Une partie tire J1 depuis la loi de génération et le cache ; l'apprenant choisit son prior (la loi de génération ou un prior mal spécifié) et découvre la vraie CPD en fin de partie.
  2. En première étape, sans exploration, J2 suit une stratégie fixe et l'apprenant regarde le posterior des 6 paramètres se mettre à jour à chaque main, cartes cachées comprises, avec intervalle de crédibilité et un badge « exact » ou « approché (Gibbs) ».
  3. Sur de petits jeux de données, le posterior affiché concorde avec le posterior exact de la référence Python (mélange de produits de Bêta), exporté en fixture et vérifié en CI ; une approximation n'est jamais présentée comme exacte.
  4. L'apprenant joue J2 main par main et voit, pour chaque action, l'espérance de gain avec un intervalle de crédibilité tiré du posterior.
  5. Un indicateur signale un paramètre qui ne peut pas être appris avec la stratégie courante (ex. φ quand J2 ne mise jamais après un check).
**Plans:** 15/15 plans executed

Plans:
**Wave 1**
- [x] 04-01-PLAN.md — Référence Python : posterior exact (mélange de produits de Bêta), quantiles, valeurs d'action ; fixture posterior.json (vague 1)
- [x] 04-02-PLAN.md — Moteur TS de base : constantes, priors, lois Bêta, mélanges, flux sfc32, tirages gamma/bêta/binomial (vague 1)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 04-03-PLAN.md — Rendu marqué du posterior (PosteriorNumber, PosteriorInterval, MethodBadge, TruthNumber), catalogue i18n live.*, garde statique (vague 2)
- [x] 04-04-PLAN.md — Posterior exact TS : statistiques suffisantes, mélange agrégé, budget, golden contre la référence (vague 2)

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 04-05-PLAN.md — Gibbs à plusieurs chaînes, R-hat scindé, bascule au-delà du budget (vague 3)
- [x] 04-06-PLAN.md — Session : tirage de J1, scripts des deux étapes, mains observées sans carte cachée, indicateur d'apprentissage (vague 3)

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 04-07-PLAN.md — Valeur de chaque action sous le posterior : constantes exactes, tirages, golden ; calibration des intervalles (D-22) (vague 4)
- [x] 04-08-PLAN.md — Traceur écran : section #apprentissage, store, lecteur de l'étape 1, table du posterior (vague 4)

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 04-09-PLAN.md — Réglages : choix du prior, graine propre au module, « Nouveau J1 » (vague 5)
- [x] 04-11-PLAN.md — Traceur de l'étape 2 : section #jouer-j2, valeurs d'action symétriques, décision, gain, verrou (vague 5)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 04-10-PLAN.md — Panneau de méthode, six cartes, densités et bandes, bascule exact → Gibbs annoncée (vague 6)
- [x] 04-12-PLAN.md — Graphique des valeurs d'action, courbe de gain contre Nash, redémarrage confirmé (vague 6)

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 04-13-PLAN.md — Révélation de J1 : marques de vérité, « dans l'intervalle », rapport selon le prior (vague 7)

**Wave 8** *(blocked on Wave 7 completion)*
- [x] 04-14-PLAN.md — Posterior compact de l'étape 2, indicateur LIVE-10 sur les mains jouées, bandes prolongées (vague 8)

**Wave 9** *(blocked on Wave 8 completion)*
- [x] 04-15-PLAN.md — Clôture : 390 px, clavier, mouvement réduit, partie longue, README Module 3 (vague 9)
**UI hint**: yes
**Research flag**: Spike obligatoire (posterior) avant l'interface : taille du mélange (produit des n_t + 1 selon les mains cachées), agrégation par paires (u, v), budget de composantes (seuil ~1e5 à mesurer), comportement de Gibbs près des bords (φ_R = 1, θ_D = 0), plusieurs chaînes et R-hat, choix énumération ou Gibbs. Calibrer les intervalles par simulation (vérité tirée du prior) : un intervalle qui exclut 0 ou 1 n'est pas un bogue. Interface et moteur ne lisent jamais la carte cachée (MAR, test métamorphique).

### Phase 5: Agents, comparaison et visites guidées
**Goal**: As a learner, I want to compare my play with five learning agents after a guided tour of each module, so that I understand the exploration-exploitation trade-off.
**Mode:** mvp
**Objectif**: L'apprenant confronte son jeu à cinq agents, comprend leurs choix, compare gain et regret sur sa partie et en moyenne, et chaque module s'ouvre sur une visite guidée ; la v1 est alors complète.
**Depends on**: Phase 4
**Requirements**: LIVE-07, LIVE-08, LIVE-09, WEB-09
**Success Criteria** (what must be TRUE):
  1. Des agents jouent avec cinq stratégies (glouton plug-in, glouton bayésien prédictif, ε-glouton, Thompson avec tirage joint par main, valeur de l'information avec horizon affiché) sur les mêmes donnes et le même J1 que l'apprenant.
  2. Un panneau explique pourquoi chaque agent a choisi son action à la main courante.
  3. L'apprenant compare son gain cumulé et son regret pseudo-espéré à ceux des agents sur sa partie, puis en moyenne sur de nombreux J1 tirés, avec bandes.
  4. Chacun des trois modules s'ouvre sur une courte visite guidée avec une question « devinez avant de voir », puis laisse place au bac à sable.
**Plans:** 12/14 plans executed

Plans:
**Wave 1**
- [x] 05-01-PLAN.md — Référence Python des agents (moments, valeurs P et B, knowledge gradient, regret, agrégats) ; fixture agents.json
- [x] 05-02-PLAN.md — Section #agents vide, constantes des agents, catalogue agents.* et tour.* FR/EN, gardes i18n et statiques

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 05-03-PLAN.md — Moteur TS des agents déterministes (posterior par agent, valeurs plug-in et prédictive, choix glouton, regret)
- [x] 05-04-PLAN.md — Socle des visites guidées (étapes, état, localStorage, GuidedTour, devinette) et visite du module 1

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 05-05-PLAN.md — Agents qui explorent : ε-glouton, Thompson (tirage joint), VOI (knowledge gradient, exact ou par tirages) ; flux aléatoires
- [x] 05-06-PLAN.md — Visite du module 2 (devinette sur la courbe EM, cibles de l'estimation)

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 05-07-PLAN.md — Store des agents branché sur la partie (onStageTwo, file en lots, remise à zéro, rejeu VOI mesuré, curseur, accès gardés par la révélation)

**Wave 5** *(blocked on Wave 4 completion)*
- [x] 05-14-PLAN.md — État visible de #agents : état « avant révélation », révélation dans #agents-gain, curseur de main partagé, action et gain de chaque agent
- [x] 05-10-PLAN.md — Moteur de la moyenne sur 30 J1 (Gibbs léger, Student, centiles, arrêt partiel, péremption, plafond 200)
- [x] 05-08-PLAN.md — Visite du module 3 (préparation de la position, verrou de partie, devinette sur les intervalles ; dépend du store des agents 05-07)

**Wave 6** *(blocked on Wave 5 completion)*
- [x] 05-09-PLAN.md — Panneau « pourquoi cette action » : valeurs par agent, phrases, tirages, bandeau plug-in/bayésien, horizon VOI

**Wave 7** *(blocked on Wave 6 completion)*
- [x] 05-11-PLAN.md — Gain et regret comparés après la révélation : table, regret focal, courbes, séries cochables

**Wave 8** *(blocked on Wave 7 completion)*
- [ ] 05-12-PLAN.md — Interface de la moyenne : panneau, cinq petits multiples à deux bandes, table, provenance

**Wave 9** *(blocked on Wave 8 completion)*
- [ ] 05-13-PLAN.md — Clôture : test métamorphique de non-fuite, gardes statiques, e2e agents, visites et mobile (exécutés ou reportés et nommés), éléments UAT, README
**UI hint**: yes
**Research flag**: Spike de définition obligatoire (VOI) : knowledge gradient myope ou horizon fini, définition de V* et de l'horizon affiché, coût des mises à jour hypothétiques ; pas d'agent VOI sans horizon explicite. Valider la définition du regret avant l'interface : regret pseudo-espéré à nombres aléatoires communs, base de comparaison (oracle, Nash ou meilleure stratégie fixe) choisie et étiquetée. Garder distincts glouton plug-in et glouton bayésien (« équivalence de certitude »).

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Socle vérifié et calculateur de J2 | 18/18 | In Progress | - |
| 2. Module 1, inférence visualisée | 18/18 | In Progress | - |
| 3. Module 2, estimation et match | 17/17 | In Progress | - |
| 4. Module 3, posterior en ligne et partie humaine | 15/15 | In Progress | - |
| 5. Agents, comparaison et visites guidées | 12/14 | In Progress | - |
